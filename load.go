package mygotsx

import (
	"context"
	"fmt"

	"mygotsx/adapter/mygo"
	"mygotsx/protocol"
)

// Load validates static metadata (before any module code executes),
// compiles/links the module with the engine's virtual modules, creates a
// Session, mounts the root component and queues the initial UI batch.
//
// The returned Instance's Content()/Render() may be called afterwards on the
// UI thread; the queued batch is applied on the next UI frame.
func (e *Engine) Load(ctx context.Context, src ModuleSource, opts MountOptions) (*Instance, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return nil, &protocol.TimeoutError{Stage: "load", Err: err}
	}
	name, data, meta, err := (&Instance{engine: e}).readAndValidateSource(src)
	if err != nil {
		return nil, err
	}
	id := opts.ID
	if id == "" {
		id = fmt.Sprintf("instance-%d", e.nextID.Add(1))
	}
	hs := &hostSession{id: id}
	mods, virtuals, err := e.reg.BuildHostModules(hs)
	if err != nil {
		hs.runCleanups()
		return nil, &protocol.RuntimeError{Message: err.Error(), Phase: "module"}
	}
	mod, err := e.compiler.Compile(ctx, name, data, virtuals)
	if err != nil {
		hs.runCleanups()
		return nil, err
	}

	adapter := mygo.NewAdapter(mygo.Options{
		DevMode:           e.opts.DevMode,
		Widgets:           e.reg.Widgets(),
		Streams:           e.reg,
		TrustedShaders:    e.opts.TrustCustomShaders,
		EnableHostActions: e.opts.EnableHostActions,
	})
	inst := &Instance{engine: e, id: id, adapter: adapter, lifecycle: newCtxLock(), lastOpts: opts}
	inst.store = newInstanceStore(inst)
	inst.meta = meta
	inst.hmrEnabled = meta.Format == protocol.FormatHMR
	inst.reloadStatus = ReloadStatus{Generation: 1, LastSuccessGeneration: 1, LastOK: true}
	adapter.SetReloadInfo(inst.adapterReloadInfo())
	inst.cleanups = append(inst.cleanups, hs.runCleanups)

	storeBinding := newSessionStoreBinding(inst.store, false, 1)
	sess, err := inst.newSession(ctx, mod, mods, hs, opts, nil, nil, storeBinding)
	if err != nil {
		inst.runCleanupsLocked()
		return nil, err
	}
	adapter.BeginSession(sess)
	inst.session = sess
	inst.active.Store(sess)
	adapter.SetOnEvent(func(nodeID uint32, event string, payload map[string]any) {
		if cur := inst.active.Load(); cur != nil {
			cur.DispatchEvent(nodeID, event, payload)
		}
	})
	adapter.SetOnEventFrameSync(func(nodeID uint32, event string, payload map[string]any) {
		if cur := inst.active.Load(); cur != nil {
			cur.DispatchEventSync(nodeID, event, payload)
		}
	})
	adapter.SetOnEventResult(func(nodeID uint32, event string, payload map[string]any) any {
		if cur := inst.active.Load(); cur != nil {
			return cur.DispatchEventResult(nodeID, event, payload)
		}
		return nil
	})
	adapter.SetOnWindowSize(func(w, h float32) {
		if cur := inst.active.Load(); cur != nil {
			cur.DispatchWindowSize(w, h)
		}
	})
	adapter.SetOnWindowState(func(state protocol.HostWindowState) {
		if cur := inst.active.Load(); cur != nil {
			cur.DispatchWindowState(state)
		}
	})
	adapter.SetOnAfterFrame(func() {
		if cur := inst.active.Load(); cur != nil {
			cur.DispatchAfterFrame()
		}
	})
	adapter.SetOnAnimatedNumberFrameSync(func(callbackID uint32, payload map[string]any) bool {
		if cur := inst.active.Load(); cur != nil {
			return cur.DispatchCallbackSync(callbackID, payload)
		}
		return false
	})
	adapter.SetOnReload(func() {
		go func() {
			src, ok := inst.lastSource()
			if !ok {
				return
			}
			_ = inst.Reload(context.Background(), src)
		}()
	})

	rootID, err := sess.Mount(ctx)
	if err != nil {
		_ = sess.Close()
		inst.active.Store(nil)
		inst.runCleanupsLocked()
		return nil, err
	}
	storeBinding.Commit()
	adapter.SetRoot(rootID)
	inst.storeLastSource(mod.Hash(), src, data)
	// The fresh Session mounted before Render binds a size; replay the
	// current content size once its windowSize() subscriber exists.
	adapter.PushWindowSize()
	adapter.PushWindowState()
	return inst, nil
}
