package mygotsx_test

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	stdruntime "runtime"
	"strings"
	"sync"
	"testing"
	"testing/fstest"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/protocol"
)

func hmrMapFS(files map[string]string) fstest.MapFS {
	m := make(fstest.MapFS, len(files))
	for name, content := range files {
		m[name] = &fstest.MapFile{Data: []byte(content)}
	}
	return m
}

func hmrBuild(t *testing.T, files map[string]string, entry string) *compiler.HMRBuild {
	t.Helper()
	build, err := compiler.TransformFSHMR(context.Background(), hmrMapFS(files), entry)
	if err != nil {
		t.Fatalf("TransformFSHMR(%s): %v", entry, err)
	}
	return build
}

func hmrUpdate(prev, next *compiler.HMRBuild, generation uint64) (mygotsx.HotUpdate, error) {
	script, manifest, err := compiler.BuildHMRUpdate(prev, next, generation)
	if err != nil {
		return mygotsx.HotUpdate{}, err
	}
	return mygotsx.HotUpdate{
		Generation: generation,
		Entry:      next.EntryID,
		Manifest:   manifest,
		Script:     script,
	}, nil
}

func newHMRInstance(t *testing.T, opts mygotsx.EngineOptions, build *compiler.HMRBuild, props map[string]any) (*mygotsx.Engine, *mygotsx.Instance, *ui.Tester) {
	t.Helper()
	eng := mygotsx.NewEngine(opts)
	ins, err := eng.Load(context.Background(), mygotsx.FromBytesNamed(build.EntryID, build.Bootstrap), mygotsx.MountOptions{ID: "hmr-test", Props: props})
	if err != nil {
		t.Fatalf("Load HMR artifact: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 640, 400)
	return eng, ins, tt
}

func hmrTexts(tt *ui.Tester) string {
	return strings.Join(tt.Texts(), " | ")
}

func waitHMRContains(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, substr, what string) {
	t.Helper()
	waitCond(t, tt, ins, func() bool { return strings.Contains(hmrTexts(tt), substr) }, what)
}

const hmrStoreV1 = `
import { signal } from "@mygo-tsx/core";
export const count = signal(0);
export const counterCleanups = signal(0);
export const staticCleanups = signal(0);
export const bannerCleanups = signal(0);
export const moduleDisposes = signal(0);
export function inc() { count.update((n: number) => n + 1); }
export function bumpCleanup(which: string) {
  if (which === "counter") counterCleanups.update((n: number) => n + 1);
  else if (which === "static") staticCleanups.update((n: number) => n + 1);
  else bannerCleanups.update((n: number) => n + 1);
}
export function noteDispose() { moduleDisposes.update((n: number) => n + 1); }
`

func hmrWidgets(staticText, counterText string, withBanner bool) string {
	bannerImport := ""
	if withBanner {
		bannerImport = `import { Banner } from "./banner";` + "\n"
	}
	bannerElem := ""
	if withBanner {
		bannerElem = `<Banner />`
	}
	bannerDisplays := ` + " bc=" + bannerCleanups.get() + " mc=" + moduleDisposes.get()`
	return fmt.Sprintf(`
import { Button, Row, Text, onCleanup } from "@mygo-tsx/core";
import { count, inc, bumpCleanup, counterCleanups, staticCleanups, bannerCleanups, moduleDisposes } from "./store";
%s
export function CounterPanel() {
  onCleanup(() => bumpCleanup("counter"));
  return (
    <Row>
      <Button onClick={() => inc()}>Inc</Button>
      <Text>{() => "%s" + count.get() + " cc=" + counterCleanups.get()}</Text>
    </Row>
  );
}
export function StaticPanel() {
  onCleanup(() => bumpCleanup("static"));
  return (
    <Row>
      <Text>{() => "%s sc=" + staticCleanups.get()%s}</Text>
      %s
    </Row>
  );
}
`, bannerImport, counterText, staticText, bannerDisplays, bannerElem)
}

const hmrAppV1 = `
import { Column } from "@mygo-tsx/core";
import { CounterPanel, StaticPanel } from "./widgets";
export default function App() {
  return (
    <Column>
      <StaticPanel />
      <CounterPanel />
    </Column>
  );
}
`

const hmrBannerV1 = `
import { Text, onCleanup } from "@mygo-tsx/core";
import { bumpCleanup, noteDispose, bannerCleanups, moduleDisposes } from "./store";
export function Banner() {
  onCleanup(() => bumpCleanup("banner"));
  return <Text>{() => "banner-v1 bc=" + bannerCleanups.get() + " mc=" + moduleDisposes.get()}</Text>;
}
export function __hmr_dispose() {
  noteDispose();
}
`

func hmrInitialSources() map[string]string {
	return map[string]string{
		"src/store.ts":    hmrStoreV1,
		"src/widgets.tsx": hmrWidgets("static-v1", "count=", false),
		"src/ui.tsx":      hmrAppV1,
	}
}

func TestHMRHotUpdatePreservesStateAndRerendersOnlyChangedComponents(t *testing.T) {
	sources := hmrInitialSources()
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "count=0 cc=0") &&
			strings.Contains(text, "static-v1 sc=0 bc=0 mc=0")
	}, "initial HMR UI")

	initialNodes := ins.Stats().Nodes
	initialCallbacks := ins.Stats().Callbacks
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "count=1 cc=0") }, "count=1")

	// g1: only StaticPanel render code changes; CounterPanel and App keep
	// identity, old StaticPanel cleanup runs, store state survives.
	sources["src/widgets.tsx"] = hmrWidgets("static-v2", "count=", false)
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("g1 update payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("g1 HotUpdate: %v", err)
	}
	waitHMRContains(t, tt, ins, "static-v2 sc=1 bc=0 mc=0", "static-v2")
	if !strings.Contains(hmrTexts(tt), "count=1 cc=0") {
		t.Fatalf("store state lost after g1: %q", hmrTexts(tt))
	}
	if res.Generation != 1 || res.RerenderedComponents != 1 {
		t.Fatalf("g1 result = %+v, want generation 1 and 1 rerendered component", res)
	}
	if !containsStringSlice(res.UpdatedModules, "src/widgets.tsx") || containsStringSlice(res.UpdatedModules, "src/store.ts") {
		t.Fatalf("g1 updated modules = %v, want only src/widgets.tsx", res.UpdatedModules)
	}
	st := ins.Stats()
	if st.HMRGeneration != 1 || st.HotUpdateAttempts != 1 || st.HotUpdateSuccesses != 1 || st.HotUpdateFailures != 0 {
		t.Fatalf("g1 stats = %+v", st)
	}

	// g2: only CounterPanel render code changes; StaticPanel is untouched and
	// App does not rerender. CounterPanel cleanup runs and new reactive text
	// reflects later store writes.
	sources["src/widgets.tsx"] = hmrWidgets("static-v2", "counter-v2:", false)
	next2 := hmrBuild(t, sources, "src/ui.tsx")
	upd, err = hmrUpdate(next, next2, 2)
	if err != nil {
		t.Fatalf("g2 update payload: %v", err)
	}
	res, err = ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("g2 HotUpdate: %v", err)
	}
	waitHMRContains(t, tt, ins, "counter-v2:1 cc=1", "counter-v2:1")
	if !strings.Contains(hmrTexts(tt), "static-v2 sc=1 bc=0 mc=0") {
		t.Fatalf("StaticPanel changed/disposed unexpectedly after g2: %q", hmrTexts(tt))
	}
	if res.RerenderedComponents != 1 {
		t.Fatalf("g2 rerendered = %d, want 1", res.RerenderedComponents)
	}
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "counter-v2:2 cc=1") }, "counter-v2:2")

	// g3: add Banner module and import; module top-level code change changes
	// initHash so both widgets components rerender; the new component mounts.
	sources["src/banner.tsx"] = hmrBannerV1
	sources["src/widgets.tsx"] = hmrWidgets("static-v3", "counter-v2:", true)
	next3 := hmrBuild(t, sources, "src/ui.tsx")
	upd, err = hmrUpdate(next2, next3, 3)
	if err != nil {
		t.Fatalf("g3 update payload: %v", err)
	}
	res, err = ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("g3 HotUpdate: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "static-v3 sc=2 bc=0 mc=0") &&
			strings.Contains(text, "counter-v2:2 cc=2") &&
			strings.Contains(text, "banner-v1 bc=0 mc=0")
	}, "added Banner module")
	if res.RerenderedComponents != 2 || !containsStringSlice(res.AddedModules, "src/banner.tsx") {
		t.Fatalf("g3 result = %+v, want 2 rerendered and Banner added", res)
	}

	// g4: a changed module throws while evaluating. The kernel transaction
	// rolls back registry/proxy state; old UI stays interactive and generation
	// does not advance.
	bad := make(map[string]string, len(sources))
	for k, v := range sources {
		bad[k] = v
	}
	bad["src/widgets.tsx"] = "throw new Error(\"hot-eval-boom\");\n" + sources["src/widgets.tsx"]
	badBuild := hmrBuild(t, bad, "src/ui.tsx")
	upd, err = hmrUpdate(next3, badBuild, 4)
	if err != nil {
		t.Fatalf("g4 update payload: %v", err)
	}
	res, err = ins.HotUpdate(context.Background(), upd)
	if err == nil || !strings.Contains(err.Error(), "hot-eval-boom") {
		t.Fatalf("g4 error = %v, want hot-eval-boom", err)
	}
	if protocol.HotUpdateStageOf(err) != protocol.HotUpdateStageScript {
		t.Fatalf("g4 stage = %q, want script", protocol.HotUpdateStageOf(err))
	}
	if !res.RolledBack {
		t.Fatalf("g4 result rolledBack=false")
	}
	tt.Frame()
	if !strings.Contains(hmrTexts(tt), "static-v3 sc=2 bc=0 mc=0") ||
		!strings.Contains(hmrTexts(tt), "counter-v2:2 cc=2") ||
		!strings.Contains(hmrTexts(tt), "banner-v1 bc=0 mc=0") {
		t.Fatalf("failed update changed old UI: %q", hmrTexts(tt))
	}
	st = ins.Stats()
	if st.HMRGeneration != 3 || st.HotUpdateFailures != 1 || st.HotUpdateRollbacks != 1 || st.HotUpdateSuccesses != 3 {
		t.Fatalf("g4 stats = %+v", st)
	}
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "counter-v2:3 cc=2") }, "old UI interactive after rollback")

	// Compile failure of an invalid classic hot script: registry/UI/generation
	// untouched, compile failure counted without a rollback.
	_, err = ins.HotUpdate(context.Background(), mygotsx.HotUpdate{
		Generation: 99,
		Entry:      "src/ui.tsx",
		Script:     []byte("globalThis.__mygo_hmr.begin(99, []); function("),
	})
	if err == nil {
		t.Fatal("syntax-broken hot script succeeded")
	}
	if protocol.HotUpdateStageOf(err) != protocol.HotUpdateStageCompile {
		t.Fatalf("compile failure stage = %q, want compile (err=%v)", protocol.HotUpdateStageOf(err), err)
	}
	var ce *protocol.CompileError
	if !errors.As(err, &ce) {
		t.Fatalf("compile failure error = %T (%v), want *protocol.CompileError", err, err)
	}
	tt.Frame()
	if !strings.Contains(hmrTexts(tt), "static-v3 sc=2 bc=0 mc=0") || !strings.Contains(hmrTexts(tt), "counter-v2:3 cc=2") {
		t.Fatalf("compile failure changed old UI: %q", hmrTexts(tt))
	}
	status := ins.HotUpdateStatus()
	if status.Generation != 3 || status.Failures != 2 || status.CompileFailures != 1 || status.Rollbacks != 1 {
		t.Fatalf("compile failure status = %+v", status)
	}

	// g5: remove Banner module and its import. Removed module __hmr_dispose and
	// component cleanups run before the rerender displays their store effects;
	// store state still survives.
	delete(sources, "src/banner.tsx")
	sources["src/widgets.tsx"] = hmrWidgets("static-v4", "counter-v2:", false)
	next5 := hmrBuild(t, sources, "src/ui.tsx")
	upd, err = hmrUpdate(next3, next5, 5)
	if err != nil {
		t.Fatalf("g5 update payload: %v", err)
	}
	res, err = ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("g5 HotUpdate: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "static-v4 sc=3 bc=1 mc=1") &&
			strings.Contains(text, "counter-v2:3 cc=3")
	}, "module removal UI")
	if strings.Contains(hmrTexts(tt), "banner-v1") {
		t.Fatalf("removed Banner still rendered: %q", hmrTexts(tt))
	}
	if !containsStringSlice(res.RemovedModules, "src/banner.tsx") || !containsStringSlice(res.DisposedModules, "src/banner.tsx") {
		t.Fatalf("g5 result = %+v, want Banner removed and disposed", res)
	}
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "counter-v2:4 cc=3") }, "interactive after module removal")
	if ins.Err() != nil {
		t.Fatalf("instance error after HMR flow: %v", ins.Err())
	}
	st = ins.Stats()
	if st.Nodes > initialNodes || st.Callbacks > initialCallbacks {
		t.Fatalf("handle growth after HMR flow: nodes=%d (initial %d), callbacks=%d (initial %d)",
			st.Nodes, initialNodes, st.Callbacks, initialCallbacks)
	}
	diag := ins.Diagnostics()
	if diag.HotUpdate.Generation != 5 || diag.HotUpdate.Successes != 4 || diag.HotUpdate.Failures != 2 {
		t.Fatalf("final diagnostics.HotUpdate = %+v", diag.HotUpdate)
	}
	t.Logf("PHASE5_HMR main flow nodes=%d (initial %d) callbacks=%d (initial %d) status=%+v",
		st.Nodes, initialNodes, st.Callbacks, initialCallbacks, diag.HotUpdate)
}

func containsStringSlice(list []string, want string) bool {
	for _, s := range list {
		if s == want {
			return true
		}
	}
	return false
}

const hmrLeafStore = `
import { signal } from "@mygo-tsx/core";
export const count = signal(0);
export function inc() { count.update((n: number) => n + 1); }
`

const hmrLeafComponent = `
import { Button, Row, Text, signal } from "@mygo-tsx/core";
import { count, inc } from "./store";
export function Leaf() {
  const local = signal(5);
  return (
    <Row>
      <Button onClick={() => local.update((n: number) => n + 1)}>Local</Button>
      <Button onClick={() => inc()}>Inc</Button>
      <Text>{() => "local=" + local.get() + " count=" + count.get()}</Text>
    </Row>
  );
}
`

func hmrLeafApp(version string) string {
	return fmt.Sprintf(`
import { Column, Text } from "@mygo-tsx/core";
import { Leaf } from "./leaf";
export default function App() {
  return (
    <Column>
      <Text>{"%s"}</Text>
      <Leaf />
    </Column>
  );
}
`, version)
}

// TestHMRParentRerenderPreservesChildSubtree verifies the M2 state boundary:
// when a parent component rerenders, an unchanged child proxy instance with
// shallow-equal props and unchanged signature is reused (its local signal
// survives) while module/store state also stays intact. This supersedes the
// M1 boundary where parent rerenders remounted child subtrees.
func TestHMRParentRerenderPreservesChildSubtree(t *testing.T) {
	sources := map[string]string{
		"store.ts": hmrLeafStore,
		"leaf.tsx": hmrLeafComponent,
		"app.tsx":  hmrLeafApp("app-v1"),
	}
	build := hmrBuild(t, sources, "app.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool {
		return strings.Contains(hmrTexts(tt), "app-v1") && strings.Contains(hmrTexts(tt), "local=5 count=0")
	}, "initial leaf UI")
	clickAndWait(t, tt, ins, "Local", func() bool { return strings.Contains(hmrTexts(tt), "local=6 count=0") }, "local signal 6")
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "local=6 count=1") }, "store signal 1")

	sources["app.tsx"] = hmrLeafApp("app-v2")
	next := hmrBuild(t, sources, "app.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("parent update payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("parent update: %v", err)
	}
	waitHMRContains(t, tt, ins, "app-v2", "app-v2")
	// M2: Leaf's proxy identity/props/key and signature are unchanged, so the
	// child instance is reused and its local signal survives parent rerender.
	waitHMRContains(t, tt, ins, "local=6 count=1", "reused Leaf with preserved local signal and store")
	if res.RerenderedComponents != 1 {
		t.Fatalf("parent update rerendered = %d, want 1 (only App proxy changed)", res.RerenderedComponents)
	}
	if !containsStringSlice(res.UpdatedModules, "app.tsx") || containsStringSlice(res.UpdatedModules, "store.ts") || containsStringSlice(res.UpdatedModules, "leaf.tsx") {
		t.Fatalf("parent updated modules = %v, want only app.tsx", res.UpdatedModules)
	}
	// App's importer propagation is empty (entry), so no other modules need
	// re-evaluation here.
	if len(res.ReevaluatedModules) != 0 {
		t.Fatalf("parent unexpectedly re-evaluated modules: %v", res.ReevaluatedModules)
	}
}

func TestHMRComponentRenderFailureRecoversOnFix(t *testing.T) {
	store := `
import { signal } from "@mygo-tsx/core";
export const count = signal(0);
export function inc() { count.update((n: number) => n + 1); }
`
	panel := func(version string) string {
		if version == "boom" {
			return `
import { Button, Row, Text } from "@mygo-tsx/core";
import { count, inc } from "./store";
export function Panel() {
  throw new Error("render-boom");
  return <Row><Button onClick={() => inc()}>Inc</Button><Text>{() => "panel:" + count.get()}</Text></Row>;
}
`
		}
		return `
import { Button, Row, Text } from "@mygo-tsx/core";
import { count, inc } from "./store";
export function Panel() {
  return <Row><Button onClick={() => inc()}>Inc</Button><Text>{() => "` + version + `:" + count.get()}</Text></Row>;
}
`
	}
	app := `
import { Column } from "@mygo-tsx/core";
import { Panel } from "./panel";
export default function App() { return <Column><Panel /></Column>; }
`
	sources := map[string]string{"src/store.ts": store, "src/panel.tsx": panel("panel-v1"), "src/ui.tsx": app}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "panel-v1:0", "initial panel UI")
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "panel-v1:1") }, "panel count=1")

	// Component function throws during the rerender: the update transaction
	// commits registry changes but records a render failure; the error is
	// reported and the old rendered branch is preserved internally.
	sources["src/panel.tsx"] = panel("boom")
	boomBuild := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, boomBuild, 1)
	if err != nil {
		t.Fatalf("render failure payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("HotUpdate with component render failure returned error: %v", err)
	}
	if res.RenderFailures != 1 || res.RerenderedComponents != 1 {
		t.Fatalf("render failure result = %+v, want 1 render failure / 1 rerendered", res)
	}
	waitCond(t, tt, ins, func() bool { return ins.Err() != nil }, "component render error recorded")
	if !strings.Contains(ins.Err().Error(), "render-boom") {
		t.Fatalf("instance error = %v, want render-boom", ins.Err())
	}
	if st := ins.HotUpdateStatus(); st.LastRenderFailures != 1 || st.Generation != 1 {
		t.Fatalf("status after render failure = %+v", st)
	}

	// Fixing the component changes its signature again; the successful rerender
	// clears the recoverable error state and preserves module store state.
	sources["src/panel.tsx"] = panel("panel-v2")
	fixBuild := hmrBuild(t, sources, "src/ui.tsx")
	upd, err = hmrUpdate(boomBuild, fixBuild, 2)
	if err != nil {
		t.Fatalf("render recovery payload: %v", err)
	}
	res, err = ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("HotUpdate recovery: %v", err)
	}
	if res.RenderFailures != 0 || res.RerenderedComponents != 1 {
		t.Fatalf("recovery result = %+v, want 0 failures / 1 rerendered", res)
	}
	waitCond(t, tt, ins, func() bool {
		return ins.Err() == nil && strings.Contains(hmrTexts(tt), "panel-v2:1")
	}, "recovered panel UI with preserved store state")
	if st := ins.HotUpdateStatus(); st.LastRenderFailures != 0 || st.Generation != 2 {
		t.Fatalf("status after recovery = %+v", st)
	}
}

func TestHMRRepeatedUpdatesBounded(t *testing.T) {
	sources := hmrInitialSources()
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "count=0 cc=0") && strings.Contains(text, "static-v1")
	}, "initial HMR UI")
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "count=1 cc=0") }, "count=1")
	baselineNodes := ins.Stats().Nodes
	baselineCallbacks := ins.Stats().Callbacks
	goroutinesBefore := stdruntime.NumGoroutine()

	const rounds = 100
	prev := build
	var buildElapsed, applyElapsed time.Duration
	start := time.Now()
	for i := 1; i <= rounds; i++ {
		sources["src/widgets.tsx"] = hmrWidgets(fmt.Sprintf("static-%d", i), "count=", false)
		buildStart := time.Now()
		next := hmrBuild(t, sources, "src/ui.tsx")
		upd, err := hmrUpdate(prev, next, uint64(i))
		if err != nil {
			t.Fatalf("round %d payload: %v", i, err)
		}
		buildElapsed += time.Since(buildStart)
		applyStart := time.Now()
		if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
			t.Fatalf("round %d HotUpdate: %v", i, err)
		}
		prev = next
		tt.Frame()
		applyElapsed += time.Since(applyStart)
		if got := ins.Stats().Nodes; got != baselineNodes {
			t.Fatalf("round %d live nodes = %d, want %d (handle leak)", i, got, baselineNodes)
		}
		if got := ins.Stats().Callbacks; got != baselineCallbacks {
			t.Fatalf("round %d live callbacks = %d, want %d", i, got, baselineCallbacks)
		}
	}
	elapsed := time.Since(start)
	stdruntime.GC()
	goroutinesAfter := stdruntime.NumGoroutine()
	waitHMRContains(t, tt, ins, fmt.Sprintf("static-%d", rounds), "static-100")
	if !strings.Contains(hmrTexts(tt), "count=1 cc=0") {
		t.Fatalf("store state lost after repeated updates: %q", hmrTexts(tt))
	}
	status := ins.HotUpdateStatus()
	if status.Generation != rounds || status.Successes != rounds || status.Failures != 0 || status.Rollbacks != 0 {
		t.Fatalf("repeated status = %+v", status)
	}
	if goroutinesAfter > goroutinesBefore+2 {
		t.Fatalf("goroutines grew: before=%d after=%d", goroutinesBefore, goroutinesAfter)
	}
	t.Logf("PHASE5_HMR repeated %d updates: %s total, %.2fms avg (build %.2fms avg, apply+frame %.2fms avg); nodes=%d callbacks=%d goroutines=%d->%d",
		rounds, elapsed, float64(elapsed.Microseconds())/float64(rounds)/1000.0,
		float64(buildElapsed.Microseconds())/float64(rounds)/1000.0,
		float64(applyElapsed.Microseconds())/float64(rounds)/1000.0,
		baselineNodes, baselineCallbacks, goroutinesBefore, goroutinesAfter)
}

func TestHMRWithDisableDynamicCode(t *testing.T) {
	store := `
import { signal } from "@mygo-tsx/core";
export const count = signal(0);
export function inc() { count.update((n: number) => n + 1); }
`
	app := func(version string) string {
		return fmt.Sprintf(`
import { Button, Column, Text } from "@mygo-tsx/core";
import { count, inc } from "./store";
export default function App() {
  let blocked = false;
  try { eval("1 + 1"); } catch (_) { blocked = true; }
  return (
    <Column>
      <Button onClick={() => inc()}>Inc</Button>
      <Text>{() => "%s eval-blocked=" + blocked + " count=" + count.get()}</Text>
    </Column>
  );
}
`, version)
	}
	sources := map[string]string{"src/store.ts": store, "src/ui.tsx": app("v1")}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, DisableEval: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "v1 eval-blocked=true count=0", "initial DisableEval HMR UI")
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "v1 eval-blocked=true count=1") }, "count=1 under DisableEval")

	sources["src/ui.tsx"] = app("v2")
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("DisableEval update payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("HotUpdate with DisableEval: %v", err)
	}
	waitHMRContains(t, tt, ins, "v2 eval-blocked=true count=1", "updated UI under DisableEval")
}

func TestHMRCapabilityFailureAndLegacyReloadFallback(t *testing.T) {
	legacy := fixtureMeta + `
import { createNode, insertChild, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  const root = createNode("Column", {});
  const t = createNode("Text", { text: "legacy-v1" });
  insertChild(root, t, 0);
  batchCommit();
  return root;
}
export function __mygo_dispatch() {}
`
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true})
	ins, err := eng.Load(context.Background(), mygotsx.FromBytes([]byte(legacy)), mygotsx.MountOptions{ID: "legacy"})
	if err != nil {
		t.Fatalf("Load legacy: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 480, 320)
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool { return strings.Contains(hmrTexts(tt), "legacy-v1") }, "legacy UI")
	_, err = ins.HotUpdate(context.Background(), mygotsx.HotUpdate{Generation: 1, Entry: "ui.js", Script: []byte("1")})
	if err == nil {
		t.Fatal("HotUpdate on legacy artifact succeeded")
	}
	if protocol.HotUpdateStageOf(err) != protocol.HotUpdateStageCapability {
		t.Fatalf("legacy HotUpdate stage = %q, want capability (err=%v)", protocol.HotUpdateStageOf(err), err)
	}
	if !strings.Contains(hmrTexts(tt), "legacy-v1") {
		t.Fatalf("capability failure changed legacy UI: %q", hmrTexts(tt))
	}
	if ins.Stats().HotUpdateFailures != 1 || ins.Stats().HotUpdateAttempts != 1 || protocol.HotUpdateStageOf(err) != protocol.HotUpdateStageCapability {
		t.Fatalf("legacy HMR stats = %+v", ins.Stats())
	}
	legacy2 := strings.Replace(legacy, "legacy-v1", "legacy-v2", 1)
	if err := ins.Reload(context.Background(), mygotsx.FromBytes([]byte(legacy2))); err != nil {
		t.Fatalf("legacy Reload after failed HotUpdate: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return strings.Contains(hmrTexts(tt), "legacy-v2") }, "legacy reload v2")
	if ins.Stats().HotUpdateFailures != 0 || ins.HotUpdateStatus().Generation != 0 {
		t.Fatalf("Reload should reset HMR status: stats=%+v status=%+v", ins.Stats(), ins.HotUpdateStatus())
	}
}

func TestHMRHostModuleExternalAndReloadInterop(t *testing.T) {
	store := `
import { signal } from "@mygo-tsx/core";
export const count = signal(0);
export function inc() { count.update((n: number) => n + 1); }
`
	app := func(label string) string {
		return fmt.Sprintf(`
import { Button, Column, Text } from "@mygo-tsx/core";
import { greet } from "host:hmr-test";
import { count, inc } from "./store";
export default function App() {
  return (
    <Column>
      <Button onClick={() => inc()}>Inc</Button>
      <Text>{() => "%s " + greet("hmr") + " count=" + count.get()}</Text>
    </Column>
  );
}
`, label)
	}
	sources := map[string]string{"store.ts": store, "ui.tsx": app("host-v1")}
	build := hmrBuild(t, sources, "ui.tsx")
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	if err := eng.RegisterModule("host:hmr-test", func(mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
		return map[string]mygotsx.HostFunc{
			"greet": func(args []any) (any, error) {
				name, _ := args[0].(string)
				return "hello " + name, nil
			},
		}, nil
	}); err != nil {
		t.Fatalf("RegisterModule: %v", err)
	}
	ins, err := eng.Load(context.Background(), mygotsx.FromBytesNamed(build.EntryID, build.Bootstrap), mygotsx.MountOptions{ID: "hmr-host"})
	if err != nil {
		t.Fatalf("Load HMR host-module artifact: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 520, 320)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "host-v1 hello hmr count=0", "host module initial UI")
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "count=1") }, "host module count=1")

	sources["ui.tsx"] = app("host-v2")
	next := hmrBuild(t, sources, "ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("host update payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("host HotUpdate: %v", err)
	}
	waitHMRContains(t, tt, ins, "host-v2 hello hmr count=1", "host module updated UI")

	// A legacy Reload still replaces the Session from an HMR instance.
	legacy := fixtureMeta + `
import { createNode, insertChild, batchCommit } from "__mygo_bridge";
export function __mygo_mount() { const r = createNode("Column", {}); const t = createNode("Text", { text: "after-reload" }); insertChild(r, t, 0); batchCommit(); return r; }
export function __mygo_dispatch() {}
`
	if err := ins.Reload(context.Background(), mygotsx.FromBytes([]byte(legacy))); err != nil {
		t.Fatalf("Reload HMR instance to legacy source: %v", err)
	}
	waitHMRContains(t, tt, ins, "after-reload", "legacy after HMR reload")
	if ins.HotUpdateStatus().Attempts != 0 || ins.Stats().HMRGeneration != 0 {
		t.Fatalf("HMR status not reset by Reload: status=%+v stats=%+v", ins.HotUpdateStatus(), ins.Stats())
	}
}

func TestHMRConcurrentUpdatesAndCloseRace(t *testing.T) {
	sources := hmrInitialSources()
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	waitCond(t, tt, ins, func() bool {
		return strings.Contains(hmrTexts(tt), "static-v1") && strings.Contains(hmrTexts(tt), "count=0 cc=0")
	}, "initial concurrent UI")

	sources["src/widgets.tsx"] = hmrWidgets("static-conc", "count=", false)
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("concurrent payload: %v", err)
	}
	// Two concurrent HotUpdate calls with the same explicit generation: the
	// lifecycle lock serializes them, so exactly one commits and the other fails
	// precheck (structured HotUpdateError, no panic/corruption).
	var wg sync.WaitGroup
	errs := make([]error, 2)
	results := make([]mygotsx.HotUpdateResult, 2)
	for i := 0; i < 2; i++ {
		i := i
		wg.Add(1)
		go func() {
			defer wg.Done()
			results[i], errs[i] = ins.HotUpdate(context.Background(), upd)
		}()
	}
	wg.Wait()
	successes := 0
	for i, uerr := range errs {
		if uerr == nil {
			successes++
			if results[i].Generation != 1 {
				t.Fatalf("concurrent success result = %+v", results[i])
			}
			continue
		}
		if protocol.HotUpdateStageOf(uerr) == "" {
			t.Fatalf("concurrent update error not a HotUpdateError: %T %v", uerr, uerr)
		}
	}
	if successes != 1 {
		t.Fatalf("concurrent successes = %d, want exactly 1 (errs=%v)", successes, errs)
	}
	waitHMRContains(t, tt, ins, "static-conc sc=1", "concurrent updated UI")
	st := ins.HotUpdateStatus()
	if st.Attempts != 2 || st.Successes != 1 || st.Failures != 1 || st.Generation != 1 {
		t.Fatalf("concurrent status = %+v", st)
	}

	// Race Close with another hot update: both serialize on the lifecycle lock;
	// whichever runs first, there is no deadlock/panic and cleanup drains.
	sources["src/widgets.tsx"] = hmrWidgets("static-close-race", "count=", false)
	next2 := hmrBuild(t, sources, "src/ui.tsx")
	upd2, err := hmrUpdate(next, next2, 2)
	if err != nil {
		t.Fatalf("close-race payload: %v", err)
	}
	updErrCh := make(chan error, 1)
	closeErrCh := make(chan error, 1)
	go func() {
		_, uerr := ins.HotUpdate(context.Background(), upd2)
		updErrCh <- uerr
	}()
	go func() { closeErrCh <- ins.Close() }()
	select {
	case cerr := <-closeErrCh:
		if cerr != nil {
			t.Fatalf("Close: %v", cerr)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("Close timed out racing HotUpdate")
	}
	select {
	case uerr := <-updErrCh:
		if uerr != nil && !errors.Is(uerr, protocol.ErrClosed) && protocol.HotUpdateStageOf(uerr) == "" {
			t.Fatalf("close-race update error = %T %v", uerr, uerr)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("HotUpdate timed out racing Close")
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout after Close")
	}
	tt.Close()
}

func TestCLIHMRBuildArtifactLoadsAndUpdates(t *testing.T) {
	root, err := filepath.Abs(".")
	if err != nil {
		t.Fatal(err)
	}
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	dir := t.TempDir()
	files := map[string]string{
		"src/store.ts":    hmrStoreV1,
		"src/widgets.tsx": hmrWidgets("cli-static-v1", "cli-count=", false),
		"src/ui.tsx": `
import { Column } from "@mygo-tsx/core";
import { CounterPanel, StaticPanel } from "./widgets";
export default function App() {
  return <Column><StaticPanel /><CounterPanel /></Column>;
}
`,
	}
	for name, content := range files {
		full := filepath.Join(dir, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(full, []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	outfile := filepath.Join(dir, "dist", "ui.js")
	cmd := exec.Command("node", cli, "build", "src/ui.tsx", "--outfile", outfile, "--hmr")
	cmd.Dir = dir
	cmd.WaitDelay = 3 * time.Second
	out, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("cli build --hmr failed: %v\n%s", err, out)
	}
	artifact, err := os.ReadFile(outfile)
	if err != nil {
		t.Fatal(err)
	}
	meta, found, err := protocol.ParseMeta(artifact)
	if err != nil || !found {
		t.Fatalf("ParseMeta CLI HMR artifact: found=%v err=%v", found, err)
	}
	if meta.Format != protocol.FormatHMR || meta.HMRSchema != protocol.HMRSchemaVersion || meta.EntryID != "src/ui.tsx" {
		t.Fatalf("CLI HMR meta = %+v", meta)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	src, err := mygotsx.FromFile(outfile)
	if err != nil {
		t.Fatalf("FromFile CLI HMR artifact: %v", err)
	}
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "cli-hmr"})
	if err != nil {
		t.Fatalf("Load CLI HMR artifact: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 640, 400)
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool {
		text := hmrTexts(tt)
		return strings.Contains(text, "cli-static-v1 sc=0") && strings.Contains(text, "cli-count=0 cc=0")
	}, "CLI HMR initial UI")
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "cli-count=1") }, "CLI HMR count=1")

	// Build next artifacts from disk with the production Go compiler and apply a
	// hot update to the CLI-built artifact. Store state must survive.
	prevBuild, err := compiler.TransformFSHMR(context.Background(), os.DirFS(dir), "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR disk initial: %v", err)
	}
	files["src/widgets.tsx"] = hmrWidgets("cli-static-v2", "cli-count=", false)
	if err := os.WriteFile(filepath.Join(dir, "src", "widgets.tsx"), []byte(files["src/widgets.tsx"]), 0o644); err != nil {
		t.Fatal(err)
	}
	nextBuild, err := compiler.TransformFSHMR(context.Background(), os.DirFS(dir), "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR disk next: %v", err)
	}
	upd, err := hmrUpdate(prevBuild, nextBuild, 1)
	if err != nil {
		t.Fatalf("CLI HMR update payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("HotUpdate on CLI artifact with Go-built payload: %v", err)
	}
	waitHMRContains(t, tt, ins, "cli-static-v2 sc=1", "CLI HMR updated UI")
	if !strings.Contains(hmrTexts(tt), "cli-count=1 cc=0") {
		t.Fatalf("CLI HMR store state lost: %q", hmrTexts(tt))
	}
}
