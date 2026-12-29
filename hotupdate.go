package mygotsx

import (
	"context"
	"errors"
	"fmt"

	"mygotsx/protocol"
)

func cloneStrings(in []string) []string {
	if len(in) == 0 {
		return nil
	}
	return append([]string(nil), in...)
}

func (ins *Instance) resetHotUpdateStatus() {
	ins.hotUpdateMu.Lock()
	ins.hotUpdateStatus = HotUpdateStatus{}
	ins.hotUpdateMu.Unlock()
}

// HotUpdateStatus returns a point-in-time snapshot of the instance's HMR
// update history. It remains readable after Close.
func (ins *Instance) HotUpdateStatus() HotUpdateStatus {
	ins.hotUpdateMu.Lock()
	defer ins.hotUpdateMu.Unlock()
	st := ins.hotUpdateStatus
	st.LastUpdatedModules = cloneStrings(st.LastUpdatedModules)
	st.LastRemovedModules = cloneStrings(st.LastRemovedModules)
	return st
}

func (ins *Instance) nextHotUpdateAttempt() uint64 {
	ins.hotUpdateMu.Lock()
	defer ins.hotUpdateMu.Unlock()
	ins.hotUpdateStatus.Attempts++
	ins.hotUpdateStatus.LastOK = false
	return ins.hotUpdateStatus.Attempts
}

func (ins *Instance) finishHotUpdateAttempt(attempt uint64, stage string, err error, res HotUpdateResult, rolledBack bool) {
	ins.hotUpdateMu.Lock()
	st := &ins.hotUpdateStatus
	if err == nil {
		st.Successes++
		st.Generation = res.Generation
		st.LastUpdatedModules = cloneStrings(res.UpdatedModules)
		st.LastRemovedModules = cloneStrings(res.RemovedModules)
		st.LastRerenderedComponents = res.RerenderedComponents
		st.LastPreservedInstances = res.PreservedInstances
		st.LastRenderFailures = res.RenderFailures
		st.LastOK = true
		gen := st.Generation
		ins.hotUpdateMu.Unlock()
		ins.recordDevToolsEvent(DevToolsHistoryEvent{
			Kind:       "hot_update",
			Generation: gen,
			OK:         true,
		})
		return
	}
	st.Failures++
	if rolledBack {
		st.Rollbacks++
	}
	switch stage {
	case protocol.HotUpdateStageCompile, protocol.HotUpdateStageSource, protocol.HotUpdateStageCapability:
		st.CompileFailures++
	}
	st.LastFailureStage = stage
	st.LastOK = false
	gen := st.Generation
	ins.hotUpdateMu.Unlock()
	ev := DevToolsHistoryEvent{
		Kind:       "hot_update",
		Generation: gen,
		Stage:      stage,
		OK:         false,
	}
	if err != nil {
		ev.Code = protocol.CodeOf(err)
		ev.Message = err.Error()
		ev.Location = errorSourceLocation(err)
	}
	ins.recordDevToolsEvent(ev)
	_ = attempt
}

// HotUpdate applies one same-Session HMR update to an Instance loaded from an
// HMR artifact (format "mygo-tsx-hmr"). It is serialized with Reload, Close
// and other HotUpdate calls via the instance lifecycle lock and honors ctx for
// lock waiting and update execution.
//
// Unlike Reload, the Session, Handle tables, host modules/services and adapter
// generation are kept: only changed modules are re-evaluated by the in-runtime
// registry and only mounted component instances whose proxy signature changed
// are rerendered. A compile/manifest failure leaves registry, generation and
// UI untouched; a module-evaluation failure rolls back the registry transaction
// and keeps the old UI interactive. Component instances local signals reset
// when their component rerenders (M1 boundary; use module-level store or
// Instance store so shared state survives).
//
// Unsupported artifacts (legacy ESM builds) fail with *protocol.HotUpdateError
// stage "capability" and should continue to use Reload. Fatal runtime failures
// (timeout/memory limit) mark the Session failed and require Reload.
func (ins *Instance) HotUpdate(ctx context.Context, upd HotUpdate) (HotUpdateResult, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if ins.closed.Load() {
		return HotUpdateResult{}, protocol.ErrClosed
	}
	attempt := ins.nextHotUpdateAttempt()
	if err := ins.lifecycle.Lock(ctx); err != nil {
		timeout := &protocol.TimeoutError{Stage: "hot-update", Err: err}
		gen := ins.HotUpdateStatus().Generation
		ins.finishHotUpdateAttempt(attempt, protocol.HotUpdateStageCancel, timeout, HotUpdateResult{}, false)
		return HotUpdateResult{Generation: gen}, &protocol.HotUpdateError{Stage: protocol.HotUpdateStageCancel, Generation: gen, Err: timeout}
	}
	defer ins.lifecycle.Unlock()
	if ins.closed.Load() {
		ins.finishHotUpdateAttempt(attempt, protocol.HotUpdateStageClosed, protocol.ErrClosed, HotUpdateResult{}, false)
		return HotUpdateResult{}, protocol.ErrClosed
	}
	fail := func(stage string, err error, res HotUpdateResult, rolledBack bool) (HotUpdateResult, error) {
		gen := ins.HotUpdateStatus().Generation
		ins.finishHotUpdateAttempt(attempt, stage, err, res, rolledBack)
		if err == nil {
			err = errors.New("hot update failed")
		}
		if res.Generation == 0 {
			res.Generation = gen
		}
		res.RolledBack = res.RolledBack || rolledBack
		if he, ok := err.(*protocol.HotUpdateError); ok {
			he.Stage = stage
			he.Generation = gen
			return res, he
		}
		return res, &protocol.HotUpdateError{Stage: stage, Generation: gen, Err: err}
	}
	cur := ins.active.Load()
	if cur == nil {
		return fail(protocol.HotUpdateStagePrecheck, &protocol.RuntimeError{Message: "no active session", Phase: "hot-update"}, HotUpdateResult{}, false)
	}
	if sc := cur.Script(); sc != nil && sc.InLoop() {
		return fail(protocol.HotUpdateStagePrecheck, &protocol.BridgeError{Op: "hotUpdate", Reason: "HotUpdate must not be called from a JS callback"}, HotUpdateResult{}, false)
	}
	if err := ctx.Err(); err != nil {
		return fail(protocol.HotUpdateStageCancel, &protocol.TimeoutError{Stage: "hot-update", Err: err}, HotUpdateResult{}, false)
	}
	if !ins.hmrEnabled {
		return fail(protocol.HotUpdateStageCapability, &protocol.ProtocolError{
			Reason: "Instance.HotUpdate requires an artifact built with HMR format (mygo-tsx build --hmr); use Instance.Reload for legacy ESM artifacts",
		}, HotUpdateResult{}, false)
	}
	status := ins.HotUpdateStatus()
	if upd.Generation == 0 || upd.Generation != status.Generation+1 {
		return fail(protocol.HotUpdateStagePrecheck, &protocol.BridgeError{
			Op:     "hotUpdate",
			Reason: fmt.Sprintf("hot update generation %d must equal next generation %d after last successful generation %d", upd.Generation, status.Generation+1, status.Generation),
		}, HotUpdateResult{}, false)
	}
	res, err := cur.ApplyHotUpdateForGeneration(ctx, upd.Generation, upd.Entry, upd.Manifest, upd.Script)
	if err != nil {
		stage := protocol.HotUpdateStageOf(err)
		if stage == "" {
			switch protocol.CodeOf(err) {
			case protocol.CodeCompile:
				stage = protocol.HotUpdateStageCompile
			case protocol.CodeTimeout:
				stage = protocol.HotUpdateStageCancel
			case protocol.CodeClosed:
				stage = protocol.HotUpdateStageClosed
			default:
				stage = protocol.HotUpdateStageScript
			}
		}
		return fail(stage, err, res, res.RolledBack)
	}
	// A successful transaction with no failed component renders clears the
	// recoverable error state (for example after a fixed component render
	// failure), matching the post-Reload recovery contract.
	if res.RenderFailures == 0 {
		ins.errMu.Lock()
		ins.err = nil
		ins.errMu.Unlock()
		cur.ClearError()
		ins.adapter.ClearError()
	}
	ins.finishHotUpdateAttempt(attempt, "", nil, res, false)
	return res, nil
}
