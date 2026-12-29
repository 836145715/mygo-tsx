package mygotsx

import (
	"encoding/json"
	"sort"
	"strings"
	"sync"

	"mygotsx/protocol"
)

// StoreEntry is one persisted Instance-level store value: a JSON-shaped value
// and its schema version. Values are synced from TSX createStore() calls and
// survive same-Session HMR and Reload; Close clears the store.
type StoreEntry struct {
	Version int `json:"version"`
	Value   any `json:"value"`
}

// StoreDiagnostics reports store version/reset diagnostics recorded when a
// stored value's version mismatched options.version or migration failed.
type StoreDiagnostics struct {
	VersionResets   uint64
	MigrationErrors uint64
	Total           uint64
	LastKey         string
	LastReason      string
}

// InstanceStore is the explicit Instance-level state container (Phase 5 M2).
// It is shared across Reload/HMR of one Instance and host-accessible through
// Instance.Store(). It is cleared by Instance.Close().
type InstanceStore struct {
	mu      sync.Mutex
	owner   *Instance
	entries map[string]StoreEntry
	diag    StoreDiagnostics
	closed  bool
}

func newInstanceStore(owner *Instance) *InstanceStore {
	return &InstanceStore{owner: owner, entries: make(map[string]StoreEntry)}
}

func cloneJSONValue(v any) (any, error) {
	if v == nil {
		return nil, nil
	}
	raw, err := json.Marshal(v)
	if err != nil {
		return nil, err
	}
	var out any
	if err := json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func normalizeStoreVersion(v int) int {
	if v < 1 {
		return 1
	}
	return v
}

func (s *InstanceStore) snapshotLocked() map[string]StoreEntry {
	out := make(map[string]StoreEntry, len(s.entries))
	for k, e := range s.entries {
		out[k] = StoreEntry{Version: e.Version, Value: e.Value}
	}
	return out
}

func (s *InstanceStore) snapshotJSONLocked() string {
	b, err := json.Marshal(s.snapshotLocked())
	if err != nil {
		return "{}"
	}
	return string(b)
}

func (s *InstanceStore) setFromJS(key string, entry StoreEntry) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed || key == "" {
		return
	}
	entry.Version = normalizeStoreVersion(entry.Version)
	s.entries[key] = entry
}

func (s *InstanceStore) deleteFromJS(key string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed {
		return
	}
	delete(s.entries, key)
}

func (s *InstanceStore) applyOverlay(overlay map[string]storeOverlayEntry) {
	if len(overlay) == 0 {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed {
		return
	}
	for key, op := range overlay {
		if op.deleted {
			delete(s.entries, key)
		} else {
			entry := op.entry
			entry.Version = normalizeStoreVersion(entry.Version)
			s.entries[key] = entry
		}
	}
}

func (s *InstanceStore) recordDiagnosticLocked(key, reason string) {
	d := &s.diag
	d.Total++
	d.LastKey = key
	d.LastReason = reason
	if strings.Contains(reason, "migration") {
		d.MigrationErrors++
	} else {
		d.VersionResets++
	}
}

func (s *InstanceStore) recordDiagnostic(key, reason string) {
	s.mu.Lock()
	s.recordDiagnosticLocked(key, reason)
	s.mu.Unlock()
}

// Get returns a copy of the store entry for key.
func (s *InstanceStore) Get(key string) (StoreEntry, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	e, ok := s.entries[key]
	if !ok {
		return StoreEntry{}, false
	}
	cp, err := cloneJSONValue(e.Value)
	if err == nil {
		e.Value = cp
	}
	return e, true
}

// Value returns the value for key (without its version).
func (s *InstanceStore) Value(key string) (any, bool) {
	e, ok := s.Get(key)
	if !ok {
		return nil, false
	}
	return e.Value, true
}

// Keys lists store keys in sorted order.
func (s *InstanceStore) Keys() []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	keys := make([]string, 0, len(s.entries))
	for k := range s.entries {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

// Set updates a store value with the existing version (or 1 for a new key)
// and notifies the active Session's registered JS store asynchronously.
func (s *InstanceStore) Set(key string, value any) error {
	return s.setEntry(key, 0, value, true)
}

// SetVersion updates a store value with an explicit schema version.
func (s *InstanceStore) SetVersion(key string, version int, value any) error {
	return s.setEntry(key, version, value, true)
}

func (s *InstanceStore) setEntry(key string, version int, value any, notify bool) error {
	if key == "" {
		return &protocol.BridgeError{Op: "store", Reason: "store key must be non-empty"}
	}
	clone, err := cloneJSONValue(value)
	if err != nil {
		return &protocol.BridgeError{Op: "store", Reason: "store value is not JSON-shaped", Err: err}
	}
	s.mu.Lock()
	if s.closed {
		s.mu.Unlock()
		return protocol.ErrClosed
	}
	if version <= 0 {
		if existing, ok := s.entries[key]; ok {
			version = existing.Version
		} else {
			version = 1
		}
	}
	entry := StoreEntry{Version: normalizeStoreVersion(version), Value: clone}
	s.entries[key] = entry
	s.mu.Unlock()
	if notify && s.owner != nil {
		s.owner.applyHostStoreEntry(key, entry)
	}
	return nil
}

// Delete removes a store entry and resets the active JS store if registered.
func (s *InstanceStore) Delete(key string) bool {
	s.mu.Lock()
	if s.closed {
		s.mu.Unlock()
		return false
	}
	_, ok := s.entries[key]
	delete(s.entries, key)
	s.mu.Unlock()
	if ok && s.owner != nil {
		s.owner.applyHostStoreReset(key)
	}
	return ok
}

// Reset removes a store entry (alias for Delete).
func (s *InstanceStore) Reset(key string) bool { return s.Delete(key) }

// Clear removes every store entry and resets each active JS store.
func (s *InstanceStore) Clear() {
	s.mu.Lock()
	if s.closed {
		s.mu.Unlock()
		return
	}
	keys := make([]string, 0, len(s.entries))
	for k := range s.entries {
		keys = append(keys, k)
	}
	s.entries = make(map[string]StoreEntry)
	s.mu.Unlock()
	sort.Strings(keys)
	if s.owner != nil {
		for _, key := range keys {
			s.owner.applyHostStoreReset(key)
		}
	}
}

// Snapshot returns a copy of all store entries.
func (s *InstanceStore) Snapshot() map[string]StoreEntry {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.snapshotLocked()
}

// Restore replaces the store contents with snapshot (JSON-shaped values) and
// notifies active JS stores about restored and removed keys.
func (s *InstanceStore) Restore(snapshot map[string]StoreEntry) error {
	next := make(map[string]StoreEntry, len(snapshot))
	for k, e := range snapshot {
		if k == "" {
			return &protocol.BridgeError{Op: "storeRestore", Reason: "store key must be non-empty"}
		}
		cp, err := cloneJSONValue(e.Value)
		if err != nil {
			return err
		}
		next[k] = StoreEntry{Version: normalizeStoreVersion(e.Version), Value: cp}
	}
	s.mu.Lock()
	if s.closed {
		s.mu.Unlock()
		return protocol.ErrClosed
	}
	oldKeys := make([]string, 0, len(s.entries))
	for k := range s.entries {
		oldKeys = append(oldKeys, k)
	}
	keys := make([]string, 0, len(next))
	for k := range next {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	entries := make([]StoreEntry, len(keys))
	restoredKeys := make(map[string]bool, len(keys))
	for i, key := range keys {
		entries[i] = next[key]
		restoredKeys[key] = true
	}
	s.entries = next
	s.mu.Unlock()
	if s.owner != nil {
		removed := make([]string, 0)
		for _, key := range oldKeys {
			if !restoredKeys[key] {
				removed = append(removed, key)
			}
		}
		sort.Strings(removed)
		for _, key := range removed {
			s.owner.applyHostStoreReset(key)
		}
		for i, key := range keys {
			s.owner.applyHostStoreEntry(key, entries[i])
		}
	}
	return nil
}

// Diagnostics returns version reset/migration diagnostics.
func (s *InstanceStore) Diagnostics() StoreDiagnostics {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.diag
}

// Close clears the store and marks it closed (called by Instance.Close).
func (s *InstanceStore) Close() {
	s.mu.Lock()
	s.closed = true
	s.entries = make(map[string]StoreEntry)
	s.mu.Unlock()
}

// Store returns this Instance's explicit Instance-level store. The handle is
// stable across Reload/HMR of the Instance; data is cleared on Close.
func (ins *Instance) Store() *InstanceStore {
	if ins.store == nil {
		ins.store = newInstanceStore(ins)
	}
	return ins.store
}

func (ins *Instance) applyHostStoreEntry(key string, entry StoreEntry) {
	if ins.closed.Load() {
		return
	}
	sess := ins.active.Load()
	if sess == nil || sess.Script() == nil || !sess.Script().HasExport("__mygo_store_apply") {
		return
	}
	raw, err := json.Marshal(entry)
	if err != nil {
		return
	}
	sess.Script().PostCall("__mygo_store_apply", []any{key, string(raw)}, nil)
}

func (ins *Instance) applyHostStoreReset(key string) {
	if ins.closed.Load() {
		return
	}
	sess := ins.active.Load()
	if sess == nil || sess.Script() == nil || !sess.Script().HasExport("__mygo_store_reset") {
		return
	}
	sess.Script().PostCall("__mygo_store_reset", []any{key}, nil)
}

// sessionStoreBinding implements reconciler.StoreHost for one Session. New
// Sessions (initial Load or staged Reload) write into an overlay that commits
// only when the swap succeeds; active Sessions write directly to the shared
// InstanceStore. Reads always see the shared base merged with the overlay.
type sessionStoreBinding struct {
	mu        sync.Mutex
	store     *InstanceStore
	overlay   map[string]storeOverlayEntry
	direct    bool
	contextJS string
}

type storeOverlayEntry struct {
	deleted bool
	entry   StoreEntry
}

func newSessionStoreBinding(store *InstanceStore, reload bool, generation uint64) *sessionStoreBinding {
	if store == nil {
		store = &InstanceStore{entries: make(map[string]StoreEntry)}
	}
	mode := "load"
	if reload {
		mode = "reload"
	}
	ctxBytes, _ := json.Marshal(map[string]any{"mode": mode, "generation": generation})
	return &sessionStoreBinding{
		store:     store,
		overlay:   make(map[string]storeOverlayEntry),
		contextJS: string(ctxBytes),
	}
}

func (b *sessionStoreBinding) SnapshotJSON() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.direct {
		b.store.mu.Lock()
		defer b.store.mu.Unlock()
		return b.store.snapshotJSONLocked()
	}
	b.store.mu.Lock()
	merged := b.store.snapshotLocked()
	b.store.mu.Unlock()
	for key, op := range b.overlay {
		if op.deleted {
			delete(merged, key)
		} else {
			merged[key] = StoreEntry{Version: normalizeStoreVersion(op.entry.Version), Value: op.entry.Value}
		}
	}
	raw, err := json.Marshal(merged)
	if err != nil {
		return "{}"
	}
	return string(raw)
}

func (b *sessionStoreBinding) ContextJSON() string {
	return b.contextJS
}

func (b *sessionStoreBinding) SetJSON(key, entryJSON string) error {
	if key == "" {
		return &protocol.BridgeError{Op: "storeSet", Reason: "empty store key"}
	}
	var entry StoreEntry
	if err := json.Unmarshal([]byte(entryJSON), &entry); err != nil {
		return &protocol.BridgeError{Op: "storeSet", Reason: "invalid store entry JSON", Err: err}
	}
	entry.Version = normalizeStoreVersion(entry.Version)
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.direct {
		b.store.setFromJS(key, entry)
		return nil
	}
	b.overlay[key] = storeOverlayEntry{entry: entry}
	return nil
}

func (b *sessionStoreBinding) Delete(key string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.direct {
		b.store.deleteFromJS(key)
		return nil
	}
	b.overlay[key] = storeOverlayEntry{deleted: true}
	return nil
}

func (b *sessionStoreBinding) Diagnostic(key, reason string) {
	b.store.recordDiagnostic(key, reason)
}

// Commit applies the staged overlay to the shared store and switches the
// binding to direct mode. Called after a new Session mounts/swaps successfully.
func (b *sessionStoreBinding) Commit() {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.direct {
		return
	}
	b.store.applyOverlay(b.overlay)
	b.overlay = nil
	b.direct = true
}
