package mygo

import (
	"fmt"
	"math"
	"reflect"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// Graphics escape hatches (Phase 3): Svg, Canvas and ShaderBox.
//
// Safety boundaries:
//   - Svg/Canvas only receive JSON markup / compact drawing commands; no
//     JavaScript runs during paint and no frame callbacks cross the bridge.
//   - Canvas commands are bounded (count/depth/string/pixel limits) and drawn
//     into one offscreen ui.Canvas that is cached until commands or size
//     change.
//   - ShaderBox runs only whitelisted Kage presets with validated uniforms.
//     Arbitrary Kage source (shader prop) is compiled only when the host sets
//     Adapter.Options.TrustedShaders (EngineOptions.TrustCustomShaders), and
//     even then its size is bounded; presets are compiled once and frame rate
//     is capped to avoid GPU TDR.

const (
	maxCanvasCommands  = 1024
	maxCanvasDimension = 2048
	maxCanvasPixels    = 4 << 20
	maxCanvasDepth     = 8
	maxCanvasTextLen   = 4096
	maxCanvasPathLen   = 64 << 10
	maxCanvasAccess    = 4096
	maxValueMagnitude  = 1e6
	maxShaderSource    = 16 << 10
)

type canvasOp struct {
	Kind       string
	X          float32
	Y          float32
	W          float32
	H          float32
	Width      float32
	Radius     float32
	Color      s.Color
	Text       string
	FontFamily string
	FontSize   float32
	Runs       []canvasGlyphRun
	Access     []canvasAccessNode
	Path       *ui.Path
	Children   []canvasOp
}

type canvasGlyphRun struct {
	Text   string
	Color  s.Color
	Weight int
	Italic bool
}

type canvasAccessNode struct {
	Role        ui.AccessRole
	Label       string
	Description string
	X, Y, W, H  float32
	Key         uint64
}

func equalCanvasOps(a, b []canvasOp) bool {
	return reflect.DeepEqual(a, b)
}

func parseCanvasCommands(value any) ([]canvasOp, error) {
	arr, ok := value.([]any)
	if !ok {
		// Allow an already-typed slice in Go-side tests/ops.
		if ts, ok := value.([]canvasOp); ok {
			return ts, nil
		}
		return nil, fmt.Errorf("commands expects an array of drawing instructions, got %T", value)
	}
	count := 0
	ops, err := parseCanvasOpList(arr, 0, &count)
	if err != nil {
		return nil, err
	}
	return ops, nil
}

func parseCanvasOpList(arr []any, depth int, count *int) ([]canvasOp, error) {
	if depth > maxCanvasDepth {
		return nil, fmt.Errorf("canvas clip nesting exceeds %d levels", maxCanvasDepth)
	}
	ops := make([]canvasOp, 0, len(arr))
	for i, raw := range arr {
		*count += 1
		if *count > maxCanvasCommands {
			return nil, fmt.Errorf("canvas command count exceeds %d", maxCanvasCommands)
		}
		item, ok := raw.([]any)
		if !ok || len(item) == 0 {
			return nil, fmt.Errorf("command %d expects a non-empty array [kind, ...]", i)
		}
		kind, ok := item[0].(string)
		if !ok {
			return nil, fmt.Errorf("command %d kind expects a string", i)
		}
		op := canvasOp{Kind: kind}
		switch kind {
		case "rect", "fill":
			if len(item) < 6 || len(item) > 7 {
				return nil, fmt.Errorf("command %d: %s expects [kind, x, y, w, h, color, radius?]", i, kind)
			}
			var err error
			if op.X, err = canvasNum(item[1]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.Y, err = canvasNum(item[2]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.W, err = canvasNum(item[3]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.H, err = canvasNum(item[4]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.W < 0 || op.H < 0 {
				return nil, fmt.Errorf("command %d: rect size must not be negative", i)
			}
			if op.Color, err = canvasColor(item[5]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if len(item) == 7 {
				if op.Radius, err = canvasNum(item[6]); err != nil || op.Radius < 0 {
					return nil, fmt.Errorf("command %d: radius expects a non-negative number", i)
				}
			}
			op.Kind = "rect"
		case "line":
			if len(item) != 7 {
				return nil, fmt.Errorf("command %d: line expects [line, x0, y0, x1, y1, width, color]", i)
			}
			nums := make([]float32, 5)
			for n := 0; n < 5; n++ {
				v, err := canvasNum(item[n+1])
				if err != nil {
					return nil, fmt.Errorf("command %d: %w", i, err)
				}
				if n == 4 && v < 0 {
					return nil, fmt.Errorf("command %d: line width must not be negative", i)
				}
				nums[n] = v
			}
			op.X, op.Y, op.W, op.H, op.Width = nums[0], nums[1], nums[2], nums[3], nums[4]
			var err error
			if op.Color, err = canvasColor(item[6]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
		case "circle":
			if len(item) != 5 {
				return nil, fmt.Errorf("command %d: circle expects [circle, cx, cy, r, color]", i)
			}
			var err error
			if op.X, err = canvasNum(item[1]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.Y, err = canvasNum(item[2]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.W, err = canvasNum(item[3]); err != nil || op.W <= 0 {
				return nil, fmt.Errorf("command %d: circle radius expects a positive number", i)
			}
			if op.Color, err = canvasColor(item[4]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			op.Path = (&ui.Path{}).Circle(op.X, op.Y, op.W)
		case "stroke", "fillPath":
			if len(item) < 3 {
				return nil, fmt.Errorf("command %d: %s expects [kind, pathData, ...]", i, kind)
			}
			d, ok := item[1].(string)
			if !ok {
				return nil, fmt.Errorf("command %d: path data expects a string", i)
			}
			if len(d) > maxCanvasPathLen {
				return nil, fmt.Errorf("command %d: path data exceeds %d bytes", i, maxCanvasPathLen)
			}
			path, err := ui.ParsePath(d)
			if err != nil {
				return nil, fmt.Errorf("command %d: invalid SVG path: %w", i, err)
			}
			op.Path = path
			if kind == "stroke" {
				if len(item) != 4 {
					return nil, fmt.Errorf("command %d: stroke expects [stroke, pathData, width, color]", i)
				}
				if op.Width, err = canvasNum(item[2]); err != nil || op.Width <= 0 {
					return nil, fmt.Errorf("command %d: stroke width expects a positive number", i)
				}
				if op.Color, err = canvasColor(item[3]); err != nil {
					return nil, fmt.Errorf("command %d: %w", i, err)
				}
			} else {
				if len(item) != 3 {
					return nil, fmt.Errorf("command %d: fillPath expects [fillPath, pathData, color]", i)
				}
				if op.Color, err = canvasColor(item[2]); err != nil {
					return nil, fmt.Errorf("command %d: %w", i, err)
				}
			}
		case "text":
			if len(item) < 5 || len(item) > 6 {
				return nil, fmt.Errorf("command %d: text expects [text, text, x, y, color, fontSize?]", i)
			}
			text, ok := item[1].(string)
			if !ok {
				return nil, fmt.Errorf("command %d: text expects a string", i)
			}
			if len(text) > maxCanvasTextLen {
				return nil, fmt.Errorf("command %d: text exceeds %d bytes", i, maxCanvasTextLen)
			}
			op.Text = text
			var err error
			if op.X, err = canvasNum(item[2]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.Y, err = canvasNum(item[3]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.Color, err = canvasColor(item[4]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			op.FontSize = 14
			if len(item) == 6 {
				if op.FontSize, err = canvasNum(item[5]); err != nil || op.FontSize <= 0 {
					return nil, fmt.Errorf("command %d: fontSize expects a positive number", i)
				}
			}
		case "glyphline":
			if len(item) != 7 {
				return nil, fmt.Errorf("command %d: glyphline expects [glyphline, x, baseline, family, fontSize, color, runs]", i)
			}
			var err error
			if op.X, err = canvasNum(item[1]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.Y, err = canvasNum(item[2]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			family, ok := item[3].(string)
			if !ok || len(family) > 128 {
				return nil, fmt.Errorf("command %d: font family expects a short string", i)
			}
			op.FontFamily = family
			if op.FontSize, err = canvasNum(item[4]); err != nil || op.FontSize <= 0 || op.FontSize > 512 {
				return nil, fmt.Errorf("command %d: fontSize expects a positive number", i)
			}
			if op.Color, err = canvasColor(item[5]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			rawRuns, ok := item[6].([]any)
			if !ok {
				return nil, fmt.Errorf("command %d: glyphline runs expect an array", i)
			}
			total := 0
			for ri, rawRun := range rawRuns {
				runItem, ok := rawRun.([]any)
				if !ok || len(runItem) < 2 || len(runItem) > 4 {
					return nil, fmt.Errorf("command %d: run %d expects [text, color, weight?, italic?]", i, ri)
				}
				text, ok := runItem[0].(string)
				if !ok {
					return nil, fmt.Errorf("command %d: run %d text expects a string", i, ri)
				}
				total += len(text)
				if total > maxCanvasTextLen {
					return nil, fmt.Errorf("command %d: glyphline text exceeds %d bytes", i, maxCanvasTextLen)
				}
				color, err := canvasColor(runItem[1])
				if err != nil {
					return nil, fmt.Errorf("command %d: run %d: %w", i, ri, err)
				}
				weight := 400
				italic := false
				if len(runItem) >= 3 && runItem[2] != nil {
					w, err := canvasNum(runItem[2])
					if err != nil || w < 1 || w > 1000 {
						return nil, fmt.Errorf("command %d: run %d weight expects 1..1000", i, ri)
					}
					weight = int(w)
				}
				if len(runItem) == 4 && runItem[3] != nil {
					b, ok := runItem[3].(bool)
					if !ok {
						return nil, fmt.Errorf("command %d: run %d italic expects a bool", i, ri)
					}
					italic = b
				}
				op.Runs = append(op.Runs, canvasGlyphRun{Text: text, Color: color, Weight: weight, Italic: italic})
			}
		case "access":
			if len(item) != 2 {
				return nil, fmt.Errorf("command %d: access expects [access, nodes]", i)
			}
			rawNodes, ok := item[1].([]any)
			if !ok {
				return nil, fmt.Errorf("command %d: access nodes expect an array", i)
			}
			if len(rawNodes) > maxCanvasAccess {
				return nil, fmt.Errorf("command %d: access node count exceeds %d", i, maxCanvasAccess)
			}
			for ni, rawNode := range rawNodes {
				nodeItem, ok := rawNode.([]any)
				if !ok || len(nodeItem) != 8 {
					return nil, fmt.Errorf("command %d: access node %d expects [role, label, description, x, y, w, h, key]", i, ni)
				}
				roleName, ok := nodeItem[0].(string)
				if !ok {
					return nil, fmt.Errorf("command %d: access node %d role expects a string", i, ni)
				}
				role, ok := parseAccessRole(roleName)
				if !ok {
					return nil, fmt.Errorf("command %d: access node %d unknown role %q", i, ni, roleName)
				}
				label, ok := nodeItem[1].(string)
				if !ok {
					return nil, fmt.Errorf("command %d: access node %d label expects a string", i, ni)
				}
				desc, ok := nodeItem[2].(string)
				if !ok {
					return nil, fmt.Errorf("command %d: access node %d description expects a string", i, ni)
				}
				nums := make([]float32, 4)
				for k := 0; k < 4; k++ {
					v, err := canvasNum(nodeItem[3+k])
					if err != nil {
						return nil, fmt.Errorf("command %d: access node %d: %w", i, ni, err)
					}
					nums[k] = v
				}
				if nums[2] < 0 || nums[3] < 0 {
					return nil, fmt.Errorf("command %d: access node %d size must not be negative", i, ni)
				}
				key, err := canvasNum(nodeItem[7])
				if err != nil || key < 0 {
					return nil, fmt.Errorf("command %d: access node %d key expects a non-negative number", i, ni)
				}
				if len(label) > maxCanvasTextLen || len(desc) > maxCanvasTextLen {
					return nil, fmt.Errorf("command %d: access node %d text exceeds %d bytes", i, ni, maxCanvasTextLen)
				}
				op.Access = append(op.Access, canvasAccessNode{
					Role: role, Label: label, Description: desc,
					X: nums[0], Y: nums[1], W: nums[2], H: nums[3], Key: uint64(key),
				})
			}
		case "clip":
			if len(item) != 7 {
				return nil, fmt.Errorf("command %d: clip expects [clip, x, y, w, h, radius, [commands...]]", i)
			}
			var err error
			if op.X, err = canvasNum(item[1]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.Y, err = canvasNum(item[2]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.W, err = canvasNum(item[3]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.H, err = canvasNum(item[4]); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
			if op.Radius, err = canvasNum(item[5]); err != nil || op.Radius < 0 {
				return nil, fmt.Errorf("command %d: clip radius expects a non-negative number", i)
			}
			children, ok := item[6].([]any)
			if !ok {
				return nil, fmt.Errorf("command %d: clip children expect an array", i)
			}
			if op.Children, err = parseCanvasOpList(children, depth+1, count); err != nil {
				return nil, fmt.Errorf("command %d: %w", i, err)
			}
		default:
			return nil, fmt.Errorf("command %d: unknown canvas command %q", i, kind)
		}
		ops = append(ops, op)
	}
	return ops, nil
}

func canvasNum(v any) (float32, error) {
	f, ok := propFloatAny(v)
	if !ok {
		return 0, fmt.Errorf("expected number, got %T", v)
	}
	if math.IsNaN(f) || math.IsInf(f, 0) || math.Abs(f) > maxValueMagnitude {
		return 0, fmt.Errorf("number out of range")
	}
	return float32(f), nil
}

func canvasColor(v any) (s.Color, error) {
	c, err := resolveColor(v)
	if err != nil {
		return s.Color{}, err
	}
	return c, nil
}

func drawCanvasOps(p *ui.Painter, ops []canvasOp) {
	for _, op := range ops {
		switch op.Kind {
		case "rect":
			p.Fill(ui.Rect{X: op.X, Y: op.Y, W: op.W, H: op.H}, op.Color, op.Radius)
		case "line":
			p.StrokePolyline([][2]float32{{op.X, op.Y}, {op.W, op.H}}, op.Width, op.Color)
		case "circle", "fillPath":
			if op.Path != nil {
				p.FillPath(op.Path, op.Color)
			}
		case "stroke":
			if op.Path != nil {
				p.StrokePath(op.Path, op.Width, op.Color)
			}
		case "text":
			st := s.Of(s.FontSize(op.FontSize))
			l := p.ShapeText(op.Text, st, 0)
			p.Text(l, op.X, op.Y, op.Color)
		case "clip":
			p.Clip(ui.Rect{X: op.X, Y: op.Y, W: op.W, H: op.H}, op.Radius, func() {
				drawCanvasOps(p, op.Children)
			})
		}
	}
}

func drawCanvasOpsDirect(p *ui.Painter, ops []canvasOp, ox, oy float32) {
	for _, op := range ops {
		switch op.Kind {
		case "rect":
			p.Fill(ui.Rect{X: ox + op.X, Y: oy + op.Y, W: op.W, H: op.H}, op.Color, op.Radius)
		case "line":
			p.StrokePolyline([][2]float32{{ox + op.X, oy + op.Y}, {ox + op.W, oy + op.H}}, op.Width, op.Color)
		case "glyphline":
			spans := make([]ui.Span, 0, len(op.Runs))
			var colors []s.Color
			for _, run := range op.Runs {
				if run.Text == "" {
					continue
				}
				attr := s.Of(s.FontWeight(s.Weight(run.Weight)))
				if run.Italic {
					attr = s.Of(attr, s.Italic(true))
				}
				spans = append(spans, ui.Span{Text: run.Text, Style: attr})
				for range []rune(run.Text) {
					colors = append(colors, run.Color)
				}
			}
			if len(spans) == 0 {
				continue
			}
			base := s.Of(s.Font(op.FontFamily), s.FontSize(op.FontSize))
			layout := ui.ShapeRichText(spans, base, 0)
			if layout == nil || len(layout.Lines) == 0 {
				continue
			}
			top := oy + op.Y - layout.Lines[0].Baseline
			p.TextColored(layout, ox+op.X, top, op.Color, func(cluster int) (s.Color, bool) {
				if cluster >= 0 && cluster < len(colors) {
					return colors[cluster], true
				}
				return op.Color, false
			})
		}
	}
}

func (a *Adapter) buildCanvas(rec *NodeRecord) ui.Element {
	el := ui.Box()
	el = a.click(rec, a.common(rec, el))
	rec.canvasElem = el
	initial := rec.canvasCmds().Peek()
	hasPaint, direct, hasAccess := false, false, false
	for _, op := range initial {
		if op.Kind == "access" {
			hasAccess = true
			continue
		}
		if op.Kind == "glyphline" {
			direct = true
		}
		hasPaint = true
	}
	if hasAccess {
		el = el.AccessChildren(func(add func(ui.AccessChild)) {
			if rec.disposed {
				return
			}
			for _, op := range rec.canvasCmds().Peek() {
				if op.Kind != "access" {
					continue
				}
				for _, n := range op.Access {
					add(ui.AccessChild{
						Key: n.Key, Role: n.Role, Label: n.Label, Description: n.Description,
						Bounds: ui.Rect{X: n.X, Y: n.Y, W: n.W, H: n.H},
					})
				}
			}
		})
	}
	if !hasPaint {
		return el
	}
	if direct {
		return el.Draw(func(p *ui.Painter, r ui.Rect) {
			if rec.disposed {
				return
			}
			ops := rec.canvasCmds().Peek()
			p.Clip(r, 0, func() {
				drawCanvasOpsDirect(p, ops, r.X, r.Y)
			})
		})
	}
	return el.Draw(func(p *ui.Painter, r ui.Rect) {
		if rec.disposed {
			return
		}
		cw, ch := rec.canvasWidth().Peek(), rec.canvasHeight().Peek()
		if cw <= 0 || ch <= 0 {
			return
		}
		if rec.canvas == nil || rec.canvasWVal != cw || rec.canvasHVal != ch {
			if rec.canvas != nil {
				a.canvasLive.Add(-1)
			}
			rec.canvas = ui.NewCanvas(cw, ch)
			rec.canvasWVal, rec.canvasHVal = cw, ch
			rec.canvasDrawnVer = 0
			a.canvasLive.Add(1)
		}
		ver := rec.canvasVersion().Peek()
		if rec.canvasDrawnVer != ver {
			ops := rec.canvasCmds().Peek()
			rec.canvas.Draw(p, func(cp *ui.Painter) {
				drawCanvasOps(cp, ops)
			})
			rec.canvasDrawnVer = ver
			a.canvasDraws.Add(1)
		}
		p.Image(rec.canvas.Bitmap(), r, ui.FillBox)
	})
}
