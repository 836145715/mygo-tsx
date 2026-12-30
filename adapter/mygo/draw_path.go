package mygo

import (
	"math"

	"github.com/egoist/mygo/ui"
)

// buildDrawLayerPath builds the DIP-space ui.Path for non-rect shapes from
// the compiled layer's current (possibly animated) normalized geometry and
// applies the path's fill rule, caps/joins, dashes and trim.
func buildDrawLayerPath(l *drawLayer, base ui.Rect) *ui.Path {
	path := &ui.Path{}
	minDim := min(base.W, base.H)
	forceEvenOdd := false
	switch l.kind {
	case drawShapeCircle:
		cx := base.X + base.W*l.cx.value()
		cy := base.Y + base.H*l.cy.value()
		r := minDim * l.r.value()
		if r > 0 {
			path.Circle(cx, cy, r)
		}
	case drawShapeEllipse:
		cx := base.X + base.W*l.cx.value()
		cy := base.Y + base.H*l.cy.value()
		rx := base.W * l.rx.value()
		ry := base.H * l.ry.value()
		if rx > 0 && ry > 0 {
			const k = 0.5522847498
			path.MoveTo(cx+rx, cy)
			path.CubeTo(cx+rx, cy+ry*k, cx+rx*k, cy+ry, cx, cy+ry)
			path.CubeTo(cx-rx*k, cy+ry, cx-rx, cy+ry*k, cx-rx, cy)
			path.CubeTo(cx-rx, cy-ry*k, cx-rx*k, cy-ry, cx, cy-ry)
			path.CubeTo(cx+rx*k, cy-ry, cx+rx, cy-ry*k, cx+rx, cy)
			path.Close()
		}
	case drawShapeLine:
		x1 := base.X + base.W*l.x1.value()
		y1 := base.Y + base.H*l.y1.value()
		x2 := base.X + base.W*l.x2.value()
		y2 := base.Y + base.H*l.y2.value()
		path.MoveTo(x1, y1).LineTo(x2, y2)
	case drawShapePolyline:
		if len(l.points) > 0 {
			p0 := l.points[0]
			path.MoveTo(base.X+base.W*p0.x.value(), base.Y+base.H*p0.y.value())
			for _, pt := range l.points[1:] {
				path.LineTo(base.X+base.W*pt.x.value(), base.Y+base.H*pt.y.value())
			}
			if l.closed {
				path.Close()
			}
		}
	case drawShapeArc:
		cx := base.X + base.W*l.cx.value()
		cy := base.Y + base.H*l.cy.value()
		r := minDim * l.r.value()
		if r > 0 {
			start := float64(l.startAngle.value())
			end := float64(l.endAngle.value())
			if end <= start {
				end += 360
			}
			if end-start >= 360-1e-4 {
				path.Circle(cx, cy, r)
			} else {
				appendDrawArc(path, cx, cy, r, start, end, true)
			}
		}
	case drawShapeRing:
		cx := base.X + base.W*l.cx.value()
		cy := base.Y + base.H*l.cy.value()
		outer := minDim * l.r.value()
		inner := outer - minDim*l.thickness.value()
		if inner < 0 {
			inner = 0
		}
		if outer > 0 {
			start := float64(l.startAngle.value())
			end := float64(l.endAngle.value())
			if end <= start {
				end += 360
			}
			if end-start >= 360-1e-4 {
				if inner > 0 {
					path.Circle(cx, cy, outer).Circle(cx, cy, inner)
					forceEvenOdd = true
				} else {
					path.Circle(cx, cy, outer)
				}
			} else {
				appendDrawArc(path, cx, cy, outer, start, end, true)
				a1 := end * math.Pi / 180
				ex := cx + inner*float32(math.Sin(a1))
				ey := cy - inner*float32(math.Cos(a1))
				path.LineTo(ex, ey)
				if inner > 0 {
					appendDrawArc(path, cx, cy, inner, end, start, false)
				} else {
					path.LineTo(cx, cy)
				}
				path.Close()
			}
		}
	case drawShapePath:
		buildDrawCommandPath(path, l.cmds, base)
	}

	// Fill rule: a full ring forces even-odd to cut its hole; other shapes
	// honor the layer's explicit rule.
	if forceEvenOdd {
		path.FillRule(ui.EvenOdd)
	} else {
		path.FillRule(l.fillRule)
	}
	path.Cap(l.cap).Join(l.join)
	if l.miterLimit.value() > 0 {
		path.MiterLimit(l.miterLimit.value())
	}
	if len(l.dash) > 0 {
		lengths := make([]float32, len(l.dash))
		for i, d := range l.dash {
			lengths[i] = d.value()
		}
		path.Dash(l.dashOffset.value(), lengths...)
	}
	if l.hasTrim {
		path.Trim(l.trimFrom.value(), l.trimTo.value())
	}
	return path
}

// appendDrawArc appends a clockwise circular arc in cubic segments (at most a
// quarter turn each). Angles are degrees clockwise from upwards; move starts a
// new subpath at the arc start, otherwise the current point is joined by a
// curve.
func appendDrawArc(path *ui.Path, cx, cy, r float32, a0Deg, a1Deg float64, move bool) {
	if a0Deg == a1Deg || r <= 0 {
		if move {
			a := a0Deg * math.Pi / 180
			path.MoveTo(cx+r*float32(math.Sin(a)), cy-r*float32(math.Cos(a)))
		}
		return
	}
	n := int(math.Ceil(math.Abs(a1Deg-a0Deg) / 90))
	if n < 1 {
		n = 1
	}
	step := (a1Deg - a0Deg) / float64(n)
	k := float32(4.0 / 3 * math.Tan(step*math.Pi/180/4))
	for i := 0; i < n; i++ {
		b0 := (a0Deg + float64(i)*step) * math.Pi / 180
		b1 := (a0Deg + float64(i+1)*step) * math.Pi / 180
		x0, y0 := cx+r*float32(math.Sin(b0)), cy-r*float32(math.Cos(b0))
		x1, y1 := cx+r*float32(math.Sin(b1)), cy-r*float32(math.Cos(b1))
		t0x, t0y := float32(math.Cos(b0)), float32(math.Sin(b0))
		t1x, t1y := float32(math.Cos(b1)), float32(math.Sin(b1))
		if i == 0 && move {
			path.MoveTo(x0, y0)
		}
		path.CubeTo(x0+k*r*t0x, y0+k*r*t0y, x1-k*r*t1x, y1-k*r*t1y, x1, y1)
	}
}

func buildDrawCommandPath(path *ui.Path, cmds []drawPathCmd, base ui.Rect) {
	px := func(x float32) float32 { return base.X + base.W*x }
	py := func(y float32) float32 { return base.Y + base.H*y }
	var curX, curY, startX, startY float32
	var lastCubicX, lastCubicY, lastQuadX, lastQuadY float32
	var hasCubic, hasQuad bool
	for _, cmd := range cmds {
		v := func(i int) float32 { return cmd.coords[i].value() }
		switch cmd.op {
		case 'M':
			curX, curY = v(0), v(1)
			startX, startY = curX, curY
			path.MoveTo(px(curX), py(curY))
			hasCubic, hasQuad = false, false
		case 'm':
			curX += v(0)
			curY += v(1)
			startX, startY = curX, curY
			path.MoveTo(px(curX), py(curY))
			hasCubic, hasQuad = false, false
		case 'L':
			curX, curY = v(0), v(1)
			path.LineTo(px(curX), py(curY))
			hasCubic, hasQuad = false, false
		case 'l':
			curX += v(0)
			curY += v(1)
			path.LineTo(px(curX), py(curY))
			hasCubic, hasQuad = false, false
		case 'H':
			curX = v(0)
			path.LineTo(px(curX), py(curY))
			hasCubic, hasQuad = false, false
		case 'h':
			curX += v(0)
			path.LineTo(px(curX), py(curY))
			hasCubic, hasQuad = false, false
		case 'V':
			curY = v(0)
			path.LineTo(px(curX), py(curY))
			hasCubic, hasQuad = false, false
		case 'v':
			curY += v(0)
			path.LineTo(px(curX), py(curY))
			hasCubic, hasQuad = false, false
		case 'Q', 'q':
			var qcx, qcy, x, y float32
			if cmd.op == 'Q' {
				qcx, qcy, x, y = v(0), v(1), v(2), v(3)
			} else {
				qcx, qcy, x, y = curX+v(0), curY+v(1), curX+v(2), curY+v(3)
			}
			path.QuadTo(px(qcx), py(qcy), px(x), py(y))
			lastQuadX, lastQuadY, hasQuad = qcx, qcy, true
			hasCubic = false
			curX, curY = x, y
		case 'C', 'c':
			var c1x, c1y, c2x, c2y, x, y float32
			if cmd.op == 'C' {
				c1x, c1y, c2x, c2y, x, y = v(0), v(1), v(2), v(3), v(4), v(5)
			} else {
				c1x, c1y = curX+v(0), curY+v(1)
				c2x, c2y = curX+v(2), curY+v(3)
				x, y = curX+v(4), curY+v(5)
			}
			path.CubeTo(px(c1x), py(c1y), px(c2x), py(c2y), px(x), py(y))
			lastCubicX, lastCubicY, hasCubic = c2x, c2y, true
			hasQuad = false
			curX, curY = x, y
		case 'S', 's':
			c1x, c1y := curX, curY
			if hasCubic {
				c1x, c1y = 2*curX-lastCubicX, 2*curY-lastCubicY
			}
			var c2x, c2y, x, y float32
			if cmd.op == 'S' {
				c2x, c2y, x, y = v(0), v(1), v(2), v(3)
			} else {
				c2x, c2y, x, y = curX+v(0), curY+v(1), curX+v(2), curY+v(3)
			}
			path.CubeTo(px(c1x), py(c1y), px(c2x), py(c2y), px(x), py(y))
			lastCubicX, lastCubicY, hasCubic = c2x, c2y, true
			hasQuad = false
			curX, curY = x, y
		case 'T', 't':
			qcx, qcy := curX, curY
			if hasQuad {
				qcx, qcy = 2*curX-lastQuadX, 2*curY-lastQuadY
			}
			var x, y float32
			if cmd.op == 'T' {
				x, y = v(0), v(1)
			} else {
				x, y = curX+v(0), curY+v(1)
			}
			path.QuadTo(px(qcx), py(qcy), px(x), py(y))
			lastQuadX, lastQuadY, hasQuad = qcx, qcy, true
			hasCubic = false
			curX, curY = x, y
		case 'Z', 'z':
			path.Close()
			curX, curY = startX, startY
			hasCubic, hasQuad = false, false
		}
	}
}

// roundedRectPath builds a DIP-space rounded rectangle with per-corner radii
// (top-left, top-right, bottom-right, bottom-left), clamped to half the
// smaller side.
func roundedRectPath(r ui.Rect, radii [4]float32) *ui.Path {
	limit := min(r.W, r.H) / 2
	if limit < 0 {
		limit = 0
	}
	for i := range radii {
		if radii[i] < 0 {
			radii[i] = 0
		}
		if radii[i] > limit {
			radii[i] = limit
		}
	}
	tl, tr, br, bl := radii[0], radii[1], radii[2], radii[3]
	const k = 0.5522847498
	p := &ui.Path{}
	p.MoveTo(r.X+tl, r.Y)
	p.LineTo(r.X+r.W-tr, r.Y)
	if tr > 0 {
		p.CubeTo(r.X+r.W-tr+k*tr, r.Y, r.X+r.W, r.Y+tr-k*tr, r.X+r.W, r.Y+tr)
	}
	p.LineTo(r.X+r.W, r.Y+r.H-br)
	if br > 0 {
		p.CubeTo(r.X+r.W, r.Y+r.H-br+k*br, r.X+r.W-br+k*br, r.Y+r.H, r.X+r.W-br, r.Y+r.H)
	}
	p.LineTo(r.X+bl, r.Y+r.H)
	if bl > 0 {
		p.CubeTo(r.X+bl-k*bl, r.Y+r.H, r.X, r.Y+r.H-bl+k*bl, r.X, r.Y+r.H-bl)
	}
	p.LineTo(r.X, r.Y+tl)
	if tl > 0 {
		p.CubeTo(r.X, r.Y+tl-k*tl, r.X+tl-k*tl, r.Y, r.X+tl, r.Y)
	}
	p.Close()
	return p
}
