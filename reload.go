package mygotsx

import (
	"context"
	"errors"

	"mygotsx/adapter/mygo"
	"mygotsx/archive"
	"mygotsx/protocol"
	"mygotsx/reconciler"
)

// ReloadStatus returns a point-in-time snapshot of the instance's reload
// history.
func (ins *Instance) ReloadStatus() ReloadStatus {
	ins.reloadMu.Lock()
	defer ins.reloadMu.Unlock()
	return ins.reloadStatus
}

func (ins *Instance) adapterReloadInfo() mygo.ReloadInfo {
	st := ins.ReloadStatus()
	return mygo.ReloadInfo{
		Generation:            st.Generation,
		Attempts:              st.Attempts,
		Successes:             st.Successes,
		Failures:              st.Failures,
		Rollbacks:             st.Rollbacks,
		LastSuccessAttempt:    st.LastSuccessAttempt,
		LastSuccessGeneration: st.LastSuccessGeneration,
		LastFailureAttempt:    st.LastFailureAttempt,
		LastFailureStage:      st.LastFailureStage,
	}
}

func (ins *Instance) syncReloadInfo() {
	ins.adapter.SetReloadInfo(ins.adapterReloadInfo())
}

func (ins *Instance) nextReloadAttempt() uint64 {
	ins.reloadMu.Lock()
	defer ins.reloadMu.Unlock()
	ins.reloadStatus.Attempts++
	ins.reloadStatus.LastOK = false
	return ins.reloadStatus.Attempts
}

func (ins *Instance) finishReloadAttempt(attempt uint64, stage string, err error, rolledBack bool) {
	ins.reloadMu.Lock()
	st := &ins.reloadStatus
	if err == nil {
		st.Successes++
		st.Generation++
		st.LastSuccessAttempt = attempt
		st.LastSuccessGeneration = st.Generation
		st.LastOK = true
	} else {
		st.Failures++
		if rolledBack {
			st.Rollbacks++
		}
		st.LastFailureAttempt = attempt
		st.LastFailureStage = stage
		st.LastOK = false
	}
	gen := st.Generation
	ins.reloadMu.Unlock()
	ins.syncReloadInfo()
	ev := DevToolsHistoryEvent{
		Kind:       "reload",
		Generation: gen,
		Stage:      stage,
		OK:         err == nil,
	}
	if err != nil {
		ev.Code = protocol.CodeOf(err)
		ev.Message = err.Error()
		ev.Location = errorSourceLocation(err)
	}
	ins.recordDevToolsEvent(ev)
}

func reloadSourceStage(err error) string {
	var ae *archive.Error
	if errors.As(err, &ae) {
		return protocol.ReloadStageArchive
	}
	var pe *protocol.ProtocolError
	if errors.As(err, &pe) {
		return protocol.ReloadStageMeta
	}
	return protocol.ReloadStageSource
}

func cancelReloadError(ctx context.Context, inner error) error {
	if ctx == nil {
		return &protocol.TimeoutError{Stage: "reload", Err: context.Canceled}
	}
	if inner != nil {
		var te *protocol.TimeoutError
		if errors.As(inner, &te) {
			return inner
		}
	}
	return &protocol.TimeoutError{Stage: "reload", Err: ctx.Err()}
}

// Reload replaces the running Session and root view with a fresh Session
// built from src. The default state strategy is a full rebuild: JS state,
// handles and native nodes of the old Session are discarded and the new
// module starts from its initial state.
//
// Contract (v0.4):
//   - Serialization: Reload is serialized with Close and other Reload calls on
//     the Instance. Waiting for the lifecycle lock honors ctx; a canceled ctx
//     returns a *protocol.ReloadError wrapping *protocol.TimeoutError with
//     stage "cancel" without touching the old Session.
//   - Pre-check failures: source/archive/meta/module-build/compile failures
//     happen before the swap begins and leave the old Session, its handles and
//     the current UI untouched. The returned error is a *protocol.ReloadError
//     with the failing stage and the underlying structured error unwrapped.
//   - Staged swap and rollback: a new Session is created and mounted against a
//     staging dispatcher that buffers its UI callbacks while the old Session
//     stays live. A failure during new Session creation, state restore or Mount
//     discards the staged Session and returns a ReloadError with stage
//     "session"/"mount"/"state" (rollback counted); the old Session and UI
//     remain active and interactive. Only after the staged Session mounted
//     successfully is the old Session closed; its UI cleanup is queued before
//     the staged Session's initial batch so old Handle IDs can never address
//     new nodes and old cleanup always runs before new UI work.
//   - Runtime failures after the swap: once the swap commits, JS runtime errors
//     in callbacks enter the recoverable error state (native error card; the
//     last successful source stays available for the "重新加载" button and a
//     later Reload). The returned error is wrapped with stage "swap" only
//     when closing the old Session itself fails; a new Reload can recover.
//   - Optional development state: when EnableDevState is configured, explicit
//     host and JS state snapshots (DevStateHooks + defineDevState) are
//     exported before the swap and injected before the new Session mounts.
//     Failure in that stage returns ReloadError stage "state" and rolls back
//     the staged Session (best-effort host ImportHost restore) so the old
//     Session and UI stay active.
//   - Must not be called from a JS callback (returns a *protocol.BridgeError
//     wrapped in a ReloadError with stage "precheck").
func (ins *Instance) Reload(ctx context.Context, src ModuleSource) error {
	if ctx == nil {
		ctx = context.Background()
	}
	if ins.closed.Load() {
		return protocol.ErrClosed
	}
	attempt := ins.nextReloadAttempt()
	if err := ins.lifecycle.Lock(ctx); err != nil {
		timeout := &protocol.TimeoutError{Stage: "reload", Err: err}
		gen := ins.ReloadStatus().Generation
		ins.finishReloadAttempt(attempt, protocol.ReloadStageCancel, timeout, false)
		return &protocol.ReloadError{Stage: protocol.ReloadStageCancel, Attempt: attempt, Generation: gen, Err: timeout}
	}
	defer ins.lifecycle.Unlock()
	if ins.closed.Load() {
		ins.finishReloadAttempt(attempt, protocol.ReloadStageClosed, protocol.ErrClosed, false)
		return protocol.ErrClosed
	}
	fail := func(stage string, err error, rolledBack bool) error {
		gen := ins.ReloadStatus().Generation
		ins.finishReloadAttempt(attempt, stage, err, rolledBack)
		if err == nil {
			err = errors.New("reload failed")
		}
		if re, ok := err.(*protocol.ReloadError); ok {
			re.Stage = stage
			re.Attempt = attempt
			re.Generation = gen
			return re
		}
		return &protocol.ReloadError{Stage: stage, Attempt: attempt, Generation: gen, Err: err}
	}
	if cur := ins.active.Load(); cur != nil {
		if sc := cur.Script(); sc != nil && sc.InLoop() {
			return fail(protocol.ReloadStagePrecheck, &protocol.BridgeError{Op: "reload", Reason: "Reload must not be called from a JS callback"}, false)
		}
	}
	if err := ctx.Err(); err != nil {
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, false)
	}
	// Validate/compile before disturbing the current Session.
	name, data, meta, err := ins.readAndValidateSource(src)
	if err != nil {
		return fail(reloadSourceStage(err), err, false)
	}
	if err := ctx.Err(); err != nil {
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, false)
	}
	hs := &hostSession{id: ins.id}
	mods, virtuals, err := ins.engine.reg.BuildHostModules(hs)
	if err != nil {
		hs.runCleanups()
		return fail(protocol.ReloadStageModule, &protocol.RuntimeError{Message: err.Error(), Phase: "module"}, false)
	}
	mod, err := ins.engine.compiler.Compile(ctx, name, data, virtuals)
	if err != nil {
		hs.runCleanups()
		if ctx.Err() != nil {
			return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, err), false)
		}
		return fail(protocol.ReloadStageCompile, err, false)
	}
	if err := ctx.Err(); err != nil {
		hs.runCleanups()
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, false)
	}

	// Optional coarse-grained development state snapshot/injection. Host
	// ExportHost and the module's explicit JS snapshot hook run before the
	// swap; host ImportHost and the staged Session's pending JS restore run
	// before Mount so the rebuilt UI starts with the declared state.
	devEnabled, devHooks := ins.devStateConfig()
	var devSnap DevStateSnapshot
	hostImported := false
	restoreHost := func() {
		if hostImported && devHooks.ImportHost != nil {
			_ = devHooks.ImportHost(cloneHostState(devSnap.Host))
		}
	}
	abortStaged := func(sess *reconciler.Session, disp *stagedDispatcher, hs *hostSession) {
		if sess != nil {
			_ = sess.Close()
		}
		disp.Abort()
		hs.runCleanups()
		restoreHost()
	}
	if devEnabled {
		snap, serr := ins.exportDevStateLocked(ctx, ins.active.Load(), devHooks)
		if serr != nil {
			hs.runCleanups()
			if ctx.Err() != nil {
				return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, serr), false)
			}
			return fail(protocol.ReloadStageState, serr, false)
		}
		devSnap = snap
		if devHooks.ImportHost != nil {
			if err := devHooks.ImportHost(cloneHostState(devSnap.Host)); err != nil {
				hs.runCleanups()
				if ctx.Err() != nil {
					return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, err), true)
				}
				return fail(protocol.ReloadStageState, err, true)
			}
			hostImported = true
		}
	}
	if err := ctx.Err(); err != nil {
		restoreHost()
		hs.runCleanups()
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, true)
	}

	// Stage the new Session against a buffering dispatcher while the old
	// Session remains live. Nothing touches the adapter until commit.
	stagedDisp := newStagedDispatcher(ins.adapter)
	errRec := &stagedErrorRecorder{}
	storeBinding := newSessionStoreBinding(ins.store, true, ins.ReloadStatus().Generation+1)
	sess, err := ins.newSession(ctx, mod, mods, hs, ins.lastOpts, stagedDisp, errRec.record, storeBinding)
	if err != nil {
		abortStaged(nil, stagedDisp, hs)
		if ctx.Err() != nil {
			return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, err), true)
		}
		return fail(protocol.ReloadStageSession, err, true)
	}
	if devEnabled && devSnap.JS != nil {
		if _, rerr := sess.RestoreDevState(ctx, devSnap.JS); rerr != nil {
			abortStaged(sess, stagedDisp, hs)
			if ctx.Err() != nil {
				return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, rerr), true)
			}
			return fail(protocol.ReloadStageState, rerr, true)
		}
	}
	if err := ctx.Err(); err != nil {
		abortStaged(sess, stagedDisp, hs)
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, true)
	}
	rootID, err := sess.Mount(ctx)
	if err != nil {
		abortStaged(sess, stagedDisp, hs)
		if ctx.Err() != nil {
			return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, err), true)
		}
		return fail(protocol.ReloadStageMount, err, true)
	}
	if pending := errRec.take(); pending != nil {
		abortStaged(sess, stagedDisp, hs)
		if ctx.Err() != nil {
			return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, pending), true)
		}
		return fail(protocol.ReloadStageMount, pending, true)
	}
	if err := ctx.Err(); err != nil {
		abortStaged(sess, stagedDisp, hs)
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, true)
	}

	// Commit: close the old Session first (invalidates old handles, posts old
	// UI cleanup), run old host cleanups, then hand the staged Session to the
	// adapter and flush its initial batches after the old cleanup.
	old := ins.session
	ins.active.Store(nil)
	if old != nil {
		if err := old.Close(); err != nil {
			ins.active.Store(old)
			abortStaged(sess, stagedDisp, hs)
			return fail(protocol.ReloadStageSwap, err, true)
		}
	}
	ins.runCleanupsLocked()
	ins.session = sess
	ins.cleanups = append(ins.cleanups, hs.runCleanups)
	storeBinding.Commit()
	ins.adapter.SetRoot(rootID)
	ins.adapter.BeginSession(sess)
	sess.SetOnError(ins.recordError)
	ins.active.Store(sess)
	stagedDisp.Commit()
	ins.adapter.PushWindowSize()
	ins.adapter.PushWindowState()
	ins.errMu.Lock()
	ins.err = nil
	ins.errMu.Unlock()
	ins.meta = meta
	ins.hmrEnabled = meta.Format == protocol.FormatHMR
	ins.resetHotUpdateStatus()
	ins.storeLastSource(mod.Hash(), src, data)
	ins.finishReloadAttempt(attempt, "", nil, false)
	return nil
}
