package main

import (
	"math"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
)

// Focused regressions for the Wave 12B text-motion components that run through
// native MyGo transitions: replay must restart in place, TextMorph must keep a
// single label node while springing its fit width, and SlotText must keep the
// outgoing label mounted until its native fade settles.
func TestWave12BTextMotionRegression(t *testing.T) {
	t.Run("text-reveal replay reuses nodes and restarts", func(t *testing.T) {
		h := newAcceptHarness(t)
		ins, tt := h.mount(deepPickProps("text-reveal", false, ""))
		settleAccept(tt)
		before := w12RoleNameInfo(t, tt, ui.RoleText, "Crafted")
		made := tt.Stats().Made
		w12ClickName(t, tt, "Replay reveal")
		if tt.Stats().Made != made {
			t.Fatalf("replay recreated elements: Made %d -> %d", made, tt.Stats().Made)
		}
		moving := w12RoleNameInfo(t, tt, ui.RoleText, "Crafted")
		if moving.Bounds.Y <= before.Bounds.Y+0.25 {
			t.Fatalf("replay did not start from enter pose: settled y=%.3f moving y=%.3f", before.Bounds.Y, moving.Bounds.Y)
		}
		if !tt.Animating() {
			t.Fatal("replay did not start native motion")
		}
		settleAccept(tt)
		settled := w12RoleNameInfo(t, tt, ui.RoleText, "Crafted")
		if math.Abs(float64(settled.Bounds.Y-before.Bounds.Y)) > 0.05 {
			t.Fatalf("replay did not settle back in place: before y=%.3f after y=%.3f", before.Bounds.Y, settled.Bounds.Y)
		}
		h.close(ins, tt)
	})

	t.Run("text-reveal reduced motion replay settles without frames", func(t *testing.T) {
		h := newAcceptHarness(t)
		ins, tt := h.mount(deepPickProps("text-reveal", false, ""))
		settleAccept(tt)
		before := w12RoleNameInfo(t, tt, ui.RoleText, "Crafted")
		tt.SetReduceMotion(true)
		tt.Frame()
		w12ClickName(t, tt, "Replay reveal")
		if tt.Animating() {
			t.Fatal("reduced-motion text-reveal replay requested animation frames")
		}
		after := w12RoleNameInfo(t, tt, ui.RoleText, "Crafted")
		if math.Abs(float64(after.Bounds.Y-before.Bounds.Y)) > 0.05 {
			t.Fatalf("reduced-motion replay moved text: before y=%.3f after y=%.3f", before.Bounds.Y, after.Bounds.Y)
		}
		h.close(ins, tt)
	})

	t.Run("animated-counter reduced motion snaps to target", func(t *testing.T) {
		h := newAcceptHarness(t)
		ins, tt := h.mount(deepPickProps("animated-counter", false, ""))
		settleAccept(tt)
		tt.SetReduceMotion(true)
		tt.Frame()
		w12ClickName(t, tt, "+2,500")
		waitGallery(t, tt, ins, func() bool {
			joined := strings.Join(tt.Texts(), "|")
			return strings.Contains(joined, "51,420") && strings.Contains(joined, "16.7 ms")
		}, "animated-counter reduced motion target")
		if tt.Animating() {
			t.Fatal("reduced-motion animated-counter kept frames running")
		}
		h.close(ins, tt)
	})

	t.Run("text-morph keeps one label and springs width", func(t *testing.T) {
		h := newAcceptHarness(t)
		ins, tt := h.mount(deepPickProps("text-morph", false, ""))
		settleAccept(tt)
		before := w12RoleNameInfo(t, tt, ui.RoleText, "Save draft")
		made := tt.Stats().Made
		w12ClickName(t, tt, "Cycle label")
		if tt.Stats().Made != made {
			t.Fatalf("label change recreated elements: Made %d -> %d", made, tt.Stats().Made)
		}
		if !deepHasText(tt, "Deploying...") {
			t.Fatalf("label did not morph to Deploying...; texts=%q", tt.Texts())
		}
		if !tt.Animating() {
			t.Fatal("label change did not start width/scale motion")
		}
		early := w12RoleNameInfo(t, tt, ui.RoleText, "Deploying...")
		settleAccept(tt)
		settled := w12RoleNameInfo(t, tt, ui.RoleText, "Deploying...")
		if settled.Bounds.W <= before.Bounds.W+2 {
			t.Fatalf("Deploying... width did not grow: before=%.3f settled=%.3f", before.Bounds.W, settled.Bounds.W)
		}
		if early.Bounds.W >= settled.Bounds.W-2 {
			t.Fatalf("width snapped instead of springing: early=%.3f settled=%.3f", early.Bounds.W, settled.Bounds.W)
		}
		h.close(ins, tt)
	})

	t.Run("slot-text keeps outgoing label through fade", func(t *testing.T) {
		h := newAcceptHarness(t)
		ins, tt := h.mount(deepPickProps("slot-text", false, ""))
		settleAccept(tt)
		rest := w12RoleNameInfo(t, tt, ui.RoleText, "128")
		w12ClickName(t, tt, "+1 worker")
		if !tt.HasExactText("128") || !tt.HasExactText("129") {
			t.Fatalf("outgoing label should stay mounted while fading; texts=%q", tt.Texts())
		}
		incoming := w12RoleNameInfo(t, tt, ui.RoleText, "129")
		if incoming.Bounds.Y <= rest.Bounds.Y+0.25 {
			t.Fatalf("incoming slot did not enter from below: rest y=%.3f incoming y=%.3f", rest.Bounds.Y, incoming.Bounds.Y)
		}
		tt.Advance(500 * time.Millisecond)
		tt.Frame()
		if tt.HasExactText("128") || !tt.HasExactText("129") {
			t.Fatalf("outgoing label did not unmount after fade; texts=%q", tt.Texts())
		}
		settled := w12RoleNameInfo(t, tt, ui.RoleText, "129")
		if math.Abs(float64(settled.Bounds.Y-rest.Bounds.Y)) > 0.05 {
			t.Fatalf("incoming slot did not settle at rest y: rest=%.3f settled=%.3f", rest.Bounds.Y, settled.Bounds.Y)
		}
		h.close(ins, tt)
	})

	t.Run("text-shimmer active toggles native loop", func(t *testing.T) {
		h := newAcceptHarness(t)
		ins, tt := h.mount(deepPickProps("text-shimmer", false, ""))
		settleAccept(tt)
		if !tt.Animating() {
			t.Fatal("active text-shimmer should run the native ColorEffect phase loop")
		}
		w12ClickName(t, tt, "Shimmer active")
		if !tt.HasText("Synthesizing execution plan...") {
			t.Fatalf("inactive text-shimmer lost its label; texts=%q", tt.Texts())
		}
		waitGallery(t, tt, ins, func() bool { return !tt.Animating() }, "text-shimmer inactive")
		w12ClickName(t, tt, "Shimmer active")
		waitGallery(t, tt, ins, func() bool { return tt.Animating() }, "text-shimmer re-activated")
		h.close(ins, tt)
	})

	t.Run("slot-text down direction rolls opposite", func(t *testing.T) {
		h := newAcceptHarness(t)
		ins, tt := h.mount(deepPickProps("slot-text", false, ""))
		settleAccept(tt)
		rest := w12RoleNameInfo(t, tt, ui.RoleText, "Queued")
		w12ClickName(t, tt, "Next status")
		if !tt.HasExactText("Queued") || !tt.HasExactText("Building") {
			t.Fatalf("status roll should keep both labels during fade; texts=%q", tt.Texts())
		}
		incoming, ok := tt.Find("Building")
		if !ok {
			t.Fatalf("incoming Building rect missing; texts=%q", tt.Texts())
		}
		outgoing, ok := tt.Find("Queued")
		if !ok {
			t.Fatalf("outgoing Queued rect missing; texts=%q", tt.Texts())
		}
		if incoming.Y >= rest.Bounds.Y-0.25 {
			t.Fatalf("down incoming slot did not enter from above: rest y=%.3f incoming y=%.3f", rest.Bounds.Y, incoming.Y)
		}
		if outgoing.Y <= rest.Bounds.Y+0.25 {
			t.Fatalf("down outgoing slot did not roll downward: rest y=%.3f outgoing y=%.3f", rest.Bounds.Y, outgoing.Y)
		}
		settleAccept(tt)
		if tt.HasExactText("Queued") || !tt.HasExactText("Building") {
			t.Fatalf("status roll did not drop outgoing label; texts=%q", tt.Texts())
		}
		h.close(ins, tt)
	})
}

func TestWave12BTextMotionWordLabels(t *testing.T) {
	// Guard against regressing the single-label parity fix back to split word
	// tokens: TextMorph exposes one exact stage label at rest.
	h := newAcceptHarness(t)
	ins, tt := h.mount(deepPickProps("text-morph", false, ""))
	settleAccept(tt)
	if !deepHasText(tt, "Save draft") || deepHasText(tt, "Save") || deepHasText(tt, "draft") {
		t.Fatalf("text-morph should expose one whole label; texts=%q", tt.Texts())
	}
	h.close(ins, tt)
}
