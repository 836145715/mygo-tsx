package reconciler

import (
	"encoding/json"
	"errors"

	"mygotsx/protocol"
)

func (s *Session) currentHMRScriptName() string {
	s.hmrScriptMu.Lock()
	defer s.hmrScriptMu.Unlock()
	return s.hmrScriptName
}

func (s *Session) setHMRScriptName(name string) {
	s.hmrScriptMu.Lock()
	s.hmrScriptName = name
	s.hmrScriptMu.Unlock()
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
	_ = s.sourceMaps.RegisterModule(s.currentHMRScriptName(), moduleID, sourceName, int(lineU), mapJSON)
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
	if mapped, loc := s.sourceMaps.MapStack(re.Stack); loc != nil {
		re.MappedStack = mapped
		re.Location = loc
	}
	return err
}
