package mygo

import (
	"fmt"
	"math"

	"github.com/egoist/mygo/ui"
)

// compileScrollAnimation maps the declarative scrollTo/scrollBy animation
// options onto MyGo's native animation (animated=true uses ui.Smooth). MyGo
// scrolls at once when the desktop asks for reduced motion.
func compileScrollAnimation(animated bool, animation map[string]any) ([]ui.Animation, error) {
	if len(animation) > 0 {
		tr, err := compileTransition(animation, false, nil)
		if err != nil {
			return nil, fmt.Errorf("animation: %w", err)
		}
		return []ui.Animation{tr.Animation}, nil
	}
	if animated {
		a := ui.Smooth
		return []ui.Animation{a}, nil
	}
	return nil, nil
}

// ScrollToNode implements reconciler.NodeActionHost: schedules MyGo's native
// Element.ScrollTo on the UI thread. NaN means "keep the current offset on this
// axis"; math.MaxFloat32 (from JS "end") clamps to the current scroll limit.
func (a *Adapter) ScrollToNode(id uint32, x, y float32, animated bool, animation map[string]any) error {
	anims, err := compileScrollAnimation(animated, animation)
	if err != nil {
		return err
	}
	a.Post(func() {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() || !rec.element.Valid() {
			return
		}
		var curX, curY, maxX, maxY float32
		hasState := rec.scrollState != nil
		if hasState {
			curX, curY = rec.scrollState.X(), rec.scrollState.Y()
			maxX, maxY = rec.scrollState.MaxX(), rec.scrollState.MaxY()
		}
		if math.IsNaN(float64(x)) {
			x = curX
		}
		if math.IsNaN(float64(y)) {
			y = curY
		}
		if x >= math.MaxFloat32/2 {
			if hasState {
				x = maxX
			}
		} else if hasState && maxX > 0 && x > maxX {
			x = maxX
		}
		if y >= math.MaxFloat32/2 {
			if hasState {
				y = maxY
			}
		} else if hasState && maxY > 0 && y > maxY {
			y = maxY
		}
		if x < 0 {
			x = 0
		}
		if y < 0 {
			y = 0
		}
		rec.element.ScrollTo(x, y, anims...)
	})
	return nil
}

// ScrollByNode implements reconciler.NodeActionHost: scrolls a tracked
// ScrollView by (dx, dy) from its current offset on the UI thread.
func (a *Adapter) ScrollByNode(id uint32, dx, dy float32, animated bool, animation map[string]any) error {
	if math.IsNaN(float64(dx)) || math.IsInf(float64(dx), 0) || math.IsNaN(float64(dy)) || math.IsInf(float64(dy), 0) {
		return fmt.Errorf("scrollBy deltas must be finite numbers")
	}
	anims, err := compileScrollAnimation(animated, animation)
	if err != nil {
		return err
	}
	a.Post(func() {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() || !rec.element.Valid() {
			return
		}
		st := rec.scrollState
		if st == nil {
			return
		}
		x := st.X() + dx
		y := st.Y() + dy
		if maxX := st.MaxX(); x > maxX {
			x = maxX
		} else if x < 0 {
			x = 0
		}
		if maxY := st.MaxY(); y > maxY {
			y = maxY
		} else if y < 0 {
			y = 0
		}
		rec.element.ScrollTo(x, y, anims...)
	})
	return nil
}
