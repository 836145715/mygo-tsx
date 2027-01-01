package mygo

import (
	"fmt"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// FocusNode implements reconciler.NodeActionHost: it schedules native focus
// on the UI thread for the node that owns the handle. Called from the JS
// event-loop goroutine; stale or disposed handles are ignored.
func (a *Adapter) FocusNode(id uint32, preventScroll, focusVisible, noRing bool) {
	a.Post(func() {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() {
			return
		}
		target := rec.element
		if rec.overlayPanel.Valid() {
			target = rec.overlayPanel
		}
		if !target.Valid() {
			return
		}
		target.Focus(ui.FocusOptions{
			PreventScroll: preventScroll,
			FocusVisible:  focusVisible,
			NoRing:        noRing,
		})
	})
}

// SetChangedNode implements reconciler.NodeActionHost: runs the element's
// native OnChange handler on the UI thread (MyGo Element.SetChanged).
func (a *Adapter) SetChangedNode(id uint32) {
	a.Post(func() {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() || !rec.element.Valid() {
			return
		}
		rec.element.SetChanged()
	})
}

// SetActiveDescendantNode implements reconciler.NodeActionHost: schedules
// MyGo Element.ActiveDescendant on the container node. targetID 0 clears it;
// a missing/unmounted target clears it too and a target not yet built is
// queued through the relation flush.
func (a *Adapter) SetActiveDescendantNode(id, targetID uint32) {
	a.Post(func() {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() {
			return
		}
		// The container element may not be built yet (an overlay's body is
		// built on its first open frame); applyActiveDescendantID stores the
		// desired target and queues it for when the container and target
		// elements exist.
		a.applyActiveDescendantID(rec, targetID)
	})
}

// ScrollIntoViewNode implements reconciler.NodeActionHost: validates the
// alignment/animation on the calling goroutine and schedules MyGo's native
// Element.ScrollIntoView on the UI thread.
func (a *Adapter) ScrollIntoViewNode(id uint32, align string, nearestContainer bool, animation map[string]any) error {
	var alignment s.Alignment
	switch align {
	case "", "nearest":
		alignment = 0
	case "start":
		alignment = s.Start
	case "center":
		alignment = s.Center
	case "end":
		alignment = s.End
	default:
		return fmt.Errorf("align must be start, center, end or nearest, got %q", align)
	}
	var anim *ui.Animation
	if len(animation) > 0 {
		tr, err := compileTransition(animation, false, nil)
		if err != nil {
			return fmt.Errorf("animation: %w", err)
		}
		anim = &tr.Animation
	}
	a.Post(func() {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() || !rec.element.Valid() {
			return
		}
		rec.element.ScrollIntoView(ui.ScrollIntoViewOptions{
			Align:            alignment,
			Animation:        anim,
			NearestContainer: nearestContainer,
		})
	})
	return nil
}
