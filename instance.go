package mygotsx

import (
	"context"
	"crypto/ed25519"

	"mygotsx/adapter/mygo"
	"mygotsx/protocol"
	"mygotsx/reconciler"
	"mygotsx/runtime"
)

func (h *hostSession) ID() string { return h.id }

func (h *hostSession) OnCleanup(fn func()) {
	if fn == nil {
		return
	}
	h.mu.Lock()
	h.fns = append(h.fns, fn)
	h.mu.Unlock()
}

func (h *hostSession) runCleanups() {
	h.mu.Lock()
	fns := h.fns
	h.fns = nil
	h.mu.Unlock()
	for i := len(fns) - 1; i >= 0; i-- {
		func() {
			defer func() { _ = recover() }()
			fns[i]()
		}()
	}
}

func (ins *Instance) runCleanupsLocked() {
	fns := ins.cleanups
	ins.cleanups = nil
	for i := len(fns) - 1; i >= 0; i-- {
		func() {
			defer func() { _ = recover() }()
			fns[i]()
		}()
	}
}

func (ins *Instance) newSession(ctx context.Context, mod *runtime.Module, mods []runtime.HostModule, hs *hostSession, opts MountOptions, dispatcher reconciler.Dispatcher, onError func(error), storeHost reconciler.StoreHost) (*reconciler.Session, error) {
	if dispatcher == nil {
		dispatcher = ins.adapter
	}
	if onError == nil {
		onError = ins.recordError
	}
	memLimit := ins.engine.opts.MaxMemoryBytes
	if memLimit < 0 {
		memLimit = 0
	}
	var hostActions reconciler.HostActions
	if ins.engine.opts.EnableHostActions {
		hostActions = ins.adapter
	}
	sess, err := reconciler.NewSession(ctx, reconciler.Options{
		Compiler:           ins.engine.compiler,
		Module:             mod,
		Dispatcher:         dispatcher,
		Applier:            ins.adapter,
		MemoryLimit:        memLimit,
		ExecTimeout:        ins.engine.opts.ExecTimeout,
		DisableDynamicCode: ins.engine.opts.DisableEval,
		MaxDynamicSource:   ins.engine.opts.MaxDynamicSource,
		Modules:            mods,
		InitialProps:       opts.Props,
		DevMode:            ins.engine.opts.DevMode,
		WindowSize: func() (float64, float64, bool) {
			w, h, ok := ins.adapter.WindowSize()
			return float64(w), float64(h), ok
		},
		OnError:         onError,
		StoreHost:       storeHost,
		NodeActions:     ins.adapter,
		HostActions:     hostActions,
		FrameHost:       ins.adapter,
		AnimatedNumbers: ins.adapter,
	})
	if err != nil {
		return nil, err
	}
	return sess, nil
}

func (ins *Instance) storeLastSource(hash string, src ModuleSource, data []byte) {
	cp := ModuleSource{Name: src.Name, File: src.File, Meta: src.Meta}
	if len(data) > 0 {
		cp.Source = ins.engine.sharedSource(hash, data)
	}
	if len(src.Archive) > 0 {
		cp.Archive = append([]byte(nil), src.Archive...)
		cp.TrustedKeys = append([]ed25519.PublicKey(nil), src.TrustedKeys...)
	}
	ins.lastSrc = cp
	ins.hasLastSrc = true
}

func (ins *Instance) lastSource() (ModuleSource, bool) {
	if !ins.hasLastSrc {
		return ModuleSource{}, false
	}
	cp := ins.lastSrc
	if len(cp.Source) > 0 {
		cp.Source = append([]byte(nil), cp.Source...)
	}
	if len(cp.Archive) > 0 {
		cp.Archive = append([]byte(nil), cp.Archive...)
		cp.TrustedKeys = append([]ed25519.PublicKey(nil), cp.TrustedKeys...)
	}
	return cp, true
}

func (ins *Instance) recordError(err error) {
	if err == nil || ins.closed.Load() {
		return
	}
	ins.errMu.Lock()
	if ins.err == nil {
		ins.err = err
	}
	ins.errMu.Unlock()
	ins.adapter.ShowError(err)
	ins.recordDevToolsEvent(DevToolsHistoryEvent{
		Kind:       "error",
		Generation: ins.ReloadStatus().Generation,
		OK:         false,
		Code:       protocol.CodeOf(err),
		Message:    err.Error(),
		Location:   errorSourceLocation(err),
	})
}

// ID returns the instance identifier.
func (ins *Instance) ID() string { return ins.id }

// Content returns a MyGo *ui.Content suitable for WindowOptions.Content.
// Call it on the UI thread (or pass it to a window before running).
func (ins *Instance) Content() *Content {
	return mygo.View(func() { ins.Render() })
}

// Render builds the instance's UI in the current MyGo view construction
// context (ui.Current() must be valid) and returns the root wrapper element.
// Batches queued before Render are dispatched through the captured Context
// and applied on the next UI frame (Tester.Frame in headless tests).
func (ins *Instance) Render() Element {
	if ins.adapter == nil {
		return Element{}
	}
	return ins.adapter.Render()
}

// Err returns the most recent structured error recorded for this instance.
func (ins *Instance) Err() error {
	ins.errMu.Lock()
	err := ins.err
	ins.errMu.Unlock()
	if err != nil {
		return err
	}
	if sess := ins.active.Load(); sess != nil {
		return sess.Err()
	}
	return nil
}

// Close invalidates handles immediately, terminates the JS event loop and
// posts UI cleanup asynchronously to the UI thread (call Tester.Frame to
// drain in headless tests, or use Done()). Calling Close from a JS callback
// is rejected with a structured BridgeError without deadlocking or closing
// the instance.
func (ins *Instance) Close() error {
	ins.lifecycle.LockBackground()
	defer ins.lifecycle.Unlock()
	if ins.closed.Load() {
		return nil
	}
	if ins.session == nil {
		ins.closed.Store(true)
		ins.runCleanupsLocked()
		return nil
	}
	if err := ins.session.Close(); err != nil {
		return err
	}
	ins.closed.Store(true)
	ins.active.Store(nil)
	ins.runCleanupsLocked()
	if ins.store != nil {
		ins.store.Close()
	}
	return nil
}

// Done returns a channel closed when the UI-thread cleanup posted by Close
// has completed (after the UI dispatcher drains).
func (ins *Instance) Done() <-chan struct{} {
	if ins.session == nil {
		ch := make(chan struct{})
		close(ch)
		return ch
	}
	return ins.session.Done()
}

// Wait waits for Close's UI cleanup using ctx.
func (ins *Instance) Wait(ctx context.Context) error {
	if ins.session == nil {
		return nil
	}
	return ins.session.Wait(ctx)
}
