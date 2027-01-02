package reconciler

import (
	"context"

	"mygotsx/protocol"
)

// Close invalidates all handles immediately, terminates the JS event loop and
// asynchronously posts UI cleanup (Applier.Cleanup) to the UI thread. It is
// idempotent. Calling Close from a JS callback (on the event-loop goroutine)
// is rejected with a *protocol.BridgeError instead of deadlocking.
func (s *Session) Close() error {
	if s.script != nil && s.script.InLoop() {
		return &protocol.BridgeError{Op: "close", Reason: "Close must not be called from a JS callback"}
	}
	if !s.closed.CompareAndSwap(false, true) {
		// Still report a re-entrant call if any.
		if s.script != nil && s.script.InLoop() {
			return &protocol.BridgeError{Op: "close", Reason: "Close must not be called from a JS callback"}
		}
		return nil
	}
	// Cancel native file-drop subscriptions and pending after-frame callbacks
	// before stopping JS/UI.
	s.closeFileDrops()
	s.clearAfterFrames()
	// Invalidate logical handles immediately, before stopping JS/UI.
	s.handleMu.Lock()
	s.nodeIDs = make(map[uint32]bool)
	s.styleIDs = make(map[uint32]bool)
	s.callbacks = make(map[uint32]callbackRef)
	s.parentOf = make(map[uint32]uint32)
	s.children = make(map[uint32]map[uint32]bool)
	s.pending = nil
	s.handleMu.Unlock()

	var closeErr error
	if s.script != nil {
		closeErr = s.script.Close()
	}
	doneCh := s.doneCh
	if s.dispatch != nil {
		s.dispatch.Post(func() {
			if s.applier != nil {
				func() {
					defer func() { _ = recover() }()
					s.applier.Cleanup()
				}()
			}
			s.uiMu.Lock()
			s.uiEvents = make(map[uint32]map[string]uint32)
			s.uiChildren = make(map[uint32]map[uint32]bool)
			s.uiMu.Unlock()
			s.closeOnce.Do(func() { close(doneCh) })
		})
	} else {
		s.uiMu.Lock()
		s.uiEvents = make(map[uint32]map[string]uint32)
		s.uiChildren = make(map[uint32]map[uint32]bool)
		s.uiMu.Unlock()
		s.closeOnce.Do(func() { close(doneCh) })
	}
	return closeErr
}

// Done returns a channel closed once the UI-thread cleanup posted by Close
// has run. It is only closed after Close is called and the UI dispatcher
// drains its queue (Tester.Frame in headless tests).
func (s *Session) Done() <-chan struct{} { return s.doneCh }

// Wait waits for UI cleanup completion or ctx cancellation.
func (s *Session) Wait(ctx context.Context) error {
	select {
	case <-s.doneCh:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}
