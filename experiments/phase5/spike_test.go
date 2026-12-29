package phase5

import (
	"context"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"regexp"
	stdruntime "runtime"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
	"github.com/evanw/esbuild/pkg/api"

	"mygotsx/adapter/mygo"
	"mygotsx/reconciler"
	"mygotsx/runtime"
)

//go:embed hmr_core_patch.js
var hmrCorePatch string

//go:embed kernel.js
var hmrKernelSource string

type spikeModule struct {
	id       string
	source   string
	code     string
	hash     string
	initHash string
}

var componentRE = regexp.MustCompile(`(?m)^\s*export\s+(default\s+)?function\b`)

func shortHash(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])[:16]
}

// initHashOf is a deliberately simple fixture-only approximation of "module
// code outside component functions": everything before the first exported
// function declaration. Production must get real segment metadata from the
// compiler.
func initHashOf(source string) string {
	loc := componentRE.FindStringIndex(source)
	if loc == nil {
		return shortHash(source)
	}
	return shortHash(source[:loc[0]])
}

func transformModule(t *testing.T, id, source string) spikeModule {
	t.Helper()
	loader := api.LoaderTSX
	if strings.HasSuffix(id, ".ts") {
		loader = api.LoaderTS
	}
	res := api.Transform(source, api.TransformOptions{
		Loader:          loader,
		Format:          api.FormatCommonJS,
		JSX:             api.JSXAutomatic,
		JSXImportSource: "@mygo-tsx/core",
		Platform:        api.PlatformNeutral,
		Target:          api.ES2022,
		Sourcefile:      id,
		LogLevel:        api.LogLevelSilent,
	})
	if len(res.Errors) > 0 {
		return spikeModule{id: id, source: source}
	}
	code := string(res.Code)
	return spikeModule{
		id:       id,
		source:   source,
		code:     code,
		hash:     shortHash(code),
		initHash: initHashOf(source),
	}
}

func resolveModuleSpec(from, spec string, ids map[string]bool) (string, error) {
	parts := strings.Split(from, "/")
	parts = parts[:len(parts)-1]
	for _, p := range strings.Split(spec, "/") {
		if p == "" || p == "." {
			continue
		}
		if p == ".." {
			if len(parts) > 0 {
				parts = parts[:len(parts)-1]
			}
			continue
		}
		parts = append(parts, p)
	}
	base := strings.Join(parts, "/")
	for _, cand := range []string{base, base + ".tsx", base + ".ts", base + ".js", base + "/index.tsx", base + "/index.ts"} {
		if ids[cand] {
			return cand, nil
		}
	}
	return "", fmt.Errorf("cannot resolve %q from %q", spec, from)
}

func importSpecifiers(source string) []string {
	var out []string
	re := regexp.MustCompile(`(?m)^\s*import\s+(?:[^;]*?\s+from\s+)?["'](\.[^"']+)["']`)
	for _, m := range re.FindAllStringSubmatch(source, -1) {
		out = append(out, m[1])
	}
	return out
}

func buildGenerationScript(t *testing.T, gen int, sources map[string]string) (string, error) {
	t.Helper()
	ids := make(map[string]bool, len(sources))
	for id := range sources {
		ids[id] = true
	}
	mods := make(map[string]spikeModule, len(sources))
	for id, src := range sources {
		m := transformModule(t, id, src)
		if m.code == "" {
			return "", fmt.Errorf("esbuild transform failed for %s", id)
		}
		mods[id] = m
	}
	order := make([]string, 0, len(ids))
	state := make(map[string]int, len(ids))
	var visit func(id string) error
	visit = func(id string) error {
		if state[id] != 0 {
			return nil
		}
		state[id] = 1
		for _, spec := range importSpecifiers(sources[id]) {
			dep, err := resolveModuleSpec(id, spec, ids)
			if err != nil {
				return err
			}
			if err := visit(dep); err != nil {
				return err
			}
		}
		state[id] = 2
		order = append(order, id)
		return nil
	}
	sortedIDs := make([]string, 0, len(ids))
	for id := range ids {
		sortedIDs = append(sortedIDs, id)
	}
	sort.Strings(sortedIDs)
	for _, id := range sortedIDs {
		if err := visit(id); err != nil {
			return "", err
		}
	}
	var b strings.Builder
	idJSON, _ := json.Marshal(order)
	fmt.Fprintf(&b, "globalThis.__mygo_hmr.begin(%d, %s);\n", gen, idJSON)
	for _, id := range order {
		m := mods[id]
		idS, _ := json.Marshal(m.id)
		hashS, _ := json.Marshal(m.hash)
		initS, _ := json.Marshal(m.initHash)
		fmt.Fprintf(&b, "globalThis.__mygo_hmr.module(%s, %s, %s, function (module, exports, require) {\n%s\n});\n", idS, hashS, initS, m.code)
	}
	b.WriteString("globalThis.__mygo_hmr.end();\n")
	return b.String(), nil
}

const bootstrapSource = `
import * as __core from "@mygo-tsx/core";
import { createKernel } from "hmr:kernel";

const kernel = createKernel(__core);
globalThis.__mygo_hmr = kernel;

export const __mygo_tsx_meta__ = __core.__mygo_tsx_meta__;

export function __mygo_mount(props) {
  props = props || {};
  if (typeof props.__hmrInitial === "string") {
    kernel.applyScript(props.__hmrInitial);
  }
  return kernel.mount(props.__hmrAppModule || "app.tsx", {});
}
export function __mygo_dispatch(cbId, payloadJson) {
  return __core.__dispatchEvent(cbId, payloadJson);
}
export function __mygo_hot_update(source) {
  return kernel.applyScript(source);
}
export function __mygo_hmr_stats() {
  return kernel.statsJson();
}
export function __mygo_hmr_probe(name) {
  return kernel.probe(name);
}
export function __mygo_export_dev_state() {
  return __core.__mygo_export_dev_state();
}
export function __mygo_restore_dev_state(state) {
  return __core.__mygo_restore_dev_state(state);
}
`

const jsxRuntimeShim = `export { jsx, jsxs, jsxDEV, Fragment } from "@mygo-tsx/core";`

type spikeHarness struct {
	t        *testing.T
	ctx      context.Context
	compiler *runtime.Compiler
	module   *runtime.Module
	session  *reconciler.Session
	adapter  *mygo.Adapter
	tester   *ui.Tester

	mu   sync.Mutex
	errs []error
}

func newSpikeHarness(t *testing.T, initialSources map[string]string, appID string) *spikeHarness {
	t.Helper()
	initialScript, err := buildGenerationScript(t, 0, initialSources)
	if err != nil {
		t.Fatalf("build initial generation: %v", err)
	}
	ctx := context.Background()
	compiler := runtime.NewCompiler()
	patchedCore := string(runtime.CoreVirtualSource()) + "\n" + hmrCorePatch
	mod, err := compiler.Compile(ctx, "hmr-bootstrap.js", []byte(bootstrapSource), map[string][]byte{
		"@mygo-tsx/core":             []byte(patchedCore),
		"@mygo-tsx/core/jsx-runtime": []byte(jsxRuntimeShim),
		"hmr:kernel":                 []byte(hmrKernelSource),
	})
	if err != nil {
		t.Fatalf("compile bootstrap: %v", err)
	}
	adapter := mygo.NewAdapter(mygo.Options{DevMode: true})
	h := &spikeHarness{t: t, ctx: ctx, compiler: compiler, module: mod, adapter: adapter}
	sess, err := reconciler.NewSession(ctx, reconciler.Options{
		Compiler:   compiler,
		Module:     mod,
		Dispatcher: adapter,
		Applier:    adapter,
		InitialProps: map[string]any{
			"__hmrInitial":   initialScript,
			"__hmrAppModule": appID,
		},
		ExecTimeout: 2 * time.Second,
		OnError: func(err error) {
			h.mu.Lock()
			h.errs = append(h.errs, err)
			h.mu.Unlock()
		},
	})
	if err != nil {
		t.Fatalf("NewSession: %v", err)
	}
	h.session = sess
	adapter.BeginSession(sess)
	adapter.SetOnEvent(func(nodeID uint32, event string, payload map[string]any) {
		sess.DispatchEvent(nodeID, event, payload)
	})
	rootID, err := sess.Mount(ctx)
	if err != nil {
		t.Fatalf("Mount: %v", err)
	}
	adapter.SetRoot(rootID)
	h.tester = ui.NewTester(func() { adapter.Render() }, 640, 400)
	return h
}

func (h *spikeHarness) close() {
	if h.tester != nil {
		h.tester.Close()
	}
	if h.session != nil {
		_ = h.session.Close()
	}
}

func (h *spikeHarness) wait(cond func() bool, what string) {
	h.t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		h.tester.Frame()
		if cond() {
			return
		}
		time.Sleep(5 * time.Millisecond)
	}
	h.tester.Frame()
	h.t.Fatalf("timeout waiting for %s; texts=%q", what, h.tester.Texts())
}

func (h *spikeHarness) click(label string, cond func() bool, what string) {
	h.t.Helper()
	if err := h.tester.Click(label); err != nil {
		h.t.Fatalf("click %q: %v", label, err)
	}
	h.wait(cond, what)
}

func (h *spikeHarness) apply(gen int, sources map[string]string) error {
	h.t.Helper()
	script, err := buildGenerationScript(h.t, gen, sources)
	if err != nil {
		return err
	}
	_, err = h.session.Script().Call(h.ctx, "__mygo_hot_update", script)
	h.tester.Frame()
	return err
}

func (h *spikeHarness) applyRaw(source string) error {
	h.t.Helper()
	_, err := h.session.Script().Call(h.ctx, "__mygo_hot_update", source)
	h.tester.Frame()
	return err
}

func (h *spikeHarness) stats() map[string]any {
	h.t.Helper()
	res, err := h.session.Script().Call(h.ctx, "__mygo_hmr_stats")
	if err != nil {
		h.t.Fatalf("stats call: %v", err)
	}
	raw, ok := res.(string)
	if !ok {
		h.t.Fatalf("stats = %T %#v", res, res)
	}
	var out map[string]any
	if err := json.Unmarshal([]byte(raw), &out); err != nil {
		h.t.Fatalf("stats json: %v (%s)", err, raw)
	}
	return out
}

func (h *spikeHarness) probe(name string) string {
	h.t.Helper()
	res, err := h.session.Script().Call(h.ctx, "__mygo_hmr_probe", name)
	if err != nil {
		h.t.Fatalf("probe %s: %v", name, err)
	}
	if res == nil {
		return "0"
	}
	return fmt.Sprint(res)
}

func renderCount(stats map[string]any, key string) int {
	renders, _ := stats["renders"].(map[string]any)
	if renders == nil {
		return -1
	}
	v, ok := renders[key].(float64)
	if !ok {
		return 0
	}
	return int(v)
}

func moduleEvals(stats map[string]any, id string) int {
	mods, _ := stats["modules"].(map[string]any)
	if mods == nil {
		return -1
	}
	m, ok := mods[id].(map[string]any)
	if !ok {
		return -1
	}
	v, _ := m["evals"].(float64)
	return int(v)
}

func hasModule(stats map[string]any, id string) bool {
	mods, _ := stats["modules"].(map[string]any)
	if mods == nil {
		return false
	}
	_, ok := mods[id]
	return ok
}

func num(stats map[string]any, key string) int {
	v, _ := stats[key].(float64)
	return int(v)
}

func requireRender(t *testing.T, stats map[string]any, key string, want int) {
	t.Helper()
	if got := renderCount(stats, key); got != want {
		t.Fatalf("render count %s = %d, want %d; renders=%v", key, got, want, stats["renders"])
	}
}

func requireEvals(t *testing.T, stats map[string]any, id string, want int) {
	t.Helper()
	if got := moduleEvals(stats, id); got != want {
		t.Fatalf("module %s evals = %d, want %d; modules=%v", id, got, want, stats["modules"])
	}
}

const storeV1 = `
import { signal } from "@mygo-tsx/core";
export const count = signal(0);
export function inc() { count.update((n: number) => n + 1); }
`

func widgetsV1(staticText, counterText string, withBanner bool) string {
	bannerImport := ""
	if withBanner {
		bannerImport = `import { Banner } from "./banner";` + "\n"
	}
	staticReturn := fmt.Sprintf(`return <Text>{"%s"}</Text>;`, staticText)
	if withBanner {
		staticReturn = fmt.Sprintf(`return (<><Text>{"%s"}</Text><Banner /></>);`, staticText)
	}
	return fmt.Sprintf(`
import { Button, Row, Text, onCleanup } from "@mygo-tsx/core";
import { count, inc } from "./store";
%s
export function CounterPanel() {
  onCleanup(() => { globalThis.__hmrCleanups = (globalThis.__hmrCleanups || 0) + 1; });
  return (
    <Row>
      <Button onClick={() => inc()}>Inc</Button>
      <Text>{() => "%s" + count.get()}</Text>
    </Row>
  );
}
export function StaticPanel() {
  %s
}
`, bannerImport, counterText, staticReturn)
}

const appV1 = `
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

const bannerV1 = `
import { Text, onCleanup } from "@mygo-tsx/core";
export function Banner() {
  onCleanup(() => { globalThis.__hmrCleanups = (globalThis.__hmrCleanups || 0) + 1; });
  return <Text>{"banner-v1"}</Text>;
}
export function __hmr_dispose() {
  globalThis.__hmrModuleDisposes = (globalThis.__hmrModuleDisposes || 0) + 1;
}
`

func TestHotUpdatePreservesStateAndRerendersOnlyChangedComponents(t *testing.T) {
	sources := map[string]string{
		"store.ts":    storeV1,
		"widgets.tsx": widgetsV1("static-v1", "count=", false),
		"app.tsx":     appV1,
	}
	h := newSpikeHarness(t, sources, "app.tsx")
	defer h.close()
	h.wait(func() bool {
		return h.tester.HasExactText("count=0") && h.tester.HasExactText("static-v1")
	}, "initial UI")

	initialStats := h.stats()
	requireRender(t, initialStats, "app.tsx#default", 1)
	requireRender(t, initialStats, "widgets.tsx#CounterPanel", 1)
	requireRender(t, initialStats, "widgets.tsx#StaticPanel", 1)
	requireEvals(t, initialStats, "store.ts", 1)
	requireEvals(t, initialStats, "widgets.tsx", 1)
	requireEvals(t, initialStats, "app.tsx", 1)
	initialNodes := h.session.NodeCount()
	t.Logf("PHASE5_SPIKE initial nodes=%d stats=%v", initialNodes, initialStats)

	// Signal state changes through the real bridge while no component rerenders.
	h.click("Inc", func() bool { return h.tester.HasExactText("count=1") }, "count=1")
	stats := h.stats()
	requireRender(t, stats, "widgets.tsx#CounterPanel", 1)
	requireRender(t, stats, "widgets.tsx#StaticPanel", 1)

	// g1: only StaticPanel render code changes. initHash and CounterPanel code
	// stay identical, so only the StaticPanel instance rerenders; the store
	// module is not re-evaluated and its signal state survives.
	sources["widgets.tsx"] = widgetsV1("static-v2", "count=", false)
	if err := h.apply(1, sources); err != nil {
		t.Fatalf("g1 apply: %v", err)
	}
	h.wait(func() bool { return h.tester.HasExactText("static-v2") }, "static-v2")
	if !h.tester.HasExactText("count=1") {
		t.Fatalf("store signal state lost after g1: %q", h.tester.Texts())
	}
	stats = h.stats()
	if got := num(stats, "generation"); got != 1 {
		t.Fatalf("generation = %d, want 1", got)
	}
	if got := num(stats, "lastChangedInstances"); got != 1 {
		t.Fatalf("g1 changed instances = %d, want 1", got)
	}
	requireRender(t, stats, "app.tsx#default", 1)
	requireRender(t, stats, "widgets.tsx#CounterPanel", 1)
	requireRender(t, stats, "widgets.tsx#StaticPanel", 2)
	requireEvals(t, stats, "store.ts", 1)
	requireEvals(t, stats, "widgets.tsx", 2)
	requireEvals(t, stats, "app.tsx", 1)

	// g2: only CounterPanel render code changes. StaticPanel must stay mounted
	// and App must not rerender; the old CounterPanel owner cleanup runs and
	// the new reactive effect reflects later signal writes.
	sources["widgets.tsx"] = widgetsV1("static-v2", "counter-v2:", false)
	if err := h.apply(2, sources); err != nil {
		t.Fatalf("g2 apply: %v", err)
	}
	h.wait(func() bool { return h.tester.HasExactText("counter-v2:1") }, "counter-v2:1")
	if !h.tester.HasExactText("static-v2") {
		t.Fatalf("StaticPanel lost after g2: %q", h.tester.Texts())
	}
	if got := h.probe("__hmrCleanups"); got != "1" {
		t.Fatalf("component onCleanup after rerender = %q, want 1", got)
	}
	stats = h.stats()
	if got := num(stats, "lastChangedInstances"); got != 1 {
		t.Fatalf("g2 changed instances = %d, want 1", got)
	}
	requireRender(t, stats, "app.tsx#default", 1)
	requireRender(t, stats, "widgets.tsx#CounterPanel", 2)
	requireRender(t, stats, "widgets.tsx#StaticPanel", 2)
	requireEvals(t, stats, "store.ts", 1)
	requireEvals(t, stats, "widgets.tsx", 3)
	h.click("Inc", func() bool { return h.tester.HasExactText("counter-v2:2") }, "counter-v2:2")

	// g3: add a brand-new Banner module and import it from widgets. Because the
	// module-level (outside-component) code changed (new import), both widgets
	// component signatures change and rerender; the new module mounts its
	// component for the first time. Store state still survives.
	sources["banner.tsx"] = bannerV1
	sources["widgets.tsx"] = widgetsV1("static-v3", "counter-v2:", true)
	if err := h.apply(3, sources); err != nil {
		t.Fatalf("g3 apply: %v", err)
	}
	h.wait(func() bool {
		return h.tester.HasExactText("static-v3") && h.tester.HasExactText("banner-v1")
	}, "added Banner module")
	if !h.tester.HasExactText("counter-v2:2") {
		t.Fatalf("store state lost after g3: %q", h.tester.Texts())
	}
	stats = h.stats()
	if !hasModule(stats, "banner.tsx") {
		t.Fatal("banner module missing after g3")
	}
	if got := num(stats, "lastChangedInstances"); got != 2 {
		t.Fatalf("g3 changed instances = %d, want 2 (both widgets components rerender on initHash change)", got)
	}
	requireRender(t, stats, "app.tsx#default", 1)
	requireRender(t, stats, "widgets.tsx#CounterPanel", 3)
	requireRender(t, stats, "widgets.tsx#StaticPanel", 3)
	requireRender(t, stats, "banner.tsx#Banner", 1)
	requireEvals(t, stats, "store.ts", 1)
	requireEvals(t, stats, "banner.tsx", 1)
	requireEvals(t, stats, "widgets.tsx", 4)

	// g4: a changed module throws while evaluating. The transaction restores
	// module factories/proxy targets, the old UI stays intact and interactive.
	badSources := map[string]string{}
	for id, src := range sources {
		badSources[id] = src
	}
	badSources["widgets.tsx"] = "throw new Error(\"hot-eval-boom\");\n" + sources["widgets.tsx"]
	err := h.apply(4, badSources)
	if err == nil || !strings.Contains(err.Error(), "hot-eval-boom") {
		t.Fatalf("failed update error = %v, want hot-eval-boom", err)
	}
	h.tester.Frame()
	if !h.tester.HasExactText("static-v3") || !h.tester.HasExactText("banner-v1") || !h.tester.HasExactText("counter-v2:2") {
		t.Fatalf("failed update changed old UI: %q", h.tester.Texts())
	}
	stats = h.stats()
	if got := num(stats, "generation"); got != 3 {
		t.Fatalf("generation after failed update = %d, want 3", got)
	}
	if got := num(stats, "rollbacks"); got != 1 {
		t.Fatalf("rollbacks after failed update = %d, want 1", got)
	}
	requireRender(t, stats, "widgets.tsx#StaticPanel", 3)
	requireRender(t, stats, "banner.tsx#Banner", 1)
	h.click("Inc", func() bool { return h.tester.HasExactText("counter-v2:3") }, "old UI interactive after rollback")

	// Compile failure of an injected hot script (new Function syntax error)
	// leaves registry state, UI and generation untouched.
	if err := h.applyRaw("globalThis.__mygo_hmr.begin(99, []); function("); err == nil {
		t.Fatal("syntax-broken hot script succeeded")
	}
	h.tester.Frame()
	if !h.tester.HasExactText("static-v3") || !h.tester.HasExactText("counter-v2:3") {
		t.Fatalf("syntax failure changed old UI: %q", h.tester.Texts())
	}
	stats = h.stats()
	if got := num(stats, "compileFailures"); got != 1 {
		t.Fatalf("compileFailures = %d, want 1", got)
	}
	if got := num(stats, "generation"); got != 3 {
		t.Fatalf("generation after syntax failure = %d, want 3", got)
	}
	if got := num(stats, "rollbacks"); got != 1 {
		t.Fatalf("rollbacks after syntax failure = %d, want 1", got)
	}

	// g5: remove the Banner module and its import. The removed module's
	// explicit dispose hook and its component cleanup both run; state survives.
	delete(sources, "banner.tsx")
	sources["widgets.tsx"] = widgetsV1("static-v4", "counter-v2:", false)
	if err := h.apply(5, sources); err != nil {
		t.Fatalf("g5 apply: %v", err)
	}
	h.wait(func() bool { return h.tester.HasExactText("static-v4") }, "static-v4")
	if !h.tester.HasExactText("counter-v2:3") {
		t.Fatalf("store state lost after g5: %q", h.tester.Texts())
	}
	if h.tester.HasExactText("banner-v1") {
		t.Fatalf("removed Banner still rendered: %q", h.tester.Texts())
	}
	stats = h.stats()
	if hasModule(stats, "banner.tsx") {
		t.Fatal("banner module still present after removal")
	}
	if got := h.probe("__hmrModuleDisposes"); got != "1" {
		t.Fatalf("removed module dispose calls = %q, want 1", got)
	}
	if got := num(stats, "disposeErrors"); got != 0 {
		t.Fatalf("disposeErrors = %d", got)
	}
	// CounterPanel + StaticPanel + Banner cleanups: Counter twice from g2/g3,
	// Static from Banner? Banner cleanup once; at least 3.
	if got := h.probe("__hmrCleanups"); got == "0" || got == "" {
		t.Fatalf("component cleanups did not run: %q", got)
	}
	requireEvals(t, stats, "store.ts", 1)
	h.click("Inc", func() bool { return h.tester.HasExactText("counter-v2:4") }, "interactive after module removal")
	if h.session.Err() != nil {
		t.Fatalf("session Err after flow: %v", h.session.Err())
	}
	h.mu.Lock()
	errs := append([]error(nil), h.errs...)
	h.mu.Unlock()
	t.Logf("PHASE5_SPIKE final nodes=%d (initial=%d) cleanups=%s disposes=%s errs=%v stats=%v",
		h.session.NodeCount(), initialNodes, h.probe("__hmrCleanups"), h.probe("__hmrModuleDisposes"), errs, stats)
}

func TestParentComponentUpdateRemountsChildSubtree(t *testing.T) {
	store := `
import { signal } from "@mygo-tsx/core";
export const count = signal(0);
export function inc() { count.update((n: number) => n + 1); }
`
	leaf := `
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
	app := func(version string) string {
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
	sources := map[string]string{
		"store.ts": store,
		"leaf.tsx": leaf,
		"app.tsx":  app("app-v1"),
	}
	h := newSpikeHarness(t, sources, "app.tsx")
	defer h.close()
	h.wait(func() bool {
		return h.tester.HasExactText("app-v1") && h.tester.HasExactText("local=5 count=0")
	}, "initial UI")
	h.click("Local", func() bool { return h.tester.HasExactText("local=6 count=0") }, "local signal 6")
	h.click("Inc", func() bool { return h.tester.HasExactText("local=6 count=1") }, "store signal 1")
	if err := h.apply(1, map[string]string{
		"store.ts": store,
		"leaf.tsx": leaf,
		"app.tsx":  app("app-v2"),
	}); err != nil {
		t.Fatalf("parent update: %v", err)
	}
	h.wait(func() bool { return h.tester.HasExactText("app-v2") }, "app-v2")
	// Spike limitation evidence: core has no descriptor/component tree
	// reconciliation, so an App rerender remounts its whole subtree. The
	// module-level store survives, the local signal inside Leaf resets.
	if !h.tester.HasExactText("local=5 count=1") {
		t.Fatalf("expected remounted Leaf with reset local signal and preserved store, texts=%q", h.tester.Texts())
	}
	stats := h.stats()
	requireRender(t, stats, "app.tsx#default", 2)
	requireRender(t, stats, "leaf.tsx#Leaf", 2)
	requireEvals(t, stats, "store.ts", 1)
	requireEvals(t, stats, "leaf.tsx", 1)
	requireEvals(t, stats, "app.tsx", 2)
	t.Logf("PHASE5_SPIKE parent rerender remounted child: renders=%v evals leaf=%d app=%d store=%d",
		stats["renders"], moduleEvals(stats, "leaf.tsx"), moduleEvals(stats, "app.tsx"), moduleEvals(stats, "store.ts"))
}

func TestRepeatedHotUpdatesBounded(t *testing.T) {
	sources := map[string]string{
		"store.ts":    storeV1,
		"widgets.tsx": widgetsV1("static-0", "count=", false),
		"app.tsx":     appV1,
	}
	h := newSpikeHarness(t, sources, "app.tsx")
	defer h.close()
	h.wait(func() bool {
		return h.tester.HasExactText("count=0") && h.tester.HasExactText("static-0")
	}, "initial UI")
	h.click("Inc", func() bool { return h.tester.HasExactText("count=1") }, "count=1")
	baselineNodes := h.session.NodeCount()
	baselineCallbacks := h.session.CallbackCount()
	goroutinesBefore := stdruntime.NumGoroutine()
	const rounds = 100
	start := time.Now()
	for i := 1; i <= rounds; i++ {
		sources["widgets.tsx"] = widgetsV1(fmt.Sprintf("static-%d", i), "count=", false)
		if err := h.apply(i, sources); err != nil {
			t.Fatalf("round %d apply: %v", i, err)
		}
		h.tester.Frame()
		if got := h.session.NodeCount(); got != baselineNodes {
			t.Fatalf("round %d live NodeIDs = %d, want %d (handle leak)", i, got, baselineNodes)
		}
		if got := h.session.CallbackCount(); got != baselineCallbacks {
			t.Fatalf("round %d live callbacks = %d, want %d", i, got, baselineCallbacks)
		}
	}
	elapsed := time.Since(start)
	stdruntime.GC()
	goroutinesAfter := stdruntime.NumGoroutine()
	h.wait(func() bool { return h.tester.HasExactText("static-100") }, "static-100")
	if !h.tester.HasExactText("count=1") {
		t.Fatalf("store state lost after repeated updates: %q", h.tester.Texts())
	}
	stats := h.stats()
	if got := num(stats, "rollbacks"); got != 0 {
		t.Fatalf("rollbacks = %d, want 0", got)
	}
	if got := num(stats, "generation"); got != rounds {
		t.Fatalf("generation = %d, want %d", got, rounds)
	}
	requireRender(t, stats, "widgets.tsx#StaticPanel", rounds+1)
	requireRender(t, stats, "widgets.tsx#CounterPanel", 1)
	requireRender(t, stats, "app.tsx#default", 1)
	requireEvals(t, stats, "store.ts", 1)
	if goroutinesAfter > goroutinesBefore+2 {
		t.Fatalf("goroutines grew: before=%d after=%d", goroutinesBefore, goroutinesAfter)
	}
	t.Logf("PHASE5_SPIKE repeated %d updates: %s total, %.2fms avg; nodes=%d callbacks=%d goroutines=%d->%d",
		rounds, elapsed, float64(elapsed.Microseconds())/float64(rounds)/1000.0, baselineNodes, baselineCallbacks, goroutinesBefore, goroutinesAfter)
}
