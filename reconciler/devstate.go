package reconciler

import (
	"context"

	"mygotsx/protocol"
)

// ExportDevState invokes the module's optional explicit development state
// export hook (__mygo_export_dev_state). ok is false when the module does not
// declare the hook (older artifacts or modules without defineDevState). The
// call runs on the Session event loop and honors ctx/ExecTimeout.
func (s *Session) ExportDevState(ctx context.Context) (value any, ok bool, err error) {
	if s.closed.Load() {
		return nil, false, protocol.ErrClosed
	}
	script := s.script
	if script == nil || !script.HasExport("__mygo_export_dev_state") {
		return nil, false, nil
	}
	value, err = script.Call(ctx, "__mygo_export_dev_state")
	if err != nil {
		return nil, true, err
	}
	return value, true, nil
}

// RestoreDevState invokes the module's optional explicit development state
// restore hook (__mygo_restore_dev_state). ok is false when the module does
// not declare the hook. Calling it before Mount makes the snapshot pending in
// the module so defineDevState() restores it during component setup; calling
// it on an active Session applies the restore immediately.
func (s *Session) RestoreDevState(ctx context.Context, state any) (ok bool, err error) {
	if s.closed.Load() {
		return false, protocol.ErrClosed
	}
	script := s.script
	if script == nil || !script.HasExport("__mygo_restore_dev_state") {
		return false, nil
	}
	if _, err := script.Call(ctx, "__mygo_restore_dev_state", state); err != nil {
		return true, err
	}
	return true, nil
}
