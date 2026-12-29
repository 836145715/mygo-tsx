package mygo

import (
	"fmt"
	"math"
	"reflect"
	"strings"
	"sync"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
	myshader "github.com/egoist/mygo/ui/shader"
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
	maxValueMagnitude  = 1e6
	maxShaderSource    = 16 << 10
)

type canvasOp struct {
	Kind     string
	X        float32
	Y        float32
	W        float32
	H        float32
	Width    float32
	Radius   float32
	Color    s.Color
	Text     string
	FontSize float32
	Path     *ui.Path
	Children []canvasOp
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
			p.Line(op.X, op.Y, op.W, op.H, op.Width, op.Color)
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

// ---------------------------------------------------------------------------
// ShaderBox presets and validation

var presetShaderSources = map[string]string{
	"shimmer": `package main

var Time float
var Speed float
var Tint vec4
var Highlight vec4

func Fragment(dst vec4, pos vec2) vec4 {
	s := pos.x*0.018 + pos.y*0.012 - Time*Speed
	w := 0.5 + 0.5*sin(s)
	k := smoothstep(0.35, 0.95, w)
	c := mix(Tint, Highlight, k)
	return vec4(c.rgb*c.a, c.a)
}
`,
	"wave": `package main

var Time float
var Speed float
var Amplitude float
var Frequency float
var ColorA vec4
var ColorB vec4

func Fragment(dst vec4, pos vec2) vec4 {
	y := sin(pos.x/Frequency + Time*Speed) * Amplitude
	m := smoothstep(-Amplitude, Amplitude, pos.y-rectSize().y*0.5+y)
	c := mix(ColorA, ColorB, m)
	return vec4(c.rgb*c.a, c.a)
}
`,
	"meshGradient": `package main

var Time float
var Speed float
var ColorA vec4
var ColorB vec4
var ColorC vec4

func Fragment(dst vec4, pos vec2) vec4 {
	sz := max(rectSize(), vec2(1, 1))
	uv := pos / sz
	t := Time * Speed
	a := 0.5 + 0.5*sin((uv.x*2.0 + uv.y + t)*3.14159)
	b := 0.5 + 0.5*cos((uv.y*2.5 - uv.x*1.5 + t*0.7)*3.14159)
	c := mix(mix(ColorA, ColorB, a), ColorC, b*0.6)
	return vec4(c.rgb*c.a, c.a)
}
`,
	"blur": `package main

var Tint vec4

func Fragment(dst vec4, pos vec2) vec4 {
	b := backdropSample(pos)
	return mix(b, vec4(Tint.rgb*Tint.a, Tint.a), Tint.a)
}
`,
}

var (
	presetOnce    sync.Once
	presetShaders map[string]*myshader.Shader
	presetErr     error
)

func compilePresetShaders() {
	presetShaders = make(map[string]*myshader.Shader, len(presetShaderSources))
	for name, src := range presetShaderSources {
		sh, err := myshader.Compile(src)
		if err != nil {
			presetErr = fmt.Errorf("preset %s: %w", name, err)
			return
		}
		presetShaders[name] = sh
	}
}

func presetShader(name string) (*myshader.Shader, error) {
	presetOnce.Do(compilePresetShaders)
	if presetErr != nil {
		return nil, presetErr
	}
	sh := presetShaders[name]
	if sh == nil {
		return nil, fmt.Errorf("unknown shader preset %q (want shimmer, wave, meshGradient or blur)", name)
	}
	return sh, nil
}

// ShaderUniformKeys is the whitelist of uniform names ShaderBox accepts.
var ShaderUniformKeys = []string{"speed", "amplitude", "frequency", "blur", "colorA", "colorB", "colorC", "tint", "highlight"}

func validateShaderUniforms(raw any) (map[string]any, error) {
	m, ok := raw.(map[string]any)
	if !ok {
		return nil, fmt.Errorf("uniforms expects an object")
	}
	out := make(map[string]any, len(m))
	for key, value := range m {
		switch key {
		case "speed":
			f, ok := propFloatAny(value)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || math.Abs(f) > 100 {
				return nil, fmt.Errorf("uniform %q expects a finite number", key)
			}
			out[key] = float32(f)
		case "amplitude":
			f, ok := propFloatAny(value)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 || f > 200 {
				return nil, fmt.Errorf("uniform %q expects a number in 0..200", key)
			}
			out[key] = float32(f)
		case "frequency":
			f, ok := propFloatAny(value)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0.1 || f > 500 {
				return nil, fmt.Errorf("uniform %q expects a number in 0.1..500", key)
			}
			out[key] = float32(f)
		case "blur":
			f, ok := propFloatAny(value)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 || f > 64 {
				return nil, fmt.Errorf("uniform %q expects a number in 0..64", key)
			}
			out[key] = float32(f)
		case "colorA", "colorB", "colorC", "tint", "highlight":
			c, err := resolveColor(value)
			if err != nil {
				return nil, fmt.Errorf("uniform %q: %w", key, err)
			}
			out[key] = c
		default:
			return nil, fmt.Errorf("uniform %q is not allowed (allowed: %s)", key, strings.Join(ShaderUniformKeys, ", "))
		}
	}
	return out, nil
}

func (a *Adapter) applyShaderProp(rec *NodeRecord, key string, value any, fail func(string) error) error {
	switch key {
	case "preset":
		name, ok := value.(string)
		if !ok {
			return fail("preset expects a string")
		}
		sh, err := presetShader(name)
		if err != nil {
			return fail(err.Error())
		}
		rec.shaderPreset = name
		rec.shaderCompiled = sh
	case "shader":
		src, ok := value.(string)
		if !ok {
			return fail("shader expects a Kage source string")
		}
		if strings.TrimSpace(src) == "" {
			return nil
		}
		if !a.opts.TrustedShaders {
			return fail("custom Kage shader requires trusted shader mode (EngineOptions.TrustCustomShaders)")
		}
		if len(src) > maxShaderSource {
			return fail(fmt.Sprintf("custom shader source exceeds %d bytes", maxShaderSource))
		}
		sh, err := myshader.Compile(src)
		if err != nil {
			return fail("invalid shader: " + err.Error())
		}
		rec.shaderPreset = "custom"
		rec.shaderCompiled = sh
	case "uniforms":
		u, err := validateShaderUniforms(value)
		if err != nil {
			return fail(err.Error())
		}
		rec.shaderUniforms = u
	case "fps":
		f, ok := propFloatAny(value)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f <= 0 {
			return fail("fps expects a positive number")
		}
		if f > 60 {
			f = 60
		}
		rec.shaderFPS = float32(f)
	case "radius":
		f, ok := propFloatAny(value)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 || f > 256 {
			return fail("radius expects a number in 0..256")
		}
		rec.shaderRadius = float32(f)
	}
	if rec.shaderElem.Valid() && !rec.disposed {
		rec.shaderElem.Repaint()
	}
	return nil
}

func defaultShaderUniforms(preset string) map[string]any {
	switch preset {
	case "shimmer":
		return map[string]any{
			"Speed":     float32(1),
			"Tint":      s.Palette.Surface,
			"Highlight": s.Palette.Accent,
		}
	case "wave":
		return map[string]any{
			"Speed":     float32(1),
			"Amplitude": float32(8),
			"Frequency": float32(20),
			"ColorA":    s.Palette.Accent,
			"ColorB":    s.Palette.Surface,
		}
	case "meshGradient":
		return map[string]any{
			"Speed":  float32(0.5),
			"ColorA": s.Palette.Accent,
			"ColorB": s.Palette.Success,
			"ColorC": s.Palette.Warning,
		}
	case "blur":
		return map[string]any{
			"Tint": s.Palette.Accent.Alpha(0.35),
		}
	}
	return map[string]any{}
}

func shaderUniformName(key string) string {
	switch key {
	case "speed":
		return "Speed"
	case "amplitude":
		return "Amplitude"
	case "frequency":
		return "Frequency"
	case "colorA":
		return "ColorA"
	case "colorB":
		return "ColorB"
	case "colorC":
		return "ColorC"
	case "tint":
		return "Tint"
	case "highlight":
		return "Highlight"
	}
	return ""
}

// shaderUniformsMap merges default preset uniforms, validated user uniforms
// and Go-injected Time into the map MyGo's shader.Options expects.
func shaderUniformsMap(preset string, custom map[string]any, seconds float64) map[string]any {
	out := defaultShaderUniforms(preset)
	for key, val := range custom {
		if key == "blur" {
			continue // consumed as Options.BackdropBlur by the blur preset
		}
		if name := shaderUniformName(key); name != "" {
			out[name] = val
		}
	}
	out["Time"] = seconds
	return out
}

func shaderBackdropBlur(custom map[string]any) float32 {
	if v, ok := custom["blur"]; ok {
		if f, ok := v.(float32); ok {
			return f
		}
	}
	return 0
}

func shaderTintColor(custom map[string]any) s.Color {
	if v, ok := custom["tint"]; ok {
		if c, ok := v.(s.Color); ok {
			return c
		}
	}
	return s.Palette.Accent.Alpha(0.35)
}

func (a *Adapter) buildShaderBox(rec *NodeRecord) ui.Element {
	if rec.shaderCompiled == nil {
		name := rec.shaderPreset
		if name == "" {
			name = "shimmer"
			rec.shaderPreset = name
		}
		if sh, err := presetShader(name); err == nil {
			rec.shaderCompiled = sh
		}
	}
	if rec.shaderCompiled != nil && !rec.shaderTracked {
		rec.shaderTracked = true
		a.shaderLive.Add(1)
	}
	if rec.shaderFPS == 0 {
		rec.shaderFPS = 60
	}
	el := ui.Box()
	el = a.click(rec, a.common(rec, el))
	rec.shaderElem = el
	return el.Draw(func(p *ui.Painter, r ui.Rect) {
		if rec.disposed || rec.shaderCompiled == nil {
			return
		}
		preset := rec.shaderPreset
		if rec.shaderStart.IsZero() {
			rec.shaderStart = p.Now()
		}
		seconds := 0.0
		if !p.ReduceMotion() {
			seconds = p.Now().Sub(rec.shaderStart).Seconds()
			if preset != "blur" && rec.shaderFPS > 0 {
				p.AnimationFrameRate(rec.shaderFPS)
			}
		}
		if preset == "blur" && !p.Accelerated() {
			// The CPU renderer has no backdrop texture to sample; paint the
			// tint alone so the box stays visible and cheap.
			p.Fill(r, shaderTintColor(rec.shaderUniforms), rec.shaderRadius)
			return
		}
		opts := myshader.Options{
			Uniforms: shaderUniformsMap(preset, rec.shaderUniforms, seconds),
			Radius:   rec.shaderRadius,
		}
		if preset == "blur" {
			opts.BackdropBlur = shaderBackdropBlur(rec.shaderUniforms)
		}
		rec.shaderCompiled.Draw(p, r, opts)
	})
}

func (a *Adapter) buildCanvas(rec *NodeRecord) ui.Element {
	el := ui.Box()
	el = a.click(rec, a.common(rec, el))
	rec.canvasElem = el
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
