package mygo

import (
	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// Declarative vector drawing (Draw/DrawOver): the TSX layer list is parsed
// once into a compiled display list with bounded complexity, then painted by
// native MyGo Painter calls inside ui.Element.Draw/DrawOver. No JavaScript
// runs during paint and no per-frame callback crosses the bridge.
//
// Numeric and color leaves can optionally animate through MyGo's native
// ui.Animated / ui.AnimatedColor values; structural changes to the layer list
// jump to the new geometry.
const (
	maxDrawLayers          = 256
	maxDrawPathCommands    = 1024
	maxDrawPathDataLen     = 64 << 10
	maxDrawPoints          = 4096
	maxDrawStops           = 32
	maxDrawShadows         = 8
	maxDrawDashLengths     = 64
	maxDrawCheckerCells    = 8192
	maxDrawNumberMagnitude = 1e6
)

type drawShapeKind uint8

const (
	drawShapeRect drawShapeKind = iota
	drawShapeCircle
	drawShapeEllipse
	drawShapeLine
	drawShapePolyline
	drawShapeArc
	drawShapeRing
	drawShapePath
)

type drawPaintKind uint8

const (
	drawPaintNone drawPaintKind = iota
	drawPaintSolid
	drawPaintLinear
	drawPaintRadial
	drawPaintChecker
)

// drawNum is one numeric leaf of the compiled display list. When anim is nil
// the leaf is static; otherwise value reads the native animation's current
// frame value without subscribing the painter.
type drawNum struct {
	static float32
	anim   *ui.Animated
}

func (n drawNum) value() float32 {
	if n.anim != nil {
		return n.anim.Peek()
	}
	return n.static
}

// drawColor is one color leaf (solid color, gradient stop, shadow or pattern).
type drawColor struct {
	static s.Color
	anim   *ui.AnimatedColor
}

func (c drawColor) value() s.Color {
	if c.anim != nil {
		return c.anim.Peek()
	}
	return c.static
}

type drawGradientStop struct {
	at    drawNum
	color drawColor
}

type drawPaint struct {
	kind drawPaintKind

	// Solid color.
	solid drawColor

	// Linear gradient: From/To or Stops.
	from, to          drawColor
	angle, start, end drawNum
	oklab             bool
	stops             []drawGradientStop

	// Radial gradient center (normalized) and radius (DIPs).
	centerX, centerY, radius drawNum

	// Checker pattern.
	cell           drawNum
	colorA, colorB drawColor
}

type drawShadow struct {
	x, y, blur, spread drawNum
	color              drawColor
	inset              bool
}

// drawClipRect is a normalized rectangle relative to the draw bounds.
type drawClipRect struct {
	x, y, w, h drawNum
	radius     drawNum
}

type drawInsets struct {
	top, right, bottom, left drawNum
}

type drawPoint struct {
	x, y drawNum
}

type drawPathCmd struct {
	op     byte // M, L, H, V, Q, C, S, T, Z (case preserved for relative)
	coords []drawNum
}

type drawLayer struct {
	kind drawShapeKind

	// rect
	x, y, w, h drawNum
	radius     drawNum
	radii      [4]drawNum
	hasRadii   bool

	// circle / ellipse / arc / ring
	cx, cy, r, rx, ry, thickness drawNum
	startAngle, endAngle         drawNum

	// line
	x1, y1, x2, y2 drawNum

	// polyline / path
	points []drawPoint
	closed bool
	cmds   []drawPathCmd

	// paint and stroke settings
	fill        drawPaint
	stroke      drawPaint
	strokeWidth drawNum
	cap         ui.LineCap
	join        ui.LineJoin
	miterLimit  drawNum
	dash        []drawNum
	dashOffset  drawNum
	fillRule    ui.FillRule
	hasTrim     bool
	trimFrom    drawNum
	trimTo      drawNum
	shadows     []drawShadow
	clip        *drawClipRect
	opacity     drawNum
}

type drawSpec struct {
	layers     []drawLayer
	bounds     drawClipRect // x/y/w/h normalized; radius unused
	inset      drawInsets
	clip       bool
	clipRadius drawNum
	over       bool
}

// drawState lives on the node record across repaints and prop updates. It
// owns the native animated values so they can be reused by stable leaf keys
// and stopped when the node is disposed or motion changes.
type drawState struct {
	motion     *ui.Animation
	nums       map[string]*ui.Animated
	colors     map[string]*ui.AnimatedColor
	numAnims   []*ui.Animated
	colorAnims []*ui.AnimatedColor

	spec    *drawSpec
	over    bool
	version *ui.Signal[uint64]
	elem    ui.Element
}

func newDrawState() *drawState {
	return &drawState{
		nums:    make(map[string]*ui.Animated),
		colors:  make(map[string]*ui.AnimatedColor),
		version: ui.NewSignal[uint64](0),
	}
}

func (s *drawState) stopAll() {
	for _, x := range s.numAnims {
		safeCall(x.Stop)
	}
	for _, x := range s.colorAnims {
		safeCall(x.Stop)
	}
	s.nums = make(map[string]*ui.Animated)
	s.colors = make(map[string]*ui.AnimatedColor)
	s.numAnims = nil
	s.colorAnims = nil
}

func (s *drawState) bumpVersion() {
	if s.version != nil && (len(s.numAnims) > 0 || len(s.colorAnims) > 0) {
		s.version.Set(s.version.Peek() + 1)
	}
}

// prune stops and drops animated leaves that the new display list no longer
// references, keeping memory and frame requests bounded by the live layers.
func (s *drawState) prune(usedNums, usedColors map[string]bool) {
	if len(s.nums) > 0 {
		kept := s.numAnims[:0]
		for k, x := range s.nums {
			if usedNums[k] {
				kept = append(kept, x)
				continue
			}
			safeCall(x.Stop)
			delete(s.nums, k)
		}
		s.numAnims = kept
	}
	if len(s.colors) > 0 {
		kept := s.colorAnims[:0]
		for k, x := range s.colors {
			if usedColors[k] {
				kept = append(kept, x)
				continue
			}
			safeCall(x.Stop)
			delete(s.colors, k)
		}
		s.colorAnims = kept
	}
}

// newDrawAnimated creates a native animated value when a MyGo window context
// is available (build or posted prop update); outside one it degrades to a
// static leaf instead of panicking.
func newDrawAnimated(v float32, a ui.Animation) (x *ui.Animated) {
	defer func() {
		if recover() != nil {
			x = nil
		}
	}()
	return ui.NewAnimated(v, a)
}

func newDrawAnimatedColor(c s.Color, a ui.Animation) (x *ui.AnimatedColor) {
	defer func() {
		if recover() != nil {
			x = nil
		}
	}()
	return ui.NewAnimatedColor(c, a)
}
