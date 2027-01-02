package reconciler

import (
	"context"
	"errors"

	"mygotsx/protocol"
)

// frameCallbackID validates the common subscribe/unsubscribe callback id
// argument shape.
func frameCallbackID(op string, args []any) (uint32, error) {
	if len(args) == 0 {
		return 0, &protocol.BridgeError{Op: op, Reason: "missing callback id"}
	}
	cb, err := argUint32(args, 0)
	if err != nil || cb == 0 {
		return 0, &protocol.BridgeError{Op: op, Reason: "invalid callback id"}
	}
	return cb, nil
}

func (s *Session) hostSubscribeAfterFrame(args []any) (any, error) {
	cb, err := frameCallbackID("subscribeAfterFrame", args)
	if err != nil {
		return nil, err
	}
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	s.afterFrameMu.Lock()
	if s.afterFrameSet == nil {
		s.afterFrameSet = make(map[uint32]bool)
	}
	if s.afterFrameSet[cb] {
		s.afterFrameMu.Unlock()
		return nil, nil
	}
	s.afterFrameSet[cb] = true
	s.afterFramePending = append(s.afterFramePending, cb)
	needFrame := len(s.afterFramePending) == 1
	s.afterFrameMu.Unlock()
	if needFrame && s.opts.FrameHost != nil {
		s.opts.FrameHost.RequestAfterFrame()
	}
	return nil, nil
}

func (s *Session) hostUnsubscribeAfterFrame(args []any) (any, error) {
	cb, err := frameCallbackID("unsubscribeAfterFrame", args)
	if err != nil {
		return nil, err
	}
	s.afterFrameMu.Lock()
	s.removeAfterFrameLocked(cb)
	s.afterFrameMu.Unlock()
	return nil, nil
}

func (s *Session) removeAfterFrameLocked(cb uint32) {
	if !s.afterFrameSet[cb] {
		return
	}
	delete(s.afterFrameSet, cb)
	for i, id := range s.afterFramePending {
		if id == cb {
			s.afterFramePending = append(s.afterFramePending[:i], s.afterFramePending[i+1:]...)
			break
		}
	}
	if len(s.afterFramePending) == 0 {
		s.afterFramePending = nil
	}
}

// PendingAfterFrames returns the number of one-shot afterNextFrame callbacks
// waiting for the next presented frame (0 after Close).
func (s *Session) PendingAfterFrames() int {
	s.afterFrameMu.Lock()
	defer s.afterFrameMu.Unlock()
	return len(s.afterFramePending)
}

// clearAfterFrames drops every pending afterNextFrame subscription. Called by
// Close before terminating the JS event loop.
func (s *Session) clearAfterFrames() {
	s.afterFrameMu.Lock()
	s.afterFramePending = nil
	s.afterFrameSet = nil
	s.afterFrameMu.Unlock()
}

// DispatchAfterFrame delivers queued one-shot afterNextFrame callbacks after a
// presented frame. It must run on the UI thread. The pending queue is
// snapshotted and cleared before dispatching so callbacks registered from a
// callback run after the following frame, and multiple callbacks fire once in
// registration order. Each callback is delivered synchronously on the JS event
// loop like DispatchEventSync (draining microtasks/promise jobs and queueing UI
// ops on Dispatcher.Post before the next frame's motion tick/layout), bounded
// by ExecTimeout. Callback errors are reported and do not stop later callbacks.
// It returns true when a callback was invoked.
func (s *Session) DispatchAfterFrame() bool {
	if s.closed.Load() {
		return false
	}
	s.afterFrameMu.Lock()
	if len(s.afterFramePending) == 0 {
		s.afterFrameMu.Unlock()
		return false
	}
	pending := s.afterFramePending
	s.afterFramePending = nil
	s.afterFrameSet = make(map[uint32]bool)
	s.afterFrameMu.Unlock()
	script := s.script
	if script == nil {
		return false
	}
	invoked := false
	for _, cb := range pending {
		if s.closed.Load() {
			break
		}
		invoked = true
		if _, err := script.Call(context.Background(), "__mygo_dispatch", int64(cb), "{}"); err != nil {
			s.reportError(err)
			if errors.Is(err, protocol.ErrClosed) || s.closed.Load() {
				s.dropped.Add(1)
				break
			}
		}
	}
	return invoked
}
