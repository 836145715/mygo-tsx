package mygo

import "github.com/egoist/mygo/ui"

// AfterFrame one-shot callback support. The adapter registers one permanent
// native ui.AfterFrame hook (like bounds.go) that notifies the active Session
// after each presented frame. The hook itself asks for no frames; a JS
// subscribeAfterFrame call requests one repaint through RequestAfterFrame so
// the callback fires after the next frame lays out and presents.

func (a *Adapter) installAfterFrameHook() {
	if a.afterFrameHook {
		return
	}
	a.afterFrameHook = true
	ui.AfterFrame(func() {
		if a.onAfterFrame != nil {
			a.onAfterFrame()
		}
	})
}

// SetOnAfterFrame wires the per-frame hook used by Session.DispatchAfterFrame.
// It is called on the UI thread after each presented frame.
func (a *Adapter) SetOnAfterFrame(fn func()) {
	a.onAfterFrame = fn
}

// RequestAfterFrame implements reconciler.FrameHost: it requests one frame on
// the UI thread by repainting the mounted root so pending one-shot
// afterNextFrame callbacks run after the next presented frame. Safe to call
// from the JS goroutine; never blocks.
func (a *Adapter) RequestAfterFrame() {
	a.Post(func() {
		id := a.rootID.Load()
		if rec := a.nodes[id]; rec != nil && rec.Gen == a.gen.Load() && !rec.disposed && rec.element.Valid() {
			rec.element.Repaint()
		}
	})
}
