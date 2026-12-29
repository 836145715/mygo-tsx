package mygo

import (
	"fmt"
	"strings"

	"github.com/egoist/mygo/ui"
)

func (a *Adapter) applyMediaProp(rec *NodeRecord, key string, value any, fail func(string) error) (bool, error) {
	switch key {
	case "svg", "content":
		if rec.Type != "Icon" && rec.Type != "Svg" {
			return true, fail(key + " prop is only supported on Icon/Svg")
		}
		str, ok := value.(string)
		if !ok {
			return true, fail(fmt.Sprintf("expected SVG string, got %T", value))
		}
		if strings.TrimSpace(str) == "" {
			rec.svg().Set(nil)
			return true, nil
		}
		parsed, err := ui.ParseSVG([]byte(str))
		if err != nil {
			return true, fail("invalid svg: " + err.Error())
		}
		rec.svg().Set(parsed)
		return true, nil
	case "src":
		if rec.Type == "Svg" {
			str, ok := value.(string)
			if !ok {
				return true, fail(fmt.Sprintf("expected SVG string, got %T", value))
			}
			if strings.TrimSpace(str) == "" {
				rec.svg().Set(nil)
				return true, nil
			}
			parsed, err := ui.ParseSVG([]byte(str))
			if err != nil {
				return true, fail("invalid svg: " + err.Error())
			}
			rec.svg().Set(parsed)
			return true, nil
		}
		if rec.Type != "Image" {
			return true, fail("src prop is only supported on Image/Svg")
		}
		src, err := decodeImageProp(value)
		if err != nil {
			return true, fail(err.Error())
		}
		rec.img().Set(src)
		return true, nil
	case "fit":
		if rec.Type != "Image" && rec.Type != "Svg" {
			return true, fail("fit prop is only supported on Image/Svg")
		}
		if _, ok := value.(string); !ok {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		return true, nil
	case "commands":
		if rec.Type != "Canvas" {
			return true, fail("commands prop is only supported on Canvas")
		}
		ops, err := parseCanvasCommands(value)
		if err != nil {
			return true, fail(err.Error())
		}
		rec.canvasCmds().Set(ops)
		rec.canvasVersion().Set(rec.canvasVersion().Peek() + 1)
		if rec.canvasElem.Valid() && !rec.disposed {
			rec.canvasElem.Repaint()
		}
		return true, nil
	case "width", "height":
		if rec.Type != "Canvas" {
			return true, fail(key + " prop is only supported on Canvas (use style w/h for layout size)")
		}
		f, ok := propFloatAny(value)
		if !ok {
			return true, fail(fmt.Sprintf("expected number, got %T", value))
		}
		n := int(f)
		if f != float64(n) || n <= 0 || n > maxCanvasDimension {
			return true, fail(fmt.Sprintf("canvas %s must be an integer in 1..%d", key, maxCanvasDimension))
		}
		other := rec.canvasHeight().Peek()
		if key == "width" {
			other = rec.canvasHeight().Peek()
		} else {
			other = rec.canvasWidth().Peek()
		}
		if int64(n)*int64(other) > maxCanvasPixels {
			return true, fail(fmt.Sprintf("canvas pixel area exceeds %d pixels", maxCanvasPixels))
		}
		if key == "width" {
			rec.canvasWidth().Set(n)
		} else {
			rec.canvasHeight().Set(n)
		}
		rec.canvasVersion().Set(rec.canvasVersion().Peek() + 1)
		if rec.canvasElem.Valid() && !rec.disposed {
			rec.canvasElem.Repaint()
		}
		return true, nil
	default:
		return false, nil
	}
}
