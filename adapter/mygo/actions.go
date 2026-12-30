package mygo

import "github.com/egoist/mygo/ui"

// FocusNode implements reconciler.NodeActionHost: it schedules native focus
// on the UI thread for the node that owns the handle. Called from the JS
// event-loop goroutine; stale or disposed handles are ignored.
func (a *Adapter) FocusNode(id uint32, preventScroll, focusVisible, noRing bool) {
	a.Post(func() {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() || !rec.element.Valid() {
			return
		}
		rec.element.Focus(ui.FocusOptions{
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
