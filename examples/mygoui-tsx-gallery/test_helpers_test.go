package main

import (
	"bytes"
	"image/png"
	"os"
	"path/filepath"
	"runtime"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/internal/testcli"
	"mygotsx/internal/testwait"
)

// Shared Gallery headless test helpers: build fixtures once per caller temp
// dir, wait with consistent deadlines/messages, and capture pixel evidence.

func repoRoot(t *testing.T) string {
	t.Helper()
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("cannot locate test file")
	}
	return filepath.Clean(filepath.Join(filepath.Dir(file), "..", ".."))
}

func buildExampleUI(t *testing.T, entryName, outName string, envOverride ...string) string {
	t.Helper()
	root := repoRoot(t)
	entry := filepath.Join("examples", "mygoui-tsx-gallery", "src", entryName)
	return testcli.BuildCached(t, root, entry, outName, envOverride)
}

func buildGalleryUI(t *testing.T) string {
	t.Helper()
	return buildExampleUI(t, "ui.tsx", "ui.js", "MYGO_TSX_GALLERY_UI", "MYGO_TSX_UI")
}

func buildLabUI(t *testing.T) string {
	t.Helper()
	return buildExampleUI(t, "lab.tsx", "lab.js", "MYGO_TSX_GALLERY_LAB_UI")
}

func waitGallery(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	testwait.Wait(t, tt, ins, 4*time.Second, cond, what)
}

func waitGalleryFrames(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	testwait.WaitFrames(t, tt, ins, 10000, cond, what)
}

func waitGalleryClose(t *testing.T, ins *mygotsx.Instance) {
	t.Helper()
	testwait.WaitClose(t, ins)
}

func saveGalleryPng(t *testing.T, tt *ui.Tester, name string) int {
	t.Helper()
	dir := os.Getenv("MYGO_TSX_GALLERY_EVIDENCE_DIR")
	if dir == "" {
		dir = t.TempDir()
	} else if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatalf("evidence dir: %v", err)
	}
	tt.Advance(250 * time.Millisecond)
	tt.Frame()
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

func openPage(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, navLabel string) {
	t.Helper()
	if err := tt.Click(navLabel); err != nil {
		t.Fatalf("click %s: %v", navLabel, err)
	}
	summary := pageSummaries[navLabel]
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText(summary) }, "page "+navLabel)
}

func clickAccess(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, role ui.AccessRole, name string) {
	t.Helper()
	info, ok := tt.AccessByRole(role, name)
	if !ok {
		t.Fatalf("access %v %q missing; all=%v", role, name, tt.AccessAll())
	}
	tt.ClickAt(info.Bounds.Center())
	tt.Frame()
	if err := ins.Err(); err != nil {
		t.Fatalf("click access %q: %v", name, err)
	}
}
