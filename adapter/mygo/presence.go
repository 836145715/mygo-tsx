package mygo

import (
	"time"

	"github.com/egoist/mygo/ui"
)

// buildPresenceNode builds the generic animated-presence container. Children
// stay mounted, painted and accessible while the native opacity animation
// settles toward 0 after open becomes false; once settled the Show branch
// unmounts them. This matches a native AnimateTo + Show(isOpen || opacity > 0)
// without JS timers or frame callbacks.
func (a *Adapter) buildPresenceNode(rec *NodeRecord, children func()) ui.Element {
	present := rec.open()
	anim := ui.Animation{Duration: 160 * time.Millisecond, Ease: ui.Linear, NonMotion: true}
	if parsed, err := parseDrawMotion(rec.props["motion"]); err == nil && parsed != nil {
		anim = *parsed
	}
	opacity := ui.AnimateTo(func() float32 {
		if present.Get() {
			return 1
		}
		return 0
	}, anim)
	el := a.common(rec, ui.Box())
	el = el.Style(ui.LiveOpacity(opacity))
	el.Children(func() {
		ui.Show(func() bool {
			return present.Get() || !opacity.Settled()
		}, func() {
			children()
		})
	})
	return el
}
