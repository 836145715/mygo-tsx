package mygotsx_test

import (
	"context"
	"errors"
	"sort"
	"strconv"
	"strings"
	"testing"
	"time"

	mygotsx "mygotsx"
)

// TestPhase5P0CrossModuleStateCellRerendersImporter verifies that resetting a
// module's top-level state cell bumps importer component signatures so mounted
// importers rerender and bind the new cell.
func TestPhase5P0CrossModuleStateCellRerendersImporter(t *testing.T) {
	dep := func(initial int) string {
		return "\nimport { signal } from \"@mygo-tsx/core\";\nexport const seed = signal(" +
			strconv.Itoa(initial) + ");\n"
	}
	sources := map[string]string{
		"src/dep.ts": dep(1),
		"src/consumer.tsx": `
import { Text } from "@mygo-tsx/core";
import { seed } from "./dep";
export function Consumer() {
  return <Text>{() => "p0-seed=" + seed.get()}</Text>;
}
`,
		"src/ui.tsx": `
import { Column } from "@mygo-tsx/core";
import { Consumer } from "./consumer";
export default function App() {
  return <Column><Consumer /></Column>;
}
`,
	}
	prev := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, prev, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "p0-seed=1", "initial cross-module cell")

	sources["src/dep.ts"] = dep(5)
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(prev, next, 1)
	if err != nil {
		t.Fatalf("cell reset payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("cell reset HotUpdate: %v", err)
	}
	if !containsStringSlice(res.ReevaluatedModules, "src/consumer.tsx") {
		t.Fatalf("ReevaluatedModules = %v, want src/consumer.tsx", res.ReevaluatedModules)
	}
	waitHMRContains(t, tt, ins, "p0-seed=5", "importer UI rerender with reset cell")
}

// TestPhase5P0StoreProviderPreservesSubtreeState verifies createStore returns a
// stable handle per key so a StoreProvider descriptor compares equal and does
// not remount its subtree (losing local component state) on parent HMR.
func TestPhase5P0StoreProviderPreservesSubtreeState(t *testing.T) {
	app := func(version string) string {
		return `
import { Column, Text, StoreProvider, createStore } from "@mygo-tsx/core";
import { Child } from "./child";
const providerStore = createStore("p0/provider", () => ({ n: 0 }), { version: 1 });
export default function App() {
  return (
    <Column>
      <Text>{"` + version + `"}</Text>
      <StoreProvider store={providerStore}><Child /></StoreProvider>
    </Column>
  );
}
`
	}
	sources := map[string]string{
		"src/child.tsx": `
import { Button, Row, Text, signal } from "@mygo-tsx/core";
export function Child() {
  const local = signal(0);
  return (
    <Row>
      <Button onClick={() => local.update((n: number) => n + 1)}>ProvInc</Button>
      <Text>{() => "p0-prov local=" + local.get()}</Text>
    </Row>
  );
}
`,
		"src/ui.tsx": app("p0-app-v1"),
	}
	prev := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, prev, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "p0-prov local=0", "initial provider child")
	clickAndWait(t, tt, ins, "ProvInc", func() bool {
		return strings.Contains(hmrTexts(tt), "p0-prov local=1")
	}, "provider child local=1")

	sources["src/ui.tsx"] = app("p0-app-v2")
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(prev, next, 1)
	if err != nil {
		t.Fatalf("provider parent payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("provider parent HotUpdate: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "p0-app-v2") && strings.Contains(text, "p0-prov local=1")
	}, "provider subtree state preserved across parent HMR")
	if strings.Contains(hmrTexts(tt), "p0-prov local=0") {
		t.Fatalf("provider subtree remounted and reset local state: %q", hmrTexts(tt))
	}
	clickAndWait(t, tt, ins, "ProvInc", func() bool {
		return strings.Contains(hmrTexts(tt), "p0-prov local=2")
	}, "provider child local=2 after parent HMR")
}

// TestPhase5P0InstanceStoreDeleteClearRestore verifies host store operations
// notify JS stores without resurrecting deleted entries as their initial value.
func TestPhase5P0InstanceStoreDeleteClearRestore(t *testing.T) {
	sources := map[string]string{
		"src/ui.tsx": `
import { Column, Text, createStore } from "@mygo-tsx/core";
const a = createStore<number>("p0/a", () => 0, { version: 1 });
const b = createStore<string>("p0/b", () => "init", { version: 1 });
export default function App() {
  return <Column><Text>{() => "p0-store a=" + a.get() + " b=" + b.get()}</Text></Column>;
}
`,
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "p0-store a=0 b=init", "initial store UI")

	if err := ins.Store().Set("p0/a", 5); err != nil {
		t.Fatalf("Store().Set a: %v", err)
	}
	if err := ins.Store().Set("p0/b", "set"); err != nil {
		t.Fatalf("Store().Set b: %v", err)
	}
	waitHMRContains(t, tt, ins, "p0-store a=5 b=set", "host store injection")

	// Delete resets the active JS store to initial without writing the initial
	// value back into the authoritative Go store.
	if !ins.Store().Delete("p0/a") {
		t.Fatal("Store().Delete p0/a returned false for existing key")
	}
	waitHMRContains(t, tt, ins, "p0-store a=0 b=set", "delete resets JS store")
	tt.Frame()
	if _, ok := ins.Store().Get("p0/a"); ok {
		entry, _ := ins.Store().Get("p0/a")
		t.Fatalf("deleted store key resurrected in Go store: %+v", entry)
	}

	// Clear resets every registered JS store and empties the Go store.
	if err := ins.Store().Set("p0/a", 9); err != nil {
		t.Fatalf("Store().Set a=9: %v", err)
	}
	if err := ins.Store().Set("p0/b", "cleared"); err != nil {
		t.Fatalf("Store().Set b=cleared: %v", err)
	}
	waitHMRContains(t, tt, ins, "p0-store a=9 b=cleared", "store before clear")
	ins.Store().Clear()
	waitHMRContains(t, tt, ins, "p0-store a=0 b=init", "clear resets JS stores")
	tt.Frame()
	if keys := ins.Store().Keys(); len(keys) != 0 {
		t.Fatalf("Store().Keys after Clear = %v, want empty", keys)
	}

	// Restore applies the snapshot to both the Go store and active JS stores,
	// resetting keys removed by the snapshot.
	if err := ins.Store().Set("p0/a", 42); err != nil {
		t.Fatalf("Store().Set a=42: %v", err)
	}
	if err := ins.Store().Set("p0/b", "snap"); err != nil {
		t.Fatalf("Store().Set b=snap: %v", err)
	}
	waitHMRContains(t, tt, ins, "p0-store a=42 b=snap", "store before snapshot")
	snap := ins.Store().Snapshot()
	if err := ins.Store().Set("p0/a", 7); err != nil {
		t.Fatalf("Store().Set a=7: %v", err)
	}
	if err := ins.Store().Set("p0/b", "changed"); err != nil {
		t.Fatalf("Store().Set b=changed: %v", err)
	}
	if err := ins.Store().Set("p0/extra", 1); err != nil {
		t.Fatalf("Store().Set extra: %v", err)
	}
	waitHMRContains(t, tt, ins, "p0-store a=7 b=changed", "store before restore")
	if err := ins.Store().Restore(snap); err != nil {
		t.Fatalf("Store().Restore: %v", err)
	}
	waitHMRContains(t, tt, ins, "p0-store a=42 b=snap", "restore updates JS stores")
	tt.Frame()
	if _, ok := ins.Store().Get("p0/extra"); ok {
		t.Fatal("Store().Restore kept key absent from snapshot")
	}

	// Restoring a snapshot missing p0/b resets b to initial in JS as well.
	if err := ins.Store().Restore(map[string]mygotsx.StoreEntry{
		"p0/a": {Version: 1, Value: 3},
	}); err != nil {
		t.Fatalf("Store().Restore partial: %v", err)
	}
	waitHMRContains(t, tt, ins, "p0-store a=3 b=init", "partial restore resets removed JS store")
	tt.Frame()
	keys := ins.Store().Keys()
	sort.Strings(keys)
	if len(keys) != 1 || keys[0] != "p0/a" {
		t.Fatalf("Store().Keys after partial restore = %v, want [p0/a]", keys)
	}
}

// TestPhase5P0DevToolsSnapshotPropagatesErrors verifies snapshot JS errors are
// returned to the caller and do not poison a healthy Session.
func TestPhase5P0DevToolsSnapshotPropagatesErrors(t *testing.T) {
	sources := map[string]string{
		"src/ui.tsx": `
import { Button, Column, Text, signal } from "@mygo-tsx/core";
const n = signal(0);
(globalThis as any).__mygo_hmr.statsJson = () => {
  throw new Error("p0-devtools-snapshot-boom");
};
export default function App() {
  return (
    <Column>
      <Button onClick={() => n.update((v: number) => v + 1)}>Inc</Button>
      <Text>{() => "p0-dt n=" + n.get()}</Text>
    </Column>
  );
}
`,
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	if !ins.EnableDevTools() {
		t.Fatal("EnableDevTools failed")
	}
	waitHMRContains(t, tt, ins, "p0-dt n=0", "devtools error fixture UI")
	if _, err := ins.DevToolsSnapshot(); err == nil || !strings.Contains(err.Error(), "p0-devtools-snapshot-boom") {
		t.Fatalf("DevToolsSnapshot error = %v, want snapshot-boom error", err)
	}
	if err := ins.Err(); err != nil {
		t.Fatalf("DevToolsSnapshot error poisoned instance: %v", err)
	}
	clickAndWait(t, tt, ins, "Inc", func() bool {
		return strings.Contains(hmrTexts(tt), "p0-dt n=1")
	}, "session healthy after snapshot error")
}

// TestPhase5P0DevToolsSnapshotSlowDoesNotInterruptSession verifies a snapshot
// longer than the old 2s context timeout completes without interrupting and
// failing the healthy Session.
func TestPhase5P0DevToolsSnapshotSlowDoesNotInterruptSession(t *testing.T) {
	sources := map[string]string{
		"src/ui.tsx": `
import { Button, Column, Text, signal } from "@mygo-tsx/core";
const n = signal(0);
const orig = (globalThis as any).__mygo_hmr.statsJson;
(globalThis as any).__mygo_hmr.statsJson = () => {
  const end = Date.now() + 2300;
  while (Date.now() < end) {}
  return orig();
};
export default function App() {
  return (
    <Column>
      <Button onClick={() => n.update((v: number) => v + 1)}>Inc</Button>
      <Text>{() => "p0-dt-slow n=" + n.get()}</Text>
    </Column>
  );
}
`,
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 8 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	if !ins.EnableDevTools() {
		t.Fatal("EnableDevTools failed")
	}
	waitHMRContains(t, tt, ins, "p0-dt-slow n=0", "slow devtools fixture UI")
	snap, err := ins.DevToolsSnapshot()
	if err != nil {
		t.Fatalf("slow DevToolsSnapshot: %v", err)
	}
	if snap.HMR == nil {
		t.Fatalf("slow DevToolsSnapshot missing HMR data: %+v", snap)
	}
	if errors.Is(ins.Err(), context.DeadlineExceeded) {
		t.Fatalf("slow snapshot interrupted session: %v", ins.Err())
	}
	clickAndWait(t, tt, ins, "Inc", func() bool {
		return strings.Contains(hmrTexts(tt), "p0-dt-slow n=1")
	}, "session healthy after slow snapshot")
}
