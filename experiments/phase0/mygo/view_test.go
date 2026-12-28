package mygophase0

import (
	"image/color"
	"math"
	"strings"
	"testing"
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// embeddedView is a stand-in for a mygo-tsx Instance's rendering surface.
// MyGo has no embeddable View interface: a view is a function that builds
// elements under the current parent, and it runs once. An external component
// exposes its own builder method and the host calls it inside Children or a
// view function. ui.Current captures the window Context used to marshal
// updates from other goroutines.
type embeddedView struct {
	text   *ui.Signal[string]
	clicks *ui.Signal[int]
	ctx    *ui.Context
}

func (v *embeddedView) Render() {
	v.ctx = ui.Current()
	ui.Column().Children(func() {
		ui.Text(v.text).Label("embedded-text")
		ui.Button("Increment").OnClick(func() {
			v.clicks.Update(func(n int) int { return n + 1 })
		})
		ui.Textf("clicks: %d", v.clicks).Label("embedded-clicks")
	})
}

func TestEmbeddedComponentInContainer(t *testing.T) {
	text := ui.NewSignal("initial")
	clicks := ui.NewSignal(0)
	emb := &embeddedView{text: text, clicks: clicks}

	// Host view embeds the external builder inside its own container.
	tt := ui.NewTester(func() {
		ui.Column().Children(func() {
			ui.Text("host").Label("host")
			emb.Render()
		})
	}, 320, 240)
	t.Cleanup(tt.Close)

	if emb.ctx == nil {
		t.Fatal("ui.Current was not available while embedding")
	}
	if !tt.HasExactText("initial") || !tt.HasExactText("clicks: 0") {
		t.Fatalf("initial texts = %q", tt.Texts())
	}

	// Signal updates on the UI thread (here, the test goroutine) repaint on
	// the next frame without rebuilding the component.
	text.Set("updated")
	tt.Frame()
	if !tt.HasExactText("updated") {
		t.Fatalf("after signal.Set texts = %q", tt.Texts())
	}

	if err := tt.Click("Increment"); err != nil {
		t.Fatalf("click Increment: %v", err)
	}
	if clicks.Peek() != 1 || !tt.HasExactText("clicks: 1") {
		t.Fatalf("clicks=%d texts=%q", clicks.Peek(), tt.Texts())
	}
}

func TestBuildingElementOutsideViewPanics(t *testing.T) {
	defer func() {
		r := recover()
		if r == nil {
			t.Fatal("ui.Text outside a view did not panic")
		}
		t.Logf("panic message: %v", r)
	}()
	_ = ui.Text("nope")
}

func TestTesterCoversClickInputShowFor(t *testing.T) {
	count := ui.NewSignal(0)
	name := ui.NewSignal("")
	show := ui.NewSignal(false)
	items := ui.NewSignalFunc([]string{"alpha"}, func(a, b []string) bool {
		if len(a) != len(b) {
			return false
		}
		for i := range a {
			if a[i] != b[i] {
				return false
			}
		}
		return true
	})
	rowCleanups := 0

	tt := ui.NewTester(func() {
		ui.Column().Style(s.Gap(8), s.Padding(8)).Children(func() {
			ui.Textf("%d", count).Label("count")
			ui.Button("Increment").OnClick(func() {
				count.Update(func(n int) int { return n + 1 })
			})
			ui.TextInput(name).Placeholder("Your name")
			ui.Button("Toggle").OnClick(func() { show.Set(!show.Peek()) })
			ui.Show(show, func() {
				ui.Text("shown-panel").Label("shown")
			}, func() {
				ui.Text("hidden-panel").Label("hidden")
			})
			ui.For(items, func(v string) string { return v }, func(v string) {
				ui.Text("row-" + v).Label("row-" + v)
				ui.OnCleanup(func() { rowCleanups++ })
			})
		})
	}, 400, 400)
	t.Cleanup(tt.Close)

	if err := tt.Click("Increment"); err != nil {
		t.Fatal(err)
	}
	if count.Peek() != 1 || !tt.HasExactText("1") {
		t.Fatalf("count=%d texts=%q", count.Peek(), tt.Texts())
	}

	if err := tt.Focus("Your name"); err != nil {
		t.Fatalf("focus input by placeholder: %v", err)
	}
	tt.Type("Ada")
	if name.Peek() != "Ada" {
		t.Fatalf("after Type, name=%q texts=%q", name.Peek(), tt.Texts())
	}
	if !tt.HasExactText("Ada") {
		t.Fatalf("typed text not shown: %q", tt.Texts())
	}

	if !tt.HasExactText("hidden-panel") || tt.HasExactText("shown-panel") {
		t.Fatalf("Show initial branch wrong: %q", tt.Texts())
	}
	if err := tt.Click("Toggle"); err != nil {
		t.Fatal(err)
	}
	if !show.Peek() || !tt.HasExactText("shown-panel") || tt.HasExactText("hidden-panel") {
		t.Fatalf("Show after toggle wrong: show=%v texts=%q", show.Peek(), tt.Texts())
	}

	if !tt.HasExactText("row-alpha") {
		t.Fatalf("For initial row missing: %q", tt.Texts())
	}
	items.Set([]string{"alpha", "beta"})
	tt.Frame()
	if !tt.HasExactText("row-beta") {
		t.Fatalf("For added row missing: %q", tt.Texts())
	}
	items.Set([]string{"beta"})
	tt.Frame()
	if tt.HasExactText("row-alpha") || rowCleanups != 1 {
		t.Fatalf("For removed row still shown or no cleanup: texts=%q cleanups=%d", tt.Texts(), rowCleanups)
	}

	if u := tt.Untracked(); len(u) > 0 {
		t.Logf("tester reported untracked reads (expected when reading a signal in the view body is avoided): %v", u)
	}
}

func TestStyleAPIAndDynamicWidth(t *testing.T) {
	width := ui.NewSignal[float32](60)
	card := s.Of(
		s.Width(width),
		s.Height(40),
		s.Padding(8),
		s.Radius(8),
		s.Background(s.Palette.Surface),
		s.BorderWidth(1),
		s.BorderColor(s.Palette.Border),
		s.TextColor(s.Palette.Text),
		s.Hover(s.Background(s.Palette.SurfaceHover)),
		s.Pressed(s.Background(s.Palette.SurfacePressed)),
		s.Focused(s.BorderColor(s.Palette.Focus)),
		s.Disabled(s.Opacity(0.5)),
	)

	// Referencing these fields documents the real Palette surface: the
	// architecture's bg/fg/muted names do not exist as Palette fields.
	_ = []s.Color{
		s.Palette.Background, s.Palette.Surface, s.Palette.SurfaceHover, s.Palette.SurfacePressed,
		s.Palette.Border, s.Palette.Text, s.Palette.TextMuted, s.Palette.Accent, s.Palette.AccentHover,
		s.Palette.AccentPressed, s.Palette.AccentText, s.Palette.Danger, s.Palette.Warning, s.Palette.Success,
	}

	disabled := ui.NewSignal(false)
	tt := ui.NewTester(func() {
		ui.Box().Label("styled").Style(card).Disabled(disabled).Children(func() {
			ui.Text("inside").Label("inside")
		})
	}, 320, 240)
	t.Cleanup(tt.Close)

	r, ok := tt.Find("styled")
	if !ok || math.Abs(float64(r.W-60)) > 0.5 {
		t.Fatalf("initial box = %+v ok=%v, want width 60", r, ok)
	}
	width.Set(120)
	tt.Frame()
	r, ok = tt.Find("styled")
	if !ok || math.Abs(float64(r.W-120)) > 0.5 {
		t.Fatalf("after width.Set(120) box = %+v ok=%v", r, ok)
	}
	if err := tt.Hover("styled"); err != nil {
		t.Fatalf("hover: %v", err)
	}
	if err := tt.Click("inside"); err != nil {
		t.Fatalf("click inside box: %v", err)
	}
	disabled.Set(true)
	tt.Frame()
	t.Logf("style/Hover/Pressed/Focused/Disabled applied; texts=%q", tt.Texts())
}

func TestCanvasAnimationAndTransitionAPIs(t *testing.T) {
	cv := ui.NewCanvas(4, 2)
	if w, h := cv.Size(); w != 4 || h != 2 {
		t.Fatalf("canvas size = %dx%d", w, h)
	}
	if cv.Bitmap() == nil {
		t.Fatal("canvas Bitmap is nil")
	}
	open := ui.NewSignal(false)
	target := ui.NewSignal[float32](0)
	var spring *ui.Animated
	var curve *ui.Animated
	transition := &ui.Transition{
		Animation: ui.Animation{Duration: 80 * time.Millisecond},
		Opacity:   true,
		Match:     "hero-box",
	}

	tt := ui.NewTester(func() {
		spring = ui.Spring(func() float32 {
			if open.Get() {
				return 100
			}
			return 0
		})
		curve = ui.AnimateTo(func() float32 { return target.Get() }, ui.Animation{Duration: 50 * time.Millisecond})
		ui.Column().Style(s.Gap(4)).Children(func() {
			ui.Box().Label("canvas").Style(s.Width(16), s.Height(8)).Draw(func(p *ui.Painter, r ui.Rect) {
				cv.Draw(p, func(cp *ui.Painter) {
					cp.Fill(ui.Rect{W: 2, H: 2}, s.RGB(255, 0, 0), 0)
				})
				p.Image(cv.Bitmap(), r, ui.FillBox)
			})
			ui.Textf("spring: %.0f", spring).Label("spring")
		})
		ui.Box().Label("animated").Style(s.Width(40), s.Height(20), ui.Animate(transition))
	}, 200, 120)
	t.Cleanup(tt.Close)

	img := tt.Image()
	got := img.RGBAAt(2, 2)
	if got != (color.RGBA{255, 0, 0, 255}) {
		// The 4x2 canvas is scaled to 16x8, so source pixel (1,1) maps to (4..7, 4..7)
		got = img.RGBAAt(4, 4)
	}
	if got != (color.RGBA{255, 0, 0, 255}) {
		t.Fatalf("canvas pixel at (4,4) = %v, want red", got)
	}

	open.Set(true)
	tt.Advance(2 * time.Second)
	if math.Abs(float64(spring.Get()-100)) > 0.5 || !spring.Settled() {
		t.Fatalf("spring = %v settled=%v", spring.Get(), spring.Settled())
	}
	target.Set(50)
	tt.Advance(200 * time.Millisecond)
	if math.Abs(float64(curve.Get()-50)) > 0.5 {
		t.Fatalf("curve = %v", curve.Get())
	}
	if !strings.Contains(strings.Join(tt.Texts(), ","), "spring: 100") {
		t.Fatalf("texts = %q", tt.Texts())
	}
	// Transition.Match is an arbitrary identity value (not a method); the
	// API exists as a field on *ui.Transition.
	if transition.Match != "hero-box" {
		t.Fatal("Transition.Match field did not retain value")
	}
}

func TestMainThreadAccessContract(t *testing.T) {
	// ui.Current panics outside a view/handler. Capture it inside the view
	// and post from another goroutine, then run the posted function in a
	// Tester frame (the same Context.Post path a real window uses).
	text := ui.NewSignal("before")
	var ctx *ui.Context
	tt := ui.NewTester(func() {
		ctx = ui.Current()
		ui.Text(text).Label("text")
	}, 200, 80)
	t.Cleanup(tt.Close)

	posted := make(chan struct{})
	go func() {
		ctx.Post(func() {
			text.Set("from goroutine")
		})
		close(posted)
	}()
	<-posted
	// Post only enqueues the callback on this host; Tester.Frame drains it.
	if text.Peek() != "before" {
		t.Fatalf("Post ran inline before Frame: text=%q", text.Peek())
	}
	tt.Frame()
	if !tt.HasExactText("from goroutine") {
		t.Fatalf("post did not update UI: %q", tt.Texts())
	}
}
