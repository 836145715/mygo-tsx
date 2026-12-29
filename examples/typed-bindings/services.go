package main

import (
	"sync"

	mygotsx "mygotsx"
	"mygotsx/examples/typed-bindings/bindings"
)

// cleanupTracker records per-Session service cleanup callbacks so the host
// (and headless tests) can observe Close/OnCleanup on Reload and Close, plus
// async cancellation signals from context-aware methods.
type cleanupTracker struct {
	mu    sync.Mutex
	byKey map[string]int
}

func newCleanupTracker() *cleanupTracker {
	return &cleanupTracker{byKey: make(map[string]int)}
}

func (t *cleanupTracker) record(kind, id string) {
	t.mu.Lock()
	t.byKey[kind+":"+id]++
	t.mu.Unlock()
}

func (t *cleanupTracker) count(kind, id string) int {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.byKey[kind+":"+id]
}

// registerServices wires the typed services for every Session. The factory is
// called once per Instance/Reload; Calculator cleans up through Close() and
// records async cancellation through NewCalculatorWithHooks while Store uses
// HostSession.OnCleanup directly.
func registerServices(engine *mygotsx.Engine, tracker *cleanupTracker) error {
	if err := engine.RegisterService("host:calculator", func(sess mygotsx.HostSession) any {
		id := sess.ID()
		return bindings.NewCalculatorWithHooks(
			func() { tracker.record("calculator", id) },
			func() { tracker.record("cancel", id) },
		)
	}); err != nil {
		return err
	}
	if err := engine.RegisterService("host:store", func(sess mygotsx.HostSession) any {
		id := sess.ID()
		sess.OnCleanup(func() { tracker.record("store", id) })
		return bindings.NewStore(id)
	}); err != nil {
		return err
	}
	return nil
}
