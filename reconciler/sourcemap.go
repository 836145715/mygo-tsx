package reconciler

import (
	"encoding/json"
	"errors"

	"mygotsx/protocol"
	"mygotsx/sourcemap"
)

func (s *Session) currentHMRScript() (string, *sourcemap.Transaction) {
	s.hmrScriptMu.Lock()
	defer s.hmrScriptMu.Unlock()
	return s.hmrScriptName, s.hmrSourceTx
}

// beginHMRScript selects the script name and opens a staged source-map
// transaction for a hot-update script in DevMode.
func (s *Session) beginHMRScript(name string) {
	var tx *sourcemap.Transaction
	if s.opts.DevMode && s.sourceMaps != nil && name != "" {
		tx = s.sourceMaps.BeginTransaction(name)
	}
	s.hmrScriptMu.Lock()
	s.hmrScriptName = name
	s.hmrSourceTx = tx
	s.hmrScriptMu.Unlock()
}

// endHMRScript clears the active script registration context and either
// commits the staged maps or discards them.
func (s *Session) endHMRScript(commit bool, active, removed []string) {
	s.hmrScriptMu.Lock()
	tx := s.hmrSourceTx
	s.hmrSourceTx = nil
	s.hmrScriptName = ""
	s.hmrScriptMu.Unlock()
	if tx == nil {
		return
	}
	if commit {
		tx.Commit(active, removed)
	} else {
		tx.Rollback()
	}
}

// bridgeRegisterHMRSourceMap receives one module source map from the HMR
// kernel during bootstrap or hot-update script execution. Maps are only kept
// in DevMode; Release sessions drop them so source paths/content are never
// retained or exposed.
func (s *Session) bridgeRegisterHMRSourceMap(args []any) (any, error) {
	if s.closed.Load() || !s.opts.DevMode || s.sourceMaps == nil {
		return nil, nil
	}
	moduleID, err := argString(args, 0)
	if err != nil || moduleID == "" {
		return nil, nil
	}
	sourceName, _ := argString(args, 1)
	lineU, _ := argUint32(args, 2)
	mapJSON, err := argString(args, 3)
	if err != nil || mapJSON == "" {
		return nil, nil
	}
	// Invalid maps are non-fatal: stack mapping falls back to the raw JS stack.
	scriptName, tx := s.currentHMRScript()
	if tx != nil {
		_ = tx.RegisterModule(moduleID, sourceName, int(lineU), mapJSON)
	} else {
		_ = s.sourceMaps.RegisterModule(scriptName, moduleID, sourceName, int(lineU), mapJSON)
	}
	return nil, nil
}

// StyleValidator is an optional Applier capability used to preflight HMR
// style-site updates inside the JS transaction. When the Applier implements
// it, an invalid style spec throws before any UI op is queued (transaction
// abort, no half update). Adapter/mygo implements it with the same compiler
// path used for node style props.
type StyleValidator interface {
	ValidateStyleSpec(spec map[string]any) error
}

func (s *Session) bridgeValidateHMRStyle(args []any) (any, error) {
	if s.closed.Load() {
		return nil, nil
	}
	raw, err := argString(args, 0)
	if err != nil {
		return nil, err
	}
	if raw == "" || raw == "null" {
		return nil, nil
	}
	var spec map[string]any
	if err := json.Unmarshal([]byte(raw), &spec); err != nil {
		return nil, &protocol.BridgeError{Op: "hmrValidateStyle", Reason: "invalid style spec JSON", Err: err}
	}
	if spec == nil {
		return nil, nil
	}
	validator, ok := s.applier.(StyleValidator)
	if !ok {
		return nil, nil
	}
	if err := validator.ValidateStyleSpec(spec); err != nil {
		return nil, err
	}
	return nil, nil
}

// decorateRuntimeError applies HMR source map lookup to RuntimeError stacks in
// DevMode. Stack stays the raw JS stack; Location and MappedStack are set only
// when at least one frame maps successfully.
func (s *Session) decorateRuntimeError(err error) error {
	if err == nil || !s.opts.DevMode || s.sourceMaps == nil {
		return err
	}
	var re *protocol.RuntimeError
	if !errors.As(err, &re) || re.Location != nil || re.Stack == "" {
		return err
	}
	_, tx := s.currentHMRScript()
	var mapped string
	var loc *protocol.SourceLocation
	if tx != nil {
		mapped, loc = tx.MapStack(re.Stack)
	} else {
		mapped, loc = s.sourceMaps.MapStack(re.Stack)
	}
	if loc != nil {
		re.MappedStack = mapped
		re.Location = loc
	}
	return err
}
