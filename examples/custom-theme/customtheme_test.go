package main

import (
	"context"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/internal/testcli"
	"mygotsx/internal/testwait"
)

func repoRoot(t *testing.T) string {
	t.Helper()
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("cannot locate test file")
	}
	return filepath.Clean(filepath.Join(filepath.Dir(file), "..", ".."))
}

func buildExampleUI(t *testing.T) string {
	t.Helper()
	root := repoRoot(t)
	entry := filepath.Join(root, "examples", "custom-theme", "src", "ui.tsx")
	out := filepath.Join(t.TempDir(), "ui.js")
	testcli.Build(t, root, entry, out)
	return out
}

func waitFor(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	testwait.Wait(t, tt, ins, 3*time.Second, cond, what)
}

func waitPixel(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, label string, r, g, b uint8, what string) {
	t.Helper()
	waitFor(t, tt, ins, func() bool {
		rect, ok := tt.Find(label)
		if !ok {
			return false
		}
		px := tt.Image().RGBAAt(int(rect.Center().X), int(rect.Center().Y))
		return px.R == r && px.G == g && px.B == b
	}, what)
}

var exampleImportRE = regexp.MustCompile(`(?m)(?:from\s+|import\s+|require\s*\(\s*)["']([^"']+)["']`)

func TestExampleSourcesImportOnlyCore(t *testing.T) {
	srcDir := filepath.Join(repoRoot(t), "examples", "custom-theme", "src")
	entries, err := os.ReadDir(srcDir)
	if err != nil {
		t.Fatalf("read example sources: %v", err)
	}
	scanned := 0
	for _, entry := range entries {
		name := entry.Name()
		if entry.IsDir() || (!strings.HasSuffix(name, ".tsx") && !strings.HasSuffix(name, ".ts")) {
			continue
		}
		scanned++
		data, err := os.ReadFile(filepath.Join(srcDir, name))
		if err != nil {
			t.Fatalf("read %s: %v", name, err)
		}
		text := string(data)
		if strings.Contains(strings.ToLower(text), "mygoui") {
			t.Fatalf("%s references mygoui; the example must be self-contained on @mygo-tsx/core", name)
		}
		for _, match := range exampleImportRE.FindAllStringSubmatch(text, -1) {
			spec := match[1]
			if spec == "@mygo-tsx/core" || strings.HasPrefix(spec, "@mygo-tsx/core/") || strings.HasPrefix(spec, ".") {
				continue
			}
			t.Fatalf("%s imports %q; only @mygo-tsx/core and relative modules are allowed", name, spec)
		}
	}
	if scanned == 0 {
		t.Fatal("no example TSX sources scanned")
	}
}

func TestCustomThemeHeadless(t *testing.T) {
	uiPath := buildExampleUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatalf("FromFile: %v", err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "custom-theme-test"})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 780, 720)
	defer tt.Close()

	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("Custom theme on @mygo-tsx/core") &&
			tt.HasExactText("theme:day accent:#2563eb tag:root spacing:10") &&
			tt.HasExactText("theme:day accent:#2563eb tag:scope spacing:6") &&
			tt.HasExactText("session:0:idle")
	}, "initial theme and context render")

	// Custom token swatches and core native palette boxes both follow the
	// third-party theme; the nested scope overrides only its own tokens.
	waitPixel(t, tt, ins, "root-surface", 0xff, 0xff, 0xff, "root custom surface")
	waitPixel(t, tt, ins, "root-accent", 0x25, 0x63, 0xeb, "root custom accent")
	waitPixel(t, tt, ins, "native-surface", 0xff, 0xff, 0xff, "root native surface")
	waitPixel(t, tt, ins, "native-accent", 0x25, 0x63, 0xeb, "root native accent")
	waitPixel(t, tt, ins, "scope-surface", 0xff, 0xf7, 0xed, "scope custom surface")
	waitPixel(t, tt, ins, "scope-native-surface", 0xff, 0xf7, 0xed, "scope native surface")

	// Reactive theme mode updates custom tokens and the native palette while
	// leaving the scope override in place.
	if err := tt.Click("Toggle theme"); err != nil {
		t.Fatalf("Click Toggle theme: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("theme:night accent:#2563eb tag:root spacing:10") &&
			tt.HasExactText("theme:night accent:#2563eb tag:scope spacing:6")
	}, "night summary")
	waitPixel(t, tt, ins, "root-surface", 0x15, 0x1b, 0x2e, "night custom surface")
	waitPixel(t, tt, ins, "native-surface", 0x15, 0x1b, 0x2e, "night native surface")
	waitPixel(t, tt, ins, "root-accent", 0x25, 0x63, 0xeb, "accent kept in night mode")
	waitPixel(t, tt, ins, "scope-surface", 0x20, 0x24, 0x3a, "scope night custom surface")
	waitPixel(t, tt, ins, "scope-native-surface", 0x20, 0x24, 0x3a, "scope night native surface")

	// Accent token updates propagate to custom swatches and the nested scope.
	if err := tt.Click("Next accent"); err != nil {
		t.Fatalf("Click Next accent: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("theme:night accent:#db2777 tag:root spacing:10") &&
			tt.HasExactText("theme:night accent:#db2777 tag:scope spacing:6")
	}, "accent cycle summary")
	waitPixel(t, tt, ins, "root-accent", 0xdb, 0x27, 0x77, "custom accent update")
	waitPixel(t, tt, ins, "native-accent", 0xdb, 0x27, 0x77, "native accent update")
	if err := tt.Click("Next accent"); err != nil {
		t.Fatalf("Click Next accent again: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("theme:night accent:#16a34a tag:root spacing:10")
	}, "second accent cycle summary")
	waitPixel(t, tt, ins, "native-accent", 0x16, 0xa3, 0x4a, "second native accent update")

	// Generic Context value: clicks update the reactive Session value and its
	// consumer component re-renders.
	if err := tt.Click("Count click"); err != nil {
		t.Fatalf("Click Count click: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("session:1:count")
	}, "session context click 1")
	if err := tt.Click("Count click"); err != nil {
		t.Fatalf("Click Count click again: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("session:2:count")
	}, "session context click 2")

	// Custom spring and duration motion tokens drive declarative native
	// animation without JS frame callbacks.
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("unexpected animation before motion toggle")
	}
	if err := tt.Click("Toggle motion"); err != nil {
		t.Fatalf("Click Toggle motion: %v", err)
	}
	waitFor(t, tt, ins, func() bool { return tt.Animating() }, "custom motion starts")
	tt.Advance(32 * time.Millisecond)
	mid, ok := tt.Find("spring-track")
	if !ok || mid.W <= 65 || mid.W >= 179 {
		t.Fatalf("spring track mid-flight = %+v (%v), want width between 64 and 180", mid, ok)
	}
	tt.Advance(3 * time.Second)
	if tt.Animating() {
		t.Fatal("custom spring/duration animation did not settle")
	}
	settled, ok := tt.Find("spring-track")
	if !ok || settled.W < 179 {
		t.Fatalf("spring track settled = %+v (%v), want width ~180", settled, ok)
	}
	waitPixel(t, tt, ins, "curve-badge", 0x16, 0xa3, 0x4a, "curve badge target accent")

	if err := tt.Click("Toggle motion"); err != nil {
		t.Fatalf("Click Toggle motion back: %v", err)
	}
	waitFor(t, tt, ins, func() bool { return tt.Animating() }, "reverse custom motion starts")
	tt.Advance(3 * time.Second)
	if tt.Animating() {
		t.Fatal("reverse custom animation did not settle")
	}
	shrunk, ok := tt.Find("spring-track")
	if !ok || shrunk.W > 65 {
		t.Fatalf("spring track shrunk = %+v (%v), want width ~64", shrunk, ok)
	}

	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done did not close after Tester.Frame")
	}
	if ins.Err() != nil {
		t.Fatalf("unexpected instance error: %v", ins.Err())
	}
}
