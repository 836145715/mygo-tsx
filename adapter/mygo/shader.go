package mygo

import (
	"fmt"
	"math"
	"strings"
	"sync"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
	myshader "github.com/egoist/mygo/ui/shader"
)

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
