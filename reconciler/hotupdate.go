package reconciler

import (
	"context"
	"encoding/json"
	"errors"
	"strconv"

	"mygotsx/protocol"
)

// HotUpdateManifest is the JSON metadata passed alongside a classic-script
// hot update payload. It mirrors the compiler HMRManifest shape; the kernel
// script carries the same active module list and baseline in its begin()
// transaction call. BaseGeneration and PrevHashes are required for update
// manifests; absent baseline fields are rejected instead of applied silently.
type HotUpdateManifest struct {
	HMRSchema       int               `json:"hmrSchema,omitempty"`
	Generation      uint64            `json:"generation,omitempty"`
	BaseGeneration  *uint64           `json:"baseGeneration,omitempty"`
	Entry           string            `json:"entry,omitempty"`
	ActiveModuleIDs []string          `json:"activeModuleIds,omitempty"`
	UpdatedModules  []string          `json:"updatedModules,omitempty"`
	RemovedModules  []string          `json:"removedModules,omitempty"`
	UpdatedStyles   []string          `json:"updatedStyles,omitempty"`
	PrevHashes      map[string]string `json:"prevHashes,omitempty"`
}

// HotUpdateResult is the outcome of one same-Session HMR transaction.
type HotUpdateResult struct {
	Generation           uint64
	Entry                string
	UpdatedModules       []string
	AddedModules         []string
	RemovedModules       []string
	DisposedModules      []string
	ReevaluatedModules   []string
	AcceptedModules      []string
	UpdatedStyles        []string
	RerenderedComponents int
	PreservedInstances   int
	RenderFailures       int
	RolledBack           bool
}

type kernelHotResult struct {
	Generation     uint64   `json:"generation"`
	Entry          string   `json:"entry"`
	Updated        []string `json:"updated"`
	Added          []string `json:"added"`
	Removed        []string `json:"removed"`
	Disposed       []string `json:"disposed"`
	Reevaluated    []string `json:"reevaluated"`
	Accepted       []string `json:"accepted"`
	Styles         []string `json:"styles"`
	Rerendered     int      `json:"rerendered"`
	Preserved      int      `json:"preserved"`
	RenderFailures int      `json:"renderFailures"`
}

// ApplyHotUpdate runs one same-Session HMR update transaction. The classic
// script is compiled and executed on this Session's existing event loop via
// Script.RunClassicScript (no eval/new Function; works with
// DisableDynamicCode), so Handle tables, host modules, the adapter and the
// mounted UI remain the same Session. Module factories are evaluated in a
// kernel transaction that rolls back registry/proxy state and keeps the old
// UI on failure.
//
// Failures return *protocol.HotUpdateError with Stage compile/script/source/
// cancel/closed and unwrap to the underlying structured error. Compile and
// metadata failures never touch the runtime or UI; script-evaluation failures
// roll back in the JS kernel (RolledBack=true) and are not reported as Session
// errors (the old UI stays live). Fatal runtime failures (timeout/memory limit)
// mark the Session Script failed and require Instance.Reload.
// ApplyHotUpdate runs the classic-script hot update payload without an
// external requested-generation ledger check (kept for low-level callers that
// pass nil metadata). Instance.HotUpdate uses ApplyHotUpdateForGeneration so
// the requested generation is validated against the manifest and kernel result.
func (s *Session) ApplyHotUpdate(ctx context.Context, entry string, manifest, script []byte) (HotUpdateResult, error) {
	return s.applyHotUpdate(ctx, 0, entry, manifest, script)
}

// ApplyHotUpdateForGeneration runs one hot update for an explicitly requested
// generation. It validates that the requested generation is the next
// generation after the committed one, agrees with the update manifest and
// baseline, and matches the generation returned by the JS kernel transaction.
// Mismatches fail before UI/state commit and keep the prior generation intact.
func (s *Session) ApplyHotUpdateForGeneration(ctx context.Context, generation uint64, entry string, manifest, script []byte) (HotUpdateResult, error) {
	return s.applyHotUpdate(ctx, generation, entry, manifest, script)
}

func (s *Session) applyHotUpdate(ctx context.Context, expectedGeneration uint64, entry string, manifest, script []byte) (HotUpdateResult, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if s.closed.Load() {
		return HotUpdateResult{}, protocol.ErrClosed
	}
	s.hotUpdateAttempts.Add(1)
	gen := s.hotUpdateGeneration.Load()
	fail := func(stage string, err error, rolledBack bool) (HotUpdateResult, error) {
		s.hotUpdateFailures.Add(1)
		if rolledBack {
			s.hotUpdateRollbacks.Add(1)
		}
		if err == nil {
			err = errors.New("hot update failed")
		}
		return HotUpdateResult{Generation: gen, Entry: entry, RolledBack: rolledBack},
			&protocol.HotUpdateError{Stage: stage, Generation: gen, Err: err}
	}
	if err := ctx.Err(); err != nil {
		return fail(protocol.HotUpdateStageCancel, &protocol.TimeoutError{Stage: "hot-update", Err: err}, false)
	}
	if s.script == nil {
		return fail(protocol.HotUpdateStageClosed, protocol.ErrClosed, false)
	}
	if len(script) == 0 {
		return fail(protocol.HotUpdateStageSource, &protocol.BridgeError{Op: "hotUpdate", Reason: "empty hot update script"}, false)
	}
	if expectedGeneration > 0 && expectedGeneration != gen+1 {
		return fail(protocol.HotUpdateStagePrecheck, &protocol.BridgeError{
			Op:     "hotUpdate",
			Reason: "requested generation " + strconv.FormatUint(expectedGeneration, 10) + " is not the next generation after committed generation " + strconv.FormatUint(gen, 10),
		}, false)
	}
	var man HotUpdateManifest
	manProvided := len(manifest) > 0
	if manProvided {
		if err := json.Unmarshal(manifest, &man); err != nil {
			return fail(protocol.HotUpdateStageSource, &protocol.BridgeError{Op: "hotUpdate", Reason: "invalid hot update manifest JSON", Err: err}, false)
		}
		if man.HMRSchema != 0 && man.HMRSchema != protocol.HMRSchemaVersion {
			return fail(protocol.HotUpdateStageSource, &protocol.ProtocolError{Reason: "unsupported HMR schema", ExpectedVersion: protocol.HMRSchemaVersion, ActualVersion: man.HMRSchema}, false)
		}
		if man.Entry != "" && entry != "" && man.Entry != entry {
			return fail(protocol.HotUpdateStageSource, &protocol.BridgeError{Op: "hotUpdate", Reason: "manifest entry does not match update entry"}, false)
		}
		if entry == "" {
			entry = man.Entry
		}
		if expectedGeneration > 0 && man.Generation != expectedGeneration {
			return fail(protocol.HotUpdateStageSource, &protocol.BridgeError{
				Op:     "hotUpdate",
				Reason: "manifest generation " + strconv.FormatUint(man.Generation, 10) + " does not match requested generation " + strconv.FormatUint(expectedGeneration, 10),
			}, false)
		}
		if man.Generation > 0 {
			if man.BaseGeneration == nil {
				return fail(protocol.HotUpdateStageSource, &protocol.BridgeError{Op: "hotUpdate", Reason: "manifest missing baseGeneration baseline"}, false)
			}
			if man.PrevHashes == nil {
				return fail(protocol.HotUpdateStageSource, &protocol.BridgeError{Op: "hotUpdate", Reason: "manifest missing prevHashes baseline"}, false)
			}
			if *man.BaseGeneration != gen {
				return fail(protocol.HotUpdateStageSource, &protocol.BridgeError{
					Op:     "hotUpdate",
					Reason: "manifest baseline generation " + strconv.FormatUint(*man.BaseGeneration, 10) + " does not match committed generation " + strconv.FormatUint(gen, 10),
				}, false)
			}
			if man.Generation != *man.BaseGeneration+1 {
				return fail(protocol.HotUpdateStageSource, &protocol.BridgeError{
					Op:     "hotUpdate",
					Reason: "generation jump/skip: manifest generation " + strconv.FormatUint(man.Generation, 10) + " must follow baseline generation " + strconv.FormatUint(*man.BaseGeneration, 10),
				}, false)
			}
			if man.Generation != gen+1 {
				return fail(protocol.HotUpdateStagePrecheck, &protocol.BridgeError{
					Op:     "hotUpdate",
					Reason: "manifest generation " + strconv.FormatUint(man.Generation, 10) + " is not the next generation after committed generation " + strconv.FormatUint(gen, 10),
				}, false)
			}
		}
	}
	scriptName := "hot-update.js"
	if man.Generation > 0 {
		scriptName = "hot-update-" + strconv.FormatUint(man.Generation, 10) + ".js"
	}
	s.beginHMRScript(scriptName)
	buffers := s.beginHotUpdateBuffers()
	raw, err := s.script.RunClassicScript(ctx, scriptName, string(script))
	if err != nil {
		err = s.decorateRuntimeError(err)
		stage := protocol.HotUpdateStageScript
		if errors.Is(err, protocol.ErrClosed) {
			stage = protocol.HotUpdateStageClosed
		} else if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) || ctx.Err() != nil {
			stage = protocol.HotUpdateStageCancel
		} else if code := protocol.CodeOf(err); code == protocol.CodeCompile {
			stage = protocol.HotUpdateStageCompile
		} else if code == protocol.CodeTimeout && ctx.Err() != nil {
			stage = protocol.HotUpdateStageCancel
		}
		rolled := false
		switch protocol.CodeOf(err) {
		case protocol.CodeRuntime, protocol.CodeRender, protocol.CodeBridge, protocol.CodeProtocol:
			rolled = stage == protocol.HotUpdateStageScript
		}
		s.rollbackHotUpdateBuffers(buffers)
		s.endHMRScript(false, nil, nil)
		// Timeout, memory-limit and execution context-cancellation failures
		// mark the Script failed; surface the fatal state through the Session
		// error path so Instance.Err, diagnostics and the error card agree
		// instead of leaving a zombie active instance.
		if s.script.Failed() != nil {
			s.reportError(err)
		}
		return fail(stage, err, rolled)
	}
	text, ok := raw.(string)
	if !ok || text == "" {
		s.rollbackHotUpdateBuffers(buffers)
		s.endHMRScript(false, nil, nil)
		return fail(protocol.HotUpdateStageScript, &protocol.BridgeError{Op: "hotUpdate", Reason: "hot update script returned no result"}, false)
	}
	var kr kernelHotResult
	if err := json.Unmarshal([]byte(text), &kr); err != nil {
		s.rollbackHotUpdateBuffers(buffers)
		s.endHMRScript(false, nil, nil)
		return fail(protocol.HotUpdateStageScript, &protocol.BridgeError{Op: "hotUpdate", Reason: "invalid hot update result JSON", Err: err}, false)
	}
	if expectedGeneration > 0 && kr.Generation != expectedGeneration {
		s.rollbackHotUpdateBuffers(buffers)
		s.endHMRScript(false, nil, nil)
		return fail(protocol.HotUpdateStageScript, &protocol.BridgeError{
			Op:     "hotUpdate",
			Reason: "kernel returned generation " + strconv.FormatUint(kr.Generation, 10) + ", expected requested generation " + strconv.FormatUint(expectedGeneration, 10),
		}, false)
	}
	if manProvided && man.Generation > 0 && kr.Generation != man.Generation {
		s.rollbackHotUpdateBuffers(buffers)
		s.endHMRScript(false, nil, nil)
		return fail(protocol.HotUpdateStageScript, &protocol.BridgeError{
			Op:     "hotUpdate",
			Reason: "kernel returned generation " + strconv.FormatUint(kr.Generation, 10) + ", expected manifest generation " + strconv.FormatUint(man.Generation, 10),
		}, false)
	}
	result := HotUpdateResult{
		Generation:           kr.Generation,
		Entry:                kr.Entry,
		UpdatedModules:       kr.Updated,
		AddedModules:         kr.Added,
		RemovedModules:       kr.Removed,
		DisposedModules:      kr.Disposed,
		ReevaluatedModules:   kr.Reevaluated,
		AcceptedModules:      kr.Accepted,
		UpdatedStyles:        kr.Styles,
		RerenderedComponents: kr.Rerendered,
		PreservedInstances:   kr.Preserved,
		RenderFailures:       kr.RenderFailures,
	}
	if result.Entry == "" {
		result.Entry = entry
	}
	removed := make([]string, 0, len(man.RemovedModules)+len(result.RemovedModules))
	removed = append(removed, man.RemovedModules...)
	for _, id := range result.RemovedModules {
		if !containsString(removed, id) {
			removed = append(removed, id)
		}
	}
	s.commitHotUpdateBuffers()
	s.endHMRScript(true, man.ActiveModuleIDs, removed)
	s.hotUpdateGeneration.Store(result.Generation)
	s.hotUpdateSuccesses.Add(1)
	return result, nil
}

func containsString(list []string, want string) bool {
	for _, item := range list {
		if item == want {
			return true
		}
	}
	return false
}

// HotUpdateGeneration returns the last successful HMR generation for this
// Session (0 before the first successful update).
func (s *Session) HotUpdateGeneration() uint64 { return s.hotUpdateGeneration.Load() }

// HotUpdateAttempts returns how many ApplyHotUpdate calls started on this
// Session.
func (s *Session) HotUpdateAttempts() uint64 { return s.hotUpdateAttempts.Load() }

// HotUpdateSuccesses returns how many hot updates succeeded.
func (s *Session) HotUpdateSuccesses() uint64 { return s.hotUpdateSuccesses.Load() }

// HotUpdateFailures returns how many hot updates failed.
func (s *Session) HotUpdateFailures() uint64 { return s.hotUpdateFailures.Load() }

// HotUpdateRollbacks returns how many failed hot updates rolled back a JS
// registry transaction.
func (s *Session) HotUpdateRollbacks() uint64 { return s.hotUpdateRollbacks.Load() }

// ClearError clears the Session's sticky first-error record. It is used when
// a later successful same-Session HMR update renders without component
// failures so the error card/instance error state can recover, mirroring the
// post-Reload recovery contract. It does not affect in-flight patches or UI
// node state.
func (s *Session) ClearError() {
	s.errMu.Lock()
	s.err = nil
	s.errMu.Unlock()
}
