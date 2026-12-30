package reconciler

import (
	"encoding/json"

	"mygotsx/protocol"
)

// hostFocusNode backs the core NodeHandle.focus() call. The options argument
// is a JSON object string (empty for defaults) matching packages/core
// FocusOptions.
func (s *Session) hostFocusNode(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	var raw string
	if len(args) > 1 && args[1] != nil {
		str, ok := args[1].(string)
		if !ok {
			return nil, &protocol.BridgeError{Op: "focusNode", Handle: id, Reason: "focus options must be a JSON string"}
		}
		raw = str
	}
	var preventScroll, focusVisible, noRing bool
	if raw != "" {
		var opts struct {
			PreventScroll bool `json:"preventScroll"`
			FocusVisible  bool `json:"focusVisible"`
			NoRing        bool `json:"noRing"`
		}
		if err := json.Unmarshal([]byte(raw), &opts); err != nil {
			return nil, &protocol.BridgeError{Op: "focusNode", Handle: id, Reason: "invalid focus options JSON", Err: err}
		}
		preventScroll, focusVisible, noRing = opts.PreventScroll, opts.FocusVisible, opts.NoRing
	}
	if s.opts.NodeActions != nil {
		s.opts.NodeActions.FocusNode(id, preventScroll, focusVisible, noRing)
	}
	return nil, nil
}

// hostSetChangedNode backs NodeHandle.setChanged().
func (s *Session) hostSetChangedNode(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	if s.opts.NodeActions != nil {
		s.opts.NodeActions.SetChangedNode(id)
	}
	return nil, nil
}
