package reconciler

import (
	"encoding/json"
	"fmt"
	"math"
	"strings"

	"mygotsx/protocol"
)

// hostScrollTo backs NodeHandle.scrollTo(options). options is a JSON object
// string {x?: number|"end", y?: number|"end", animated?: boolean, animation?: spec}.
func (s *Session) hostScrollTo(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	x, y, animated, animation, err := parseScrollControl(args, id, "scrollTo", true, float32(math.NaN()))
	if err != nil {
		return nil, err
	}
	if s.opts.NodeActions != nil {
		if err := s.opts.NodeActions.ScrollToNode(id, x, y, animated, animation); err != nil {
			return nil, &protocol.BridgeError{Op: "scrollTo", Handle: id, Reason: "invalid scroll options", Err: err}
		}
	}
	return nil, nil
}

// hostScrollBy backs NodeHandle.scrollBy(options). options is a JSON object
// string {x?: number, y?: number, animated?: boolean, animation?: spec} where
// x/y are DIP deltas (default 0).
func (s *Session) hostScrollBy(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	dx, dy, animated, animation, err := parseScrollControl(args, id, "scrollBy", false, 0)
	if err != nil {
		return nil, err
	}
	if s.opts.NodeActions != nil {
		if err := s.opts.NodeActions.ScrollByNode(id, dx, dy, animated, animation); err != nil {
			return nil, &protocol.BridgeError{Op: "scrollBy", Handle: id, Reason: "invalid scroll options", Err: err}
		}
	}
	return nil, nil
}

// hostScrollMetrics backs NodeHandle.getScrollMetrics(): returns the cached
// last-frame metrics as JSON with a trailing "valid" flag for the JS parser.
func (s *Session) hostScrollMetrics(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return `{"valid":false}`, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	var metrics map[string]any
	ok := false
	if s.opts.NodeActions != nil {
		metrics, ok = s.opts.NodeActions.ScrollMetricsNode(id)
	}
	if !ok || metrics == nil {
		return `{"valid":false}`, nil
	}
	metrics["valid"] = true
	data, err := json.Marshal(metrics)
	if err != nil {
		return "", err
	}
	return string(data), nil
}

// parseScrollControl parses the JSON options object (args[1]) shared by
// scrollTo and scrollBy. omitDefault is the value used for an omitted axis
// (NaN = keep current for scrollTo, 0 delta for scrollBy).
func parseScrollControl(args []any, id uint32, op string, allowEnd bool, omitDefault float32) (x, y float32, animated bool, animation map[string]any, err error) {
	x, y = omitDefault, omitDefault
	if len(args) < 2 || args[1] == nil {
		return x, y, false, nil, nil
	}
	raw, ok := args[1].(string)
	if !ok {
		return 0, 0, false, nil, &protocol.BridgeError{Op: op, Handle: id, Reason: "scroll options must be a JSON string"}
	}
	if strings.TrimSpace(raw) == "" {
		return x, y, false, nil, nil
	}
	var fields map[string]json.RawMessage
	if err := json.Unmarshal([]byte(raw), &fields); err != nil {
		return 0, 0, false, nil, &protocol.BridgeError{Op: op, Handle: id, Reason: "invalid scroll options JSON", Err: err}
	}
	if rawCoord, ok := fields["x"]; ok {
		v, perr := parseScrollCoord(rawCoord, "x", allowEnd)
		if perr != nil {
			return 0, 0, false, nil, &protocol.BridgeError{Op: op, Handle: id, Reason: perr.Error()}
		}
		x = v
	}
	if rawCoord, ok := fields["y"]; ok {
		v, perr := parseScrollCoord(rawCoord, "y", allowEnd)
		if perr != nil {
			return 0, 0, false, nil, &protocol.BridgeError{Op: op, Handle: id, Reason: perr.Error()}
		}
		y = v
	}
	if rawAnim, ok := fields["animated"]; ok {
		if err := json.Unmarshal(rawAnim, &animated); err != nil {
			return 0, 0, false, nil, &protocol.BridgeError{Op: op, Handle: id, Reason: "animated must be a boolean", Err: err}
		}
	}
	if rawAnimation, ok := fields["animation"]; ok && string(rawAnimation) != "null" {
		if err := json.Unmarshal(rawAnimation, &animation); err != nil {
			return 0, 0, false, nil, &protocol.BridgeError{Op: op, Handle: id, Reason: "animation must be an object", Err: err}
		}
	}
	return x, y, animated, animation, nil
}

func parseScrollCoord(raw json.RawMessage, key string, allowEnd bool) (float32, error) {
	var num float64
	if err := json.Unmarshal(raw, &num); err == nil {
		if math.IsNaN(num) || math.IsInf(num, 0) {
			return 0, fmt.Errorf("%s must be a finite number", key)
		}
		return float32(num), nil
	}
	var str string
	if allowEnd && json.Unmarshal(raw, &str) == nil && strings.EqualFold(strings.TrimSpace(str), "end") {
		return math.MaxFloat32, nil
	}
	if allowEnd {
		return 0, fmt.Errorf("%s must be a number or \"end\"", key)
	}
	return 0, fmt.Errorf("%s must be a number", key)
}
