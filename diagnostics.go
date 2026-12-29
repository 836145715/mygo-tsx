package mygotsx

import "mygotsx/protocol"

// Diagnostics returns a consistent snapshot of the instance's state, last
// structured error and Session/adapter counters.
func (ins *Instance) Diagnostics() InstanceDiagnostics {
	state := "idle"
	if ins.closed.Load() {
		state = "closed"
	} else if ins.active.Load() != nil {
		state = "active"
	}
	err := ins.Err()
	if err != nil && state != "closed" {
		state = "error"
	}
	return InstanceDiagnostics{
		ID:        ins.id,
		State:     state,
		ErrCode:   protocol.CodeOf(err),
		Error:     err,
		Stats:     ins.Stats(),
		Reload:    ins.ReloadStatus(),
		HotUpdate: ins.HotUpdateStatus(),
	}
}

// Stats returns a snapshot of the active Session's handles and counters.
func (ins *Instance) Stats() InstanceStats {
	if ins.closed.Load() {
		return InstanceStats{}
	}
	sess := ins.active.Load()
	if sess == nil {
		// During a swap or after an unrecoverable failure there is no active
		// Session, but reload counters remain observable.
		st := ins.ReloadStatus()
		hs := ins.HotUpdateStatus()
		return InstanceStats{
			Generation:         st.Generation,
			ReloadAttempts:     st.Attempts,
			ReloadSuccesses:    st.Successes,
			ReloadFailures:     st.Failures,
			ReloadRollbacks:    st.Rollbacks,
			HMRGeneration:      hs.Generation,
			HotUpdateAttempts:  hs.Attempts,
			HotUpdateSuccesses: hs.Successes,
			HotUpdateFailures:  hs.Failures,
			HotUpdateRollbacks: hs.Rollbacks,
		}
	}
	st := ins.ReloadStatus()
	hs := ins.HotUpdateStatus()
	return InstanceStats{
		Nodes:              sess.NodeCount(),
		Styles:             sess.StyleCount(),
		Callbacks:          sess.CallbackCount(),
		PendingOps:         sess.PendingOps(),
		DroppedOps:         sess.DroppedOps(),
		Batches:            sess.Batches(),
		AppliedOps:         sess.AppliedOps(),
		Builds:             ins.adapter.BuildCount(),
		Cleanups:           ins.adapter.CleanupCount(),
		Reloads:            ins.adapter.ReloadCount(),
		CanvasDraws:        ins.adapter.CanvasDrawCount(),
		LiveCanvases:       int(ins.adapter.LiveCanvases()),
		LiveShaders:        int(ins.adapter.LiveShaders()),
		Generation:         st.Generation,
		ReloadAttempts:     st.Attempts,
		ReloadSuccesses:    st.Successes,
		ReloadFailures:     st.Failures,
		ReloadRollbacks:    st.Rollbacks,
		HMRGeneration:      hs.Generation,
		HotUpdateAttempts:  hs.Attempts,
		HotUpdateSuccesses: hs.Successes,
		HotUpdateFailures:  hs.Failures,
		HotUpdateRollbacks: hs.Rollbacks,
	}
}
