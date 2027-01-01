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

// hostSetActiveDescendantNode backs NodeHandle.setActiveDescendant(target):
// args[0] is the container node id and args[1] the active descendant target id
// (0 clears it).
func (s *Session) hostSetActiveDescendantNode(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	targetID, err := argUint32(args, 1)
	if err != nil {
		return nil, err
	}
	if s.opts.NodeActions != nil {
		s.opts.NodeActions.SetActiveDescendantNode(id, targetID)
	}
	return nil, nil
}

// hostNodeBounds backs NodeHandle.bounds(): returns the cached last-frame
// bounds as JSON {x, y, width, height, valid} for the JS handle to parse.
func (s *Session) hostNodeBounds(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return "", nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	var x, y, w, h float64
	var ok bool
	if s.opts.NodeActions != nil {
		x, y, w, h, ok = s.opts.NodeActions.BoundsNode(id)
	}
	data, err := json.Marshal(map[string]any{
		"x": x, "y": y, "width": w, "height": h, "valid": ok,
	})
	if err != nil {
		return "", err
	}
	return string(data), nil
}

// hostScrollIntoView backs NodeHandle.scrollIntoView(options). The options
// argument is a JSON object string matching packages/core
// ScrollIntoViewOptions.
func (s *Session) hostScrollIntoView(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	var opts struct {
		Align            string         `json:"align"`
		NearestContainer bool           `json:"nearestContainer"`
		Animation        map[string]any `json:"animation"`
	}
	if len(args) > 1 && args[1] != nil {
		raw, ok := args[1].(string)
		if !ok {
			return nil, &protocol.BridgeError{Op: "scrollIntoView", Handle: id, Reason: "scroll options must be a JSON string"}
		}
		if raw != "" {
			if err := json.Unmarshal([]byte(raw), &opts); err != nil {
				return nil, &protocol.BridgeError{Op: "scrollIntoView", Handle: id, Reason: "invalid scroll options JSON", Err: err}
			}
		}
	}
	if s.opts.NodeActions != nil {
		if err := s.opts.NodeActions.ScrollIntoViewNode(id, opts.Align, opts.NearestContainer, opts.Animation); err != nil {
			return nil, &protocol.BridgeError{Op: "scrollIntoView", Handle: id, Reason: "invalid scroll options", Err: err}
		}
	}
	return nil, nil
}
