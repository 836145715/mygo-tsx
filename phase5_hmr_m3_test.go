package mygotsx_test

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/protocol"
)

func hmrM3StyleApp(styleExpr string) string {
	if styleExpr == "" {
		return `
import { Box, Button, Column, Text, signal } from "@mygo-tsx/core";
export default function App() {
  const local = signal(0);
  return (
    <Column>
      <Button onClick={() => local.update((n: number) => n + 1)}>IncLocal</Button>
      <Text>{() => "local=" + local.get()}</Text>
      <Box><Text>styled</Text></Box>
    </Column>
  );
}
`
	}
	return `
import { Box, Button, Column, Text, signal } from "@mygo-tsx/core";
export default function App() {
  const local = signal(0);
  return (
    <Column>
      <Button onClick={() => local.update((n: number) => n + 1)}>IncLocal</Button>
      <Text>{() => "local=" + local.get()}</Text>
      <Box style={` + styleExpr + `}><Text>styled</Text></Box>
    </Column>
  );
}
`
}

func hmrM3ComponentRenders(t *testing.T, ins *mygotsx.Instance, proxyID string) int {
	t.Helper()
	snap, err := ins.DevToolsSnapshot()
	if err != nil {
		t.Fatalf("DevToolsSnapshot: %v", err)
	}
	if snap.HMR == nil {
		t.Fatal("snapshot missing HMR data")
	}
	for _, c := range snap.HMR.Instances {
		if c.ProxyID == proxyID {
			return c.Renders
		}
	}
	t.Fatalf("component %q not in snapshot: %+v", proxyID, snap.HMR.Instances)
	return 0
}

func TestHMRM3StyleFastRefreshKeepsStateAndNodes(t *testing.T) {
	sources := map[string]string{
		"src/ui.tsx": hmrM3StyleApp(`{ bg: "surface", p: 8, w: 120 }`),
	}
	prev := hmrBuild(t, sources, "src/ui.tsx")
	mod := prev.Modules[0]
	if len(mod.Styles) != 1 || mod.Styles[0].Site != "src/ui.tsx#default#style0" {
		t.Fatalf("styles metadata = %+v", mod.Styles)
	}
	if !strings.Contains(mod.Code, "__mygo_hmr_style)") || !strings.Contains(mod.Code, `"src/ui.tsx#default#style0"`) {
		t.Fatalf("transformed code missing style site call:\n%s", mod.Code)
	}
	if strings.Contains(mod.Code, `"surface"`) {
		t.Fatalf("transformed code still embeds style literal:\n%s", mod.Code)
	}
	if mod.SourceName != "src/ui.tsx" || mod.SourceMap == "" || !strings.Contains(mod.SourceMap, `"sourcesContent"`) {
		t.Fatalf("source map metadata missing: sourceName=%q mapLen=%d", mod.SourceName, len(mod.SourceMap))
	}

	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, prev, nil)
	defer closeAndDone(t, ins, tt)
	if !ins.EnableDevTools() {
		t.Fatal("EnableDevTools failed in DevMode")
	}
	waitHMRContains(t, tt, ins, "local=0", "initial styled UI")
	clickAndWait(t, tt, ins, "IncLocal", func() bool { return strings.Contains(hmrTexts(tt), "local=1") }, "local=1")
	beforeStats := ins.Stats()
	if beforeStats.Styles == 0 {
		t.Fatal("no style registered initially")
	}
	if renders := hmrM3ComponentRenders(t, ins, "src/ui.tsx#default"); renders != 1 {
		t.Fatalf("initial renders = %d, want 1", renders)
	}
	snapBefore, err := ins.DevToolsSnapshot()
	if err != nil {
		t.Fatalf("snapshot before: %v", err)
	}
	if bound := snapBefore.HMR.Styles["src/ui.tsx#default#style0"].(map[string]any)["boundNodes"]; bound != float64(1) {
		t.Fatalf("style site boundNodes = %v, want 1", bound)
	}

	// Style-only edit: module/component hashes stay identical; only the style
	// bundle changes.
	sources["src/ui.tsx"] = hmrM3StyleApp(`{ bg: "accent", p: 16, w: 240 }`)
	next := hmrBuild(t, sources, "src/ui.tsx")
	nextMod := next.Modules[0]
	if nextMod.Hash != mod.Hash {
		t.Fatalf("style-only edit changed module hash: %s -> %s", mod.Hash, nextMod.Hash)
	}
	if nextMod.Components["default"] != mod.Components["default"] {
		t.Fatalf("style-only edit changed component hash: %s -> %s", mod.Components["default"], nextMod.Components["default"])
	}
	if len(nextMod.Styles) != 1 || nextMod.Styles[0].Hash == mod.Styles[0].Hash {
		t.Fatalf("style bundle hash did not change: %+v -> %+v", mod.Styles, nextMod.Styles)
	}
	script, manifestJSON, err := compiler.BuildHMRUpdate(prev, next, 1)
	if err != nil {
		t.Fatalf("BuildHMRUpdate style-only: %v", err)
	}
	if strings.Contains(string(script), `__hmr.module(`) {
		t.Fatalf("style-only update should not transmit module factory:\n%s", script)
	}
	if !strings.Contains(string(script), `__hmr.styles({`) {
		t.Fatalf("style-only update missing styles bundle:\n%s", script)
	}
	var manifest compiler.HMRManifest
	if err := json.Unmarshal(manifestJSON, &manifest); err != nil {
		t.Fatalf("manifest JSON: %v", err)
	}
	if len(manifest.UpdatedModules) != 0 {
		t.Fatalf("style-only UpdatedModules = %v, want empty", manifest.UpdatedModules)
	}
	if len(manifest.UpdatedStyles) != 1 || manifest.UpdatedStyles[0] != "src/ui.tsx#default#style0" {
		t.Fatalf("style-only UpdatedStyles = %v", manifest.UpdatedStyles)
	}

	upd, err := hmrUpdate(prev, next, 1)
	if err != nil {
		t.Fatalf("style-only payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("style-only HotUpdate: %v", err)
	}
	if len(res.UpdatedModules) != 0 {
		t.Fatalf("UpdatedModules = %v, want none", res.UpdatedModules)
	}
	if res.RerenderedComponents != 0 {
		t.Fatalf("style-only rerendered = %d, want 0", res.RerenderedComponents)
	}
	if len(res.UpdatedStyles) != 1 || res.UpdatedStyles[0] != "src/ui.tsx#default#style0" {
		t.Fatalf("UpdatedStyles = %v", res.UpdatedStyles)
	}
	tt.Frame()
	if !strings.Contains(hmrTexts(tt), "local=1") {
		t.Fatalf("local signal lost after style refresh: %q", hmrTexts(tt))
	}
	afterStats := ins.Stats()
	if afterStats.Nodes != beforeStats.Nodes || afterStats.Callbacks != beforeStats.Callbacks {
		t.Fatalf("nodes/callbacks changed after style refresh: before=%+v after=%+v", beforeStats, afterStats)
	}
	if afterStats.Styles <= beforeStats.Styles {
		t.Fatalf("style count did not increase: before=%d after=%d", beforeStats.Styles, afterStats.Styles)
	}
	if afterStats.AppliedOps <= beforeStats.AppliedOps {
		t.Fatalf("no style ops applied: before=%d after=%d", beforeStats.AppliedOps, afterStats.AppliedOps)
	}
	if renders := hmrM3ComponentRenders(t, ins, "src/ui.tsx#default"); renders != 1 {
		t.Fatalf("component rerendered on style-only refresh: renders=%d", renders)
	}
	snapAfter, err := ins.DevToolsSnapshot()
	if err != nil {
		t.Fatalf("snapshot after: %v", err)
	}
	if bound := snapAfter.HMR.Styles["src/ui.tsx#default#style0"].(map[string]any)["boundNodes"]; bound != float64(1) {
		t.Fatalf("style site boundNodes after refresh = %v", bound)
	}
	if len(snapAfter.HMR.History) == 0 || len(snapAfter.HMR.History[len(snapAfter.HMR.History)-1].Styles) != 1 {
		t.Fatalf("HMR history missing style refresh: %+v", snapAfter.HMR.History)
	}
	clickAndWait(t, tt, ins, "IncLocal", func() bool { return strings.Contains(hmrTexts(tt), "local=2") }, "local=2 after style refresh")

	// Removing the inline style literal is not extracted: component signature
	// changes and HMR falls back to rerendering that component.
	sources["src/ui.tsx"] = hmrM3StyleApp("")
	removed := hmrBuild(t, sources, "src/ui.tsx")
	upd2, err := hmrUpdate(next, removed, 2)
	if err != nil {
		t.Fatalf("removal payload: %v", err)
	}
	res2, err := ins.HotUpdate(context.Background(), upd2)
	if err != nil {
		t.Fatalf("removal HotUpdate: %v", err)
	}
	if res2.RerenderedComponents == 0 {
		t.Fatal("removing style literal did not fall back to component rerender")
	}
	waitHMRContains(t, tt, ins, "local=0", "removed style fallback rerender")
	if ins.Err() != nil {
		t.Fatalf("unexpected error after style removal: %v", ins.Err())
	}
}

func TestHMRM3DynamicStyleFallbackAndStyleRollback(t *testing.T) {
	dynV1 := `
import { Box, Button, Column, Text, signal } from "@mygo-tsx/core";
export default function App() {
  const width = signal(80);
  const local = signal(0);
  return (
    <Column>
      <Button onClick={() => width.update((n: number) => n + 10)}>Wider</Button>
      <Button onClick={() => local.update((n: number) => n + 1)}>Local</Button>
      <Text>{() => "w=" + width.get() + " l=" + local.get()}</Text>
      <Box style={() => ({ w: width.get(), bg: "surface" })}><Text>dyn</Text></Box>
    </Column>
  );
}
`
	dynV2 := strings.Replace(dynV1, `w: width.get(), bg: "surface"`, `w: width.get() + 5, bg: "accent"`, 1)
	sources := map[string]string{"src/ui.tsx": dynV1}
	prev := hmrBuild(t, sources, "src/ui.tsx")
	if len(prev.Modules[0].Styles) != 0 {
		t.Fatalf("dynamic style should not be extracted: %+v", prev.Modules[0].Styles)
	}
	if strings.Contains(prev.Modules[0].Code, "__mygo_hmr_style") {
		t.Fatal("dynamic style unexpectedly instrumented")
	}
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, prev, nil)
	defer closeAndDone(t, ins, tt)
	if !ins.EnableDevTools() {
		t.Fatal("EnableDevTools failed")
	}
	waitHMRContains(t, tt, ins, "w=80 l=0", "dynamic style initial UI")
	stylesBefore := ins.Stats().Styles
	rendersBefore := hmrM3ComponentRenders(t, ins, "src/ui.tsx#default")
	clickAndWait(t, tt, ins, "Wider", func() bool { return strings.Contains(hmrTexts(tt), "w=90 l=0") }, "w=90")
	if ins.Stats().Styles <= stylesBefore {
		t.Fatalf("dynamic style signal did not intern a new style: %d -> %d", stylesBefore, ins.Stats().Styles)
	}
	if renders := hmrM3ComponentRenders(t, ins, "src/ui.tsx#default"); renders != rendersBefore {
		t.Fatalf("dynamic style getter rerendered component: %d -> %d", rendersBefore, renders)
	}
	clickAndWait(t, tt, ins, "Local", func() bool { return strings.Contains(hmrTexts(tt), "w=90 l=1") }, "l=1")

	// Editing uncovered dynamic style code changes component signature and
	// degrades to normal component HMR rerender.
	sources["src/ui.tsx"] = dynV2
	next := hmrBuild(t, sources, "src/ui.tsx")
	if next.Modules[0].Components["default"] == prev.Modules[0].Components["default"] {
		t.Fatal("dynamic style edit did not change component hash")
	}
	upd, err := hmrUpdate(prev, next, 1)
	if err != nil {
		t.Fatalf("dynamic edit payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("dynamic edit HotUpdate: %v", err)
	}
	if res.RerenderedComponents == 0 {
		t.Fatal("dynamic style edit did not rerender component")
	}
	waitHMRContains(t, tt, ins, "w=80 l=0", "dynamic fallback rerender reset local signals")

	// Invalid extracted style spec: preflight validation fails inside the
	// transaction, rolls back and leaves old nodes/state untouched.
	staticSources := map[string]string{"src/ui.tsx": hmrM3StyleApp(`{ bg: "surface", p: 8, w: 120 }`)}
	staticPrev := hmrBuild(t, staticSources, "src/ui.tsx")
	_, ins2, tt2 := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, staticPrev, nil)
	defer closeAndDone(t, ins2, tt2)
	waitHMRContains(t, tt2, ins2, "local=0", "static initial UI")
	clickAndWait(t, tt2, ins2, "IncLocal", func() bool { return strings.Contains(hmrTexts(tt2), "local=1") }, "static local=1")
	statsBeforeFail := ins2.Stats()

	staticSources["src/ui.tsx"] = hmrM3StyleApp(`{ bg: "no-such-style-token", p: 8 }`)
	bad := hmrBuild(t, staticSources, "src/ui.tsx")
	updBad, err := hmrUpdate(staticPrev, bad, 1)
	if err != nil {
		t.Fatalf("bad style payload: %v", err)
	}
	_, err = ins2.HotUpdate(context.Background(), updBad)
	if err == nil {
		t.Fatal("invalid style update succeeded")
	}
	if protocol.HotUpdateStageOf(err) != protocol.HotUpdateStageScript {
		t.Fatalf("invalid style stage = %q, want script (err=%v)", protocol.HotUpdateStageOf(err), err)
	}
	if protocol.CodeOf(err) != protocol.CodeRender {
		t.Fatalf("invalid style error code = %q, want render (err=%v)", protocol.CodeOf(err), err)
	}
	if ins2.HotUpdateStatus().Rollbacks != 1 || ins2.HotUpdateStatus().Generation != 0 {
		t.Fatalf("invalid style rollback status = %+v", ins2.HotUpdateStatus())
	}
	tt2.Frame()
	if !strings.Contains(hmrTexts(tt2), "local=1") {
		t.Fatalf("failed style update changed UI/state: %q", hmrTexts(tt2))
	}
	statsAfterFail := ins2.Stats()
	if statsAfterFail.Styles != statsBeforeFail.Styles || statsAfterFail.AppliedOps != statsBeforeFail.AppliedOps {
		t.Fatalf("failed style update half-applied: before=%+v after=%+v", statsBeforeFail, statsAfterFail)
	}
	if ins2.Err() != nil {
		t.Fatalf("failed rolled-back style update set instance error: %v", ins2.Err())
	}
	// Fixing the spec recovers and applies the style without losing state.
	staticSources["src/ui.tsx"] = hmrM3StyleApp(`{ bg: "accent", p: 20, w: 200 }`)
	good := hmrBuild(t, staticSources, "src/ui.tsx")
	updGood, err := hmrUpdate(bad, good, 2)
	if err != nil {
		t.Fatalf("good style payload: %v", err)
	}
	resGood, err := ins2.HotUpdate(context.Background(), updGood)
	if err != nil {
		t.Fatalf("good style HotUpdate: %v", err)
	}
	if len(resGood.UpdatedStyles) != 1 || ins2.HotUpdateStatus().Generation != 2 {
		t.Fatalf("recovery result = %+v status=%+v", resGood, ins2.HotUpdateStatus())
	}
	tt2.Frame()
	if !strings.Contains(hmrTexts(tt2), "local=1") {
		t.Fatalf("local state lost during style recovery: %q", hmrTexts(tt2))
	}
	if ins2.Stats().Styles <= statsAfterFail.Styles {
		t.Fatal("recovered style was not applied")
	}
}

func TestHMRM3ThemeSwitchKeepsNodes(t *testing.T) {
	src := `
import { Box, Button, Column, Text, ThemeProvider, signal } from "@mygo-tsx/core";
export default function App() {
  const theme = signal("light");
  const local = signal(0);
  return (
    <ThemeProvider theme={() => theme.get()}>
      <Column>
        <Button onClick={() => theme.set(theme.get() === "light" ? "dark" : "light")}>ToggleTheme</Button>
        <Button onClick={() => local.update((n: number) => n + 1)}>IncLocal</Button>
        <Text>{() => theme.get() + " local=" + local.get()}</Text>
        <Box style={{ bg: "surface", fg: "fg" }}><Text>Themed</Text></Box>
      </Column>
    </ThemeProvider>
  );
}
`
	build := hmrBuild(t, map[string]string{"src/ui.tsx": src}, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	if !ins.EnableDevTools() {
		t.Fatal("EnableDevTools failed")
	}
	waitHMRContains(t, tt, ins, "light local=0", "theme initial UI")
	clickAndWait(t, tt, ins, "IncLocal", func() bool { return strings.Contains(hmrTexts(tt), "light local=1") }, "local=1")
	before := ins.Stats()
	clickAndWait(t, tt, ins, "ToggleTheme", func() bool { return strings.Contains(hmrTexts(tt), "dark local=1") }, "theme dark")
	after := ins.Stats()
	if after.Nodes != before.Nodes || after.Callbacks != before.Callbacks {
		t.Fatalf("theme switch rebuilt nodes: before=%+v after=%+v", before, after)
	}
	if after.Builds != before.Builds {
		t.Fatalf("theme switch rebuilt native nodes: builds %d -> %d", before.Builds, after.Builds)
	}
	if renders := hmrM3ComponentRenders(t, ins, "src/ui.tsx#default"); renders != 1 {
		t.Fatalf("theme switch rerendered component: renders=%d", renders)
	}
	clickAndWait(t, tt, ins, "IncLocal", func() bool { return strings.Contains(hmrTexts(tt), "dark local=2") }, "local=2 after theme")
}

func closeInstanceAllowError(t *testing.T, ins *mygotsx.Instance, tt *ui.Tester) {
	t.Helper()
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	tt.Close()
}

func TestHMRM3SourceMapMapsRuntimeErrorsToTSX(t *testing.T) {
	src := `import { Column, Text } from "@mygo-tsx/core";
export default function App() {
  const ok = 1;
  throw new Error("sourcemap-boom");
}
`
	build := hmrBuild(t, map[string]string{"src/ui.tsx": src}, "src/ui.tsx")
	if build.Modules[0].SourceMap == "" {
		t.Fatal("module source map missing")
	}
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	err := waitForInstanceError(t, tt, ins, 3*time.Second, protocol.CodeRuntime)
	var re *protocol.RuntimeError
	if !errors.As(err, &re) {
		t.Fatalf("error = %T (%v), want RuntimeError", err, err)
	}
	if re.Location == nil || re.Location.File != "src/ui.tsx" || re.Location.Line != 4 || re.Location.Column != 9 {
		t.Fatalf("runtime Location = %+v, want src/ui.tsx:4:9", re.Location)
	}
	if re.Stack == "" || re.MappedStack == "" || re.Stack == re.MappedStack {
		t.Fatalf("stack not mapped: stack=%q mapped=%q", re.Stack, re.MappedStack)
	}
	if !strings.Contains(re.MappedStack, "src/ui.tsx:4:9") {
		t.Fatalf("mapped stack missing TSX location: %q", re.MappedStack)
	}
	diag := ins.Diagnostics()
	if diag.Location == nil || diag.Location.File != "src/ui.tsx" || diag.Location.Line != 4 {
		t.Fatalf("Diagnostics.Location = %+v", diag.Location)
	}
	detail := strings.Join(tt.Texts(), "\n")
	if !strings.Contains(detail, "位置: src/ui.tsx:4:9") {
		t.Fatalf("DevMode error card missing mapped location: %q", detail)
	}
	if !strings.Contains(detail, "src/ui.tsx:4:9") || !strings.Contains(detail, "sourcemap-boom") {
		t.Fatalf("DevMode error card missing mapped stack/message: %q", detail)
	}
	closeInstanceAllowError(t, ins, tt)

	// Release sessions never apply or expose source maps: raw JS stack only.
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: false, ExecTimeout: 2 * time.Second})
	insR, err := eng.Load(context.Background(), mygotsx.FromBytesNamed("ui.js", build.Bootstrap), mygotsx.MountOptions{ID: "release-map"})
	if err != nil {
		t.Fatalf("Load Release HMR artifact: %v", err)
	}
	ttR := ui.NewTester(func() { insR.Render() }, 640, 400)
	errR := waitForInstanceError(t, ttR, insR, 3*time.Second, protocol.CodeRuntime)
	var reR *protocol.RuntimeError
	if !errors.As(errR, &reR) {
		t.Fatalf("Release error = %T (%v), want RuntimeError", errR, errR)
	}
	if reR.Location != nil || reR.MappedStack != "" {
		t.Fatalf("Release leaked mapped location: loc=%+v mapped=%q", reR.Location, reR.MappedStack)
	}
	if insR.EnableDevTools() || insR.DevToolsEnabled() {
		t.Fatal("Release enabled DevTools")
	}
	detailR := strings.Join(ttR.Texts(), "\n")
	if strings.Contains(detailR, "位置:") || strings.Contains(detailR, "src/ui.tsx") || strings.Contains(detailR, "调用栈") {
		t.Fatalf("Release error card leaked source details: %q", detailR)
	}
	closeInstanceAllowError(t, insR, ttR)
}

func TestHMRM3SourceMapHotScriptCallbackAndFactoryErrors(t *testing.T) {
	v1 := `import { Button, Column, Text } from "@mygo-tsx/core";
export default function App() {
  return (
    <Column>
      <Button onClick={() => { throw new Error("click-boom"); }}>Boom</Button>
      <Text>ok-v1</Text>
    </Column>
  );
}
`
	v2 := `import { Button, Column, Text } from "@mygo-tsx/core";


export default function App() {
  return (
    <Column>
      <Button onClick={() => { throw new Error("click-boom-v2"); }}>Boom</Button>
      <Text>ok-v2</Text>
    </Column>
  );
}
`
	sources := map[string]string{"src/ui.tsx": v1}
	prev := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, prev, nil)
	waitHMRContains(t, tt, ins, "ok-v1", "initial hot-script UI")
	sources["src/ui.tsx"] = v2
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(prev, next, 1)
	if err != nil {
		t.Fatalf("callback update payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("callback HotUpdate: %v", err)
	}
	waitHMRContains(t, tt, ins, "ok-v2", "hot-script UI v2")
	// Click the button (event callback runs from the hot-update script) and
	// check the error maps back to v2 TSX line 8.
	clickBoom := func() {
		deadline := time.Now().Add(3 * time.Second)
		for {
			tt.Frame()
			if err := tt.Click("Boom"); err == nil {
				return
			}
			if time.Now().After(deadline) {
				t.Fatal("Boom button not clickable")
			}
			time.Sleep(10 * time.Millisecond)
		}
	}
	clickBoom()
	errClick := waitForInstanceError(t, tt, ins, 3*time.Second, protocol.CodeRuntime)
	var reClick *protocol.RuntimeError
	if !errors.As(errClick, &reClick) {
		t.Fatalf("click error = %T (%v), want RuntimeError", errClick, errClick)
	}
	if reClick.Location == nil || reClick.Location.File != "src/ui.tsx" || reClick.Location.Line != 7 {
		t.Fatalf("hot-script callback Location = %+v, want src/ui.tsx:7", reClick.Location)
	}
	if !strings.Contains(reClick.MappedStack, "src/ui.tsx:7:") {
		t.Fatalf("hot-script callback mapped stack = %q", reClick.MappedStack)
	}
	tt.Frame()
	if detail := strings.Join(tt.Texts(), "\n"); !strings.Contains(detail, "位置: src/ui.tsx:7:") {
		t.Fatalf("error card missing hot-script mapped location: %q", detail)
	}

	// Module factory throw during a hot update maps to the TSX throw line too.
	badFactory := `import { Column, Text } from "@mygo-tsx/core";
const boom = (() => { throw new Error("factory-boom"); })();
export default function App() {
  return <Column><Text>should-not-load</Text></Column>;
}
`
	sources["src/ui.tsx"] = badFactory
	failing := hmrBuild(t, sources, "src/ui.tsx")
	updFail, err := hmrUpdate(next, failing, 2)
	if err != nil {
		t.Fatalf("factory failure payload: %v", err)
	}
	_, err = ins.HotUpdate(context.Background(), updFail)
	if err == nil {
		t.Fatal("factory failure update succeeded")
	}
	if protocol.HotUpdateStageOf(err) != protocol.HotUpdateStageScript {
		t.Fatalf("factory failure stage = %q (err=%v)", protocol.HotUpdateStageOf(err), err)
	}
	var reFactory *protocol.RuntimeError
	if !errors.As(err, &reFactory) {
		t.Fatalf("factory failure error did not unwrap RuntimeError: %T %v", err, err)
	}
	if reFactory.Location == nil || reFactory.Location.File != "src/ui.tsx" || reFactory.Location.Line != 2 {
		t.Fatalf("factory failure Location = %+v, want src/ui.tsx:2", reFactory.Location)
	}
	if !strings.Contains(reFactory.MappedStack, "src/ui.tsx:2:") {
		t.Fatalf("factory failure mapped stack = %q", reFactory.MappedStack)
	}
	// Rolled back: generation unchanged, old Session/UI state preserved.
	if st := ins.HotUpdateStatus(); st.Generation != 1 || st.Rollbacks != 1 {
		t.Fatalf("factory failure status = %+v, want generation 1 rollbacks 1", st)
	}
	closeInstanceAllowError(t, ins, tt)
}

func TestDevToolsOptInSnapshotAndReleaseIsolation(t *testing.T) {
	sources := map[string]string{
		"src/ui.tsx": hmrM3StyleApp(`{ bg: "surface", p: 8 }`),
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "local=0", "devtools initial UI")
	if ins.DevToolsEnabled() {
		t.Fatal("DevTools enabled by default")
	}
	if _, err := ins.DevToolsSnapshot(); !errors.Is(err, mygotsx.ErrDevToolsDisabled) {
		t.Fatalf("disabled snapshot error = %v, want ErrDevToolsDisabled", err)
	}
	if _, err := ins.DevToolsJSON(); !errors.Is(err, mygotsx.ErrDevToolsDisabled) {
		t.Fatalf("disabled JSON error = %v", err)
	}
	if !ins.EnableDevTools() || !ins.DevToolsEnabled() {
		t.Fatal("EnableDevTools failed in DevMode")
	}
	clickAndWait(t, tt, ins, "IncLocal", func() bool { return strings.Contains(hmrTexts(tt), "local=1") }, "devtools local=1")

	snap, err := ins.DevToolsSnapshot()
	if err != nil {
		t.Fatalf("DevToolsSnapshot: %v", err)
	}
	if !snap.Enabled || !snap.DevMode || snap.Stats.Nodes == 0 {
		t.Fatalf("snapshot header/stats incomplete: %+v", snap)
	}
	if snap.HMR == nil {
		t.Fatal("snapshot missing HMR section")
	}
	mod, ok := snap.HMR.Modules["src/ui.tsx"]
	if !ok || mod.Hash == "" || mod.InitHash == "" || mod.Evals != 1 {
		t.Fatalf("snapshot module = %+v (all=%+v)", mod, snap.HMR.Modules)
	}
	if len(snap.HMR.Modules["src/ui.tsx"].Components) == 0 {
		t.Fatalf("snapshot module missing components: %+v", mod)
	}
	if len(snap.Components) != 1 || snap.Components[0].ProxyID != "src/ui.tsx#default" ||
		snap.Components[0].Signature == "" || snap.Components[0].Renders != 1 || snap.Components[0].Failed {
		t.Fatalf("snapshot components = %+v", snap.Components)
	}
	if snap.Components[0].Props == nil {
		t.Fatalf("component props summary missing: %+v", snap.Components[0])
	}
	if !snap.Reactive.Enabled || snap.Reactive.SignalsCreated == 0 || snap.Reactive.EffectsCreated == 0 {
		t.Fatalf("reactive metrics = %+v", snap.Reactive)
	}
	if snap.Reactive.OwnersCreated == 0 || snap.Reactive.ActiveEffects < 0 || snap.Reactive.ActiveOwners < 0 {
		t.Fatalf("reactive owner counters invalid: %+v", snap.Reactive)
	}
	rawJSON, err := ins.DevToolsJSON()
	if err != nil {
		t.Fatalf("DevToolsJSON: %v", err)
	}
	if !json.Valid(rawJSON) || !strings.Contains(string(rawJSON), `"hmr"`) {
		t.Fatalf("DevToolsJSON invalid: %s", rawJSON)
	}

	// Component update appears in HMR history and component renders/signature.
	sources["src/ui.tsx"] = strings.Replace(hmrM3StyleApp(`{ bg: "surface", p: 8 }`), `"local=" + local.get()`, `"devtools-v2 local=" + local.get()`, 1)
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("devtools update payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("devtools HotUpdate: %v", err)
	}
	if res.RerenderedComponents == 0 {
		t.Fatal("component update did not rerender")
	}
	waitHMRContains(t, tt, ins, "devtools-v2 local=0", "devtools v2 UI")
	snap2, err := ins.DevToolsSnapshot()
	if err != nil {
		t.Fatalf("snapshot after update: %v", err)
	}
	if snap2.HMR == nil || len(snap2.HMR.History) != 1 || !snap2.HMR.History[0].OK || snap2.HMR.History[0].Generation != 1 {
		t.Fatalf("HMR history after update = %+v", snap2.HMR)
	}
	if len(snap2.HMR.History[0].Updated) != 1 || snap2.HMR.History[0].Updated[0] != "src/ui.tsx" {
		t.Fatalf("HMR history updated = %+v", snap2.HMR.History[0].Updated)
	}
	if len(snap2.Components) != 1 || snap2.Components[0].Renders != 2 {
		t.Fatalf("component renders after update = %+v", snap2.Components)
	}
	if snap2.HotUpdate.Generation != 1 || snap2.HotUpdate.Successes != 1 {
		t.Fatalf("HotUpdate status = %+v", snap2.HotUpdate)
	}
	if len(snap2.History) < 1 {
		t.Fatalf("history empty: %+v", snap2.History)
	}

	// Failed update appears in history as failure/rollback.
	bad := strings.Replace(sources["src/ui.tsx"], `export default function App() {`, "throw new Error(\"devtools-bad\");\nexport default function App() {", 1)
	sources["src/ui.tsx"] = bad
	failing := hmrBuild(t, sources, "src/ui.tsx")
	updBad, err := hmrUpdate(next, failing, 2)
	if err != nil {
		t.Fatalf("bad payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), updBad); err == nil {
		t.Fatal("bad hot update succeeded")
	}
	snap3, err := ins.DevToolsSnapshot()
	if err != nil {
		t.Fatalf("snapshot after failure: %v", err)
	}
	if snap3.HotUpdate.Failures != 1 || snap3.HotUpdate.Rollbacks != 1 || snap3.HMR == nil {
		t.Fatalf("failure status = %+v", snap3.HotUpdate)
	}
	foundFail := false
	for _, h := range snap3.HMR.History {
		if !h.OK && h.RolledBack && h.Generation == 2 {
			foundFail = true
		}
	}
	if !foundFail {
		t.Fatalf("HMR history missing rolled-back failure: %+v", snap3.HMR.History)
	}
	foundEventFail := false
	for _, ev := range snap3.History {
		if ev.Kind == "hot_update" && !ev.OK && ev.Stage == protocol.HotUpdateStageScript {
			foundEventFail = true
		}
	}
	if !foundEventFail {
		t.Fatalf("Go history missing failed hot update event: %+v", snap3.History)
	}

	// Disable gates queries again; Re-enable retains history.
	ins.DisableDevTools()
	if ins.DevToolsEnabled() {
		t.Fatal("DisableDevTools left enabled")
	}
	if _, err := ins.DevToolsSnapshot(); !errors.Is(err, mygotsx.ErrDevToolsDisabled) {
		t.Fatalf("snapshot after disable = %v", err)
	}
	if !ins.EnableDevTools() {
		t.Fatal("re-enable failed")
	}

	// Release: EnableDevTools returns false and snapshot stays disabled; no
	// source-map locations or DevTools data are exposed.
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: false, ExecTimeout: 2 * time.Second})
	insR, err := eng.Load(context.Background(), mygotsx.FromBytesNamed("ui.js", build.Bootstrap), mygotsx.MountOptions{ID: "release-devtools"})
	if err != nil {
		t.Fatalf("Load Release: %v", err)
	}
	ttR := ui.NewTester(func() { insR.Render() }, 640, 400)
	waitCond(t, ttR, insR, func() bool { return strings.Contains(hmrTexts(ttR), "local=0") }, "release UI")
	if insR.EnableDevTools() || insR.DevToolsEnabled() {
		t.Fatal("Release enabled DevTools")
	}
	if _, err := insR.DevToolsSnapshot(); !errors.Is(err, mygotsx.ErrDevToolsDisabled) {
		t.Fatalf("Release snapshot error = %v", err)
	}
	if _, err := insR.DevToolsJSON(); !errors.Is(err, mygotsx.ErrDevToolsDisabled) {
		t.Fatalf("Release JSON error = %v", err)
	}
	closeAndDone(t, insR, ttR)
}

func TestCLIHMRM3StyleAndSourceMapParity(t *testing.T) {
	root, err := filepath.Abs(".")
	if err != nil {
		t.Fatal(err)
	}
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	dir := t.TempDir()
	write := func(name, content string) {
		full := filepath.Join(dir, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(full, []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("src/ui.tsx", hmrM3StyleApp(`{ bg: "surface", p: 8, w: 120 }`))
	outfile := filepath.Join(dir, "dist", "ui.js")
	cmd := exec.Command("node", cli, "build", "src/ui.tsx", "--outfile", outfile, "--hmr")
	cmd.Dir = dir
	cmd.WaitDelay = 3 * time.Second
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("cli build --hmr failed: %v\n%s", err, out)
	}
	artifact, err := os.ReadFile(outfile)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(context.Background(), mygotsx.FromBytesNamed("ui.js", artifact), mygotsx.MountOptions{ID: "cli-m3"})
	if err != nil {
		t.Fatalf("Load CLI HMR artifact: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 640, 400)
	defer closeAndDone(t, ins, tt)
	if !ins.EnableDevTools() {
		t.Fatal("EnableDevTools failed on CLI artifact")
	}
	waitHMRContains(t, tt, ins, "local=0", "CLI M3 initial UI")
	clickAndWait(t, tt, ins, "IncLocal", func() bool { return strings.Contains(hmrTexts(tt), "local=1") }, "CLI M3 local=1")
	nodesBefore := ins.Stats().Nodes

	// CLI artifact styles were registered by the JS builder; a Go-built
	// style-only delta must apply to its style site without rerendering.
	prev, err := compiler.TransformFSHMR(context.Background(), os.DirFS(dir), "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR CLI prev: %v", err)
	}
	write("src/ui.tsx", hmrM3StyleApp(`{ bg: "accent", p: 16, w: 240 }`))
	next, err := compiler.TransformFSHMR(context.Background(), os.DirFS(dir), "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR CLI next: %v", err)
	}
	upd, err := hmrUpdate(prev, next, 1)
	if err != nil {
		t.Fatalf("CLI style payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("CLI style HotUpdate: %v", err)
	}
	if res.RerenderedComponents != 0 || len(res.UpdatedStyles) != 1 {
		t.Fatalf("CLI style fast refresh result = %+v", res)
	}
	tt.Frame()
	if !strings.Contains(hmrTexts(tt), "local=1") || ins.Stats().Nodes != nodesBefore {
		t.Fatalf("CLI style fast refresh lost state/nodes: %q stats=%+v", hmrTexts(tt), ins.Stats())
	}

	// CLI artifact source maps map a thrown component error to TSX.
	write("src/ui.tsx", `import { Column, Text } from "@mygo-tsx/core";
export default function App() {
  throw new Error("cli-sourcemap-boom");
}
`)
	cmd = exec.Command("node", cli, "build", "src/ui.tsx", "--outfile", outfile, "--hmr")
	cmd.Dir = dir
	cmd.WaitDelay = 3 * time.Second
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("cli build --hmr error fixture failed: %v\n%s", err, out)
	}
	artifact, err = os.ReadFile(outfile)
	if err != nil {
		t.Fatal(err)
	}
	eng2 := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	ins2, err := eng2.Load(context.Background(), mygotsx.FromBytesNamed("ui.js", artifact), mygotsx.MountOptions{ID: "cli-m3-map"})
	if err != nil {
		t.Fatalf("Load CLI error artifact: %v", err)
	}
	tt2 := ui.NewTester(func() { ins2.Render() }, 640, 400)
	err2 := waitForInstanceError(t, tt2, ins2, 3*time.Second, protocol.CodeRuntime)
	var re *protocol.RuntimeError
	if !errors.As(err2, &re) {
		t.Fatalf("CLI error = %T (%v), want RuntimeError", err2, err2)
	}
	if re.Location == nil || re.Location.File != "src/ui.tsx" || re.Location.Line != 3 {
		t.Fatalf("CLI mapped Location = %+v, want src/ui.tsx:3", re.Location)
	}
	closeInstanceAllowError(t, ins2, tt2)
}
