package main

import (
	"context"
	"errors"
	"image"
	"math"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// openLabPageSized is the tall variant of openLabPage for content-heavy
// Markdown/CodeBlock pages that need their code fences inside the viewport.
func openLabPageSized(t *testing.T, uiPath, page string, width, height int) (*mygotsx.Instance, *ui.Tester) {
	t.Helper()
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 5 * time.Second, DevMode: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "lab-" + page,
		Props: map[string]any{"page": page},
	})
	if err != nil {
		t.Fatalf("Load lab page %s: %v", page, err)
	}
	tt := ui.NewTester(func() { ins.Render() }, float32(width), float32(height))
	t.Cleanup(func() { tt.Close() })
	return ins, tt
}

func closeGalleryInstance(t *testing.T, ins *mygotsx.Instance, tt *ui.Tester) {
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
	if err := ins.Err(); err != nil && !errors.Is(err, context.Canceled) {
		t.Fatalf("unexpected instance error: %v", err)
	}
}

// colorBuckets counts chromatic pixels in r, grouped into 30° hue buckets.
// Syntax tokens use distinct hues (keyword violet, string green, function red,
// number orange, type/tag blue) so >=3 buckets is pixel evidence of real
// multi-token highlighting rather than a monochrome foreground.
func colorBuckets(img image.Image, r ui.Rect) (int, map[int]int) {
	b := img.Bounds()
	x0 := max(b.Min.X, int(math.Floor(float64(r.X))))
	y0 := max(b.Min.Y, int(math.Floor(float64(r.Y))))
	x1 := min(b.Max.X, int(math.Ceil(float64(r.X+r.W))))
	y1 := min(b.Max.Y, int(math.Ceil(float64(r.Y+r.H))))
	buckets := map[int]int{}
	total := 0
	for y := y0; y < y1; y++ {
		for x := x0; x < x1; x++ {
			c := img.At(x, y)
			cr, cg, cb, _ := c.RGBA()
			rf, gf, bf := float64(cr>>8), float64(cg>>8), float64(cb>>8)
			mx := math.Max(rf, math.Max(gf, bf))
			mn := math.Min(rf, math.Min(gf, bf))
			if mx-mn < 28 {
				continue
			}
			var hue float64
			if mx == rf {
				hue = math.Mod((gf-bf)/(mx-mn), 6)
			} else if mx == gf {
				hue = (bf-rf)/(mx-mn) + 2
			} else {
				hue = (rf-gf)/(mx-mn) + 4
			}
			hue *= 60
			if hue < 0 {
				hue += 360
			}
			buckets[int(hue/30)]++
			total++
		}
	}
	return total, buckets
}

func assertSyntaxPixelBuckets(t *testing.T, label string, img image.Image, r ui.Rect, minBuckets, minPixels int) {
	t.Helper()
	total, buckets := colorBuckets(img, r)
	active := 0
	for _, n := range buckets {
		if n >= 8 {
			active++
		}
	}
	t.Logf("%s: chromatic pixels=%d buckets=%v active=%d", label, total, buckets, active)
	if total < minPixels || active < minBuckets {
		t.Fatalf("%s: expected >=%d hue buckets and >=%d chromatic pixels, got %d buckets %v (%d px)",
			label, minBuckets, minPixels, active, buckets, total)
	}
}

func TestLabCodeBlockHighlightingPixels(t *testing.T) {
	uiPath := buildLabUI(t)
	ins, tt := openLabPage(t, uiPath, "code-block-and-snippet")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("go run ./cmd/gallery") &&
			tt.HasExactText("main.go") &&
			tt.HasText("package") &&
			tt.HasText("func")
	}, "code block mount")
	tt.Advance(250 * time.Millisecond)
	tt.Frame()
	saveGalleryPng(t, tt, "code-block-syntax.png")

	info, ok := tt.AccessByRole(ui.RoleGroup, "main.go source code")
	if !ok {
		t.Fatalf("code block group missing: %v", tt.AccessAll())
	}
	assertSyntaxPixelBuckets(t, "lab code-block", tt.Image(), info.Bounds, 3, 120)
	closeLabPage(t, ins, tt)
}

func TestLabMarkdownRenderingAndCodeFencePixels(t *testing.T) {
	uiPath := buildLabUI(t)
	ins, tt := openLabPageSized(t, uiPath, "markdown-view", 820, 1000)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Architecture Overview") &&
			tt.HasExactText("Modules at a glance") &&
			tt.HasText("MyGo beta.13") &&
			tt.HasText("Oklab light & dark palette") &&
			tt.HasText("Nested bullet with inline link") &&
			tt.HasText("Ship highlighted code fences") &&
			tt.HasText("greet prints a welcome message.")
	}, "markdown view render")
	tt.Advance(250 * time.Millisecond)
	tt.Frame()
	saveGalleryPng(t, tt, "markdown-rendered.png")

	info, ok := tt.AccessByRole(ui.RoleGroup, "go source code")
	if !ok {
		t.Fatalf("markdown code fence group missing: %v", tt.AccessAll())
	}
	if _, ok := tt.Find("Copy code"); !ok {
		t.Fatal("markdown code fence copy button missing")
	}
	if !tt.HasExactText("go") {
		t.Fatalf("markdown code fence language label missing: %v", tt.Texts())
	}
	// The page now fills the reference preview width instead of a 560px cap,
	// keeping table cells compact and the code fence un-clipped.
	if info.Bounds.W < 600 {
		t.Fatalf("markdown view too narrow: code fence width = %v, want full preview width", info.Bounds.W)
	}
	assertSyntaxPixelBuckets(t, "markdown code fence", tt.Image(), info.Bounds, 3, 100)
	closeLabPage(t, ins, tt)
}

func TestGalleryUsageCodeUpdatesOnPageNavigation(t *testing.T) {
	ins, tt := loadGallery(t, 920, 800)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") && tt.HasExactText("Style a single action and respond to activation with OnClick.")
	}, "usage navigation gallery mount")

	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatalf("Click tab-UIArc: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-foundations")
		return ok
	}, "UIArc dataset")

	if err := tt.Focus("Filter components"); err != nil {
		t.Fatalf("Focus UIArc filter: %v", err)
	}
	tt.Type("code block")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-code-block-and-snippet")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered code block page")
	if err := tt.Click("nav-code-block-and-snippet"); err != nil {
		t.Fatalf("Click nav-code-block-and-snippet: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Code block & Snippet") &&
			tt.HasExactText("code-block-and-snippet.tsx") &&
			tt.HasText("UIArcSnippet") &&
			!tt.HasExactText("button.tsx")
	}, "code block Usage section")

	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("Clear filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, clear := tt.Find("Clear filter")
		return !clear
	}, "UIArc filter cleared")
	if err := tt.Focus("Filter components"); err != nil {
		t.Fatalf("Focus UIArc filter for markdown: %v", err)
	}
	tt.Type("markdown view")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-markdown-view")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered markdown page")
	if err := tt.Click("nav-markdown-view"); err != nil {
		t.Fatalf("Click nav-markdown-view: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Markdown view") &&
			tt.HasExactText("markdown-view.tsx") &&
			tt.HasText("UIArcMarkdownView") &&
			!tt.HasExactText("code-block-and-snippet.tsx") &&
			!tt.HasExactText("button.tsx")
	}, "markdown Usage section updates")
}

func TestGalleryChromeCodeTabHighlightingPixels(t *testing.T) {
	uiPath := buildGalleryUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 5 * time.Second, DevMode: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "gallery-code-syntax"})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 920, 700)
	t.Cleanup(func() { tt.Close() })
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Style a single action and respond to activation with OnClick.")
	}, "gallery initial render")

	if err := tt.Click("Code"); err != nil {
		t.Fatalf("Click Code: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("code-block")
		return ok && tt.HasExactText("Equivalent TSX (mygoui-tsx UIArc)") && tt.HasText("UIArcButton")
	}, "gallery code tab")
	tt.Advance(250 * time.Millisecond)
	tt.Frame()
	saveGalleryPng(t, tt, "gallery-code-tab.png")

	rect, ok := tt.Find("code-block")
	if !ok {
		t.Fatal("gallery code-block missing")
	}
	assertSyntaxPixelBuckets(t, "gallery chrome code tab", tt.Image(), rect, 3, 100)
	closeGalleryInstance(t, ins, tt)
}
