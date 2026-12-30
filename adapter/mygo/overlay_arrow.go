package mygo

import "github.com/egoist/mygo/ui"

func clampOverlay(v, lo, hi float32) float32 {
	if hi < lo {
		return (lo + hi) / 2
	}
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

// applyOverlayArrow draws the optional arrow on the panel edge facing the
// anchor. It reads the native AttachedPlacement side each paint (so flips
// move the arrow) and the anchor bounds to follow shifts along the edge.
func (a *Adapter) applyOverlayArrow(rec *NodeRecord, panel ui.Element, anchor ui.Element, arrow overlayArrow) ui.Element {
	return panel.DrawOver(func(p *ui.Painter, r ui.Rect) {
		side := panel.AttachedPlacement().Side
		if side == 0 {
			side = ui.SideBottom
		}
		aRect := anchor.Bounds()
		size := arrow.size
		if size <= 0 {
			size = 6
		}
		acx, acy := aRect.X+aRect.W/2, aRect.Y+aRect.H/2
		var path ui.Path
		switch side {
		case ui.SideBottom:
			// Panel below anchor: arrow on the top edge pointing up.
			cx := clampOverlay(acx, r.X+size, r.X+r.W-size)
			baseY := r.Y - arrow.offset
			path.Reset().MoveTo(cx-size, baseY).LineTo(cx, baseY-size).LineTo(cx+size, baseY).Close()
		case ui.SideTop:
			// Panel above anchor: arrow on the bottom edge pointing down.
			cx := clampOverlay(acx, r.X+size, r.X+r.W-size)
			baseY := r.Y + r.H + arrow.offset
			path.Reset().MoveTo(cx-size, baseY).LineTo(cx, baseY+size).LineTo(cx+size, baseY).Close()
		case ui.SideRight:
			// Panel right of anchor: arrow on the left edge pointing left.
			cy := clampOverlay(acy, r.Y+size, r.Y+r.H-size)
			baseX := r.X - arrow.offset
			path.Reset().MoveTo(baseX, cy-size).LineTo(baseX-size, cy).LineTo(baseX, cy+size).Close()
		case ui.SideLeft:
			// Panel left of anchor: arrow on the right edge pointing right.
			cy := clampOverlay(acy, r.Y+size, r.Y+r.H-size)
			baseX := r.X + r.W + arrow.offset
			path.Reset().MoveTo(baseX, cy-size).LineTo(baseX+size, cy).LineTo(baseX, cy+size).Close()
		default:
			return
		}
		p.FillPath(&path, arrow.color)
	})
}
