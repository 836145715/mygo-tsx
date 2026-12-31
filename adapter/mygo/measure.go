package mygo

import "github.com/egoist/mygo/ui"

// MeasureText shapes text with the compiled style spec and wrap width
// (0 = no wrap) using MyGo's ShapeText. It is called from the JS goroutine;
// MyGo's shared text system guards its layout cache with a mutex, and style
// compilation is pure Go, so no UI-thread round trip is needed.
func (a *Adapter) MeasureText(text string, style map[string]any, maxWidth float32) (map[string]any, error) {
	if style == nil {
		style = map[string]any{}
	}
	attr, _, err := compileStyleSpecInfo(style)
	if err != nil {
		return nil, err
	}
	if maxWidth < 0 {
		maxWidth = 0
	}
	layout := ui.ShapeText(text, attr, maxWidth)
	lines := make([]any, 0, len(layout.Lines))
	for _, line := range layout.Lines {
		lines = append(lines, map[string]any{
			"x":        float64(line.X),
			"y":        float64(line.Y),
			"width":    float64(line.Width),
			"height":   float64(line.Height),
			"baseline": float64(line.Baseline),
			"ascent":   float64(line.Ascent),
			"descent":  float64(line.Descent),
			"start":    line.Start,
			"end":      line.End,
		})
	}
	return map[string]any{
		"width":     float64(layout.Width),
		"height":    float64(layout.Height),
		"lineCount": len(layout.Lines),
		"truncated": layout.Truncated,
		"lines":     lines,
	}, nil
}
