package mygo

import (
	"sort"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// Post implements reconciler.Dispatcher. Before Render binds a MyGo Context
// the function is queued; afterwards it is posted via Context.Post (always
// asynchronous, never run inline).
func (a *Adapter) Post(fn func()) {
	if fn == nil {
		return
	}
	// Ops raised synchronously by a native animated-value callback are applied
	// inside the current frame's batch before layout, instead of waiting for
	// the next frame.
	a.framePostMu.Lock()
	if a.framePostInline {
		a.framePostQueue = append(a.framePostQueue, fn)
		a.framePostMu.Unlock()
		return
	}
	a.framePostMu.Unlock()
	a.dispMu.Lock()
	defer a.dispMu.Unlock()
	if a.ctx == nil {
		a.queue = append(a.queue, fn)
		return
	}
	a.ctx.Post(fn)
}

// bindContext captures the current MyGo Context and flushes queued posts in
// FIFO order (each via Context.Post, so Tester.Frame drains them).
func (a *Adapter) bindContext(ctx *ui.Context) {
	a.dispMu.Lock()
	a.ctx = ctx
	q := a.queue
	a.queue = nil
	a.dispMu.Unlock()
	a.bindWindowSize(ctx)
	for _, fn := range q {
		ctx.Post(fn)
	}
}

// SetOnWindowSize registers a UI-thread callback invoked with the window's
// content size (DIPs) once the MyGo Context is bound and whenever it resizes.
func (a *Adapter) SetOnWindowSize(fn func(w, h float32)) { a.onWindowSize = fn }

// WindowSize returns the latest window content size known to the adapter.
// It is safe to call from the JS goroutine.
func (a *Adapter) WindowSize() (w, h float32, ok bool) {
	a.sizeMu.Lock()
	defer a.sizeMu.Unlock()
	return a.winW, a.winH, a.winReady
}

// PushWindowSize reports the current size again (for example after a reload
// mounted a fresh Session that has not seen a resize yet).
func (a *Adapter) PushWindowSize() {
	a.sizeMu.Lock()
	w, h, ok := a.winW, a.winH, a.winReady
	a.sizeMu.Unlock()
	if ok && a.onWindowSize != nil {
		a.onWindowSize(w, h)
	}
}

func (a *Adapter) setWindowSize(w, h float32) {
	a.sizeMu.Lock()
	if a.winReady && a.winW == w && a.winH == h {
		a.sizeMu.Unlock()
		return
	}
	a.winW, a.winH, a.winReady = w, h, true
	a.sizeMu.Unlock()
	if a.onWindowSize != nil {
		a.onWindowSize(w, h)
	}
}

func (a *Adapter) bindWindowSize(ctx *ui.Context) {
	if ctx == nil || a.windowBound {
		return
	}
	a.windowBound = true
	size := ctx.Size()
	cur := size.Peek()
	a.setWindowSize(cur.Width, cur.Height)
	ui.Watch(size.Get, func(sz, _ ui.Size) {
		a.setWindowSize(sz.Width, sz.Height)
	})
}

// ShowError displays the native error degradation card. It is safe to call
// from any goroutine (the write is posted to the UI thread).
func (a *Adapter) ShowError(err error) {
	if err == nil {
		return
	}
	msg := err.Error()
	a.Post(func() {
		a.overlayMu.Lock()
		a.lastError = err
		info := a.reloadInfo
		a.overlayMu.Unlock()
		a.errorText.Set(msg)
		a.errorDetail.Set(formatErrorDetail(err, a.opts.DevMode, info))
	})
}

// ClearError clears the native error card and the last error recorded by the
// adapter. It is safe to call from any goroutine and posts to the UI thread.
func (a *Adapter) ClearError() {
	a.Post(func() {
		a.overlayMu.Lock()
		a.lastError = nil
		a.overlayMu.Unlock()
		a.errorText.Set("")
		a.errorDetail.Set("")
	})
}

// SetReloadInfo updates the reload history shown in the development error
// overlay (and when a card is already visible). It is safe to call from any
// goroutine.
func (a *Adapter) SetReloadInfo(info ReloadInfo) {
	a.overlayMu.Lock()
	a.reloadInfo = info
	a.overlayMu.Unlock()
	a.Post(func() { a.refreshErrorDetail() })
}

// refreshErrorDetail recomputes the error card detail from the last error and
// current reload history. Must run on the UI thread.
func (a *Adapter) refreshErrorDetail() {
	a.overlayMu.Lock()
	err := a.lastError
	info := a.reloadInfo
	a.overlayMu.Unlock()
	if err == nil {
		a.errorDetail.Set("")
		return
	}
	a.errorDetail.Set(formatErrorDetail(err, a.opts.DevMode, info))
}

// Render builds the adapter's root UI in the current MyGo view context and
// returns the wrapper element. The first call captures ui.Current() as the
// dispatcher UI context.
func (a *Adapter) Render() Element {
	ctx := ui.Current()
	a.bindContext(ctx)
	a.installBoundsHook()
	a.installAfterFrameHook()
	a.bindHostState(ctx)
	root := ui.Box()
	if a.opts.EnableHostActions {
		root = root.
			Style(s.Width(s.Fill), s.Height(s.Fill)).
			OnFileDrop(func(files []string) { a.dispatchFileDrop(files) })
	}
	return root.Children(func() {
		ui.Show(func() bool { return a.errorText.Get() != "" }, func() {
			a.buildErrorCard()
		})
		ui.Show(func() bool { return a.rootReady.Get() && a.errorText.Get() == "" }, func() {
			ui.DynamicOn(func() uint64 { return a.epoch.Get() }, func(epoch uint64) {
				rootID := a.rootID.Load()
				rec := a.nodes[rootID]
				if rec == nil || rec.Gen != a.gen.Load() {
					return
				}
				a.buildNode(rec)
			})
		})
	})
}

func (a *Adapter) removeRecord(id uint32) {
	rec := a.nodes[id]
	if rec == nil {
		return
	}
	for _, ch := range append([]uint32(nil), rec.children().Peek()...) {
		a.removeRecord(ch)
	}
	a.clearActiveDescendantsTarget(id)
	delete(a.nodes, id)
	a.disposeRecord(rec)
}

func (a *Adapter) disposeRecord(rec *NodeRecord) {
	if rec == nil || rec.disposed {
		return
	}
	rec.disposed = true
	if rec.canvas != nil {
		rec.canvas = nil
		rec.canvasWVal, rec.canvasHVal = 0, 0
		rec.canvasDrawnVer = 0
		a.canvasLive.Add(-1)
	}
	rec.canvasElem = ui.Element{}
	rec.shaderElem = ui.Element{}
	a.disposeDraw(rec)
	rec.element = ui.Element{}
	rec.overlayPanel = ui.Element{}
	rec.scrollState = nil
	a.clearScrollMetrics(rec.ID)
	if rec.shaderTracked {
		rec.shaderTracked = false
		a.shaderLive.Add(-1)
	}
	rec.shaderCompiled = nil
	rec.dragSignal = nil
	rec.liveOpacity = nil
	rec.livePose = nil
	if rec.numeric != nil {
		rec.numeric.stop()
		rec.numeric = nil
	}
	rec.oneTimeCode = nil
	rec.inputSel = nil
	rec.inputSetSel = nil
	rec.inputReplace = nil
	rec.inputSetLines = nil
	for i := len(rec.disposers) - 1; i >= 0; i-- {
		safeCall(rec.disposers[i])
	}
	rec.disposers = nil
	rec.events = nil
	rec.eventCleanups = nil
	rec.propWatchers = nil
	rec.propSignals = nil
}

// Cleanup implements reconciler.Applier: it runs on the UI thread and tears
// down the rendered root (triggering ui.OnCleanup on nodes) and clears all
// UI-side tables.
func (a *Adapter) Cleanup() {
	ids := make([]uint32, 0, len(a.nodes))
	for id := range a.nodes {
		ids = append(ids, id)
	}
	sort.Slice(ids, func(i, j int) bool { return ids[i] > ids[j] })
	for _, id := range ids {
		if rec := a.nodes[id]; rec != nil {
			a.disposeRecord(rec)
		}
	}
	a.rootReady.Set(false)
	a.overlayMu.Lock()
	a.lastError = nil
	a.overlayMu.Unlock()
	a.errorText.Set("")
	a.errorDetail.Set("")
	a.nodes = make(map[uint32]*NodeRecord)
	a.rawStyles = make(map[uint32]map[string]any)
	a.styles = make(map[uint32]s.Attr)
	a.styleCache = make(map[string]s.Attr)
	a.styleFlags = make(map[uint32]styleFlags)
	a.styleCacheFlag = make(map[string]styleFlags)
	a.styleLoops = make(map[uint32]*keyframeSpec)
	a.styleCacheLoops = make(map[string]*keyframeSpec)
	a.styleColorEffects = make(map[uint32]*colorEffectSpec)
	a.styleCacheColorEffects = make(map[string]*colorEffectSpec)
	a.pendingRelations = make(map[uint32][]pendingRelation)
	a.resetBounds()
	a.resetScrollMetrics()
	a.resetInputSelection()
	if a.animatedValuesLoop != nil {
		a.animatedValuesLoop.Stop()
	}
	a.animatedValues = make(map[uint32]*animatedNumberBinding)
}

func (a *Adapter) dispatchEvent(rec *NodeRecord, event string, payload map[string]any) {
	if rec == nil || rec.disposed || rec.Gen != a.gen.Load() {
		return
	}
	if _, ok := rec.events[event]; !ok {
		return
	}
	if a.onEventFrameSync != nil && eventFrameSyncEligible(rec.Type, event, payload) {
		a.onEventFrameSync(rec.ID, event, payload)
		return
	}
	if a.onEvent != nil {
		a.onEvent(rec.ID, event, payload)
	}
}

func (a *Adapter) dispatchEventResult(rec *NodeRecord, event string, payload map[string]any) any {
	if rec == nil || rec.disposed || rec.Gen != a.gen.Load() {
		return nil
	}
	if _, ok := rec.events[event]; !ok {
		return nil
	}
	if a.onEventResult != nil {
		return a.onEventResult(rec.ID, event, payload)
	}
	// Fallback for hosts that only wired the async event hook: preserve the
	// old observe-only behavior.
	a.dispatchEvent(rec, event, payload)
	return nil
}

func safeCall(fn func()) {
	defer func() { _ = recover() }()
	fn()
}
