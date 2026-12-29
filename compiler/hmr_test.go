package compiler_test

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"testing/fstest"

	"mygotsx/compiler"
	"mygotsx/protocol"
)

func hmrFiles(files map[string]string) fstest.MapFS {
	m := make(fstest.MapFS, len(files))
	for name, content := range files {
		m[name] = &fstest.MapFile{Data: []byte(content)}
	}
	return m
}

const hmrCompilerStore = `
import { signal } from "@mygo-tsx/core";
export const count = signal(0);
export function inc() { count.update((n: number) => n + 1); }
`

func hmrCompilerWidgets(staticText string, withBanner bool) string {
	bannerImport := ""
	banner := ""
	if withBanner {
		bannerImport = `import { Banner } from "./banner";` + "\n"
		banner = `<Banner />`
	}
	return `
import { Button, Row, Text } from "@mygo-tsx/core";
import { count, inc } from "./store";
` + bannerImport + `
export function CounterPanel() {
  return <Row><Button onClick={() => inc()}>Inc</Button><Text>{() => "count=" + count.get()}</Text></Row>;
}
export const ArrowPanel = () => <Text>{"arrow"}</Text>;
export function StaticPanel() {
  return <Row><Text>{"` + staticText + `"}</Text>` + banner + `</Row>;
}
`
}

const hmrCompilerApp = `
import { Column } from "@mygo-tsx/core";
import { CounterPanel, StaticPanel } from "./widgets";
export default function App() {
  return <Column><StaticPanel /><CounterPanel /></Column>;
}
`

const hmrCompilerBanner = `
import { Text } from "@mygo-tsx/core";
export function Banner() { return <Text>{"banner"}</Text>; }
export function __hmr_dispose() {}
`

func TestTransformFSHMRMetadataAndDelta(t *testing.T) {
	ctx := context.Background()
	base := map[string]string{
		"src/store.ts":    hmrCompilerStore,
		"src/widgets.tsx": hmrCompilerWidgets("static-v1", false),
		"src/ui.tsx":      hmrCompilerApp,
	}
	build, err := compiler.TransformFSHMR(ctx, hmrFiles(base), "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR: %v", err)
	}
	if build.EntryID != "src/ui.tsx" {
		t.Fatalf("entry id = %q", build.EntryID)
	}
	if len(build.Modules) != 3 {
		t.Fatalf("modules = %d, want 3", len(build.Modules))
	}
	// Dependency-topological order: store before widgets before ui.
	order := []string{build.Modules[0].ID, build.Modules[1].ID, build.Modules[2].ID}
	wantOrder := []string{"src/store.ts", "src/widgets.tsx", "src/ui.tsx"}
	for i := range wantOrder {
		if order[i] != wantOrder[i] {
			t.Fatalf("module order = %v, want %v", order, wantOrder)
		}
	}
	byID := map[string]compiler.HMRModule{}
	for _, m := range build.Modules {
		byID[m.ID] = m
		if len(m.Hash) != 16 || len(m.InitHash) != 16 || m.Code == "" {
			t.Fatalf("module %s metadata incomplete: hash=%q init=%q codeLen=%d", m.ID, m.Hash, m.InitHash, len(m.Code))
		}
	}
	store := byID["src/store.ts"]
	if len(store.Components) != 0 {
		t.Fatalf("store lowercase functions must not be component metadata: %v", store.Components)
	}
	widgets := byID["src/widgets.tsx"]
	if len(widgets.Deps) != 1 || widgets.Deps[0] != "src/store.ts" {
		t.Fatalf("widgets deps = %v", widgets.Deps)
	}
	for _, name := range []string{"CounterPanel", "StaticPanel", "ArrowPanel"} {
		if widgets.Components[name] == "" {
			t.Fatalf("widgets component metadata missing %q: %v", name, widgets.Components)
		}
	}
	if _, exists := widgets.Components["__hmr_dispose"]; exists {
		t.Fatal("dispose hook treated as component")
	}
	app := byID["src/ui.tsx"]
	if app.Components["default"] == "" {
		t.Fatalf("default component metadata missing: %v", app.Components)
	}
	if app.Deps[0] != "src/widgets.tsx" {
		t.Fatalf("app deps = %v", app.Deps)
	}

	meta, found, err := protocol.ParseMeta(build.Bootstrap)
	if err != nil || !found {
		t.Fatalf("bootstrap meta found=%v err=%v", found, err)
	}
	if meta.Format != protocol.FormatHMR || meta.HMRSchema != 1 || meta.EntryID != "src/ui.tsx" {
		t.Fatalf("bootstrap meta = %+v", meta)
	}
	if !strings.Contains(string(build.Bootstrap), `__mygo_hmr_kernel.module("src/widgets.tsx"`) {
		t.Fatal("bootstrap missing widgets registry call")
	}

	// Component-only change: module hash changes, initHash and CounterPanel
	// segment hash stay identical, StaticPanel hash changes.
	changed := map[string]string{}
	for k, v := range base {
		changed[k] = v
	}
	changed["src/widgets.tsx"] = hmrCompilerWidgets("static-v2", false)
	next, err := compiler.TransformFSHMR(ctx, hmrFiles(changed), "src/ui.tsx")
	if err != nil {
		t.Fatalf("second TransformFSHMR: %v", err)
	}
	prevWidgets := byID["src/widgets.tsx"]
	nextWidgets := mapByID(next)["src/widgets.tsx"]
	if prevWidgets.Hash == nextWidgets.Hash {
		t.Fatal("module hash did not change")
	}
	if prevWidgets.InitHash != nextWidgets.InitHash {
		t.Fatalf("initHash changed for component-only edit: %q -> %q", prevWidgets.InitHash, nextWidgets.InitHash)
	}
	if prevWidgets.Components["CounterPanel"] != nextWidgets.Components["CounterPanel"] {
		t.Fatal("unchanged CounterPanel component hash changed")
	}
	if prevWidgets.Components["StaticPanel"] == nextWidgets.Components["StaticPanel"] {
		t.Fatal("changed StaticPanel component hash stayed equal")
	}

	// Delta script carries only the changed module factory and full active list.
	script, manifestJSON, err := compiler.BuildHMRUpdate(build, next, 2)
	if err != nil {
		t.Fatalf("BuildHMRUpdate: %v", err)
	}
	scriptText := string(script)
	if !strings.Contains(scriptText, "__hmr.begin(2,") {
		t.Fatalf("script missing begin(2): %s", scriptText[:min(len(scriptText), 200)])
	}
	if !strings.Contains(scriptText, `__hmr.module("src/widgets.tsx"`) {
		t.Fatal("script missing changed widgets factory")
	}
	if strings.Contains(scriptText, `__hmr.module("src/store.ts"`) || strings.Contains(scriptText, `__hmr.module("src/ui.tsx"`) {
		t.Fatal("delta script repeated unchanged module factories")
	}
	var manifest compiler.HMRManifest
	if err := json.Unmarshal(manifestJSON, &manifest); err != nil {
		t.Fatalf("manifest JSON: %v", err)
	}
	if manifest.HMRSchema != 1 || manifest.Generation != 2 || manifest.Entry != "src/ui.tsx" {
		t.Fatalf("manifest = %+v", manifest)
	}
	if len(manifest.UpdatedModules) != 1 || manifest.UpdatedModules[0] != "src/widgets.tsx" {
		t.Fatalf("manifest updated = %v", manifest.UpdatedModules)
	}
	if manifest.BaseGeneration != 1 || len(manifest.PrevHashes) != 3 || manifest.PrevHashes["src/widgets.tsx"] != prevWidgets.Hash {
		t.Fatalf("manifest baseline = base %d prevHashes %v, want base 1 and widgets hash %s", manifest.BaseGeneration, manifest.PrevHashes, prevWidgets.Hash)
	}
	if !strings.Contains(scriptText, `"baseGeneration":1`) || !strings.Contains(scriptText, `"prevHashes"`) {
		t.Fatalf("update script missing baseline metadata: %s", scriptText)
	}
	if len(manifest.ActiveModuleIDs) != 3 || len(manifest.RemovedModules) != 0 {
		t.Fatalf("manifest active/removed = %v / %v", manifest.ActiveModuleIDs, manifest.RemovedModules)
	}

	// Adding Banner: update includes the new module and widgets (import change
	// changes initHash too).
	added := map[string]string{}
	for k, v := range changed {
		added[k] = v
	}
	added["src/banner.tsx"] = hmrCompilerBanner
	added["src/widgets.tsx"] = hmrCompilerWidgets("static-v2", true)
	withBanner, err := compiler.TransformFSHMR(ctx, hmrFiles(added), "src/ui.tsx")
	if err != nil {
		t.Fatalf("added Banner build: %v", err)
	}
	script, manifestJSON, err = compiler.BuildHMRUpdate(next, withBanner, 3)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(script), `__hmr.module("src/banner.tsx"`) {
		t.Fatal("added module missing from update script")
	}
	if err := json.Unmarshal(manifestJSON, &manifest); err != nil {
		t.Fatal(err)
	}
	if len(manifest.UpdatedModules) != 2 {
		t.Fatalf("added update updatedModules = %v, want banner + widgets", manifest.UpdatedModules)
	}
	// Removing Banner lists it in removedModules and active excludes it.
	removed := map[string]string{}
	for k, v := range added {
		removed[k] = v
	}
	delete(removed, "src/banner.tsx")
	removed["src/widgets.tsx"] = hmrCompilerWidgets("static-v2", false)
	withoutBanner, err := compiler.TransformFSHMR(ctx, hmrFiles(removed), "src/ui.tsx")
	if err != nil {
		t.Fatal(err)
	}
	script, manifestJSON, err = compiler.BuildHMRUpdate(withBanner, withoutBanner, 4)
	if err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(manifestJSON, &manifest); err != nil {
		t.Fatal(err)
	}
	if len(manifest.RemovedModules) != 1 || manifest.RemovedModules[0] != "src/banner.tsx" {
		t.Fatalf("removed modules = %v", manifest.RemovedModules)
	}
	if strings.Contains(string(script), `__hmr.module("src/banner.tsx"`) {
		t.Fatal("removed module still in update script")
	}
	for _, id := range manifest.ActiveModuleIDs {
		if id == "src/banner.tsx" {
			t.Fatal("removed module still active")
		}
	}
}

func hmrModuleIDs(mods []compiler.HMRModule) []string {
	out := make([]string, len(mods))
	for i, m := range mods {
		out[i] = m.ID
	}
	return out
}

func TestTransformFSHMRBundlesPackageSource(t *testing.T) {
	project := hmrFiles(map[string]string{
		"src/ui.tsx": `import { Column } from "@mygo-tsx/core";
import { Panel } from "mygoui-tsx";
export default function App() { return <Column><Panel label="pkg-ok" /></Column>; }
`,
	})
	pkg := hmrFiles(map[string]string{
		"src/index.ts":  `export { Panel } from "./panel";`,
		"src/panel.tsx": `import { Text } from "@mygo-tsx/core"; export function Panel(props: { label: string }) { return <Text>{props.label}</Text>; }`,
	})
	build, err := compiler.TransformFSHMR(context.Background(), project, "src/ui.tsx",
		compiler.PackageSource{Specifier: "mygoui-tsx", FS: pkg, Entry: "src/index.ts"})
	if err != nil {
		t.Fatalf("TransformFSHMR: %v", err)
	}
	if len(build.Externals) != 0 {
		t.Fatalf("externals = %v, want bundled package (no host external)", build.Externals)
	}
	byID := mapByID(build)
	for _, id := range []string{
		"src/ui.tsx",
		"__mygo_pkg__/mygoui-tsx/src/index.ts",
		"__mygo_pkg__/mygoui-tsx/src/panel.tsx",
	} {
		if _, ok := byID[id]; !ok {
			t.Fatalf("missing module %q in %v", id, hmrModuleIDs(build.Modules))
		}
	}
	ui := byID["src/ui.tsx"]
	if !strings.Contains(ui.Code, `require("../__mygo_pkg__/mygoui-tsx/src/index.ts")`) {
		t.Fatalf("ui factory did not rewrite package require:\n%s", ui.Code)
	}
	if len(ui.Deps) != 1 || ui.Deps[0] != "__mygo_pkg__/mygoui-tsx/src/index.ts" {
		t.Fatalf("ui deps = %v", ui.Deps)
	}
	bootstrap := string(build.Bootstrap)
	if strings.Contains(bootstrap, `from "mygoui-tsx"`) {
		t.Fatalf("bootstrap still leaves mygoui-tsx external:\n%s", bootstrap[:min(len(bootstrap), 400)])
	}
	if !strings.Contains(bootstrap, `__mygo_hmr_kernel.module("__mygo_pkg__/mygoui-tsx/src/index.ts"`) {
		t.Fatalf("bootstrap missing bundled package module registration")
	}

	// Missing package entry fails clearly instead of silently externalizing.
	_, err = compiler.TransformFSHMR(context.Background(), project, "src/ui.tsx",
		compiler.PackageSource{Specifier: "mygoui-tsx", FS: hmrFiles(map[string]string{"nope.ts": "export {};"}), Entry: "src/index.ts"})
	var ce *protocol.CompileError
	if !errors.As(err, &ce) || !strings.Contains(ce.Message, "mygoui-tsx") {
		t.Fatalf("missing package entry error = %T (%v), want CompileError", err, err)
	}
}

func TestTransformFSHMRPackageSubpathAndValidation(t *testing.T) {
	project := hmrFiles(map[string]string{
		"src/ui.tsx": `import { Panel } from "mygoui-tsx/src/widgets";
export default function App() { return <Panel />; }
`,
	})
	pkg := hmrFiles(map[string]string{
		"src/index.ts":          `export const root = 1;`,
		"src/widgets/index.tsx": `export function Panel() { return <div />; }`,
	})
	build, err := compiler.TransformFSHMR(context.Background(), project, "src/ui.tsx",
		compiler.PackageSource{Specifier: "mygoui-tsx", FS: pkg})
	if err != nil {
		t.Fatalf("TransformFSHMR subpath: %v", err)
	}
	if _, ok := mapByID(build)["__mygo_pkg__/mygoui-tsx/src/widgets/index.tsx"]; !ok {
		t.Fatalf("subpath package module missing: %v", hmrModuleIDs(build.Modules))
	}
	_, err = compiler.TransformFSHMR(context.Background(), project, "src/ui.tsx",
		compiler.PackageSource{Specifier: " mygoui-tsx ", FS: pkg},
		compiler.PackageSource{Specifier: "mygoui-tsx", FS: pkg})
	var ce *protocol.CompileError
	if !errors.As(err, &ce) || !strings.Contains(ce.Message, "duplicate package specifier") {
		t.Fatalf("duplicate package error = %T (%v)", err, err)
	}
}

func mapByID(b *compiler.HMRBuild) map[string]compiler.HMRModule {
	m := map[string]compiler.HMRModule{}
	for _, mod := range b.Modules {
		m[mod.ID] = mod
	}
	return m
}

func TestBuildHMRUpdateBaselineMetadata(t *testing.T) {
	ctx := context.Background()
	files := map[string]string{
		"src/store.ts":    hmrCompilerStore,
		"src/widgets.tsx": hmrCompilerWidgets("static-v1", false),
		"src/ui.tsx":      hmrCompilerApp,
	}
	prev, err := compiler.TransformFSHMR(ctx, hmrFiles(files), "src/ui.tsx")
	if err != nil {
		t.Fatal(err)
	}
	files["src/widgets.tsx"] = hmrCompilerWidgets("static-v2", false)
	next, err := compiler.TransformFSHMR(ctx, hmrFiles(files), "src/ui.tsx")
	if err != nil {
		t.Fatal(err)
	}
	script, manifestJSON, err := compiler.BuildHMRUpdate(prev, next, 1)
	if err != nil {
		t.Fatalf("BuildHMRUpdate: %v", err)
	}
	var manifest compiler.HMRManifest
	if err := json.Unmarshal(manifestJSON, &manifest); err != nil {
		t.Fatal(err)
	}
	if manifest.BaseGeneration != 0 || len(manifest.PrevHashes) != len(prev.Modules) {
		t.Fatalf("baseline manifest = base %d prevHashes %v", manifest.BaseGeneration, manifest.PrevHashes)
	}
	for _, m := range prev.Modules {
		if manifest.PrevHashes[m.ID] != m.Hash {
			t.Fatalf("prevHashes[%s] = %q, want %q", m.ID, manifest.PrevHashes[m.ID], m.Hash)
		}
	}
	if !strings.Contains(string(script), `"baseGeneration":0`) || !strings.Contains(string(script), `"prevHashes":{`) {
		t.Fatalf("script missing baseline info:\n%s", script)
	}
	// nil prev sends a full graph with an empty baseline hash set (a runtime
	// kernel with any committed module will reject it as a missing baseline).
	_, nilManifestJSON, err := compiler.BuildHMRUpdate(nil, next, 1)
	if err != nil {
		t.Fatalf("BuildHMRUpdate(nil prev): %v", err)
	}
	var nilManifest compiler.HMRManifest
	if err := json.Unmarshal(nilManifestJSON, &nilManifest); err != nil {
		t.Fatal(err)
	}
	if nilManifest.BaseGeneration != 0 || nilManifest.PrevHashes == nil || len(nilManifest.PrevHashes) != 0 {
		t.Fatalf("nil-prev baseline = base %d prevHashes %#v", nilManifest.BaseGeneration, nilManifest.PrevHashes)
	}
	if _, _, err := compiler.BuildHMRUpdate(prev, next, 0); err == nil || !strings.Contains(err.Error(), "generation") {
		t.Fatalf("zero generation error = %v", err)
	}
}

func TestTransformFSHMRStateCellInstrumentation(t *testing.T) {
	src := map[string]string{
		"ui.tsx": `import { signal, Text } from "@mygo-tsx/core";
const top = signal(0);
function helper() { const inner = signal(1); return inner; }
const arrow = () => signal(2);
export function Comp() { const local = signal(3); return <Text>{() => String(local.get())}</Text>; }
export default function App() { return <Text>{() => String(top.get())}</Text>; }
`,
	}
	build, err := compiler.TransformFSHMR(context.Background(), hmrFiles(src), "ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR: %v", err)
	}
	code := build.Modules[0].Code
	if strings.Count(code, "__mygo_hmr_state") != 1 || !strings.Contains(code, "__mygo_hmr_state)(0, () =>") {
		t.Fatalf("top-level signal call was not wrapped as the only state cell:\n%s", code)
	}
	if !strings.Contains(code, `require("@mygo-tsx/core")`) {
		t.Fatalf("instrumented module missing injected core import:\n%s", code)
	}
	// Calls inside helper functions, arrow functions and component bodies are
	// not top-level state cells and must not be wrapped.
	if strings.Contains(code, "siteId") || strings.Contains(code, "__mygo_hmr_state)(1") || strings.Contains(code, "__mygo_hmr_state)(2") || strings.Contains(code, "__mygo_hmr_state)(3") {
		t.Fatalf("non-top-level signal call wrapped as state cell:\n%s", code)
	}
	// Changing only a component body in a module with a top-level state cell
	// keeps initHash stable (so the cell is preserved at runtime).
	src2 := map[string]string{
		"ui.tsx": `import { signal, Text } from "@mygo-tsx/core";
const top = signal(0);
function helper() { const inner = signal(1); return inner; }
const arrow = () => signal(2);
export function Comp() { const local = signal(3); return <Text>{() => "v2:" + String(local.get())}</Text>; }
export default function App() { return <Text>{() => String(top.get())}</Text>; }
`,
	}
	build2, err := compiler.TransformFSHMR(context.Background(), hmrFiles(src2), "ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR v2: %v", err)
	}
	if build.Modules[0].InitHash != build2.Modules[0].InitHash {
		t.Fatalf("initHash changed on component-only edit: %q -> %q", build.Modules[0].InitHash, build2.Modules[0].InitHash)
	}
	if build.Modules[0].Hash == build2.Modules[0].Hash {
		t.Fatal("module hash did not change on component-only edit")
	}
}

func TestTransformFSHMRErrors(t *testing.T) {
	ctx := context.Background()
	// Circular local imports are rejected explicitly in M1.
	cycle := map[string]string{
		"a.ts": `import { b } from "./b"; export function A() { return b; }`,
		"b.ts": `import { a } from "./a"; export function B() { return a; }`,
	}
	_, err := compiler.TransformFSHMR(ctx, hmrFiles(cycle), "a.ts")
	var ce *protocol.CompileError
	if !errors.As(err, &ce) || !strings.Contains(ce.Message, "circular") {
		t.Fatalf("cycle error = %T (%v), want CompileError circular", err, err)
	}
	// Syntax errors report structured CompileError.
	syntax := map[string]string{"ui.tsx": `export default function App() { return <Text>; }`}
	_, err = compiler.TransformFSHMR(ctx, hmrFiles(syntax), "ui.tsx")
	if !errors.As(err, &ce) {
		t.Fatalf("syntax error = %T (%v), want *CompileError", err, err)
	}
	// Missing relative import.
	missing := map[string]string{"ui.tsx": `import { X } from "./nope"; export default function App() { return <Text>{X}</Text>; }`}
	_, err = compiler.TransformFSHMR(ctx, hmrFiles(missing), "ui.tsx")
	if !errors.As(err, &ce) || !strings.Contains(ce.Message, "cannot resolve") {
		t.Fatalf("missing import error = %T (%v)", err, err)
	}
	// Entry change requires Reload instead of BuildHMRUpdate.
	entryA := hmrFiles(map[string]string{"a.tsx": `export default function App() { return <Text>a</Text>; }`})
	buildA, err := compiler.TransformFSHMR(ctx, entryA, "a.tsx")
	if err != nil {
		t.Fatal(err)
	}
	entryB := hmrFiles(map[string]string{"b.tsx": `export default function App() { return <Text>b</Text>; }`})
	buildB, err := compiler.TransformFSHMR(ctx, entryB, "b.tsx")
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := compiler.BuildHMRUpdate(buildA, buildB, 1); err == nil || !strings.Contains(err.Error(), "entry changed") {
		t.Fatalf("entry change error = %v", err)
	}
}
