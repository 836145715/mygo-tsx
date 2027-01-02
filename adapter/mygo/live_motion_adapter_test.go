package mygo

import (
	"math"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

func setPropOp(id uint32, key string, value any) protocol.Op {
	return protocol.Op{Op: protocol.OpSetProp, ID: id, Key: key, Value: value}
}

func liveOpacitySpecForTest(restart any, extra map[string]any) map[string]any {
	m := map[string]any{
		"from":     float64(0),
		"to":       float64(1),
		"duration": float64(200),
		"easing":   "linear",
	}
	if restart != nil {
		m["restart"] = restart
	}
	for k, v := range extra {
		m[k] = v
	}
	return m
}

func livePoseSpecForTest(restart any, extra map[string]any) map[string]any {
	m := map[string]any{
		"from":   map[string]any{"y": float64(20)},
		"to":     map[string]any{"y": float64(0)},
		"spring": "smooth",
	}
	if restart != nil {
		m["restart"] = restart
	}
	for k, v := range extra {
		m[k] = v
	}
	return m
}

func TestAdapterLiveMotionStartRetargetRestartAndJump(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(200), "h": float64(120), "bg": "#ffffff"},
			2: {"w": float64(60), "h": float64(24), "bg": "#ff0000"},
			3: {"w": float64(40), "h": float64(40), "bg": "#0000ff"},
			4: {"w": float64(40), "h": float64(40), "bg": "#00aa00"},
		}},
		createNodeOp(1, "Column", map[string]any{"style": float64(1)}),
		createNodeOp(2, "Box", map[string]any{
			"style":       float64(2),
			"liveOpacity": liveOpacitySpecForTest("r1", nil),
			"livePose":    livePoseSpecForTest("r1", nil),
		}),
		createNodeOp(3, "Box", map[string]any{
			"style": float64(3),
			"livePose": map[string]any{
				"from": map[string]any{"x": float64(0)},
				"to":   map[string]any{"x": float64(30)},
				"jump": true,
			},
		}),
		createNodeOp(4, "Box", map[string]any{
			"style": float64(4),
			"liveOpacity": map[string]any{
				"from": float64(0.5),
				"to":   float64(0.5),
			},
		}),
		insertChildOp(1, 2),
		insertChildOp(1, 3),
		insertChildOp(1, 4),
	)
	tt := ui.NewTesterWith(func() { a.Render() }, 260, 200, ui.TesterOptions{})
	tt.Frame()

	live := a.nodes[2]
	if live == nil || live.liveOpacity == nil || live.livePose == nil || live.livePose.y == nil {
		t.Fatalf("live runtime missing: %+v", live)
	}
	// Native animated values drive the paint; no JS frame callbacks exist.
	op0 := live.liveOpacity.anim.Peek()
	y0 := live.livePose.y.Peek()
	if op0 <= 0 || op0 >= 1 {
		t.Fatalf("mount opacity = %v, want mid-animation (0,1)", op0)
	}
	if y0 <= 0 || y0 >= 20 {
		t.Fatalf("mount pose y = %v, want mid-spring (0,20)", y0)
	}
	if !tt.Animating() {
		t.Fatal("live animations did not request native frames")
	}

	// Jump-mode pose starts at its target with no pending frames of its own.
	jump := a.nodes[3]
	if jump == nil || jump.livePose == nil || jump.livePose.x == nil {
		t.Fatalf("jump runtime missing: %+v", jump)
	}
	if got := jump.livePose.x.Peek(); got != 30 {
		t.Fatalf("jump pose x = %v, want 30 immediately", got)
	}
	// Equal from/to opacity is at rest at its value.
	idle := a.nodes[4]
	if idle == nil || idle.liveOpacity == nil {
		t.Fatalf("idle runtime missing")
	}
	if got := idle.liveOpacity.anim.Peek(); got != 0.5 {
		t.Fatalf("equal from/to opacity = %v, want 0.5", got)
	}

	// Timed opacity reaches its target after its duration; spring settles after it.
	tt.Advance(2 * time.Second)
	if got := live.liveOpacity.anim.Peek(); got != 1 {
		t.Fatalf("settled opacity = %v, want 1", got)
	}
	if got := live.livePose.y.Peek(); math.Abs(float64(got)) > 0.01 {
		t.Fatalf("settled pose y = %v, want 0", got)
	}
	if tt.Animating() {
		t.Fatalf("live motion still animating after settle: %+v", tt.Stats())
	}

	// Retarget without restart animates from the current value to the new target.
	applyOps(t, a, setPropOp(2, "liveOpacity", liveOpacitySpecForTest("r1", map[string]any{
		"to": float64(0.25), "duration": float64(100),
	})))
	tt.Frame()
	if got := live.liveOpacity.anim.Peek(); got <= 0.25 || got >= 1 {
		t.Fatalf("retarget opacity = %v, want mid-move (0.25,1)", got)
	}
	tt.Advance(300 * time.Millisecond)
	if got := live.liveOpacity.anim.Peek(); got != 0.25 {
		t.Fatalf("retarget settled opacity = %v, want 0.25", got)
	}

	// Restart jumps to `from` and replays in place (no node recreation).
	made := tt.Stats().Made
	applyOps(t, a, setPropOp(2, "liveOpacity", liveOpacitySpecForTest("r2", nil)))
	if got := live.liveOpacity.anim.Peek(); got != 0 {
		t.Fatalf("restart opacity did not jump to from=0: %v", got)
	}
	if !tt.Animating() {
		t.Fatal("restart opacity did not start frames")
	}
	applyOps(t, a, setPropOp(2, "livePose", livePoseSpecForTest("r2", nil)))
	if got := live.livePose.y.Peek(); got != 20 {
		t.Fatalf("restart pose did not jump to from=20: %v", got)
	}
	tt.Frame()
	if tt.Stats().Made != made {
		t.Fatalf("restart recreated elements: before=%d after=%d", made, tt.Stats().Made)
	}
	tt.Advance(2 * time.Second)
	if got := live.liveOpacity.anim.Peek(); got != 1 {
		t.Fatalf("restarted opacity = %v, want 1", got)
	}
	if got := live.livePose.y.Peek(); math.Abs(float64(got)) > 0.01 {
		t.Fatalf("restarted pose y = %v, want 0", got)
	}

	// Jump-mode retarget updates in place immediately.
	applyOps(t, a, setPropOp(3, "livePose", map[string]any{
		"from": map[string]any{"x": float64(0)},
		"to":   map[string]any{"x": float64(50)},
		"jump": true,
	}))
	if got := jump.livePose.x.Peek(); got != 50 {
		t.Fatalf("jump retarget x = %v, want 50", got)
	}
	tt.Frame()
	if tt.Stats().Made != made {
		t.Fatalf("jump retarget recreated elements: before=%d after=%d", made, tt.Stats().Made)
	}

	// Changing the pose channel set rebuilds to reattach ui.LivePose with the
	// new AnimatedPose composition; the old y-only runtime is replaced.
	beforeBuild := a.buildCount.Load()
	applyOps(t, a, setPropOp(2, "livePose", map[string]any{
		"from":     map[string]any{"x": float64(0), "y": float64(20)},
		"to":       map[string]any{"x": float64(10), "y": float64(0)},
		"duration": float64(100),
		"easing":   "linear",
	}))
	tt.Frame()
	if a.buildCount.Load() <= beforeBuild {
		t.Fatal("pose channel change did not rebuild the node")
	}
	live = a.nodes[2]
	if live == nil || live.livePose == nil || live.livePose.x == nil || live.livePose.y == nil {
		t.Fatalf("rebuilt pose runtime missing channels: %+v", live)
	}
	tt.Advance(300 * time.Millisecond)
	if live.livePose.x == nil || live.livePose.x.Peek() != 10 || math.Abs(float64(live.livePose.y.Peek())) > 0.01 {
		t.Fatalf("rebuilt pose did not settle: %+v", live.livePose)
	}
	// Removing the props rebuilds without the live wrappers.
	applyOps(t, a, setPropOp(2, "liveOpacity", nil), setPropOp(2, "livePose", nil))
	tt.Frame()
	live = a.nodes[2]
	if live == nil || live.liveOpacity != nil || live.livePose != nil {
		t.Fatalf("removed live props left runtime attached: %+v", live)
	}
}

func TestAdapterLiveMotionReduceMotionAndNonMotion(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(160), "h": float64(120), "bg": "#ffffff"},
			2: {"w": float64(40), "h": float64(20), "bg": "#ff0000"},
			3: {"w": float64(40), "h": float64(20), "bg": "#0000ff"},
		}},
		createNodeOp(1, "Column", map[string]any{"style": float64(1)}),
		createNodeOp(2, "Box", map[string]any{
			"style":       float64(2),
			"liveOpacity": liveOpacitySpecForTest("r1", nil),
			"livePose":    livePoseSpecForTest("r1", nil),
		}),
		createNodeOp(3, "Box", map[string]any{
			"style": float64(3),
			"liveOpacity": liveOpacitySpecForTest("r1", map[string]any{
				"duration": float64(200), "nonMotion": true,
			}),
		}),
		insertChildOp(1, 2),
		insertChildOp(1, 3),
	)
	tt := ui.NewTesterWith(func() { a.Render() }, 200, 160, ui.TesterOptions{ReduceMotion: true})
	tt.Frame()

	live := a.nodes[2]
	if live == nil || live.liveOpacity == nil || live.livePose == nil {
		t.Fatalf("live runtime missing under reduce motion")
	}
	// Default motion settles immediately to the target with no frame requests.
	if got := live.liveOpacity.anim.Peek(); got != 1 {
		t.Fatalf("reduce-motion opacity = %v, want target 1", got)
	}
	if got := live.livePose.y.Peek(); got != 0 {
		t.Fatalf("reduce-motion pose y = %v, want target 0", got)
	}
	// nonMotion opacity still animates under reduced motion.
	nm := a.nodes[3]
	if nm == nil || nm.liveOpacity == nil {
		t.Fatalf("nonMotion runtime missing")
	}
	if got := nm.liveOpacity.anim.Peek(); got <= 0 || got >= 1 {
		t.Fatalf("nonMotion opacity under reduce motion = %v, want mid-animation", got)
	}
	if !tt.Animating() {
		t.Fatal("nonMotion opacity did not request frames under reduce motion")
	}
	// Restart under reduce motion jumps to the target without frames for the
	// default animations (only the nonMotion opacity keeps animating).
	applyOps(t, a, setPropOp(2, "liveOpacity", liveOpacitySpecForTest("r2", nil)),
		setPropOp(2, "livePose", livePoseSpecForTest("r2", nil)))
	if got := live.liveOpacity.anim.Peek(); got != 1 {
		t.Fatalf("reduce-motion restart opacity = %v, want target 1", got)
	}
	if got := live.livePose.y.Peek(); got != 0 {
		t.Fatalf("reduce-motion restart pose y = %v, want target 0", got)
	}
	tt.Advance(400 * time.Millisecond)
	if got := nm.liveOpacity.anim.Peek(); got != 1 {
		t.Fatalf("nonMotion opacity settled = %v, want 1", got)
	}
	if tt.Animating() {
		t.Fatal("live motion still animating after settle")
	}
}

func TestAdapterLiveMotionCleanupAndReset(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(160), "h": float64(100), "bg": "#ffffff"},
			2: {"w": float64(40), "h": float64(20), "bg": "#ff0000"},
		}},
		createNodeOp(1, "Column", map[string]any{"style": float64(1)}),
		createNodeOp(2, "Box", map[string]any{
			"style": float64(2),
			"liveOpacity": map[string]any{
				"from": float64(0), "to": float64(1), "duration": float64(5000),
			},
			"livePose": map[string]any{
				"from":     map[string]any{"y": float64(10)},
				"to":       map[string]any{"y": float64(0)},
				"duration": float64(5000),
			},
		}),
		insertChildOp(1, 2),
	)
	tt := ui.NewTesterWith(func() { a.Render() }, 200, 140, ui.TesterOptions{})
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("long live animation did not start")
	}
	rec := a.nodes[2]
	if rec == nil || rec.liveOpacity == nil || rec.livePose == nil {
		t.Fatalf("runtime missing before cleanup")
	}
	// Removing the node disposes the MyGo view owner (Animated cleanup) and
	// drops the adapter runtime pointers.
	applyOps(t, a, protocol.Op{Op: protocol.OpRemoveChild, Parent: 1, Child: 2})
	tt.Frame()
	if tt.Animating() {
		t.Fatal("live animation kept requesting frames after unmount")
	}
	if a.nodes[2] != nil {
		t.Fatalf("removed node record still present: %+v", a.nodes[2])
	}
	if rec.liveOpacity != nil || rec.livePose != nil {
		t.Fatal("disposed record kept live runtime pointers")
	}
	// Advancing time must not resume the disposed animations.
	tt.Advance(time.Second)
	if tt.Animating() {
		t.Fatal("disposed live animation resumed")
	}
}

// TestAdapterLivePoseGrayscaleGlyphPath verifies that livePose uses the posed
// paint path: MyGo only pins LCD subpixel glyphs for transitions without
// flagPosed, while ui.LivePose sets flagPosed and paints grayscale AA.
func TestAdapterLivePoseGrayscaleGlyphPath(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"direction": "horizontal", "w": float64(320), "h": float64(120), "bg": "#ffffff"},
			2: {"w": float64(160), "h": float64(120), "bg": "#ffffff"},
			3: {"fontSize": float64(28), "fg": "#000000"},
			4: {
				"fontSize": float64(28), "fg": "#000000",
				"enter":   map[string]any{"y": float64(4)},
				"animate": map[string]any{"duration": float64(800), "easing": "linear", "pose": true},
			},
		}},
		createNodeOp(1, "Row", map[string]any{"style": float64(1)}),
		createNodeOp(5, "Box", map[string]any{"style": float64(2)}),
		createNodeOp(6, "Box", map[string]any{"style": float64(2)}),
		createNodeOp(2, "Text", map[string]any{
			"text":  "Handgloves",
			"style": float64(3),
			"livePose": map[string]any{
				"from":     map[string]any{"y": float64(4)},
				"to":       map[string]any{"y": float64(0)},
				"duration": float64(800),
				"easing":   "linear",
			},
		}),
		createNodeOp(7, "Text", map[string]any{
			"text":  "StyleAA",
			"style": float64(4),
		}),
		insertChildOp(1, 5),
		insertChildOp(1, 6),
		insertChildOp(5, 2),
		insertChildOp(6, 7),
	)
	tt := ui.NewTesterWith(func() { a.Render() }, 320, 140, ui.TesterOptions{})
	tt.Frame()
	tt.Advance(200 * time.Millisecond)
	rec := a.nodes[2]
	if rec == nil || rec.livePose == nil || rec.livePose.y == nil {
		t.Fatalf("live pose runtime missing")
	}
	if y := rec.livePose.y.Peek(); y <= 1 || y >= 3 {
		t.Fatalf("moving pose y = %v, want fractional mid-translation", y)
	}
	img := tt.Image()
	scan := func(x0, x1 int) (colored, ink int) {
		for y := 0; y < img.Rect.Dy(); y++ {
			for x := x0; x < x1; x++ {
				c := img.RGBAAt(x, y)
				if c.R == 255 && c.G == 255 && c.B == 255 {
					continue
				}
				ink++
				r, g, b := int(c.R), int(c.G), int(c.B)
				if max(r, g, b)-min(r, g, b) > 6 {
					colored++
				}
			}
		}
		return colored, ink
	}
	liveColored, liveInk := scan(0, 160)
	controlColored, controlInk := scan(160, 320)
	if liveInk == 0 || controlInk == 0 {
		t.Fatalf("glyphs did not paint: liveInk=%d controlInk=%d", liveInk, controlInk)
	}
	if controlColored == 0 {
		t.Fatalf("control style-transition glyphs had no colored subpixel pixels (ink=%d); test cannot distinguish pin path", controlInk)
	}
	if liveColored > 0 {
		t.Fatalf("livePose glyphs showed %d subpixel-colored pixels of %d ink pixels; want grayscale AA (flagPosed path)", liveColored, liveInk)
	}
}
