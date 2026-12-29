package mygotsx_test

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
)

const hmrM2ChildStore = `
import { signal } from "@mygo-tsx/core";
export const count = signal(0);
export function inc() { count.update((n: number) => n + 1); }
`

const hmrM2Child = `
import { Button, Row, Text, signal, onCleanup } from "@mygo-tsx/core";
export function Child() {
  const local = signal(0);
  onCleanup(() => {});
  return (
    <Row>
      <Button onClick={() => local.update((n: number) => n + 1)}>ChildLocal</Button>
      <Text>{() => "child local=" + local.get()}</Text>
    </Row>
  );
}
export function Keyed(props: any) {
  const local = signal(0);
  return (
    <Row>
      <Button onClick={() => local.update((n: number) => n + 1)}>{"Key-" + props.k}</Button>
      <Text>{() => props.label + " k=" + props.k + " local=" + local.get()}</Text>
    </Row>
  );
}
`

func hmrM2Parent(version, aLabel, aKey string, swap bool) string {
	order := `<Keyed key="a" k="a" label="` + aLabel + `" />
      <Keyed key="b" k="b" label="B" />`
	if aKey != "a" {
		order = `<Keyed key="` + aKey + `" k="` + aKey + `" label="` + aLabel + `" />
      <Keyed key="b" k="b" label="B" />`
	}
	if swap {
		order = `<Keyed key="b" k="b" label="B" />
      <Keyed key="` + aKey + `" k="` + aKey + `" label="` + aLabel + `" />`
	}
	return fmt.Sprintf(`
import { Column, Text } from "@mygo-tsx/core";
import { Child, Keyed } from "./child";
export default function App() {
  return (
    <Column>
      <Text>{"%s"}</Text>
      <Child />
      %s
    </Column>
  );
}
`, version, order)
}

// TestHMRM2ParentChildReconciliation verifies real Session/UI parent rerender
// reuse: unchanged Child/Keyed instances keep local signal state and node IDs
// while changed props/key remount only affected instances.
func TestHMRM2ParentChildReconciliation(t *testing.T) {
	sources := map[string]string{
		"src/store.ts":  hmrM2ChildStore,
		"src/child.tsx": hmrM2Child,
		"src/ui.tsx":    hmrM2Parent("app-v1", "A", "a", false),
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "app-v1") &&
			strings.Contains(text, "child local=0") &&
			strings.Contains(text, "A k=a local=0") &&
			strings.Contains(text, "B k=b local=0")
	}, "initial parent/child UI")
	clickAndWait(t, tt, ins, "ChildLocal", func() bool { return strings.Contains(hmrTexts(tt), "child local=1") }, "child local=1")
	clickAndWait(t, tt, ins, "Key-a", func() bool { return strings.Contains(hmrTexts(tt), "A k=a local=1") }, "A local=1")
	clickAndWait(t, tt, ins, "Key-b", func() bool { return strings.Contains(hmrTexts(tt), "B k=b local=1") }, "B local=1")
	clickAndWait(t, tt, ins, "Key-b", func() bool { return strings.Contains(hmrTexts(tt), "B k=b local=2") }, "B local=2")
	nodesBefore := ins.Stats().Nodes
	callbacksBefore := ins.Stats().Callbacks

	// Parent update: Child unchanged (state preserved), A props changed
	// (rerenders and resets local), B unchanged and moved after A.
	sources["src/ui.tsx"] = hmrM2Parent("app-v2", "A2", "a", true)
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("parent v2 payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("parent v2 HotUpdate: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "app-v2") &&
			strings.Contains(text, "child local=1") &&
			strings.Contains(text, "A2 k=a local=0") &&
			strings.Contains(text, "B k=b local=2")
	}, "parent v2 reconciled UI")
	if res.RerenderedComponents == 0 {
		t.Fatalf("parent update rerendered = %d, want >0", res.RerenderedComponents)
	}
	// Clicking ChildLocal after parent rerender must continue from 1.
	clickAndWait(t, tt, ins, "ChildLocal", func() bool { return strings.Contains(hmrTexts(tt), "child local=2") }, "child local=2 after parent update")
	clickAndWait(t, tt, ins, "Key-b", func() bool { return strings.Contains(hmrTexts(tt), "B k=b local=3") }, "B local=3 after move")
	st := ins.Stats()
	if st.Nodes > nodesBefore || st.Callbacks > callbacksBefore {
		t.Fatalf("node/callback growth after parent HMR: nodes=%d (was %d) callbacks=%d (was %d)",
			st.Nodes, nodesBefore, st.Callbacks, callbacksBefore)
	}

	// Key change for A remounts only that child; B keeps its state.
	sources["src/ui.tsx"] = hmrM2Parent("app-v3", "A3", "a2", true)
	next2 := hmrBuild(t, sources, "src/ui.tsx")
	upd, err = hmrUpdate(next, next2, 2)
	if err != nil {
		t.Fatalf("parent v3 payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("parent v3 HotUpdate: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "app-v3") &&
			strings.Contains(text, "A3 k=a2 local=0") &&
			strings.Contains(text, "B k=b local=3")
	}, "parent v3 key change UI")
	clickAndWait(t, tt, ins, "Key-b", func() bool { return strings.Contains(hmrTexts(tt), "B k=b local=4") }, "B preserved across key change")
}

var hmrM2CellPanel = func(version string, initial int) string {
	return fmt.Sprintf(`
import { Button, Row, Text, signal } from "@mygo-tsx/core";
export const count = signal(%d);
export function Panel() {
  return (
    <Row>
      <Button onClick={() => count.update((n: number) => n + 1)}>IncCell</Button>
      <Text>{() => "%s count=" + count.get()}</Text>
    </Row>
  );
}
`, initial, version)
}

const hmrM2CellApp = `
import { Column } from "@mygo-tsx/core";
import { Panel } from "./panel";
export default function App() { return <Column><Panel /></Column>; }
`

var hmrM2Dep = func(base int) string {
	return fmt.Sprintf(`export const base = %d;`, base)
}

const hmrM2DepConsumer = `
import { Text, signal } from "@mygo-tsx/core";
import { base } from "./dep";
const derived = signal(base);
export function Derived() {
  return <Text>{() => "derived=" + derived.get()}</Text>;
}
`
const hmrM2DepApp = `
import { Column } from "@mygo-tsx/core";
import { Derived } from "./consumer";
export default function App() { return <Column><Derived /></Column>; }
`

// TestHMRM2TopLevelStateCells verifies compiler-instrumented top-level signal
// cells survive component-only edits, reset on top-level init changes, and
// reset when a dependency that may feed initialization changes.
func TestHMRM2TopLevelStateCells(t *testing.T) {
	sources := map[string]string{
		"src/panel.tsx": hmrM2CellPanel("panel-v1", 0),
		"src/ui.tsx":    hmrM2CellApp,
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "panel-v1 count=0", "initial cell panel")
	clickAndWait(t, tt, ins, "IncCell", func() bool { return strings.Contains(hmrTexts(tt), "panel-v1 count=1") }, "cell count=1")
	clickAndWait(t, tt, ins, "IncCell", func() bool { return strings.Contains(hmrTexts(tt), "panel-v1 count=2") }, "cell count=2")

	// Component-only edit: initHash unchanged -> top-level signal cell kept.
	sources["src/panel.tsx"] = hmrM2CellPanel("panel-v2", 0)
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("cell component-only payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("cell component-only HotUpdate: %v", err)
	}
	waitHMRContains(t, tt, ins, "panel-v2 count=2", "preserved top-level cell after component edit")

	// Top-level init change: initHash changes -> cell resets to new initial.
	sources["src/panel.tsx"] = hmrM2CellPanel("panel-v3", 10)
	next2 := hmrBuild(t, sources, "src/ui.tsx")
	upd, err = hmrUpdate(next, next2, 2)
	if err != nil {
		t.Fatalf("cell init change payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("cell init change HotUpdate: %v", err)
	}
	waitHMRContains(t, tt, ins, "panel-v3 count=10", "reset top-level cell on init change")

	// Dependency change: consumer's initHash is unchanged but its dependency
	// hash changes; propagated re-evaluation resets its top-level cell and
	// rerenders components referencing it.
	depSources := map[string]string{
		"src/dep.ts":       hmrM2Dep(2),
		"src/consumer.tsx": hmrM2DepConsumer,
		"src/ui.tsx":       hmrM2DepApp,
	}
	depBuild := hmrBuild(t, depSources, "src/ui.tsx")
	_, depIns, depTT := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, depBuild, nil)
	defer closeAndDone(t, depIns, depTT)
	waitHMRContains(t, depTT, depIns, "derived=2", "initial dependency-derived cell")
	depSources["src/dep.ts"] = hmrM2Dep(7)
	depNext := hmrBuild(t, depSources, "src/ui.tsx")
	depUpd, err := hmrUpdate(depBuild, depNext, 1)
	if err != nil {
		t.Fatalf("dependency change payload: %v", err)
	}
	depRes, err := depIns.HotUpdate(context.Background(), depUpd)
	if err != nil {
		t.Fatalf("dependency change HotUpdate: %v", err)
	}
	waitHMRContains(t, depTT, depIns, "derived=7", "dependency change resets derived cell")
	if !containsStringSlice(depRes.ReevaluatedModules, "src/consumer.tsx") || !containsStringSlice(depRes.ReevaluatedModules, "src/ui.tsx") {
		t.Fatalf("dependency propagation reevaluated = %v, want consumer + entry", depRes.ReevaluatedModules)
	}
}

var hmrM2StoresTS = func(counterVersion int) string {
	return fmt.Sprintf(`
import { createStore } from "@mygo-tsx/core";
export const routeStore = createStore<any>("app/route", () => ({ page: "home", stack: ["home"] }), { version: 1 });
export const counterStore = createStore<number>("app/counter", () => 0, { version: %d });
export const ephemeralStore = createStore<number>("app/ephemeral", () => 0, { version: 1, resetOn: "reload" });
`, counterVersion)
}

var hmrM2Router = func(version string) string {
	return fmt.Sprintf(`
import { Show, Text, Column, Row, Button, useStore } from "@mygo-tsx/core";
import { routeStore, counterStore, ephemeralStore } from "./stores";
export function Router() {
  const route = useStore<any>("route") || routeStore;
  return (
    <Column>
      <Text>{"%s"}</Text>
      <Row>
        <Button onClick={() => route.update((r: any) => ({ page: "settings", stack: [...r.stack, "settings"] }))}>GoSettings</Button>
        <Button onClick={() => counterStore.update((n: number) => n + 1)}>IncStore</Button>
        <Button onClick={() => ephemeralStore.update((n: number) => n + 1)}>IncEphemeral</Button>
      </Row>
      <Text>{() => "route=" + route.get().page + " depth=" + route.get().stack.length}</Text>
      <Show when={() => route.get().page === "settings"} fallback={<Text>{"home page"}</Text>}>
        <Text>{"settings page"}</Text>
      </Show>
      <Text>{() => "counter=" + counterStore.get() + " eph=" + ephemeralStore.get()}</Text>
    </Column>
  );
}
`, version)
}

const hmrM2StoreApp = `
import { StoreProvider } from "@mygo-tsx/core";
import { routeStore } from "./stores";
import { Router } from "./router";
export default function App() {
  return <StoreProvider stores={{ route: routeStore }}><Router /></StoreProvider>;
}
`

// TestHMRM2StoreProviderRoutingReload verifies Instance store retention across
// HMR and Reload, Provider scope resolution, routing/navigation state, resetOn
// reload opt-out, host injection/read, version mismatch diagnostics and Close
// cleanup.
func TestHMRM2StoreProviderRoutingReload(t *testing.T) {
	sources := map[string]string{
		"src/stores.ts":  hmrM2StoresTS(1),
		"src/router.tsx": hmrM2Router("router-v1"),
		"src/ui.tsx":     hmrM2StoreApp,
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	closed := false
	defer func() {
		if !closed {
			_ = ins.Close()
			tt.Frame()
			tt.Close()
		}
	}()
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "router-v1") && strings.Contains(text, "route=home depth=1") &&
			strings.Contains(text, "home page") && strings.Contains(text, "counter=0 eph=0")
	}, "initial store/provider routing UI")

	// Navigation + store updates through Provider/global stores.
	clickAndWait(t, tt, ins, "GoSettings", func() bool {
		return strings.Contains(hmrTexts(tt), "route=settings depth=2") && strings.Contains(hmrTexts(tt), "settings page")
	}, "route settings")
	clickAndWait(t, tt, ins, "IncStore", func() bool { return strings.Contains(hmrTexts(tt), "counter=1") }, "counter=1")
	clickAndWait(t, tt, ins, "IncStore", func() bool { return strings.Contains(hmrTexts(tt), "counter=2") }, "counter=2")
	clickAndWait(t, tt, ins, "IncEphemeral", func() bool { return strings.Contains(hmrTexts(tt), "eph=1") }, "eph=1")

	// Host reads store values updated from JS.
	if entry, ok := ins.Store().Get("app/counter"); !ok || entry.Version != 1 || fmt.Sprint(entry.Value) != "2" {
		t.Fatalf("host Store().Get(app/counter) = %+v ok=%v, want version 1 value 2", entry, ok)
	}
	// Host injection into active Session updates the registered store/UI.
	if err := ins.Store().Set("app/counter", 10); err != nil {
		t.Fatalf("host Store().Set: %v", err)
	}
	waitHMRContains(t, tt, ins, "counter=10", "host store injection")

	// HMR update of the router component body: Provider scope and stores keep
	// route/counter state while router rerenders.
	sources["src/router.tsx"] = hmrM2Router("router-v2")
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("router HMR payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("router HMR HotUpdate: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "router-v2") && strings.Contains(text, "route=settings depth=2") &&
			strings.Contains(text, "settings page") && strings.Contains(text, "counter=10 eph=1")
	}, "router v2 with preserved route/store state")

	// Reload from modified source: stores persist across Reload (route and
	// counter), resetOn:"reload" resets ephemeral to initial 0.
	sources["src/router.tsx"] = hmrM2Router("router-v3")
	if err := ins.Reload(context.Background(), mygotsx.FromBytesNamed("src/ui.tsx", hmrBuild(t, sources, "src/ui.tsx").Bootstrap)); err != nil {
		t.Fatalf("Reload with stores: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "router-v3") && strings.Contains(text, "route=settings depth=2") &&
			strings.Contains(text, "settings page") && strings.Contains(text, "counter=10 eph=0")
	}, "stores across Reload with resetOn reload")

	// Schema version mismatch without migrate resets to initial and records a
	// diagnostic (not silently using the old shape).
	sources["src/stores.ts"] = hmrM2StoresTS(2)
	sources["src/router.tsx"] = hmrM2Router("router-v4")
	if err := ins.Reload(context.Background(), mygotsx.FromBytesNamed("src/ui.tsx", hmrBuild(t, sources, "src/ui.tsx").Bootstrap)); err != nil {
		t.Fatalf("Reload with store version bump: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "router-v4") && strings.Contains(text, "counter=0 eph=0") &&
			strings.Contains(text, "route=settings depth=2")
	}, "store version mismatch reset")
	diag := ins.Store().Diagnostics()
	if diag.VersionResets == 0 || diag.LastKey != "app/counter" {
		t.Fatalf("store diagnostics = %+v, want version reset for app/counter", diag)
	}

	// Close clears the store; errors and cleanup stay clean.
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	if keys := ins.Store().Keys(); len(keys) != 0 {
		t.Fatalf("store keys after Close = %v, want empty", keys)
	}
	if _, ok := ins.Store().Get("app/counter"); ok {
		t.Fatal("store entry survived Close")
	}
	closed = true
	tt.Close()
}

func hmrM2PropStore(version string, initial int) string {
	return fmt.Sprintf(`
import { Text, signal } from "@mygo-tsx/core";
export const count = signal(%d);
export const notices = signal("none");
export function inc() { count.update((n: number) => n + 1); }
export function addNotice(s: string) { notices.update((n: string) => (n === "none" ? s : n + "|" + s)); }
export function StoreBadge() { return <Text>{"%s"}</Text>; }
`, initial, version)
}

func hmrM2PropWidgets(version string, selfAccept bool) string {
	acceptStmt := ""
	if selfAccept {
		acceptStmt = `hot.accept((ctx: any) => { addNotice("self"); });`
	}
	return fmt.Sprintf(`
import { Button, Row, Text } from "@mygo-tsx/core";
import { hot } from "@mygo-tsx/core/hmr";
import { count, inc, notices, addNotice } from "./store";
const widgetVersion = "%s";
hot.accept(["./store"], (ctx: any) => { addNotice("dep:" + ctx.dependency); });
%s
hot.dispose((data: any) => { data.fromOld = widgetVersion; addNotice("dispose:" + widgetVersion); });
export function Widget() {
  const seen = (hot.data && hot.data.fromOld) || "none";
  return (
    <Row>
      <Button onClick={() => inc()}>IncDep</Button>
      <Text>{() => widgetVersion + " count=" + count.get() + " notices=" + notices.get() + " seen=" + seen}</Text>
    </Row>
  );
}
`, version, acceptStmt)
}

const hmrM2PropApp = `
import { Column, Text } from "@mygo-tsx/core";
import { Widget } from "./widgets";
export default function App() {
  return <Column><Text>{"app-prop"}</Text><Widget /></Column>;
}
`

// TestHMRM2AcceptDisposeDataAndRollback verifies dependency-graph accept
// boundaries, self-accept propagation stop, dispose/data cross-generation
// state, legacy cleanup, and failed-update rollback without disposing old
// generations.
func TestHMRM2AcceptDisposeDataAndRollback(t *testing.T) {
	sources := map[string]string{
		"src/store.tsx":   hmrM2PropStore("badge-v1", 0),
		"src/widgets.tsx": hmrM2PropWidgets("w-v1", false),
		"src/ui.tsx":      hmrM2PropApp,
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "w-v1 count=0 notices=none seen=none")
	}, "initial accept/dispose UI")
	clickAndWait(t, tt, ins, "IncDep", func() bool { return strings.Contains(hmrTexts(tt), "w-v1 count=1 notices=none seen=none") }, "count=1")

	// Change only StoreBadge component body inside store.ts: initHash and
	// state cells stay; widgets accepts ./store, so widgets/app are not
	// re-evaluated and the accept callback updates the preserved notices signal.
	sources["src/store.tsx"] = hmrM2PropStore("badge-v2", 0)
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("store accept payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("store accept HotUpdate: %v", err)
	}
	if len(res.ReevaluatedModules) != 0 {
		t.Fatalf("accepted dependency propagated reeval: %v", res.ReevaluatedModules)
	}
	if !containsStringSlice(res.AcceptedModules, "src/widgets.tsx<-src/store.tsx") {
		t.Fatalf("accepted modules = %v, want widgets<-store", res.AcceptedModules)
	}
	waitHMRContains(t, tt, ins, "w-v1 count=1 notices=dep:src/store.tsx seen=none", "accept callback updated UI")
	if !strings.Contains(hmrTexts(tt), "app-prop") {
		t.Fatalf("app text missing after accept update: %q", hmrTexts(tt))
	}

	// Self-accepting widgets update: old dispose runs (sets hot.data and
	// notice), widgets rerenders with new version/seen, app is NOT reevaluated
	// (accept boundary stops propagation), state cells/stores stay preserved.
	sources["src/widgets.tsx"] = hmrM2PropWidgets("w-v2", true)
	next2 := hmrBuild(t, sources, "src/ui.tsx")
	upd, err = hmrUpdate(next, next2, 2)
	if err != nil {
		t.Fatalf("widget self accept payload: %v", err)
	}
	res, err = ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("widget self accept HotUpdate: %v", err)
	}
	if len(res.ReevaluatedModules) != 0 {
		t.Fatalf("self accept propagated reeval: %v", res.ReevaluatedModules)
	}
	if !containsStringSlice(res.AcceptedModules, "src/widgets.tsx") {
		t.Fatalf("self accepted modules = %v, want widgets self", res.AcceptedModules)
	}
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "w-v2 count=1") &&
			strings.Contains(text, "notices=dep:src/store.tsx|dispose:w-v1|self") &&
			strings.Contains(text, "seen=w-v1")
	}, "self accept dispose/data UI")

	// Failed update: factory throws; kernel transaction rolls back, old UI and
	// state stay interactive, and old generation dispose is NOT called.
	srcBad := make(map[string]string, len(sources))
	for k, v := range sources {
		srcBad[k] = v
	}
	srcBad["src/widgets.tsx"] = `throw new Error("m2-widget-boom");` + hmrM2PropWidgets("w-bad", true)
	badBuild := hmrBuild(t, srcBad, "src/ui.tsx")
	upd, err = hmrUpdate(next2, badBuild, 3)
	if err != nil {
		t.Fatalf("failed widget payload: %v", err)
	}
	res, err = ins.HotUpdate(context.Background(), upd)
	if err == nil || !strings.Contains(err.Error(), "m2-widget-boom") {
		t.Fatalf("failed widget HotUpdate error = %v, want m2-widget-boom", err)
	}
	if !res.RolledBack {
		t.Fatalf("failed widget result rolledBack=false: %+v", res)
	}
	tt.Frame()
	if !strings.Contains(hmrTexts(tt), "w-v2 count=1") ||
		!strings.Contains(hmrTexts(tt), "notices=dep:src/store.tsx|dispose:w-v1|self") ||
		strings.Contains(hmrTexts(tt), "dispose:w-v2") {
		t.Fatalf("failed update changed UI/disposed old generation: %q", hmrTexts(tt))
	}

	// Fix update recovers; old w-v2 dispose now runs and new w-v3 receives
	// hot.data from w-v2.
	sources["src/widgets.tsx"] = hmrM2PropWidgets("w-v3", true)
	next3 := hmrBuild(t, sources, "src/ui.tsx")
	upd, err = hmrUpdate(next2, next3, 3)
	if err != nil {
		t.Fatalf("fixed widget payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("fixed widget HotUpdate: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "w-v3 count=1") &&
			strings.Contains(text, "notices=dep:src/store.tsx|dispose:w-v1|self|dispose:w-v2|self") &&
			strings.Contains(text, "seen=w-v2")
	}, "fixed widget UI after rollback")
	if ins.Err() != nil {
		t.Fatalf("instance error after fixed update: %v", ins.Err())
	}
}

// TestHMRM2ChildRenderFailureRecovers verifies a child that throws while a
// parent HMR rerender updates its props keeps the old rendered branch, reports
// RenderFailures, and recovers on the next successful update.
func TestHMRM2ChildRenderFailureRecovers(t *testing.T) {
	child := func(label string) string {
		return fmt.Sprintf(`
import { Text } from "@mygo-tsx/core";
export function Child(props: any) {
  if (props.label === "boom") { throw new Error("child-render-boom"); }
  return <Text>{() => "child:%s:" + props.label}</Text>;
}
`, label)
	}
	app := func(label string) string {
		return fmt.Sprintf(`
import { Column } from "@mygo-tsx/core";
import { Child } from "./child";
export default function App() { return <Column><Child label="%s" /></Column>; }
`, label)
	}
	sources := map[string]string{
		"src/child.tsx": child("v1"),
		"src/ui.tsx":    app("ok1"),
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "child:v1:ok1", "initial child UI")

	// Parent update changes child props to a value that throws: child rerender
	// fails, old branch stays visible, error recorded.
	sources["src/ui.tsx"] = app("boom")
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("child failure payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("child props render failure HotUpdate returned error: %v", err)
	}
	if res.RenderFailures != 1 {
		t.Fatalf("child failure result = %+v, want RenderFailures=1", res)
	}
	waitCond(t, tt, ins, func() bool {
		return ins.Err() != nil && strings.Contains(ins.Err().Error(), "child-render-boom")
	}, "child render error recorded")
	tt.Frame()
	if !strings.Contains(hmrTexts(tt), "界面渲染错误") || !strings.Contains(hmrTexts(tt), "child-render-boom") {
		t.Fatalf("child render failure did not show error card: %q", hmrTexts(tt))
	}

	// Next parent update passes a valid prop; child succeeds and error clears.
	sources["src/ui.tsx"] = app("ok2")
	next2 := hmrBuild(t, sources, "src/ui.tsx")
	upd, err = hmrUpdate(next, next2, 2)
	if err != nil {
		t.Fatalf("child recovery payload: %v", err)
	}
	res, err = ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("child recovery HotUpdate: %v", err)
	}
	if res.RenderFailures != 0 {
		t.Fatalf("child recovery result = %+v, want RenderFailures=0", res)
	}
	waitCond(t, tt, ins, func() bool {
		return ins.Err() == nil && strings.Contains(hmrTexts(tt), "child:v1:ok2")
	}, "child recovered UI")
}

// TestCLIHMRStateCellParity verifies the CLI HMR build instruments top-level
// state cells compatibly with Go compiler updates: component-only updates
// produced by TransformFSHMR preserve the CLI-initialized signal value.
func TestCLIHMRStateCellParity(t *testing.T) {
	root, err := filepath.Abs(".")
	if err != nil {
		t.Fatal(err)
	}
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	dir := t.TempDir()
	files := map[string]string{
		"src/panel.tsx": hmrM2CellPanel("cli-panel-v1", 0),
		"src/ui.tsx":    hmrM2CellApp,
	}
	writeAll := func() {
		for name, content := range files {
			full := filepath.Join(dir, filepath.FromSlash(name))
			if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(full, []byte(content), 0o644); err != nil {
				t.Fatal(err)
			}
		}
	}
	writeAll()
	outfile := filepath.Join(dir, "dist", "ui.js")
	cmd := exec.Command("node", cli, "build", "src/ui.tsx", "--outfile", outfile, "--hmr")
	cmd.Dir = dir
	cmd.WaitDelay = 3 * time.Second
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("cli build --hmr failed: %v\n%s", err, out)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	src, err := mygotsx.FromFile(outfile)
	if err != nil {
		t.Fatalf("FromFile: %v", err)
	}
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "cli-m2"})
	if err != nil {
		t.Fatalf("Load CLI HMR: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 640, 400)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "cli-panel-v1 count=0", "CLI state cell initial")
	clickAndWait(t, tt, ins, "IncCell", func() bool { return strings.Contains(hmrTexts(tt), "cli-panel-v1 count=1") }, "CLI cell count=1")
	clickAndWait(t, tt, ins, "IncCell", func() bool { return strings.Contains(hmrTexts(tt), "cli-panel-v1 count=2") }, "CLI cell count=2")

	prevBuild, err := compiler.TransformFSHMR(context.Background(), os.DirFS(dir), "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR initial: %v", err)
	}
	files["src/panel.tsx"] = hmrM2CellPanel("cli-panel-v2", 0)
	writeAll()
	nextBuild, err := compiler.TransformFSHMR(context.Background(), os.DirFS(dir), "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR next: %v", err)
	}
	upd, err := hmrUpdate(prevBuild, nextBuild, 1)
	if err != nil {
		t.Fatalf("CLI state cell update payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("CLI state cell HotUpdate: %v", err)
	}
	waitHMRContains(t, tt, ins, "cli-panel-v2 count=2", "CLI state cell preserved after Go update")
}

// TestHMRM2MultiInstanceIsolation verifies two Instances loaded from the same
// HMR artifact keep separate Sessions, stores and component instances across
// updates/Close.
func TestHMRM2MultiInstanceIsolation(t *testing.T) {
	sources := map[string]string{
		"src/stores.ts":  hmrM2StoresTS(1),
		"src/router.tsx": hmrM2Router("router-v1"),
		"src/ui.tsx":     hmrM2StoreApp,
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	ins1, err := eng.Load(context.Background(), mygotsx.FromBytesNamed(build.EntryID, build.Bootstrap), mygotsx.MountOptions{ID: "m2-a"})
	if err != nil {
		t.Fatalf("Load instance 1: %v", err)
	}
	ins2, err := eng.Load(context.Background(), mygotsx.FromBytesNamed(build.EntryID, build.Bootstrap), mygotsx.MountOptions{ID: "m2-b"})
	if err != nil {
		t.Fatalf("Load instance 2: %v", err)
	}
	tt1 := ui.NewTester(func() { ins1.Render() }, 640, 400)
	tt2 := ui.NewTester(func() { ins2.Render() }, 640, 400)
	waitHMRContains(t, tt1, ins1, "router-v1", "instance1 initial")
	waitHMRContains(t, tt2, ins2, "router-v1", "instance2 initial")

	clickAndWait(t, tt1, ins1, "IncStore", func() bool { return strings.Contains(hmrTexts(tt1), "counter=1") }, "instance1 counter=1")
	if strings.Contains(hmrTexts(tt2), "counter=1") {
		t.Fatalf("instance2 saw instance1 store update: %q", hmrTexts(tt2))
	}
	if e2, ok := ins2.Store().Get("app/counter"); !ok || fmt.Sprint(e2.Value) != "0" {
		t.Fatalf("instance2 store = %+v ok=%v, want 0", e2, ok)
	}

	// Update only instance1; instance2 stays on v1 and keeps its own state.
	sources["src/router.tsx"] = hmrM2Router("router-v2")
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("multi-instance payload: %v", err)
	}
	if _, err := ins1.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("instance1 HotUpdate: %v", err)
	}
	waitHMRContains(t, tt1, ins1, "router-v2", "instance1 updated")
	if !strings.Contains(hmrTexts(tt1), "counter=1") {
		t.Fatalf("instance1 counter lost after HMR: %q", hmrTexts(tt1))
	}
	if !strings.Contains(hmrTexts(tt2), "router-v1") || !strings.Contains(hmrTexts(tt2), "counter=0") {
		t.Fatalf("instance2 changed by instance1 HMR: %q", hmrTexts(tt2))
	}

	// Close instance1 clears only instance1's store; instance2 remains usable.
	if err := ins1.Close(); err != nil {
		t.Fatalf("Close instance1: %v", err)
	}
	tt1.Frame()
	select {
	case <-ins1.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("instance1 Done timeout")
	}
	if len(ins1.Store().Keys()) != 0 {
		t.Fatalf("instance1 store keys after Close = %v", ins1.Store().Keys())
	}
	if entry, ok := ins2.Store().Get("app/counter"); !ok || fmt.Sprint(entry.Value) != "0" {
		t.Fatalf("instance2 store affected by instance1 Close: %+v ok=%v", entry, ok)
	}
	tt1.Close()
	clickAndWait(t, tt2, ins2, "IncStore", func() bool { return strings.Contains(hmrTexts(tt2), "counter=1") }, "instance2 still interactive")
	closeAndDone(t, ins2, tt2)
}
