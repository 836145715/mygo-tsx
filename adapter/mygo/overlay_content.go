package mygo

import (
	s "github.com/egoist/mygo/style"
)

// overlayContentLayoutKeys are the panel style properties that govern how the
// panel arranges its direct children. The content wrapper that retires panel
// content on close is a real child box, so without mirroring these properties
// it would reset the panel's own layout (gap, direction, alignment) to the
// Column defaults and change the popup's measured geometry.
var overlayContentLayoutKeys = [...]string{
	"columns",
	"direction",
	"gap",
	"gapX",
	"gapY",
	"align",
	"alignContent",
	"justify",
	"wrap",
}

// overlayContentLayoutAttr compiles the container-layout subset of one style
// spec. Only layout keys are kept: paint, sizing and padding stay on the panel
// shell so the wrapper fills the panel's content box without duplicating them.
func overlayContentLayoutAttr(spec map[string]any) s.Attr {
	if len(spec) == 0 {
		return s.Attr{}
	}
	attrs := make([]s.Attr, 0, len(overlayContentLayoutKeys))
	for _, key := range overlayContentLayoutKeys {
		v, ok := spec[key]
		if !ok {
			continue
		}
		attr, handled, err := encodeStyleProperty(key, v)
		if err != nil || !handled {
			continue
		}
		attrs = append(attrs, attr)
	}
	if len(attrs) == 0 {
		return s.Attr{}
	}
	return s.Of(attrs...)
}

// overlayContentLayoutAttrForID returns the layout attributes for a registered
// style ID, including the optional preset layer in the same order the panel
// itself receives them (preset first, main style over it).
func (a *Adapter) overlayContentLayoutAttrForID(id uint32) s.Attr {
	raw, ok := a.rawStyles[id]
	if !ok || len(raw) == 0 {
		return s.Attr{}
	}
	main := overlayContentLayoutAttr(raw)
	var preset s.Attr
	if p, ok := raw["preset"].(map[string]any); ok {
		preset = overlayContentLayoutAttr(p)
	}
	if preset == (s.Attr{}) {
		return main
	}
	if main == (s.Attr{}) {
		return preset
	}
	return s.Of(preset, main)
}

// overlayContentLayoutStyle mirrors the panel's child-layout properties onto
// the overlay content wrapper. ui.Popover's native look defaults to a 4 DIP
// gap; PopoverBase and Overlay have none unless their style sets it.
func (a *Adapter) overlayContentLayoutStyle(rec *NodeRecord) s.Attr {
	base := s.Attr{}
	if rec.Type == "Popover" {
		base = s.Gap(4)
	}
	layout := s.Dynamic(func() s.Attr {
		return a.overlayContentLayoutAttrForID(rec.styleID().Get())
	})
	if base == (s.Attr{}) {
		return layout
	}
	return s.Of(base, layout)
}
