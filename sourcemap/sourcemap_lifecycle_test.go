package sourcemap_test

import (
	"fmt"
	"testing"

	"mygotsx/sourcemap"
)

// TestRegistryKeepsLiveModuleMapsBeyondEightScripts guards against the old
// recent-8-scripts FIFO: unchanged module maps tied to older scripts must stay
// resolvable however many updates run.
func TestRegistryKeepsLiveModuleMapsBeyondEightScripts(t *testing.T) {
	mapJSON := `{"version":3,"sources":["src/unchanged.tsx"],"mappings":"AAAA"}`
	reg := sourcemap.NewRegistry()
	if err := reg.RegisterModule("hot-update-1.js", "src/unchanged.tsx", "src/unchanged.tsx", 10, mapJSON); err != nil {
		t.Fatalf("RegisterModule unchanged: %v", err)
	}
	for i := 2; i <= 12; i++ {
		script := fmt.Sprintf("hot-update-%d.js", i)
		moduleID := fmt.Sprintf("src/changed-%d.tsx", i)
		if err := reg.RegisterModule(script, moduleID, moduleID, 10, mapJSON); err != nil {
			t.Fatalf("RegisterModule %s: %v", script, err)
		}
	}
	loc, ok := reg.MapFrame("hot-update-1.js", 10, 1)
	if !ok || loc.File != "src/unchanged.tsx" || loc.Line != 1 {
		t.Fatalf("old script map evicted after 12 scripts: loc=%+v ok=%v scripts=%d", loc, ok, reg.ScriptCount())
	}
}

// TestRegistryTransactionAtomicReplace verifies that failed hot updates do not
// replace or pollute committed module maps and successful updates replace a
// module's map atomically while pruning removed modules.
func TestRegistryTransactionAtomicReplace(t *testing.T) {
	oldMap := `{"version":3,"sources":["src/a-old.tsx"],"mappings":"AAAA"}`
	newMap := `{"version":3,"sources":["src/a-new.tsx"],"mappings":"AAAA"}`
	reg := sourcemap.NewRegistry()
	if err := reg.RegisterModule("hot-update-1.js", "src/a.tsx", "src/a-old.tsx", 10, oldMap); err != nil {
		t.Fatalf("RegisterModule old: %v", err)
	}
	if err := reg.RegisterModule("hot-update-1.js", "src/removed.tsx", "src/removed.tsx", 30, oldMap); err != nil {
		t.Fatalf("RegisterModule removed: %v", err)
	}

	// Failed transaction: staged maps are discarded and committed maps stay.
	failed := reg.BeginTransaction("hot-update-2.js")
	if failed == nil {
		t.Fatal("BeginTransaction returned nil")
	}
	if err := failed.RegisterModule("src/a.tsx", "src/a-new.tsx", 20, newMap); err != nil {
		t.Fatalf("staged RegisterModule a: %v", err)
	}
	if err := failed.RegisterModule("src/ghost.tsx", "src/ghost.tsx", 20, newMap); err != nil {
		t.Fatalf("staged RegisterModule ghost: %v", err)
	}
	failed.Rollback()
	if loc, ok := reg.MapFrame("hot-update-1.js", 10, 1); !ok || loc.File != "src/a-old.tsx" {
		t.Fatalf("old map changed after rollback: loc=%+v ok=%v", loc, ok)
	}
	if _, ok := reg.MapFrame("hot-update-2.js", 20, 1); ok {
		t.Fatal("failed transaction polluted registry with new script map")
	}
	if reg.ScriptCount() != 1 {
		t.Fatalf("ScriptCount after rollback = %d, want 1", reg.ScriptCount())
	}

	// Successful transaction: replace module a atomically, prune removed.
	okTx := reg.BeginTransaction("hot-update-3.js")
	if err := okTx.RegisterModule("src/a.tsx", "src/a-new.tsx", 20, newMap); err != nil {
		t.Fatalf("staged RegisterModule a: %v", err)
	}
	okTx.Commit([]string{"src/a.tsx"}, []string{"src/removed.tsx"})
	if _, ok := reg.MapFrame("hot-update-1.js", 10, 1); ok {
		t.Fatal("superseded map survived committed replacement")
	}
	if loc, ok := reg.MapFrame("hot-update-3.js", 20, 1); !ok || loc.File != "src/a-new.tsx" {
		t.Fatalf("committed new map missing: loc=%+v ok=%v", loc, ok)
	}
	if _, ok := reg.MapFrame("hot-update-1.js", 30, 1); ok {
		t.Fatal("removed module map survived commit")
	}
	if reg.ScriptCount() != 1 {
		t.Fatalf("ScriptCount after commit = %d, want 1", reg.ScriptCount())
	}

	// Another successful transaction with an active list prunes stale modules
	// that were neither updated nor in the active set.
	pruneTx := reg.BeginTransaction("hot-update-4.js")
	pruneTx.Commit([]string{"src/other.tsx"}, nil)
	if _, ok := reg.MapFrame("hot-update-3.js", 20, 1); ok {
		t.Fatal("inactive module map survived active-list prune")
	}
	if reg.ScriptCount() != 0 {
		t.Fatalf("ScriptCount after active prune = %d, want 0", reg.ScriptCount())
	}
}
