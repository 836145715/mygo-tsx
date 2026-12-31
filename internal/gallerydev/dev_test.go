package gallerydev

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/internal/testwait"
	"mygotsx/protocol"
)

func writeFile(t *testing.T, path, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

const fixtureUI = `import { Button, Column, Text, signal } from "@mygo-tsx/core";
import { label } from "./label";
const count = signal(0);
export default function App() {
  const local = signal(0);
  return (
    <Column style={{ bg: "surface", p: 8 }}>
      <Button onClick={() => { count.update((n: number) => n + 1); local.update((n: number) => n + 1); }}>Inc</Button>
      <Text>{() => label + " count=" + count.get() + " local=" + local.get()}</Text>
    </Column>
  );
}
`

func fixtureLabel(version string) string {
	return "export const label = \"" + version + "\";\n"
}

func newFixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	src := filepath.Join(root, "src")
	writeFile(t, filepath.Join(src, "ui.tsx"), fixtureUI)
	writeFile(t, filepath.Join(src, "label.ts"), fixtureLabel("v1"))
	return src
}

func openFixture(t *testing.T, src string, watch bool) *Dev {
	t.Helper()
	dev, err := OpenSource(context.Background(), Options{
		ID:            "gallerydev-test",
		Engine:        mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second},
		SourceDir:     src,
		Watch:         watch,
		WatchInterval: 10 * time.Millisecond,
		Debounce:      5 * time.Millisecond,
		Logf:          func(string, ...any) {},
		OnError:       func(error) {},
	})
	if err != nil {
		t.Fatalf("OpenSource: %v", err)
	}
	t.Cleanup(func() { _ = dev.Close() })
	return dev
}

func newTester(t *testing.T, dev *Dev) *ui.Tester {
	t.Helper()
	tt := ui.NewTester(func() { dev.Instance().Render() }, 480, 320)
	t.Cleanup(func() {
		_ = dev.Close()
		tt.Frame()
		tt.Close()
	})
	return tt
}

func waitText(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, substr, what string) {
	t.Helper()
	testwait.Wait(t, tt, ins, 4*time.Second, func() bool {
		return strings.Contains(strings.Join(tt.Texts(), " | "), substr)
	}, what)
}

func waitDev(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	testwait.Wait(t, tt, ins, 4*time.Second, cond, what)
}

func TestOpenSourceInitialLoadAndIncrementalUpdate(t *testing.T) {
	src := newFixture(t)
	dev := openFixture(t, src, true)
	tt := newTester(t, dev)
	ins := dev.Instance()
	if !dev.Watching() {
		t.Fatal("watcher not active")
	}
	if got := dev.Source(); got.Entry != "ui.tsx" || filepath.Clean(got.SourceDir) != filepath.Clean(src) {
		t.Fatalf("source = %+v", got)
	}
	waitText(t, tt, ins, "v1 count=0 local=0", "initial render")
	testwait.ClickAndWait(t, tt, ins, "Inc", 4*time.Second, func() bool {
		return strings.Contains(strings.Join(tt.Texts(), " | "), "v1 count=1 local=1")
	}, "increment")
	nodesBefore := ins.Stats().Nodes

	// Changing a dependency module applies an incremental HMR update and keeps
	// node identity; dependency propagation intentionally resets state cells
	// initialized from that dependency.
	writeFile(t, filepath.Join(src, "label.ts"), fixtureLabel("v2"))
	waitText(t, tt, ins, "v2 count=0", "incremental label update")
	upd := dev.LastUpdate()
	if upd.Mode != "hmr" || !upd.HotUpdated || upd.Reloaded || upd.Generation != 1 {
		t.Fatalf("label update result = %+v", upd)
	}
	if len(upd.HotUpdate.UpdatedModules) == 0 || upd.HotUpdate.UpdatedModules[0] != "label.ts" {
		t.Fatalf("UpdatedModules = %v, want label.ts", upd.HotUpdate.UpdatedModules)
	}
	st := ins.HotUpdateStatus()
	if st.Successes != 1 || st.Generation != 1 || st.Failures != 0 {
		t.Fatalf("HotUpdateStatus = %+v", st)
	}
	if got := ins.Stats().Nodes; got != nodesBefore {
		t.Fatalf("nodes changed across incremental update: before=%d after=%d", nodesBefore, got)
	}
	if dev.LastError() != nil {
		t.Fatalf("unexpected update error: %v", dev.LastError())
	}

	// Produce fresh state, then perform a component-only edit (leaving the
	// top-level init code unchanged): the top-level state cell survives and
	// node identity is reused.
	testwait.ClickAndWait(t, tt, ins, "Inc", 4*time.Second, func() bool {
		return strings.Contains(strings.Join(tt.Texts(), " | "), "v2 count=1 local=1")
	}, "second increment")
	uiV2 := strings.Replace(fixtureUI, "\" count=\"", "\" n=\"", 1)
	writeFile(t, filepath.Join(src, "ui.tsx"), uiV2)
	waitText(t, tt, ins, "v2 n=1", "component-only update")
	if upd = dev.LastUpdate(); upd.Generation != 2 || !upd.HotUpdated {
		t.Fatalf("component update result = %+v", upd)
	}
	if got := ins.Stats().Nodes; got != nodesBefore {
		t.Fatalf("nodes changed across component update: before=%d after=%d", nodesBefore, got)
	}

	// Style-only edit in the entry module: HMR applies the new style literally
	// without rerendering or resetting component-local or top-level signals.
	testwait.ClickAndWait(t, tt, ins, "Inc", 4*time.Second, func() bool {
		return strings.Contains(strings.Join(tt.Texts(), " | "), "v2 n=2 local=1")
	}, "third increment")
	nodesBeforeStyle := ins.Stats().Nodes
	uiStyle := strings.Replace(uiV2, `bg: "surface", p: 8`, `bg: "accent", p: 16`, 1)
	writeFile(t, filepath.Join(src, "ui.tsx"), uiStyle)
	waitDev(t, tt, ins, func() bool {
		return dev.LastUpdate().Generation == 3
	}, "style-only update")
	upd = dev.LastUpdate()
	if upd.Mode != "hmr" || !upd.HotUpdated || upd.Generation != 3 {
		t.Fatalf("style update result = %+v", upd)
	}
	if len(upd.HotUpdate.UpdatedModules) != 0 {
		t.Fatalf("style-only UpdatedModules = %v, want none", upd.HotUpdate.UpdatedModules)
	}
	if len(upd.HotUpdate.UpdatedStyles) != 1 || upd.HotUpdate.UpdatedStyles[0] != "ui.tsx#default#style0" {
		t.Fatalf("style-only UpdatedStyles = %v", upd.HotUpdate.UpdatedStyles)
	}
	if upd.HotUpdate.RerenderedComponents != 0 {
		t.Fatalf("style-only rerendered = %d, want 0", upd.HotUpdate.RerenderedComponents)
	}
	if !strings.Contains(strings.Join(tt.Texts(), " | "), "v2 n=2 local=1") {
		t.Fatalf("style-only update lost state: %q", tt.Texts())
	}
	if got := ins.Stats().Nodes; got != nodesBeforeStyle {
		t.Fatalf("style-only update changed nodes: before=%d after=%d", nodesBeforeStyle, got)
	}
}

func TestCompileFailureKeepsOldUIAndRecovers(t *testing.T) {
	src := newFixture(t)
	dev := openFixture(t, src, true)
	tt := newTester(t, dev)
	ins := dev.Instance()
	waitText(t, tt, ins, "v1 count=0 local=0", "initial render")
	testwait.ClickAndWait(t, tt, ins, "Inc", 4*time.Second, func() bool {
		return strings.Contains(strings.Join(tt.Texts(), " | "), "v1 count=1 local=1")
	}, "increment")
	nodesBefore := ins.Stats().Nodes

	writeFile(t, filepath.Join(src, "label.ts"), "export const label = ;\n")
	waitDev(t, tt, ins, func() bool { return dev.LastError() != nil }, "compile error reported")
	if code := protocol.CodeOf(dev.LastError()); code != "" && code != "compile" {
		t.Fatalf("compile error code = %q (%v)", code, dev.LastError())
	}
	if !strings.Contains(strings.Join(tt.Texts(), " | "), "v1 count=1 local=1") {
		t.Fatalf("old UI not preserved after compile error: %q", tt.Texts())
	}
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error after compile failure: %v", err)
	}
	if got := ins.HotUpdateStatus(); got.Generation != 0 || got.Failures != 0 || got.Attempts != 0 {
		t.Fatalf("HotUpdateStatus touched by compile failure: %+v", got)
	}
	if got := ins.Stats().Nodes; got != nodesBefore {
		t.Fatalf("nodes changed after compile failure: before=%d after=%d", nodesBefore, got)
	}

	writeFile(t, filepath.Join(src, "label.ts"), fixtureLabel("v2"))
	waitText(t, tt, ins, "v2 count=0", "recovery after fixing compile error")
	if dev.LastError() != nil {
		t.Fatalf("LastError not cleared after recovery: %v", dev.LastError())
	}
	if got := dev.LastUpdate(); got.Mode != "hmr" || got.Generation != 1 || !got.HotUpdated {
		t.Fatalf("recovery update = %+v", got)
	}
}

func TestWorkspacePackageAutoDiscoveryAndWatch(t *testing.T) {
	root := t.TempDir()
	src := filepath.Join(root, "src")
	pkg := filepath.Join(root, "packages", "mygoui-tsx")
	writeFile(t, filepath.Join(pkg, "src", "index.ts"), `import { Text, jsx } from "@mygo-tsx/core";
export function Label(props: { text: string }) { return jsx(Text, { children: "pkg-" + props.text }); }
`)
	writeFile(t, filepath.Join(src, "ui.tsx"), `import { Column } from "@mygo-tsx/core";
import { Label } from "mygoui-tsx";
export default function App() { return <Column><Label text="v1" /></Column>; }
`)
	dev, err := OpenSource(context.Background(), Options{
		ID:            "gallerydev-pkg",
		Engine:        mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second},
		SourceDir:     src,
		Watch:         true,
		WatchInterval: 10 * time.Millisecond,
		Debounce:      5 * time.Millisecond,
		Logf:          func(string, ...any) {},
		OnError:       func(error) {},
	})
	if err != nil {
		t.Fatalf("OpenSource with workspace package: %v", err)
	}
	t.Cleanup(func() { _ = dev.Close() })
	if len(dev.Source().Packages) != 1 || dev.Source().Packages[0].Specifier != "mygoui-tsx" {
		t.Fatalf("packages = %+v", dev.Source().Packages)
	}
	tt := ui.NewTester(func() { dev.Instance().Render() }, 480, 320)
	t.Cleanup(func() {
		_ = dev.Close()
		tt.Frame()
		tt.Close()
	})
	ins := dev.Instance()
	waitText(t, tt, ins, "pkg-v1", "workspace package render")
	writeFile(t, filepath.Join(pkg, "src", "index.ts"), `import { Text, jsx } from "@mygo-tsx/core";
export function Label(props: { text: string }) { return jsx(Text, { children: "pkg-updated-" + props.text }); }
`)
	waitText(t, tt, ins, "pkg-updated-v1", "workspace package watch update")
	upd := dev.LastUpdate()
	if upd.Mode != "hmr" || !upd.HotUpdated {
		t.Fatalf("workspace package update = %+v", upd)
	}
	foundPkg := false
	for _, id := range upd.HotUpdate.UpdatedModules {
		if strings.HasPrefix(id, "__mygo_pkg__/mygoui-tsx/") {
			foundPkg = true
		}
	}
	if !foundPkg {
		t.Fatalf("UpdatedModules missing package module: %v", upd.HotUpdate.UpdatedModules)
	}
}

func TestReloadFallbackWhenHMRCapabilityUnavailable(t *testing.T) {
	src := newFixture(t)
	dev := openFixture(t, src, false)
	tt := newTester(t, dev)
	ins := dev.Instance()
	waitText(t, tt, ins, "v1 count=0 local=0", "initial render")

	// Replace the running session with a legacy (non-HMR) artifact, as if a
	// prebuilt release artifact had been loaded into this source watcher.
	legacy, _, err := compiler.TransformFS(context.Background(), os.DirFS(src), "ui.tsx")
	if err != nil {
		t.Fatalf("legacy compile: %v", err)
	}
	if err := ins.Reload(context.Background(), mygotsx.FromBytesNamed("ui.js", legacy)); err != nil {
		t.Fatalf("legacy reload: %v", err)
	}
	tt.Frame()
	waitText(t, tt, ins, "v1 count=0 local=0", "legacy render")

	writeFile(t, filepath.Join(src, "label.ts"), fixtureLabel("v2"))
	res, err := dev.Apply(context.Background())
	if err != nil {
		t.Fatalf("fallback Apply: %v", err)
	}
	if res.Mode != "reload" || !res.Reloaded || !res.Fallback || res.HotUpdated {
		t.Fatalf("fallback result = %+v", res)
	}
	waitText(t, tt, ins, "v2 count=0", "fallback reloaded UI")

	// Once in legacy fallback mode, subsequent changes reload directly.
	writeFile(t, filepath.Join(src, "label.ts"), fixtureLabel("v3"))
	res, err = dev.Apply(context.Background())
	if err != nil {
		t.Fatalf("legacy Apply: %v", err)
	}
	if res.Mode != "reload" || !res.Reloaded || res.Fallback {
		t.Fatalf("legacy result = %+v", res)
	}
	waitText(t, tt, ins, "v3 count=0", "legacy reloaded UI")
}

func TestDiscoverErrorsAndEnvOverrides(t *testing.T) {
	empty := t.TempDir()
	_, err := Discover(DiscoverOptions{Cwd: empty, ExePath: filepath.Join(empty, "gallery.exe")})
	if err == nil {
		t.Fatal("Discover in empty dir succeeded")
	}
	if !strings.Contains(err.Error(), EnvSource) || !strings.Contains(err.Error(), EnvUI) {
		t.Fatalf("error should mention override envs and searched paths: %v", err)
	}

	_, err = OpenSource(context.Background(), Options{SourceDir: filepath.Join(empty, "missing"), Watch: false})
	if err == nil || !strings.Contains(err.Error(), "not found") {
		t.Fatalf("OpenSource missing source err = %v", err)
	}

	root := t.TempDir()
	writeFile(t, filepath.Join(root, "src", "ui.tsx"), fixtureUI)
	t.Setenv(EnvSource, root)
	cfg, err := Discover(DiscoverOptions{Cwd: empty, ExePath: filepath.Join(empty, "gallery.exe")})
	if err != nil {
		t.Fatalf("Discover with env root: %v", err)
	}
	if filepath.Clean(cfg.SourceDir) != filepath.Join(root, "src") || cfg.Entry != "ui.tsx" {
		t.Fatalf("env root config = %+v", cfg)
	}
	t.Setenv(EnvSource, "")

	// Auto-discovery finds the common repo layout from a nested working dir
	// and from an executable directory.
	repo := filepath.Join(root, "repo")
	writeFile(t, filepath.Join(repo, "examples", "mygoui-tsx-gallery", "src", "ui.tsx"), fixtureUI)
	cfg, err = Discover(DiscoverOptions{Cwd: repo, ExePath: filepath.Join(empty, "gallery.exe")})
	if err != nil {
		t.Fatalf("Discover repo layout: %v", err)
	}
	if filepath.Clean(cfg.SourceDir) != filepath.Join(repo, "examples", "mygoui-tsx-gallery", "src") {
		t.Fatalf("repo layout source = %+v", cfg)
	}
	cfg, err = Discover(DiscoverOptions{Cwd: empty, ExePath: filepath.Join(repo, "bin", "gallery.exe")})
	if err != nil {
		t.Fatalf("Discover exe layout: %v", err)
	}
	if filepath.Clean(cfg.SourceDir) != filepath.Join(repo, "examples", "mygoui-tsx-gallery", "src") {
		t.Fatalf("exe layout source = %+v", cfg)
	}

	if PrebuiltPathFrom(func(k string) string {
		if k == EnvUI {
			return "/prebuilt/gallery.js"
		}
		return "/generic/ui.js"
	}) != "/prebuilt/gallery.js" {
		t.Fatal("gallery-specific prebuilt override should win")
	}
	if PrebuiltPathFrom(func(k string) string {
		if k == EnvGenericUI {
			return "/generic/ui.js"
		}
		return ""
	}) != "/generic/ui.js" {
		t.Fatal("generic prebuilt override not honored")
	}
}

func TestWatchOptOut(t *testing.T) {
	for _, value := range []string{"0", "false", "OFF", "no"} {
		if WatchEnabledFrom(func(string) string { return value }) {
			t.Fatalf("watch should be disabled for %q", value)
		}
	}
	if !WatchEnabledFrom(func(string) string { return "" }) {
		t.Fatal("watch should default to enabled")
	}
	t.Setenv(EnvWatch, "0")
	if WatchEnabled() {
		t.Fatal("WatchEnabled ignored env opt-out")
	}
	src := newFixture(t)
	dev := openFixture(t, src, WatchEnabled())
	if dev.Watching() {
		t.Fatal("watcher active despite opt-out")
	}
	if dev.watchDone != nil || dev.cancel != nil {
		t.Fatal("watcher resources allocated despite opt-out")
	}
	tt := newTester(t, dev)
	waitText(t, tt, dev.Instance(), "v1 count=0 local=0", "initial render with watch disabled")

	// Manual Apply still works when automatic watching is disabled.
	writeFile(t, filepath.Join(src, "label.ts"), fixtureLabel("v2"))
	res, err := dev.Apply(context.Background())
	if err != nil {
		t.Fatalf("manual Apply: %v", err)
	}
	if !res.HotUpdated || res.Mode != "hmr" {
		t.Fatalf("manual Apply result = %+v", res)
	}
	waitText(t, tt, dev.Instance(), "v2 count=0", "manual update with watch disabled")
}

func TestCompileErrorIsStructured(t *testing.T) {
	src := newFixture(t)
	writeFile(t, filepath.Join(src, "ui.tsx"), "import { Column } from \"@mygo-tsx/core\";\nexport default function App( { return <Column />; }\n")
	_, err := OpenSource(context.Background(), Options{SourceDir: src, Watch: false, Logf: func(string, ...any) {}, OnError: func(error) {}})
	if err == nil {
		t.Fatal("OpenSource with broken entry succeeded")
	}
	var ce *protocol.CompileError
	if !errors.As(err, &ce) || protocol.CodeOf(err) != "compile" {
		t.Fatalf("initial compile error = %T %v", err, err)
	}
}

func TestOpenSourceLegacyOptionReloads(t *testing.T) {
	src := newFixture(t)
	dev, err := OpenSource(context.Background(), Options{
		ID:        "gallerydev-legacy",
		SourceDir: src,
		Legacy:    true,
		Logf:      func(string, ...any) {},
		OnError:   func(error) {},
	})
	if err != nil {
		t.Fatalf("OpenSource legacy: %v", err)
	}
	t.Cleanup(func() { _ = dev.Close() })
	if !dev.legacy {
		t.Fatal("legacy option did not select legacy compile mode")
	}
	tt := newTester(t, dev)
	waitText(t, tt, dev.Instance(), "v1 count=0 local=0", "legacy initial render")

	writeFile(t, filepath.Join(src, "label.ts"), fixtureLabel("v2"))
	res, err := dev.Apply(context.Background())
	if err != nil {
		t.Fatalf("legacy Apply: %v", err)
	}
	if res.Mode != "reload" || !res.Reloaded || res.HotUpdated || res.Fallback {
		t.Fatalf("legacy Apply result = %+v", res)
	}
	waitText(t, tt, dev.Instance(), "v2 count=0", "legacy reloaded render")
}
