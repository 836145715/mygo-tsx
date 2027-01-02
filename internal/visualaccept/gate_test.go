package visualaccept

import (
	"image"
	"image/color"
	"testing"
)

func gateTestSnap(animating bool, c color.RGBA) Snapshot {
	img := image.NewRGBA(image.Rect(0, 0, 4, 4))
	for y := 0; y < 4; y++ {
		for x := 0; x < 4; x++ {
			img.SetRGBA(x, y, c)
		}
	}
	return Snapshot{Meta: Meta{Animating: animating}, Image: img}
}

func gateTestFrames(endAnimating bool, middle color.RGBA) map[string]Snapshot {
	frames := map[string]Snapshot{}
	for _, tick := range MotionTicks {
		c := color.RGBA{R: 0, G: 0, B: 0, A: 255}
		animating := false
		switch tick.Label {
		case "50ms":
			c = middle
			animating = true
		case "end":
			c = color.RGBA{R: 255, G: 255, B: 255, A: 255}
			animating = endAnimating
		}
		frames[MotionState("enter", tick.Label)] = gateTestSnap(animating, c)
	}
	return frames
}

// TestMotionGateAllowAnimatingEndScoped verifies the documented continuous
// reference loop option: strict MotionGate rejects an animating end frame,
// AllowAnimatingEnd accepts it only when the transition still animates and
// changes, and no intermediate motion still fails either way.
func TestMotionGateAllowAnimatingEndScoped(t *testing.T) {
	animated := gateTestFrames(true, color.RGBA{R: 128, G: 128, B: 128, A: 255})
	g, _ := MotionGate("skeleton-and-loading", "light", "enter", animated, true)
	if g.Pass {
		t.Fatal("strict MotionGate accepted Animating=true end frame")
	}
	g, _ = MotionGate("skeleton-and-loading", "light", "enter", animated, true,
		MotionGateOptions{AllowAnimatingEnd: true})
	if !g.Pass {
		t.Fatalf("AllowAnimatingEnd rejected valid continuous-loop transition: %s", g.Detail)
	}

	flat := gateTestFrames(true, color.RGBA{R: 0, G: 0, B: 0, A: 255})
	g, _ = MotionGate("skeleton-and-loading", "light", "enter", flat, true,
		MotionGateOptions{AllowAnimatingEnd: true})
	if g.Pass {
		t.Fatal("AllowAnimatingEnd accepted a transition with no intermediate frame change")
	}
}
