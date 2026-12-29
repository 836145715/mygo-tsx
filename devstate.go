package mygotsx

import (
	"context"

	"mygotsx/protocol"
	"mygotsx/reconciler"
)

// EnableDevState enables the optional coarse-grained development state
// snapshot/injection contract for Reload. With hooks zeroed, only the module's
// explicit JS dev state hook (defineDevState) is exported/restored. When
// ExportHost/ImportHost are provided, host-declared JSON state is exported
// before the swap and imported before the new Session mounts. This is not
// fine-grained HMR and does not preserve undisclosed module state.
func (ins *Instance) EnableDevState(hooks DevStateHooks) {
	ins.devStateMu.Lock()
	ins.devStateEnabled = true
	ins.devStateHooks = hooks
	ins.devStateMu.Unlock()
}

// DisableDevState turns off automatic dev state snapshot/injection for Reload.
func (ins *Instance) DisableDevState() {
	ins.devStateMu.Lock()
	ins.devStateEnabled = false
	ins.devStateHooks = DevStateHooks{}
	ins.devStateMu.Unlock()
}

func (ins *Instance) devStateConfig() (enabled bool, hooks DevStateHooks) {
	ins.devStateMu.Lock()
	defer ins.devStateMu.Unlock()
	return ins.devStateEnabled, ins.devStateHooks
}

func cloneHostState(state map[string]any) map[string]any {
	if state == nil {
		return nil
	}
	cp := make(map[string]any, len(state))
	for k, v := range state {
		cp[k] = v
	}
	return cp
}

func (ins *Instance) wrapStateError(err error) error {
	st := ins.ReloadStatus()
	return &protocol.ReloadError{Stage: protocol.ReloadStageState, Attempt: st.Attempts, Generation: st.Generation, Err: err}
}

// exportDevStateLocked captures explicit host and JS state from sess. The
// caller must hold the lifecycle lock. Missing module hooks are not errors.
func (ins *Instance) exportDevStateLocked(ctx context.Context, sess *reconciler.Session, hooks DevStateHooks) (DevStateSnapshot, error) {
	snap := DevStateSnapshot{Generation: ins.ReloadStatus().Generation}
	if sess != nil {
		js, ok, err := sess.ExportDevState(ctx)
		if err != nil {
			return snap, err
		}
		if ok && js != nil {
			snap.JS = js
		}
	}
	if hooks.ExportHost != nil {
		host, err := hooks.ExportHost()
		if err != nil {
			return snap, err
		}
		snap.Host = cloneHostState(host)
	}
	return snap, nil
}

// ExportDevState captures the explicit coarse-grained developer state
// snapshot from the active Session (host hooks plus the module's optional JS
// dev state hook). It is serialized with Reload/Close on the Instance.
func (ins *Instance) ExportDevState(ctx context.Context) (DevStateSnapshot, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ins.lifecycle.Lock(ctx); err != nil {
		return DevStateSnapshot{}, &protocol.TimeoutError{Stage: "state", Err: err}
	}
	defer ins.lifecycle.Unlock()
	if ins.closed.Load() {
		return DevStateSnapshot{}, protocol.ErrClosed
	}
	sess := ins.active.Load()
	if sess == nil {
		return DevStateSnapshot{}, ins.wrapStateError(&protocol.RuntimeError{Message: "instance has no active session", Phase: "state"})
	}
	_, hooks := ins.devStateConfig()
	snap, err := ins.exportDevStateLocked(ctx, sess, hooks)
	if err != nil {
		return DevStateSnapshot{}, ins.wrapStateError(err)
	}
	return snap, nil
}

// RestoreDevState injects an explicit state snapshot into the active Session:
// host ImportHost (if configured) runs first, then the module's explicit JS
// restore hook (defineDevState.restore) is invoked on the JS event loop.
func (ins *Instance) RestoreDevState(ctx context.Context, snap DevStateSnapshot) error {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ins.lifecycle.Lock(ctx); err != nil {
		return &protocol.TimeoutError{Stage: "state", Err: err}
	}
	defer ins.lifecycle.Unlock()
	if ins.closed.Load() {
		return protocol.ErrClosed
	}
	sess := ins.active.Load()
	if sess == nil {
		return ins.wrapStateError(&protocol.RuntimeError{Message: "instance has no active session", Phase: "state"})
	}
	_, hooks := ins.devStateConfig()
	if hooks.ImportHost != nil {
		if err := hooks.ImportHost(cloneHostState(snap.Host)); err != nil {
			return ins.wrapStateError(err)
		}
	}
	if snap.JS != nil {
		if _, err := sess.RestoreDevState(ctx, snap.JS); err != nil {
			return ins.wrapStateError(err)
		}
	}
	return nil
}
