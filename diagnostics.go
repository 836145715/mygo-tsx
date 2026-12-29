package mygotsx

import (
	"errors"

	"mygotsx/protocol"
)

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
		Location:  errorSourceLocation(err),
	}
}

func errorSourceLocation(err error) *protocol.SourceLocation {
	if err == nil {
		return nil
	}
	var re *protocol.RuntimeError
	if errors.As(err, &re) && re.Location != nil && !re.Location.IsZero() {
		loc := *re.Location
		return &loc
	}
	var ce *protocol.CompileError
	if errors.As(err, &ce) {
		if ce.Location != nil && !ce.Location.IsZero() {
			loc := *ce.Location
			return &loc
		}
		if ce.File != "" {
			return &protocol.SourceLocation{File: ce.File, Line: ce.Line, Column: ce.Column}
		}
	}
	return nil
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
