package reconciler

import (
	"context"
	"encoding/json"
	"errors"

	"mygotsx/protocol"
)

func (s *Session) hostWindowSize(args []any) (any, error) {
	w, h, ok := float64(0), float64(0), false
	if s.opts.WindowSize != nil {
		w, h, ok = s.opts.WindowSize()
	}
	data, err := json.Marshal(map[string]any{
		"width": w, "height": h, "ready": ok,
	})
	if err != nil {
		return "", err
	}
	return string(data), nil
}

func (s *Session) hostSubscribeWindowSize(args []any) (any, error) {
	if len(args) == 0 {
		return nil, &protocol.BridgeError{Op: "subscribeWindowSize", Reason: "missing callback id"}
	}
	cb, err := argUint32(args, 0)
	if err != nil || cb == 0 {
		return nil, &protocol.BridgeError{Op: "subscribeWindowSize", Reason: "invalid callback id"}
	}
	s.windowCb.Store(cb)
	return nil, nil
}

func (s *Session) hostReportError(args []any) (any, error) {
	msg, _ := argString(args, 0)
	stack, _ := argString(args, 1)
	s.reportError(&protocol.RuntimeError{Message: msg, Stack: stack, Phase: "js"})
	return nil, nil
}

// DispatchWindowSize posts a window content size update to the JS
// windowSize() signal. It is safe to call from the UI thread and never blocks.
func (s *Session) DispatchWindowSize(width, height float32) bool {
	cb := s.windowCb.Load()
	if cb == 0 || s.closed.Load() {
		return false
	}
	data, err := json.Marshal(map[string]any{"width": float64(width), "height": float64(height)})
	if err != nil {
		return false
	}
	script := s.script
	if script == nil {
		return false
	}
	return script.PostCall("__mygo_dispatch", []any{int64(cb), string(data)}, s.reportError)
}

// DispatchEvent is called from the native UI thread when a node event fires.
// It looks up the registered callbackId and asynchronously posts the event to
// the JS event loop; it never blocks the UI thread. It returns false if the
// session is closed or no handler is registered.
func (s *Session) DispatchEvent(nodeID uint32, event string, payload any) bool {
	if s.closed.Load() {
		s.dropped.Add(1)
		return false
	}
	s.uiMu.Lock()
	var cbID uint32
	if m := s.uiEvents[nodeID]; m != nil {
		cbID = m[event]
	}
	s.uiMu.Unlock()
	if cbID == 0 {
		return false
	}
	if payload == nil {
		payload = map[string]any{"type": event, "target": nodeID}
	}
	data, err := json.Marshal(payload)
	if err != nil {
		s.reportError(&protocol.BridgeError{Op: "dispatchEvent", Handle: nodeID, Reason: "cannot marshal payload", Err: err})
		return false
	}
	script := s.script
	if script == nil {
		return false
	}
	ok := script.PostCall("__mygo_dispatch", []any{int64(cbID), string(data)}, s.reportError)
	if !ok {
		s.dropped.Add(1)
		return false
	}
	return true
}

// DispatchEventSync delivers an event synchronously on the JS event loop and
// waits for the callback and its promise/microtask jobs to finish before
// returning. JS signal effects and their batchCommit ops are therefore flushed
// into the UI Dispatcher queue before the native event callback returns, so
// discrete pointer/click state changes commit before the next frame lays out
// and their motion starts at t=0. UI application stays asynchronous through
// Dispatcher.Post (the sandbox op/reconciler path is unchanged). The call is
// bounded by the Session ExecTimeout, like DispatchEventResult. It returns
// true when a registered handler was invoked (callback exceptions are reported
// via reportError); false when the session is closed, no handler is
// registered, the payload cannot be marshalled, or the script/loop is closed.
func (s *Session) DispatchEventSync(nodeID uint32, event string, payload any) bool {
	if s.closed.Load() {
		s.dropped.Add(1)
		return false
	}
	s.uiMu.Lock()
	var cbID uint32
	if m := s.uiEvents[nodeID]; m != nil {
		cbID = m[event]
	}
	s.uiMu.Unlock()
	if cbID == 0 {
		return false
	}
	if payload == nil {
		payload = map[string]any{"type": event, "target": nodeID}
	}
	data, err := json.Marshal(payload)
	if err != nil {
		s.reportError(&protocol.BridgeError{Op: "dispatchEvent", Handle: nodeID, Reason: "cannot marshal payload", Err: err})
		return false
	}
	script := s.script
	if script == nil {
		return false
	}
	if _, err := script.Call(context.Background(), "__mygo_dispatch", int64(cbID), string(data)); err != nil {
		s.reportError(err)
		if errors.Is(err, protocol.ErrClosed) || s.closed.Load() {
			s.dropped.Add(1)
			return false
		}
	}
	return true
}

// DispatchCallbackSync delivers a callback id directly on the JS event loop,
// draining its microtasks and ops before returning. It is used by native-driven
// animated numeric values to update a reactive JS signal in-frame; UI ops still
// arrive through Dispatcher.Post and are applied by the caller's frame pipeline.
func (s *Session) DispatchCallbackSync(callbackID uint32, payload any) bool {
	if s.closed.Load() || callbackID == 0 {
		if s.closed.Load() {
			s.dropped.Add(1)
		}
		return false
	}
	if payload == nil {
		payload = map[string]any{"type": "animatednumber", "target": callbackID}
	}
	data, err := json.Marshal(payload)
	if err != nil {
		s.reportError(&protocol.BridgeError{Op: "dispatchCallback", Handle: callbackID, Reason: "cannot marshal payload", Err: err})
		return false
	}
	script := s.script
	if script == nil {
		return false
	}
	if _, err := script.Call(context.Background(), "__mygo_dispatch", int64(callbackID), string(data)); err != nil {
		s.reportError(err)
		if errors.Is(err, protocol.ErrClosed) || s.closed.Load() {
			s.dropped.Add(1)
			return false
		}
	}
	return true
}

// DispatchEventResult delivers an event synchronously and returns the JS
// callback's result (for keydown consumption: true means the key was taken).
// It is used only by native handlers that must decide immediately whether to
// process the event; other events use the non-blocking DispatchEvent. The
// caller runs on the UI thread while the JS event loop is separate, so the
// bounded Script.Call completes without waiting on UI work; errors are
// reported like async event errors.
func (s *Session) DispatchEventResult(nodeID uint32, event string, payload any) any {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil
	}
	s.uiMu.Lock()
	var cbID uint32
	if m := s.uiEvents[nodeID]; m != nil {
		cbID = m[event]
	}
	s.uiMu.Unlock()
	if cbID == 0 {
		return nil
	}
	if payload == nil {
		payload = map[string]any{"type": event, "target": nodeID}
	}
	data, err := json.Marshal(payload)
	if err != nil {
		s.reportError(&protocol.BridgeError{Op: "dispatchEvent", Handle: nodeID, Reason: "cannot marshal payload", Err: err})
		return nil
	}
	script := s.script
	if script == nil {
		return nil
	}
	res, err := script.Call(context.Background(), "__mygo_dispatch", int64(cbID), string(data))
	if err != nil {
		s.reportError(err)
		return nil
	}
	return res
}
