package mygo

import (
	"github.com/egoist/mygo/ui"
)

// applyDrawProp validates and applies Draw/DrawOver props. Validation compiles
// the complete spec first (without touching animation state) so a bad prop in
// DevMode returns a RenderError at the offending prop; on success a built node
// recompiles its cached display list once and repaints only on change.
func (a *Adapter) applyDrawProp(rec *NodeRecord, key string, value any, fail func(string) error) (bool, error) {
	switch key {
	case "layers", "bounds", "inset", "clip", "motion", "over":
	default:
		return false, nil
	}
	if rec.Type != "Draw" {
		// Overlay/Popover/DialogBase and Presence also accept motion (handled by applyOverlayProp).
		if key == "motion" && (isOverlayOrDialogType(rec.Type) || rec.Type == "Presence") {
			return false, nil
		}
		return true, fail(key + " prop is only supported on Draw")
	}
	if key == "motion" {
		anim, err := parseDrawMotion(value)
		if err != nil {
			return true, fail(err.Error())
		}
		if rec.built && rec.drawState != nil {
			st := rec.drawState
			st.stopAll()
			st.motion = anim
			if spec, err := compileDrawSpec(rec.props, st, true); err == nil {
				st.spec = spec
				st.over = spec.over
				a.drawCompiles.Add(1)
				st.bumpVersion()
				a.repaintDraw(rec)
			}
		}
		return true, nil
	}
	if key == "over" {
		if _, ok := value.(bool); !ok {
			return true, fail("over expects a boolean")
		}
	}
	if _, err := compileDrawSpec(rec.props, nil, true); err != nil {
		return true, fail(err.Error())
	}
	if rec.built && rec.drawState != nil {
		st := rec.drawState
		spec, err := compileDrawSpec(rec.props, st, false)
		if err != nil {
			return true, fail(err.Error())
		}
		st.spec = spec
		st.over = spec.over
		a.drawCompiles.Add(1)
		st.bumpVersion()
		a.repaintDraw(rec)
	}
	return true, nil
}

func (a *Adapter) buildDraw(rec *NodeRecord, children func()) ui.Element {
	state := rec.drawState
	if state == nil {
		state = newDrawState()
		rec.drawState = state
	}
	if state.spec == nil {
		motion, err := parseDrawMotion(rec.props["motion"])
		if err != nil {
			motion = nil
		}
		state.motion = motion
	}
	initial := state.spec == nil
	spec, err := compileDrawSpec(rec.props, state, initial)
	if err != nil {
		spec = &drawSpec{}
	}
	state.spec = spec
	state.over = spec.over
	a.drawCompiles.Add(1)

	el := ui.Box()
	el = a.click(rec, a.common(rec, el))
	state.elem = el
	paint := func(p *ui.Painter, r ui.Rect) {
		if rec.disposed || state.spec == nil {
			return
		}
		a.drawPaints.Add(1)
		paintDrawSpec(p, r, state.spec)
	}
	el = el.Draw(func(p *ui.Painter, r ui.Rect) {
		if !state.over {
			paint(p, r)
		}
	})
	el = el.DrawOver(func(p *ui.Painter, r ui.Rect) {
		if state.over {
			paint(p, r)
		}
	})
	el.Children(children)
	ui.Effect(func() {
		state.version.Get()
		for _, x := range state.numAnims {
			x.Get()
		}
		for _, x := range state.colorAnims {
			x.Get()
		}
		if !rec.disposed && state.elem.Valid() {
			state.elem.Repaint()
		}
	})
	return el
}

func (a *Adapter) repaintDraw(rec *NodeRecord) {
	if rec == nil || rec.disposed {
		return
	}
	if st := rec.drawState; st != nil && st.elem.Valid() {
		st.elem.Repaint()
	}
}

// recompileDraw refreshes the display list after a prop reset.
func (a *Adapter) recompileDraw(rec *NodeRecord) {
	if rec == nil || !rec.built || rec.drawState == nil {
		return
	}
	st := rec.drawState
	spec, err := compileDrawSpec(rec.props, st, false)
	if err != nil {
		return
	}
	st.spec = spec
	st.over = spec.over
	a.drawCompiles.Add(1)
	st.bumpVersion()
	a.repaintDraw(rec)
}

// resetDrawMotion stops animated leaves and recompiles statically when the
// motion prop is reset.
func (a *Adapter) resetDrawMotion(rec *NodeRecord) {
	if rec == nil || rec.drawState == nil {
		return
	}
	st := rec.drawState
	st.stopAll()
	st.motion = nil
	if !rec.built {
		return
	}
	spec, err := compileDrawSpec(rec.props, st, true)
	if err != nil {
		return
	}
	st.spec = spec
	st.over = spec.over
	a.drawCompiles.Add(1)
	st.bumpVersion()
	a.repaintDraw(rec)
}

func (a *Adapter) disposeDraw(rec *NodeRecord) {
	if rec == nil || rec.drawState == nil {
		return
	}
	st := rec.drawState
	st.stopAll()
	st.spec = nil
	st.elem = ui.Element{}
	rec.drawState = nil
}
