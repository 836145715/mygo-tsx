package mygo

import (
	"math"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

func clampDrawOpacity(v float32) float32 {
	if v < 0 {
		return 0
	}
	if v > 1 {
		return 1
	}
	return v
}

func paintDrawSpec(p *ui.Painter, r ui.Rect, spec *drawSpec) {
	if spec == nil || len(spec.layers) == 0 {
		return
	}
	bx := r.X + r.W*spec.bounds.x.value()
	by := r.Y + r.H*spec.bounds.y.value()
	bw := r.W * spec.bounds.w.value()
	bh := r.H * spec.bounds.h.value()
	left, right := spec.inset.left.value(), spec.inset.right.value()
	top, bottom := spec.inset.top.value(), spec.inset.bottom.value()
	base := ui.Rect{X: bx + left, Y: by + top, W: bw - left - right, H: bh - top - bottom}
	if base.W <= 0 || base.H <= 0 {
		return
	}
	paint := func() {
		for i := range spec.layers {
			paintDrawLayer(p, base, &spec.layers[i])
		}
	}
	if spec.clip {
		p.Clip(base, spec.clipRadius.value(), paint)
		return
	}
	paint()
}

func paintDrawLayer(p *ui.Painter, base ui.Rect, l *drawLayer) {
	if l.clip != nil {
		clip := ui.Rect{
			X: base.X + base.W*l.clip.x.value(),
			Y: base.Y + base.H*l.clip.y.value(),
			W: base.W * l.clip.w.value(),
			H: base.H * l.clip.h.value(),
		}
		if clip.W <= 0 || clip.H <= 0 {
			return
		}
		p.Clip(clip, l.clip.radius.value(), func() {
			paintDrawLayerBody(p, base, l)
		})
		return
	}
	paintDrawLayerBody(p, base, l)
}

func paintDrawLayerBody(p *ui.Painter, base ui.Rect, l *drawLayer) {
	opacity := clampDrawOpacity(l.opacity.value())
	if opacity <= 0 {
		return
	}
	if l.kind == drawShapeRect {
		paintDrawRectLayer(p, base, l, opacity)
		return
	}
	paintDrawPathLayer(p, base, l, opacity)
}

func drawRectRadii(l *drawLayer) [4]float32 {
	var radii [4]float32
	for i := range radii {
		radii[i] = l.radii[i].value()
		if radii[i] < 0 {
			radii[i] = 0
		}
	}
	return radii
}

func clampDrawRadii(radii [4]float32, rect ui.Rect) [4]float32 {
	limit := min(rect.W, rect.H) / 2
	if limit < 0 {
		limit = 0
	}
	for i := range radii {
		if radii[i] > limit {
			radii[i] = limit
		}
	}
	return radii
}

func radiiUniform(radii [4]float32) bool {
	return radii[0] == radii[1] && radii[1] == radii[2] && radii[2] == radii[3]
}

func paintDrawRectLayer(p *ui.Painter, base ui.Rect, l *drawLayer, opacity float32) {
	rect := ui.Rect{
		X: base.X + base.W*l.x.value(),
		Y: base.Y + base.H*l.y.value(),
		W: base.W * l.w.value(),
		H: base.H * l.h.value(),
	}
	if rect.W <= 0 || rect.H <= 0 {
		return
	}
	radii := clampDrawRadii(drawRectRadii(l), rect)
	uniform := radiiUniform(radii)
	for _, sh := range l.shadows {
		paintDrawRectShadow(p, rect, radii, uniform, sh, opacity)
	}
	if l.fill.kind != drawPaintNone {
		paintDrawRectFill(p, rect, radii, uniform, &l.fill, opacity)
	}
	if l.stroke.kind != drawPaintNone {
		width := l.strokeWidth.value()
		if width > 0 {
			paintDrawRectStroke(p, rect, radii, uniform, &l.stroke, width, opacity)
		}
	}
}

func paintDrawRectShadow(p *ui.Painter, rect ui.Rect, radii [4]float32, uniform bool, sh drawShadow, opacity float32) {
	col := sh.color.value().Alpha(opacity)
	x, y, blur, spread := sh.x.value(), sh.y.value(), sh.blur.value(), sh.spread.value()
	if sh.inset {
		if uniform {
			p.InsetShadow(rect, radii[0], x, y, blur, spread, col)
		} else {
			p.InsetShadowRadii(rect, radii, 0, x, y, blur, spread, col)
		}
		return
	}
	if uniform {
		p.Shadow(rect, radii[0], x, y, blur, spread, col)
	} else {
		p.ShadowRadii(rect, radii, x, y, blur, spread, col)
	}
}

func paintDrawRectFill(p *ui.Painter, rect ui.Rect, radii [4]float32, uniform bool, fill *drawPaint, opacity float32) {
	switch fill.kind {
	case drawPaintSolid:
		col := fill.solid.value().Alpha(opacity)
		if uniform {
			p.Fill(rect, col, radii[0])
		} else {
			p.FillRadii(rect, radii, col)
		}
	case drawPaintLinear:
		g := drawLinearGradient(fill, opacity)
		if uniform {
			p.FillGradient(rect, g, radii[0])
		} else {
			p.ClipPath(roundedRectPath(rect, radii), func() {
				p.FillGradient(rect, g, 0)
			})
		}
	case drawPaintRadial:
		g := drawRadialGradient(fill, opacity)
		if uniform {
			p.FillRadialGradient(rect, g, radii[0])
		} else {
			p.FillRadialGradientRadii(rect, g, radii)
		}
	case drawPaintChecker:
		colA := fill.colorA.value().Alpha(opacity)
		colB := fill.colorB.value().Alpha(opacity)
		cell := fill.cell.value()
		draw := func() { drawCheckerPattern(p, rect, cell, colA, colB) }
		if uniform {
			p.Clip(rect, radii[0], draw)
		} else {
			p.ClipPath(roundedRectPath(rect, radii), draw)
		}
	}
}

func paintDrawRectStroke(p *ui.Painter, rect ui.Rect, radii [4]float32, uniform bool, stroke *drawPaint, width, opacity float32) {
	switch stroke.kind {
	case drawPaintSolid:
		col := stroke.solid.value().Alpha(opacity)
		if uniform {
			p.Border(rect, col, width, radii[0])
			return
		}
		path := insetRoundedRectPath(rect, radii, width/2)
		if path != nil {
			p.StrokePath(path, width, col)
		}
	case drawPaintLinear:
		path := insetRoundedRectPath(rect, radii, width/2)
		if path != nil {
			p.StrokePathGradient(path, width, drawLinearGradient(stroke, opacity))
		}
	}
}

func insetRoundedRectPath(rect ui.Rect, radii [4]float32, inset float32) *ui.Path {
	if inset < 0 {
		inset = 0
	}
	inner := ui.Rect{X: rect.X + inset, Y: rect.Y + inset, W: rect.W - 2*inset, H: rect.H - 2*inset}
	if inner.W <= 0 || inner.H <= 0 {
		return nil
	}
	for i := range radii {
		radii[i] = max(radii[i]-inset, 0)
	}
	return roundedRectPath(inner, radii)
}

func paintDrawPathLayer(p *ui.Painter, base ui.Rect, l *drawLayer, opacity float32) {
	// MyGo Painter shadows cast rounded rectangles; circle and ellipse
	// shadows use their bounding box (circle exact, ellipse approximate).
	if (l.kind == drawShapeCircle || l.kind == drawShapeEllipse) && len(l.shadows) > 0 {
		minDim := min(base.W, base.H)
		cx := base.X + base.W*l.cx.value()
		cy := base.Y + base.H*l.cy.value()
		var rect ui.Rect
		var radius float32
		if l.kind == drawShapeCircle {
			r := minDim * l.r.value()
			rect = ui.Rect{X: cx - r, Y: cy - r, W: 2 * r, H: 2 * r}
			radius = r
		} else {
			rx := base.W * l.rx.value()
			ry := base.H * l.ry.value()
			rect = ui.Rect{X: cx - rx, Y: cy - ry, W: 2 * rx, H: 2 * ry}
			radius = min(rx, ry)
		}
		if rect.W > 0 && rect.H > 0 {
			radii := [4]float32{radius, radius, radius, radius}
			for _, sh := range l.shadows {
				paintDrawRectShadow(p, rect, radii, true, sh, opacity)
			}
		}
	}
	path := buildDrawLayerPath(l, base)
	if l.fill.kind != drawPaintNone {
		paintDrawPathFill(p, path, &l.fill, opacity)
	}
	if l.stroke.kind != drawPaintNone {
		width := l.strokeWidth.value()
		if width > 0 {
			paintDrawPathStroke(p, path, &l.stroke, width, opacity)
		}
	}
}

func paintDrawPathFill(p *ui.Painter, path *ui.Path, fill *drawPaint, opacity float32) {
	switch fill.kind {
	case drawPaintSolid:
		p.FillPath(path, fill.solid.value().Alpha(opacity))
	case drawPaintLinear:
		p.FillPathGradient(path, drawLinearGradient(fill, opacity))
	case drawPaintRadial:
		p.FillPathRadialGradient(path, drawRadialGradient(fill, opacity))
	case drawPaintChecker:
		bounds := path.Bounds()
		colA := fill.colorA.value().Alpha(opacity)
		colB := fill.colorB.value().Alpha(opacity)
		cell := fill.cell.value()
		p.ClipPath(path, func() {
			drawCheckerPattern(p, bounds, cell, colA, colB)
		})
	}
}

func paintDrawPathStroke(p *ui.Painter, path *ui.Path, stroke *drawPaint, width, opacity float32) {
	switch stroke.kind {
	case drawPaintSolid:
		p.StrokePath(path, width, stroke.solid.value().Alpha(opacity))
	case drawPaintLinear:
		p.StrokePathGradient(path, width, drawLinearGradient(stroke, opacity))
	}
}

func drawGradientStops(stops []drawGradientStop, opacity float32) []ui.GradientStop {
	out := make([]ui.GradientStop, 0, len(stops))
	for _, st := range stops {
		at := st.at.value()
		if at < 0 {
			at = 0
		} else if at > 1 {
			at = 1
		}
		out = append(out, ui.GradientStop{Color: st.color.value().Alpha(opacity), At: at})
	}
	return out
}

func drawLinearGradient(f *drawPaint, opacity float32) ui.LinearGradient {
	g := ui.LinearGradient{
		Angle: f.angle.value(),
		Start: f.start.value(),
		End:   f.end.value(),
		Oklab: f.oklab,
	}
	if len(f.stops) > 0 {
		g.Stops = drawGradientStops(f.stops, opacity)
		return g
	}
	g.From = f.from.value().Alpha(opacity)
	g.To = f.to.value().Alpha(opacity)
	return g
}

func drawRadialGradient(f *drawPaint, opacity float32) ui.RadialGradient {
	return ui.RadialGradient{
		Stops:  drawGradientStops(f.stops, opacity),
		Center: ui.Point{X: f.centerX.value(), Y: f.centerY.value()},
		Radius: f.radius.value(),
		Oklab:  f.oklab,
	}
}

func drawCheckerPattern(p *ui.Painter, r ui.Rect, cell float32, colorA, colorB s.Color) {
	if r.W <= 0 || r.H <= 0 || cell <= 0 {
		return
	}
	rows := int(math.Ceil(float64(r.H / cell)))
	cols := int(math.Ceil(float64(r.W / cell)))
	if rows < 1 {
		rows = 1
	}
	if cols < 1 {
		cols = 1
	}
	for rows*cols > maxDrawCheckerCells {
		scale := float32(math.Sqrt(float64(rows*cols) / float64(maxDrawCheckerCells)))
		cell *= max(scale, 1.05)
		rows = max(int(math.Ceil(float64(r.H/cell))), 1)
		cols = max(int(math.Ceil(float64(r.W/cell))), 1)
	}
	p.Fill(r, colorA, 0)
	for row := 0; row < rows; row++ {
		y := r.Y + float32(row)*cell
		h := min(cell, r.Y+r.H-y)
		if h <= 0 {
			break
		}
		for col := 0; col < cols; col++ {
			if (row+col)%2 != 0 {
				continue
			}
			x := r.X + float32(col)*cell
			w := min(cell, r.X+r.W-x)
			if w <= 0 {
				break
			}
			p.Fill(ui.Rect{X: x, Y: y, W: w, H: h}, colorB, 0)
		}
	}
}
