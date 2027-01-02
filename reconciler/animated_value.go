package reconciler

import (
	"encoding/json"

	"mygotsx/protocol"
)

func (s *Session) hostCreateAnimatedNumber(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	cbID, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	if cbID == 0 {
		return nil, &protocol.BridgeError{Op: "createAnimatedNumber", Reason: "invalid callback id"}
	}
	initial, ok := argFloat(args, 1)
	if !ok {
		return nil, &protocol.BridgeError{Op: "createAnimatedNumber", Reason: "initial must be a number"}
	}
	var animation map[string]any
	if len(args) > 2 && args[2] != nil {
		raw, _ := args[2].(string)
		if raw != "" {
			var v any
			if err := json.Unmarshal([]byte(raw), &v); err != nil {
				return nil, &protocol.BridgeError{Op: "createAnimatedNumber", Reason: "invalid animation JSON", Err: err}
			}
			if v != nil {
				m, ok := v.(map[string]any)
				if !ok {
					return nil, &protocol.BridgeError{Op: "createAnimatedNumber", Reason: "animation must be an object"}
				}
				animation = m
			}
		}
	}
	if s.opts.AnimatedNumbers != nil {
		if err := s.opts.AnimatedNumbers.CreateAnimatedNumber(cbID, initial, animation); err != nil {
			return nil, err
		}
	}
	return nil, nil
}

func (s *Session) hostSetAnimatedNumberTarget(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	cbID, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	if cbID == 0 {
		return nil, &protocol.BridgeError{Op: "setAnimatedNumberTarget", Reason: "invalid callback id"}
	}
	target, ok := argFloat(args, 1)
	if !ok {
		return nil, &protocol.BridgeError{Op: "setAnimatedNumberTarget", Reason: "target must be a number"}
	}
	if s.opts.AnimatedNumbers != nil {
		if err := s.opts.AnimatedNumbers.SetAnimatedNumberTarget(cbID, target); err != nil {
			return nil, err
		}
	}
	return nil, nil
}

func (s *Session) hostDestroyAnimatedNumber(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	cbID, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	if cbID == 0 {
		return nil, &protocol.BridgeError{Op: "destroyAnimatedNumber", Reason: "invalid callback id"}
	}
	if s.opts.AnimatedNumbers != nil {
		s.opts.AnimatedNumbers.DestroyAnimatedNumber(cbID)
	}
	return nil, nil
}
