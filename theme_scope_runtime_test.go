package mygotsx_test

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"runtime"
	"testing"
	"testing/fstest"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
)

func repoRootForTest(t *testing.T) string {
	t.Helper()
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("cannot locate test file")
	}
	return filepath.Dir(file)
}

func loadMygouiTSX(t *testing.T, eng *mygotsx.Engine, tsx string, opts mygotsx.MountOptions) (*mygotsx.Instance, *ui.Tester) {
	t.Helper()
	root := repoRootForTest(t)
	srcFS := fstest.MapFS{"ui.tsx": &fstest.MapFile{Data: []byte(tsx)}}
	pkgFS := os.DirFS(filepath.Join(root, "packages", "mygoui-tsx"))
	out, diags, err := compiler.TransformFS(context.Background(), srcFS, "ui.tsx", compiler.PackageSource{
		Specifier: "mygoui-tsx",
		FS:        pkgFS,
		Entry:     "src/index.ts",
	})
	if err != nil {
		t.Fatalf("TransformFS: %v (diags=%v)", err, diags)
	}
	ins, err := eng.Load(context.Background(), mygotsx.FromBytesNamed("ui.js", out), opts)
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 600, 480)
	return ins, tt
}

// TestThemeScopeNestedScopesDynamicTokensAndReducedMotion covers G14/G13 in a
// real Go runtime: nested ThemeScope overrides affect JS tokens and native
// ui.Themed palette children without mutating the root Appearance; custom
// tokens update dynamically; reduced motion swaps Spinner to a static glyph
// and maps to MyGo MotionReduced.
func TestThemeScopeNestedScopesDynamicTokensAndReducedMotion(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Box, Text, Button } from "@mygo-tsx/core";
import {
  ThemeProvider,
  ThemeScope,
  Spinner,
  createAppearance,
  useTheme,
  useTokens,
} from "mygoui-tsx";

function TokenCard(props: any) {
  const theme = useTheme();
  const t = useTokens();
  return (
    <Column label={props.label + "-box"} style={() => ({
      w: 140, h: 44, p: 4, gap: 2, radius: 0,
      bg: t.brand as string,
      borderWidth: 1,
      borderColor: t.surface as string,
    })}>
      <Box label={props.label + "-brand"} style={() => ({
        w: 40, h: 16, radius: 0, bg: t.brand as string,
      })} />
      <Box label={props.label + "-surface"} style={() => ({
        w: 24, h: 12, radius: 0, bg: t.surface as string,
      })} />
      <Text label={props.label + "-meta"} style={() => ({ fg: "#000000", fontSize: 10 })}>
        {() => props.label + "|" + String(theme.token("brand")) + "|" + String(theme.spacing()) + "|" + (theme.reduceMotion() ? "rm" : "motion")}
      </Text>
    </Column>
  );
}

export default function App() {
  const app = createAppearance({ dark: false, accent: "Violet" });
  const brand = signal("#123456");
  const mode = signal("dark");
  const wide = signal(false);
  return (
    <ThemeProvider appearance={app} tokens={{ brand: "#00aa00", shared: "root" }}>
      <Column style={() => ({ p: 8, gap: 6, w: 360, bg: app.dark.get() ? "#222222" : "#ffffff" })}>
        <TokenCard label="outer" />
        <Box label="outer-native-bg" style={{ w: 20, h: 10, radius: 0, bg: "background" }} />
        <ThemeScope
          theme={() => mode.get()}
          accent="Blue"
          spacing={6}
          palette={{ surface: "#00ff00" }}
          tokens={() => ({ brand: () => brand.get() })}
          extendPalette={{ shared: "inner" }}
        >
          <TokenCard label="inner" />
          <Box label="inner-native-bg" style={{ w: 20, h: 10, radius: 0, bg: "background" }} />
          <Box label="inner-native-accent" style={{ w: 20, h: 10, radius: 0, bg: "accent" }} />
          <Box label="inner-native-surface" style={{ w: 20, h: 10, radius: 0, bg: "surface" }} />
          <Button label="flip-brand" onClick={() => brand.set("#abcdef")}>brand</Button>
          <Button label="flip-mode" onClick={() => mode.set(mode.get() === "dark" ? "light" : "dark")}>mode</Button>
        </ThemeScope>
        <ThemeScope reduceMotion={() => app.reduceMotion.get()}>
          <Spinner size="small" label="scope-spinner" />
        </ThemeScope>
        <Button label="grow-box" onClick={() => wide.set(true)}>grow</Button>
        <Button label="shrink-box" onClick={() => wide.set(false)}>shrink</Button>
        <Button label="toggle-motion" onClick={() => app.reduceMotion.set(!app.reduceMotion.get())}>motion</Button>
        <Box label="motion-box" style={() => ({
          w: wide.get() ? 120 : 40, h: 12, radius: 0, bg: "#336699",
          animate: { duration: 400, easing: "linear", pose: true, size: true },
        })} />
      </Column>
    </ThemeProvider>
  );
}
`
	ins, tt := loadMygouiTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("outer|#00aa00|4|motion") && tt.HasExactText("inner|#123456|6|motion")
	}, "theme scope mount")

	// JS-side tokens see nearest scope; native-token children see scoped theme.
	innerBox, ok := tt.Find("inner-brand")
	if !ok {
		t.Fatalf("inner-brand missing; texts=%q", tt.Texts())
	}
	if px := tt.Image().RGBAAt(int(innerBox.Center().X), int(innerBox.Center().Y)); px.R != 0x12 || px.G != 0x34 || px.B != 0x56 {
		t.Fatalf("inner custom token pixel = %+v, want #123456", px)
	}
	outerBox, ok := tt.Find("outer-brand")
	if !ok {
		t.Fatalf("outer-brand missing")
	}
	if px := tt.Image().RGBAAt(int(outerBox.Center().X), int(outerBox.Center().Y)); px.R != 0x00 || px.G != 0xaa || px.B != 0x00 {
		t.Fatalf("outer custom token pixel = %+v, want #00aa00", px)
	}
	innerSurface, _ := tt.Find("inner-surface")
	if px := tt.Image().RGBAAt(int(innerSurface.Center().X), int(innerSurface.Center().Y)); px.R != 0x00 || px.G != 0xff || px.B != 0x00 {
		t.Fatalf("inner palette override pixel = %+v, want #00ff00", px)
	}
	// Native MyGo Palette tokens follow the nested CoreThemeProvider (ui.Themed)
	// palette, including palette overrides.
	innerNativeSurface, _ := tt.Find("inner-native-surface")
	if px := tt.Image().RGBAAt(int(innerNativeSurface.Center().X), int(innerNativeSurface.Center().Y)); px.R != 0x00 || px.G != 0xff || px.B != 0x00 {
		t.Fatalf("native scoped surface pixel = %+v, want #00ff00", px)
	}
	// Nested dark scope background differs from the root light background.
	outerNativeBg, _ := tt.Find("outer-native-bg")
	innerNativeBg, _ := tt.Find("inner-native-bg")
	outerPx := tt.Image().RGBAAt(int(outerNativeBg.Center().X), int(outerNativeBg.Center().Y))
	innerPx := tt.Image().RGBAAt(int(innerNativeBg.Center().X), int(innerNativeBg.Center().Y))
	if outerPx == innerPx {
		t.Fatalf("native nested theme did not change background: outer=%+v inner=%+v", outerPx, innerPx)
	}

	// With motion allowed, the native size transition animates.
	tt.Advance(500 * time.Millisecond)
	tt.Frame()
	if err := tt.Click("grow-box"); err != nil {
		t.Fatalf("click grow-box (motion on): %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		r, ok := tt.Find("motion-box")
		return ok && r.W > 40 && r.W < 120
	}, "native transition mid-flight")
	if !tt.Animating() {
		t.Fatalf("expected native size transition to animate with motion allowed")
	}
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("native size transition did not settle")
	}
	if err := tt.Click("shrink-box"); err != nil {
		t.Fatalf("click shrink-box (motion on): %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		r, ok := tt.Find("motion-box")
		return ok && r.W < 41
	}, "motion box shrunk")
	tt.Advance(2 * time.Second)
	tt.Frame()

	// Dynamic custom token update only affects the nested scope.
	if err := tt.Click("flip-brand"); err != nil {
		t.Fatalf("click flip-brand: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		px := tt.Image().RGBAAt(int(innerBox.Center().X), int(innerBox.Center().Y))
		return px.R == 0xab && px.G == 0xcd && px.B == 0xef
	}, "dynamic nested custom token update")
	if px := tt.Image().RGBAAt(int(outerBox.Center().X), int(outerBox.Center().Y)); px.R != 0x00 || px.G != 0xaa || px.B != 0x00 {
		t.Fatalf("outer scope changed after nested token update: %+v", px)
	}

	// Dynamic nested theme switch updates both JS tokens and native palette.
	beforeInnerBg := tt.Image().RGBAAt(int(innerNativeBg.Center().X), int(innerNativeBg.Center().Y))
	beforeAccent, _ := tt.Find("inner-native-accent")
	beforeAccentPx := tt.Image().RGBAAt(int(beforeAccent.Center().X), int(beforeAccent.Center().Y))
	if err := tt.Click("flip-mode"); err != nil {
		t.Fatalf("click flip-mode: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		innerNativeBg, ok := tt.Find("inner-native-bg")
		accent, ok2 := tt.Find("inner-native-accent")
		if !ok || !ok2 {
			return false
		}
		afterBg := tt.Image().RGBAAt(int(innerNativeBg.Center().X), int(innerNativeBg.Center().Y))
		afterAccent := tt.Image().RGBAAt(int(accent.Center().X), int(accent.Center().Y))
		return afterBg != beforeInnerBg && afterAccent != beforeAccentPx
	}, "dynamic nested theme switch")

	// Reduced motion: Spinner swaps to a static glyph (no native clock redraw)
	// and native motion setting switches MyGo to MotionReduced.
	spinnerRect, ok := tt.Find("scope-spinner")
	if !ok {
		t.Fatalf("scope-spinner missing; access=%v", tt.AccessAll())
	}
	if _, ok := tt.AccessByRole(ui.RoleProgress, "scope-spinner"); !ok {
		t.Fatalf("spinner role/name missing; access=%v", tt.AccessAll())
	}
	if err := tt.Click("toggle-motion"); err != nil {
		t.Fatalf("click toggle-motion: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("outer|#00aa00|4|rm") && tt.HasExactText("inner|#abcdef|6|rm")
	}, "reduced motion scope signal")
	// Static fallback box keeps the progress role and same label/size.
	waitCond(t, tt, ins, func() bool {
		r, ok := tt.Find("scope-spinner")
		return ok && r.W == spinnerRect.W && r.H == spinnerRect.H
	}, "static spinner fallback mounted")
	if _, ok := tt.AccessByRole(ui.RoleProgress, "scope-spinner"); !ok {
		t.Fatalf("static spinner progress role missing; access=%v", tt.AccessAll())
	}
	imgA := tt.Image()
	bufA := make([]byte, len(imgA.Pix))
	copy(bufA, imgA.Pix)
	tt.Advance(250 * time.Millisecond)
	tt.Frame()
	if imgB := tt.Image(); !bytes.Equal(bufA, imgB.Pix) {
		t.Fatalf("reduced-motion static spinner kept animating")
	}

	// Native MotionReduced (set from JS Appearance.reduceMotion through the
	// adapter) snaps the size transition instead of animating over 400ms.
	tt.Advance(500 * time.Millisecond)
	tt.Frame()
	if err := tt.Click("shrink-box"); err != nil {
		t.Fatalf("click shrink-box: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		r, ok := tt.Find("motion-box")
		return ok && r.W <= 41
	}, "motion box shrunk")
	if err := tt.Click("grow-box"); err != nil {
		t.Fatalf("click grow-box: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		r, ok := tt.Find("motion-box")
		return ok && r.W != 40
	}, "motion box width updated")
	if tt.Animating() {
		t.Fatalf("native motion did not enter MotionReduced (still animating)")
	}
	r, ok := tt.Find("motion-box")
	if !ok || r.W < 119 {
		t.Fatalf("reduced-motion transition did not snap to target: %+v ok=%v", r, ok)
	}
}
