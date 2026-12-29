package reconciler

import (
	"context"
	"fmt"

	"mygotsx/protocol"
)

// StoreHost is the optional host bridge for Instance-level stores (Phase 5
// M2). The root package supplies one backed by its InstanceStore; sessions
// created without a host still expose the bridge functions as safe no-ops.
type StoreHost interface {
	// SnapshotJSON returns a JSON object map key -> {version, value}.
	SnapshotJSON() string
	// ContextJSON returns {"mode":"load"|"reload","generation":N}.
	ContextJSON() string
	// SetJSON records a JSON {version, value} entry written by JS.
	SetJSON(key, entryJSON string) error
	// Delete removes a key written by JS.
	Delete(key string) error
	// Diagnostic records a store version/reset diagnostic.
	Diagnostic(key, reason string)
}

func (s *Session) bridgeStoreSnapshot(args []any) (any, error) {
	if s.opts.StoreHost == nil {
		return "{}", nil
	}
	return s.opts.StoreHost.SnapshotJSON(), nil
}

func (s *Session) bridgeStoreContext(args []any) (any, error) {
	if s.opts.StoreHost == nil {
		return `{"mode":"load","generation":1}`, nil
	}
	return s.opts.StoreHost.ContextJSON(), nil
}

func (s *Session) bridgeStoreSet(args []any) (any, error) {
	if s.closed.Load() {
		return nil, nil
	}
	key, err := argString(args, 0)
	if err != nil {
		return nil, err
	}
	entry, err := argString(args, 1)
	if err != nil {
		return nil, err
	}
	if s.opts.StoreHost == nil {
		return nil, nil
	}
	if err := s.opts.StoreHost.SetJSON(key, entry); err != nil {
		return nil, &protocol.BridgeError{Op: "storeSet", Reason: fmt.Sprintf("store %q: %v", key, err), Err: err}
	}
	return nil, nil
}

func (s *Session) bridgeStoreDelete(args []any) (any, error) {
	if s.closed.Load() {
		return nil, nil
	}
	key, err := argString(args, 0)
	if err != nil {
		return nil, err
	}
	if s.opts.StoreHost == nil {
		return nil, nil
	}
	if err := s.opts.StoreHost.Delete(key); err != nil {
		return nil, &protocol.BridgeError{Op: "storeDelete", Reason: fmt.Sprintf("store %q: %v", key, err), Err: err}
	}
	return nil, nil
}

func (s *Session) bridgeStoreDiagnostic(args []any) (any, error) {
	key, err := argString(args, 0)
	if err != nil {
		return nil, err
	}
	reason, err := argString(args, 1)
	if err != nil {
		return nil, err
	}
	if s.opts.StoreHost != nil {
		s.opts.StoreHost.Diagnostic(key, reason)
	}
	return nil, nil
}

// CallStoreHook invokes an optional exported JS store hook (for example
// __mygo_store_apply/__mygo_store_reset) if the loaded module provides it.
// Returns false when the hook is absent or the call failed; callers treat host
// store propagation as best effort.
func (s *Session) CallStoreHook(export string, args ...any) bool {
	if s.closed.Load() || s.script == nil {
		return false
	}
	if !s.script.HasExport(export) {
		return false
	}
	_, err := s.script.Call(context.Background(), export, args...)
	return err == nil
}
