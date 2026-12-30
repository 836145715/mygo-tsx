package mygo

import (
	"context"
	"fmt"

	mygoroot "github.com/egoist/mygo"
	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

// SetOnWindowState registers a callback receiving window state snapshots
// (preferences, active, zoom, vibrancy, hidden) after the UI context is bound
// and whenever they change. The callback may be called from the UI thread and
// must be safe for concurrent use.
func (a *Adapter) SetOnWindowState(fn func(protocol.HostWindowState)) {
	a.hostMu.Lock()
	a.onWindowState = fn
	a.hostMu.Unlock()
}

// PushWindowState reports the current window snapshot again (for example after
// a Reload mounted a fresh Session that has not seen a state update yet).
func (a *Adapter) PushWindowState() {
	a.hostMu.Lock()
	ready := a.hostStateReady
	state := a.hostState
	cb := a.onWindowState
	a.hostMu.Unlock()
	if ready && cb != nil {
		cb(state)
	}
}

// WindowState implements reconciler.HostActions: returns the cached window
// snapshot. Safe from the JS goroutine.
func (a *Adapter) WindowState() (protocol.HostWindowState, bool) {
	a.hostMu.Lock()
	defer a.hostMu.Unlock()
	return a.hostState, a.hostStateReady
}

func hostPointerString(p ui.PointerAccuracy) string {
	switch p {
	case ui.PointerCoarse:
		return "coarse"
	case ui.PointerNone:
		return "none"
	default:
		return "fine"
	}
}

func hostPreferencesFromUI(p ui.Preferences) protocol.HostWindowPreferences {
	accent := ""
	if p.Accent.IsSet() {
		if p.Accent.A == 255 {
			accent = fmt.Sprintf("#%02x%02x%02x", p.Accent.R, p.Accent.G, p.Accent.B)
		} else {
			accent = fmt.Sprintf("#%02x%02x%02x%02x", p.Accent.R, p.Accent.G, p.Accent.B, p.Accent.A)
		}
	}
	return protocol.HostWindowPreferences{
		ReduceMotion:         p.ReduceMotion,
		ReduceTransparency:   p.ReduceTransparency,
		HighContrast:         p.HighContrast,
		AlwaysShowScrollbars: p.AlwaysShowScrollbars,
		Accent:               accent,
		TextScale:            float64(p.TextScale),
		Pointer:              hostPointerString(p.Pointer),
		AnyPointer:           hostPointerString(p.AnyPointer),
		NoHover:              p.NoHover,
		NoAnyHover:           p.NoAnyHover,
	}
}

// bindHostState starts watching native window state in the view context.
// Must run on the UI thread during Render (view construction).
func (a *Adapter) bindHostState(ctx *ui.Context) {
	if ctx == nil || a.hostBound {
		return
	}
	a.hostBound = true
	a.refreshHostState(ctx, true)
	ui.Watch(func() ui.Preferences { return ctx.Preferences() }, func(_, _ ui.Preferences) {
		a.refreshHostState(ctx, false)
	})
	ui.Watch(func() bool { return ctx.WindowActive().Get() }, func(_, _ bool) {
		a.refreshHostState(ctx, false)
	})
	ui.Watch(func() bool { return ctx.Vibrancy().Get() }, func(_, _ bool) {
		a.refreshHostState(ctx, false)
	})
	ui.Watch(func() float32 { return ctx.Zoom() }, func(_, _ float32) {
		a.refreshHostState(ctx, false)
	})
	ui.Watch(func() bool { return ctx.WindowHidden().Get() }, func(_, _ bool) {
		a.refreshHostState(ctx, false)
	})
}

// refreshHostState snapshots native window state and notifies the session
// bridge when it changed. Must run on the UI thread.
func (a *Adapter) refreshHostState(ctx *ui.Context, force bool) {
	if ctx == nil {
		return
	}
	state := protocol.HostWindowState{
		Ready:       true,
		Preferences: hostPreferencesFromUI(ctx.Preferences()),
		Active:      ctx.WindowActive().Get(),
		Zoom:        float64(ctx.Zoom()),
		Vibrancy:    ctx.Vibrancy().Get(),
		Hidden:      ctx.WindowHidden().Get(),
	}
	a.hostMu.Lock()
	if !force && a.hostStateReady && a.hostState == state {
		a.hostMu.Unlock()
		return
	}
	a.hostState = state
	a.hostStateReady = true
	cb := a.onWindowState
	a.hostMu.Unlock()
	if cb != nil {
		cb(state)
	}
}

func (a *Adapter) uiContext() *ui.Context {
	a.dispMu.Lock()
	defer a.dispMu.Unlock()
	return a.ctx
}

// runUI posts fn to the UI thread and waits for it or ctx cancellation.
func (a *Adapter) runUI(ctx context.Context, fn func(*ui.Context)) error {
	if ctx == nil {
		ctx = context.Background()
	}
	uiCtx := a.uiContext()
	if uiCtx == nil {
		return protocol.ErrHostWindowNotReady
	}
	done := make(chan error, 1)
	a.Post(func() {
		if err := ctx.Err(); err != nil {
			done <- err
			return
		}
		var err error
		func() {
			defer func() {
				if rec := recover(); rec != nil {
					err = fmt.Errorf("host action failed: %v", rec)
				}
			}()
			fn(uiCtx)
		}()
		done <- err
	})
	select {
	case err := <-done:
		return err
	case <-ctx.Done():
		return ctx.Err()
	}
}

// ClipboardWriteText implements reconciler.HostActions via the window's
// clipboard (in-memory Tester clipboard in headless tests).
func (a *Adapter) ClipboardWriteText(ctx context.Context, text string) error {
	if !a.opts.EnableHostActions {
		return protocol.ErrHostActionsDisabled
	}
	if ctx == nil {
		ctx = context.Background()
	}
	uiCtx := a.uiContext()
	if uiCtx == nil {
		return protocol.ErrHostWindowNotReady
	}
	done := make(chan error, 1)
	a.Post(func() {
		if err := ctx.Err(); err != nil {
			done <- err
			return
		}
		uiCtx.WriteClipboardThen(text, func(err error) { done <- err })
	})
	select {
	case err := <-done:
		return err
	case <-ctx.Done():
		return ctx.Err()
	}
}

// ClipboardReadText implements reconciler.HostActions.
func (a *Adapter) ClipboardReadText(ctx context.Context) (string, error) {
	if !a.opts.EnableHostActions {
		return "", protocol.ErrHostActionsDisabled
	}
	var text string
	err := a.runUI(ctx, func(uiCtx *ui.Context) {
		text = uiCtx.Clipboard().Text()
	})
	return text, err
}

// OpenURL implements reconciler.HostActions via the window's URL opener
// (Tester records opened URLs and supports FailOpenURL without OS side
// effects).
func (a *Adapter) OpenURL(ctx context.Context, rawURL string) error {
	if !a.opts.EnableHostActions {
		return protocol.ErrHostActionsDisabled
	}
	if ctx == nil {
		ctx = context.Background()
	}
	uiCtx := a.uiContext()
	if uiCtx == nil {
		return protocol.ErrHostWindowNotReady
	}
	done := make(chan error, 1)
	a.Post(func() {
		if err := ctx.Err(); err != nil {
			done <- err
			return
		}
		uiCtx.OpenURLThen(rawURL, func(err error) { done <- err })
	})
	select {
	case err := <-done:
		return err
	case <-ctx.Done():
		return ctx.Err()
	}
}

// PickFiles implements reconciler.HostActions. A host/test PickFiles override
// is used when set; otherwise MyGo's native Dialog.Open is invoked. Never call
// the default in headless tests (no real dialog should open).
func (a *Adapter) PickFiles(ctx context.Context, opts protocol.HostFilePickOptions) ([]string, error) {
	if !a.opts.EnableHostActions {
		return nil, protocol.ErrHostActionsDisabled
	}
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if a.opts.PickFiles != nil {
		paths, err := a.opts.PickFiles(ctx, opts)
		if err != nil {
			return nil, err
		}
		if paths == nil {
			paths = []string{}
		}
		return paths, nil
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	dialogOpts := mygoroot.OpenDialogOptions{
		Title:                      opts.Title,
		DefaultPath:                opts.DefaultPath,
		ButtonLabel:                opts.ButtonLabel,
		Message:                    opts.Message,
		Directory:                  opts.Directory,
		Multiple:                   opts.Multiple,
		ShowHiddenFiles:            opts.ShowHiddenFiles,
		CreateDirectories:          opts.CreateDirectories,
		TreatPackagesAsDirectories: opts.TreatPackagesAsDirectories,
	}
	if len(opts.Filters) > 0 {
		dialogOpts.Filters = make([]mygoroot.FileFilter, len(opts.Filters))
		for i, f := range opts.Filters {
			dialogOpts.Filters[i] = mygoroot.FileFilter{
				Name:       f.Name,
				Extensions: append([]string(nil), f.Extensions...),
				MIMETypes:  append([]string(nil), f.MIMETypes...),
			}
		}
	}
	paths, err := mygoroot.Dialog.Open(dialogOpts)
	if err != nil {
		return nil, err
	}
	if paths == nil {
		paths = []string{}
	}
	return paths, nil
}

// SetWindowZoom implements reconciler.HostActions on the UI thread.
func (a *Adapter) SetWindowZoom(ctx context.Context, zoom float64) (float64, error) {
	if !a.opts.EnableHostActions {
		return 0, protocol.ErrHostActionsDisabled
	}
	var applied float64
	err := a.runUI(ctx, func(uiCtx *ui.Context) {
		uiCtx.SetZoom(float32(zoom))
		applied = float64(uiCtx.Zoom())
		a.refreshHostState(uiCtx, true)
	})
	return applied, err
}

// SubscribeFileDrop implements reconciler.HostActions. The adapter's root
// element accepts OS file drops when host actions are enabled.
func (a *Adapter) SubscribeFileDrop(fn func(paths []string)) (cancel func(), err error) {
	if !a.opts.EnableHostActions {
		return nil, protocol.ErrHostActionsDisabled
	}
	if fn == nil {
		return func() {}, nil
	}
	a.fileDropMu.Lock()
	if a.fileDropSubs == nil {
		a.fileDropSubs = make(map[uint64]func([]string))
	}
	a.fileDropNext++
	id := a.fileDropNext
	a.fileDropSubs[id] = fn
	a.fileDropMu.Unlock()
	var once bool
	return func() {
		a.fileDropMu.Lock()
		if !once {
			once = true
			delete(a.fileDropSubs, id)
		}
		a.fileDropMu.Unlock()
	}, nil
}

func (a *Adapter) dispatchFileDrop(paths []string) {
	if len(paths) == 0 {
		return
	}
	copied := append([]string(nil), paths...)
	a.fileDropMu.Lock()
	subs := make([]func([]string), 0, len(a.fileDropSubs))
	for _, fn := range a.fileDropSubs {
		subs = append(subs, fn)
	}
	a.fileDropMu.Unlock()
	for _, fn := range subs {
		safeCall(func() { fn(copied) })
	}
}
