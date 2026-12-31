package reconciler

import (
	"encoding/json"
	"fmt"
	"math"
	"strings"

	"mygotsx/protocol"
)

// hostMeasureText backs measureText(text, styleJSON?, maxWidth?): shapes text
// synchronously (MyGo's text system is mutex-protected) and returns
// TextMetrics JSON.
func (s *Session) hostMeasureText(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return `{"width":0,"height":0,"lineCount":0,"truncated":false,"lines":[]}`, nil
	}
	text, err := argString(args, 0)
	if err != nil {
		return nil, err
	}
	style := map[string]any{}
	if len(args) > 1 && args[1] != nil {
		raw, ok := args[1].(string)
		if !ok {
			return nil, &protocol.BridgeError{Op: "measureText", Reason: "style must be a JSON string"}
		}
		if strings.TrimSpace(raw) != "" && raw != "null" {
			if err := json.Unmarshal([]byte(raw), &style); err != nil {
				return nil, &protocol.BridgeError{Op: "measureText", Reason: "invalid style JSON", Err: err}
			}
		}
	}
	maxWidth := float32(0)
	if len(args) > 2 && args[2] != nil {
		f, ok := argFloat(args, 2)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 {
			return nil, &protocol.BridgeError{Op: "measureText", Reason: "maxWidth must be a non-negative finite number"}
		}
		maxWidth = float32(f)
	}
	var metrics map[string]any
	if s.opts.NodeActions != nil {
		metrics, err = s.opts.NodeActions.MeasureText(text, style, maxWidth)
		if err != nil {
			return nil, &protocol.BridgeError{Op: "measureText", Reason: err.Error()}
		}
	} else {
		metrics = map[string]any{"width": 0, "height": 0, "lineCount": 0, "truncated": false, "lines": []any{}}
	}
	data, err := json.Marshal(metrics)
	if err != nil {
		return "", err
	}
	return string(data), nil
}

// hostInputSelection backs NodeHandle.getSelection(): returns cached rune
// selection JSON from the last frame.
func (s *Session) hostInputSelection(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return `{"valid":false,"start":0,"end":0}`, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	start, end, ok := 0, 0, false
	if s.opts.NodeActions != nil {
		start, end, ok = s.opts.NodeActions.InputSelectionNode(id)
	}
	data, err := json.Marshal(map[string]any{
		"valid": ok, "start": start, "end": end,
	})
	if err != nil {
		return "", err
	}
	return string(data), nil
}

// hostInputSetSelection backs NodeHandle.setSelection(start, end).
func (s *Session) hostInputSetSelection(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	start, err := argInputOffset(args, 1, "start")
	if err != nil {
		return nil, &protocol.BridgeError{Op: "inputSetSelection", Handle: id, Reason: err.Error()}
	}
	end, err := argInputOffset(args, 2, "end")
	if err != nil {
		return nil, &protocol.BridgeError{Op: "inputSetSelection", Handle: id, Reason: err.Error()}
	}
	if s.opts.NodeActions != nil {
		s.opts.NodeActions.SetInputSelectionNode(id, start, end)
	}
	return nil, nil
}

// hostInputSelectAll backs NodeHandle.selectAll().
func (s *Session) hostInputSelectAll(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	if s.opts.NodeActions != nil {
		s.opts.NodeActions.SelectAllInputNode(id)
	}
	return nil, nil
}

// hostInputReplaceText backs NodeHandle.replaceText(start, end, text).
func (s *Session) hostInputReplaceText(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	start, err := argInputOffset(args, 1, "start")
	if err != nil {
		return nil, &protocol.BridgeError{Op: "inputReplaceText", Handle: id, Reason: err.Error()}
	}
	end, err := argInputOffset(args, 2, "end")
	if err != nil {
		return nil, &protocol.BridgeError{Op: "inputReplaceText", Handle: id, Reason: err.Error()}
	}
	text, err := argString(args, 3)
	if err != nil {
		return nil, err
	}
	if s.opts.NodeActions != nil {
		s.opts.NodeActions.ReplaceInputTextNode(id, start, end, text)
	}
	return nil, nil
}

// hostInputInsertText backs NodeHandle.insertText(text).
func (s *Session) hostInputInsertText(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	text, err := argString(args, 1)
	if err != nil {
		return nil, err
	}
	if s.opts.NodeActions != nil {
		s.opts.NodeActions.InsertInputTextNode(id, text)
	}
	return nil, nil
}

func argInputOffset(args []any, i int, name string) (int, error) {
	f, ok := argFloat(args, i)
	if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 || f > float64(math.MaxInt32) || f != math.Trunc(f) {
		return 0, fmt.Errorf("%s must be a non-negative integer rune offset", name)
	}
	return int(f), nil
}

func argFloat(args []any, i int) (float64, bool) {
	if i >= len(args) || args[i] == nil {
		return 0, false
	}
	switch x := args[i].(type) {
	case float64:
		return x, true
	case float32:
		return float64(x), true
	case int:
		return float64(x), true
	case int64:
		return float64(x), true
	case uint32:
		return float64(x), true
	default:
		return 0, false
	}
}
