package reconciler

import (
	"encoding/json"
	"fmt"

	"mygotsx/protocol"
	"mygotsx/runtime"
)

// bridgeHost returns the host function table injected into the __mygo_bridge
// virtual module for this Session.
func (s *Session) bridgeHost() map[string]runtime.HostFunc {
	return map[string]runtime.HostFunc{
		"registerStyles":           s.hostRegisterStyles,
		"createNode":               s.hostCreateNode,
		"createText":               s.hostCreateText,
		"setProp":                  s.hostSetProp,
		"insertChild":              s.hostInsertChild,
		"removeChild":              s.hostRemoveChild,
		"addEvent":                 s.hostAddEvent,
		"removeEvent":              s.hostRemoveEvent,
		"batchCommit":              s.hostBatchCommit,
		"reportError":              s.hostReportError,
		"hmrRegisterSourceMap":     s.bridgeRegisterHMRSourceMap,
		"hmrValidateStyle":         s.bridgeValidateHMRStyle,
		"windowSize":               s.hostWindowSize,
		"subscribeWindowSize":      s.hostSubscribeWindowSize,
		"subscribeAfterFrame":      s.hostSubscribeAfterFrame,
		"unsubscribeAfterFrame":    s.hostUnsubscribeAfterFrame,
		"createAnimatedNumber":     s.hostCreateAnimatedNumber,
		"setAnimatedNumberTarget":  s.hostSetAnimatedNumberTarget,
		"destroyAnimatedNumber":    s.hostDestroyAnimatedNumber,
		"storeSnapshot":            s.bridgeStoreSnapshot,
		"storeContext":             s.bridgeStoreContext,
		"storeSet":                 s.bridgeStoreSet,
		"storeDelete":              s.bridgeStoreDelete,
		"storeDiagnostic":          s.bridgeStoreDiagnostic,
		"focusNode":                s.hostFocusNode,
		"setChangedNode":           s.hostSetChangedNode,
		"setActiveDescendantNode":  s.hostSetActiveDescendantNode,
		"nodeBounds":               s.hostNodeBounds,
		"scrollIntoView":           s.hostScrollIntoView,
		"scrollTo":                 s.hostScrollTo,
		"scrollBy":                 s.hostScrollBy,
		"scrollMetrics":            s.hostScrollMetrics,
		"measureText":              s.hostMeasureText,
		"inputSelection":           s.hostInputSelection,
		"inputSetSelection":        s.hostInputSetSelection,
		"inputSelectAll":           s.hostInputSelectAll,
		"inputReplaceText":         s.hostInputReplaceText,
		"inputInsertText":          s.hostInputInsertText,
		"hostCapabilities":         s.hostCapabilities,
		"hostWindowState":          s.hostWindowState,
		"hostSubscribeWindowState": s.hostSubscribeWindowState,
		"hostSubscribeFileDrop":    s.hostSubscribeFileDrop,
		"hostUnsubscribeFileDrop":  s.hostUnsubscribeFileDrop,
	}
}

// bridgeAsyncHost returns the Promise-returning host function table injected
// into __mygo_bridge. Handlers run on dedicated goroutines with the Session
// context; JS receives a Promise for each call.
func (s *Session) bridgeAsyncHost() map[string]runtime.AsyncHostFunc {
	return map[string]runtime.AsyncHostFunc{
		"hostClipboardWriteText": s.bridgeClipboardWriteText,
		"hostClipboardReadText":  s.bridgeClipboardReadText,
		"hostOpenURL":            s.bridgeOpenURL,
		"hostPickFiles":          s.bridgePickFiles,
		"hostWindowStateQuery":   s.bridgeWindowStateQuery,
		"hostSetWindowZoom":      s.bridgeSetWindowZoom,
	}
}

// Bridge host functions (called on the JS event-loop goroutine).

func (s *Session) hostRegisterStyles(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	raw, err := argString(args, 0)
	if err != nil {
		return nil, err
	}
	styles, err := protocol.DecodeStyles([]byte(raw))
	if err != nil {
		return nil, err
	}
	op := protocol.Op{Op: protocol.OpRegisterStyles, Styles: styles}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

func (s *Session) hostCreateNode(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return int64(0), nil
	}
	typ, err := argString(args, 0)
	if err != nil {
		return nil, err
	}
	propsJSON, _ := argString(args, 1)
	props, err := protocol.DecodeProps([]byte(propsJSON))
	if err != nil {
		return nil, err
	}
	s.handleMu.Lock()
	defer s.handleMu.Unlock()
	if s.closed.Load() {
		s.dropped.Add(1)
		return int64(0), nil
	}
	id := s.nextID + 1
	if id == 0 || len(s.nodeIDs) >= protocol.MaxNodesPerSession {
		return nil, &protocol.BridgeError{Op: protocol.OpCreateNode, Reason: "node handle limit exceeded"}
	}
	op := protocol.Op{Op: protocol.OpCreateNode, ID: id, Type: typ, Props: props}
	if err := s.validateAndTrack(op); err != nil {
		return nil, err
	}
	s.nextID = id
	s.pending = append(s.pending, op)
	return int64(id), nil
}

func (s *Session) hostCreateText(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return int64(0), nil
	}
	text, _ := argString(args, 0)
	s.handleMu.Lock()
	defer s.handleMu.Unlock()
	if s.closed.Load() {
		s.dropped.Add(1)
		return int64(0), nil
	}
	id := s.nextID + 1
	if id == 0 || len(s.nodeIDs) >= protocol.MaxNodesPerSession {
		return nil, &protocol.BridgeError{Op: protocol.OpCreateText, Reason: "node handle limit exceeded"}
	}
	op := protocol.Op{Op: protocol.OpCreateText, ID: id, Text: text}
	if err := s.validateAndTrack(op); err != nil {
		return nil, err
	}
	s.nextID = id
	s.pending = append(s.pending, op)
	return int64(id), nil
}

func (s *Session) hostSetProp(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	key, err := argString(args, 1)
	if err != nil {
		return nil, err
	}
	raw, err := argString(args, 2)
	if err != nil {
		return nil, err
	}
	var value any
	if raw != "" {
		if err := json.Unmarshal([]byte(raw), &value); err != nil {
			return nil, &protocol.BridgeError{Op: protocol.OpSetProp, Handle: id, Reason: "invalid value JSON", Err: err}
		}
	}
	rev, err := argUint32(args, 3)
	if err != nil && len(args) > 3 && args[3] != nil {
		return nil, err
	}
	if len(args) <= 3 || args[3] == nil {
		rev = 0
	}
	op := protocol.Op{Op: protocol.OpSetProp, ID: id, Key: key, Value: value, Rev: uint64(rev)}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

func (s *Session) hostInsertChild(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	parent, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	child, err := argUint32(args, 1)
	if err != nil {
		return nil, err
	}
	anchor, err := argUint32(args, 2)
	if err != nil {
		return nil, err
	}
	op := protocol.Op{Op: protocol.OpInsertChild, Parent: parent, Child: child, Anchor: anchor}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

func (s *Session) hostRemoveChild(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	parent, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	child, err := argUint32(args, 1)
	if err != nil {
		return nil, err
	}
	op := protocol.Op{Op: protocol.OpRemoveChild, Parent: parent, Child: child}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

func (s *Session) hostAddEvent(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	event, err := argString(args, 1)
	if err != nil {
		return nil, err
	}
	cbID, err := argUint32(args, 2)
	if err != nil {
		return nil, err
	}
	op := protocol.Op{Op: protocol.OpAddEvent, ID: id, Event: event, CbID: cbID}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

func (s *Session) hostRemoveEvent(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	event, err := argString(args, 1)
	if err != nil {
		return nil, err
	}
	cbID, err := argUint32(args, 2)
	if err != nil {
		return nil, err
	}
	op := protocol.Op{Op: protocol.OpRemoveEvent, ID: id, Event: event, CbID: cbID}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

// Helpers for bridge argument conversion.

func argString(args []any, i int) (string, error) {
	if i >= len(args) || args[i] == nil {
		return "", &protocol.BridgeError{Reason: "missing string argument"}
	}
	s, ok := args[i].(string)
	if !ok {
		return "", &protocol.BridgeError{Reason: fmt.Sprintf("argument %d: expected string, got %T", i, args[i])}
	}
	return s, nil
}

func toUint32(v any) (uint32, error) {
	switch x := v.(type) {
	case uint32:
		return x, nil
	case int64:
		if x < 0 || x > 0xffffffff {
			return 0, fmt.Errorf("handle %d out of range", x)
		}
		return uint32(x), nil
	case float64:
		if x < 0 || x > 0xffffffff || x != float64(uint32(x)) {
			return 0, fmt.Errorf("handle %v out of range", x)
		}
		return uint32(x), nil
	case int:
		if x < 0 {
			return 0, fmt.Errorf("handle %d out of range", x)
		}
		return uint32(x), nil
	default:
		return 0, fmt.Errorf("expected integer handle, got %T", v)
	}
}

func argUint32(args []any, i int) (uint32, error) {
	if i >= len(args) {
		return 0, &protocol.BridgeError{Reason: "missing integer argument"}
	}
	v, err := toUint32(args[i])
	if err != nil {
		return 0, &protocol.BridgeError{Reason: fmt.Sprintf("argument %d: %v", i, err), Err: err}
	}
	return v, nil
}
