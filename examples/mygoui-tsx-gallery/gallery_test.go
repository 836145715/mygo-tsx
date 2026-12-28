package main

import (
	"bytes"
	"context"
	"errors"
	"image/png"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func repoRoot(t *testing.T) string {
	t.Helper()
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("cannot locate test file")
	}
	return filepath.Clean(filepath.Join(filepath.Dir(file), "..", ".."))
}

func buildGalleryUI(t *testing.T) string {
	t.Helper()
	root := repoRoot(t)
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	entry := filepath.Join(root, "examples", "mygoui-tsx-gallery", "src", "ui.tsx")
	out := filepath.Join(t.TempDir(), "ui.js")
	cmd := exec.Command("node", cli, "build", entry, "--outfile", out)
	cmd.Dir = root
	output, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("CLI build failed (run `npm install` first): %v\n%s", err, output)
	}
	return out
}

func waitGallery(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	for {
		tt.Frame()
		if cond() {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("waiting for %s: instance error: %v", what, err)
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; texts=%q", what, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func waitGalleryClose(t *testing.T, ins *mygotsx.Instance) {
	t.Helper()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
}

func saveGalleryPng(t *testing.T, tt *ui.Tester, name string) int {
	t.Helper()
	dir := os.Getenv("MYGO_TSX_GALLERY_EVIDENCE_DIR")
	if dir == "" {
		dir = t.TempDir()
	} else if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatalf("evidence dir: %v", err)
	}
	img := tt.Image()
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatalf("encode %s: %v", name, err)
	}
	data := buf.Bytes()
	if len(data) < 1000 || !bytes.HasPrefix(data, []byte{0x89, 'P', 'N', 'G'}) {
		t.Fatalf("screenshot %s looks invalid (%d bytes)", name, len(data))
	}
	path := filepath.Join(dir, name)
	if err := os.WriteFile(path, data, 0o644); err != nil {
		t.Fatalf("write %s: %v", name, err)
	}
	t.Logf("evidence %s: %dx%d, %d bytes (temp dir, not committed)", path, img.Bounds().Dx(), img.Bounds().Dy(), len(data))
	return len(data)
}

func galleryPixel(tt *ui.Tester, x, y int) [4]uint8 {
	c := tt.Image().RGBAAt(x, y)
	return [4]uint8{c.R, c.G, c.B, c.A}
}

func luminanceOf(px [4]uint8) int {
	return int(px[0]) + int(px[1]) + int(px[2])
}

func TestGalleryHeadless(t *testing.T) {
	uiPath := buildGalleryUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "gallery-test"})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 920, 700)
	defer tt.Close()

	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("mygoui-tsx Gallery") &&
			tt.HasExactText("theme: light / accent: Violet / reduce-motion: off") &&
			tt.HasExactText("clicks: 0") &&
			tt.HasExactText("loading: no") &&
			tt.HasExactText("Ctrl K") &&
			tt.HasExactText("Esc") &&
			tt.HasExactText("neutral") && tt.HasExactText("teal") && tt.HasExactText("orchid") &&
			tt.HasExactText("Primary") && tt.HasExactText("Danger") &&
			tt.HasExactText("Small") && tt.HasExactText("Large") &&
			tt.HasExactText("Disabled") && tt.HasExactText("Loading action")
	}, "gallery initial render")
	for _, name := range []string{"spinner-small", "spinner-medium", "spinner-large"} {
		if _, ok := tt.AccessByRole(ui.RoleProgress, name); !ok {
			t.Fatalf("spinner role/name %q missing; access=%v", name, tt.AccessAll())
		}
	}
	saveGalleryPng(t, tt, "gallery-light.png")

	// Theme swatches, Badge tones, Kbd/Separator/Spinner pixels.
	lightBg := galleryPixel(tt, 4, 4)
	if luminanceOf(lightBg) < 700 {
		t.Fatalf("light background pixel = %v, want near white", lightBg)
	}
	accent, ok := tt.Find("swatch-accent")
	if !ok {
		t.Fatalf("swatch-accent not found")
	}
	lightAccent := galleryPixel(tt, int(accent.Center().X), int(accent.Center().Y))
	if lightAccent[0] != 0x77 || lightAccent[1] != 0x47 || lightAccent[2] != 0xff {
		t.Fatalf("Violet accent swatch pixel = %v, want #7747ff", lightAccent)
	}

	badgeSuccess, ok := tt.Find("badge-success")
	if !ok {
		t.Fatalf("badge-success not found")
	}
	badgeDanger, ok := tt.Find("badge-danger")
	if !ok {
		t.Fatalf("badge-danger not found")
	}
	bsLight := galleryPixel(tt, int(badgeSuccess.X+3), int(badgeSuccess.Center().Y))
	bdLight := galleryPixel(tt, int(badgeDanger.X+3), int(badgeDanger.Center().Y))
	if bsLight == bdLight {
		t.Fatalf("success/danger badge backgrounds are identical: %v", bsLight)
	}
	if bsLight[0] == lightBg[0] && bsLight[1] == lightBg[1] && bsLight[2] == lightBg[2] {
		t.Fatalf("badge background equals page background: %v", bsLight)
	}

	kbd, ok := tt.Find("kbd-ctrl")
	if !ok {
		t.Fatalf("kbd-ctrl not found")
	}
	if kbd.H != 22 || kbd.W < 22 {
		t.Fatalf("kbd rect = %+v, want height 22 / min width 22", kbd)
	}
	kbdPx := galleryPixel(tt, int(kbd.X+3), int(kbd.Center().Y))
	kbdSubtle, ok := tt.Find("kbd-subtle")
	if !ok {
		t.Fatalf("kbd-subtle not found")
	}
	subtlePx := galleryPixel(tt, int(kbdSubtle.Center().X), int(kbdSubtle.Center().Y))
	if kbdPx == subtlePx {
		t.Fatalf("kbd base and subtle pixels are identical: %v", kbdPx)
	}

	sepH, ok := tt.Find("sep-h")
	if !ok {
		t.Fatalf("sep-h not found")
	}
	if sepH.H != 1 || sepH.W < 800 {
		t.Fatalf("horizontal separator rect = %+v, want 1px tall and stretched", sepH)
	}
	sepPx := galleryPixel(tt, int(sepH.Center().X), int(sepH.Center().Y))
	if sepPx == lightBg {
		t.Fatalf("separator pixel equals page background: %v", sepPx)
	}
	sepV, ok := tt.Find("sep-v")
	if !ok {
		t.Fatalf("sep-v not found")
	}
	if sepV.W != 1 || sepV.H < 10 {
		t.Fatalf("vertical separator rect = %+v, want 1px wide and stretched", sepV)
	}

	spinner, ok := tt.Find("spinner-medium")
	if !ok {
		t.Fatalf("spinner-medium not found")
	}
	if spinner.W != 18 || spinner.H != 18 {
		t.Fatalf("spinner-medium rect = %+v, want 18x18", spinner)
	}
	// The native Spinner keeps turning as time advances (continuous animation).
	imgA := tt.Image()
	bufA := append([]byte(nil), imgA.Pix...)
	tt.Advance(250 * time.Millisecond)
	imgB := tt.Image()
	if bytes.Equal(bufA, imgB.Pix) {
		t.Fatalf("spinner region/image did not change after advancing time")
	}

	// Button interaction: click increments, disabled click does not.
	if err := tt.Click("btn-increment"); err != nil {
		t.Fatalf("Click Increment: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("clicks: 1") }, "increment click")
	clickErr := tt.Click("btn-disabled-click")
	if clickErr == nil {
		tt.Frame()
		time.Sleep(40 * time.Millisecond)
		tt.Frame()
		if !tt.HasExactText("clicks: 1") {
			t.Fatalf("disabled button click changed count; texts=%q", tt.Texts())
		}
	}

	// Hover and pressed states work through native states + animated colors/pose.
	btn, ok := tt.Find("btn-primary")
	if !ok {
		t.Fatalf("btn-primary not found")
	}
	basePx := galleryPixel(tt, int(btn.X+6), int(btn.Center().Y))
	if err := tt.Hover("btn-primary"); err != nil {
		t.Fatalf("Hover btn-primary: %v", err)
	}
	deadline := time.Now().Add(2 * time.Second)
	var hoverPx [4]uint8
	for {
		tt.Advance(60 * time.Millisecond)
		hoverPx = galleryPixel(tt, int(btn.X+6), int(btn.Center().Y))
		if hoverPx != basePx || time.Now().After(deadline) {
			break
		}
	}
	if hoverPx == basePx {
		t.Fatalf("hover did not change primary button color: base=%v hover=%v", basePx, hoverPx)
	}
	if luminanceOf(hoverPx) <= luminanceOf(basePx) {
		t.Fatalf("primary hover should lighten the dark face in light theme: base=%v hover=%v", basePx, hoverPx)
	}
	point := ui.Point{X: btn.Center().X, Y: btn.Center().Y}
	tt.Press(point, 0)
	tt.Advance(400 * time.Millisecond)
	pressedPx := galleryPixel(tt, int(btn.X+6), int(btn.Center().Y))
	if pressedPx == hoverPx {
		t.Fatalf("pressed did not change primary button color: hover=%v pressed=%v", hoverPx, pressedPx)
	}
	tt.Release(point)
	tt.MoveTo(ui.Point{X: 2, Y: 2})
	tt.Advance(700 * time.Millisecond)

	// Loading state: spinner appears (button widens by spinner+gap), click is
	// blocked, and Stop load restores the idle button.
	loadingBtnBefore, ok := tt.Find("btn-loading")
	if !ok {
		t.Fatalf("btn-loading not found before loading")
	}
	if err := tt.Click("btn-start-load"); err != nil {
		t.Fatalf("Click Start load: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("loading: yes") }, "loading yes")
	tt.Advance(500 * time.Millisecond)
	loadingBtn, ok := tt.Find("btn-loading")
	if !ok {
		t.Fatalf("btn-loading not found while loading")
	}
	if loadingBtn.W <= loadingBtnBefore.W+8 {
		t.Fatalf("loading button did not widen for the spinner: before=%v during=%v", loadingBtnBefore.W, loadingBtn.W)
	}
	if err := tt.Click("btn-loading"); err == nil {
		tt.Frame()
		time.Sleep(40 * time.Millisecond)
		tt.Frame()
		if !tt.HasExactText("clicks: 1") {
			t.Fatalf("loading button click changed count; texts=%q", tt.Texts())
		}
	}
	if err := tt.Click("btn-stop-load"); err != nil {
		t.Fatalf("Click Stop load: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("loading: no") }, "loading stopped")
	tt.Advance(500 * time.Millisecond)
	if idleBtn, ok := tt.Find("btn-loading"); !ok || idleBtn.W > loadingBtnBefore.W+6 {
		t.Fatalf("loading button did not return to idle width: before=%v after=%v (%v)", loadingBtnBefore.W, idleBtn.W, ok)
	}

	// Theme switch: page/background, badge colors and accent cycle.
	if err := tt.Click("Toggle theme"); err != nil {
		t.Fatalf("Click Toggle theme: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("theme: dark / accent: Violet / reduce-motion: off") }, "dark theme text")
	tt.Advance(700 * time.Millisecond)
	darkBg := galleryPixel(tt, 4, 4)
	if darkBg == lightBg || luminanceOf(darkBg) > 350 {
		t.Fatalf("dark background pixel = %v (light was %v), want dark", darkBg, lightBg)
	}
	bsDark := galleryPixel(tt, int(badgeSuccess.X+3), int(badgeSuccess.Center().Y))
	if bsDark == bsLight {
		t.Fatalf("badge-success color did not follow dark theme: light=%v dark=%v", bsLight, bsDark)
	}
	saveGalleryPng(t, tt, "gallery-dark.png")

	if err := tt.Click("Next accent"); err != nil {
		t.Fatalf("Click Next accent: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("theme: dark / accent: Blue / reduce-motion: off")
	}, "accent Blue text")
	tt.Advance(300 * time.Millisecond)
	accentBlue := galleryPixel(tt, int(accent.Center().X), int(accent.Center().Y))
	// Blue night accent is #6ba3ff.
	if accentBlue[0] != 0x6b || accentBlue[1] != 0xa3 || accentBlue[2] != 0xff {
		t.Fatalf("Blue dark accent swatch pixel = %v, want #6ba3ff", accentBlue)
	}

	if err := tt.Click("Toggle motion"); err != nil {
		t.Fatalf("Click Toggle motion: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("theme: dark / accent: Blue / reduce-motion: on")
	}, "reduce motion on")

	// Back to light + Violet and confirm colors return.
	if err := tt.Click("Toggle theme"); err != nil {
		t.Fatalf("Click Toggle theme back: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("theme: light / accent: Blue / reduce-motion: on")
	}, "light theme text")
	tt.Advance(700 * time.Millisecond)
	if back := galleryPixel(tt, 4, 4); back != lightBg {
		t.Fatalf("theme back light pixel = %v, want %v", back, lightBg)
	}

	// Cleanup.
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	waitGalleryClose(t, ins)
	if err := ins.Err(); err != nil && !errors.Is(err, context.Canceled) {
		t.Fatalf("unexpected instance error: %v", err)
	}
	st := ins.Stats()
	if st.Nodes != 0 || st.Styles != 0 || st.Callbacks != 0 || st.PendingOps != 0 {
		t.Fatalf("stats after close not zero: %+v", st)
	}
}
