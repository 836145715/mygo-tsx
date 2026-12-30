package mygo

import (
	"fmt"
	"strings"

	"github.com/egoist/mygo/ui"
)

// ancestorOf walks the record parent chain looking for a component type.
func (a *Adapter) ancestorOf(rec *NodeRecord, typ string) *NodeRecord {
	seen := map[uint32]bool{}
	for p := rec.parent; p != 0 && !seen[p]; {
		seen[p] = true
		pr := a.nodes[p]
		if pr == nil {
			return nil
		}
		if pr.Type == typ {
			return pr
		}
		p = pr.parent
	}
	return nil
}

// floatProp returns a reactive float getter backed by a node's prop signal.
func (a *Adapter) floatProp(rec *NodeRecord, key string, fallback *float64) func() float64 {
	if _, ok := rec.props[key]; !ok {
		return func() float64 { return *fallback }
	}
	sig := a.propSignal(rec, key)
	return func() float64 {
		if f, ok := propFloatAny(sig.Get()); ok {
			return f
		}
		return *fallback
	}
}

func parseOrientation(v string) (ui.Orientation, bool) {
	o, ok := nativeOrientationByName[v]
	return o, ok
}

func parseAccessRole(v string) (ui.AccessRole, bool) {
	v = strings.ToLower(strings.TrimSpace(v))
	role, ok := nativeAccessRoleByName[v]
	return role, ok
}

func modsList(m ui.Modifiers) []string {
	out := make([]string, 0, 4)
	if m&ui.Shift != 0 {
		out = append(out, "shift")
	}
	if m&ui.Ctrl != 0 {
		out = append(out, "ctrl")
	}
	if m&ui.Alt != 0 {
		out = append(out, "alt")
	}
	if m&ui.Super != 0 {
		out = append(out, "super")
	}
	return out
}

func pointerKindName(k ui.PointerEventKind) string {
	switch k {
	case ui.PointerPress:
		return "press"
	case ui.PointerMove:
		return "move"
	case ui.PointerRelease:
		return "release"
	case ui.PointerCancel:
		return "cancel"
	default:
		return "unknown"
	}
}

// pointerPayload builds the shared onPointer/onPointerMove/onPointerEnter/
// onPointerLeave payload shape. Enter/leave use zero coordinates because the
// native OnHover callback carries only the boolean transition.
func pointerPayload(rec *NodeRecord, kind string, x, y, windowX, windowY float32, button, clicks int, mods ui.Modifiers) map[string]any {
	return map[string]any{
		"type":    "pointer",
		"target":  rec.ID,
		"kind":    kind,
		"button":  button,
		"x":       float64(x),
		"y":       float64(y),
		"windowX": float64(windowX),
		"windowY": float64(windowY),
		"clicks":  clicks,
		"mods":    modsList(mods),
	}
}

func keyNameOf(k ui.Key) string {
	switch k {
	case ui.KeyEnter:
		return "enter"
	case ui.KeyEscape:
		return "escape"
	case ui.KeyBackspace:
		return "backspace"
	case ui.KeyTab:
		return "tab"
	case ui.KeySpace:
		return "space"
	case ui.KeyDelete:
		return "delete"
	case ui.KeyInsert:
		return "insert"
	case ui.KeyHome:
		return "home"
	case ui.KeyEnd:
		return "end"
	case ui.KeyPageUp:
		return "pageup"
	case ui.KeyPageDown:
		return "pagedown"
	case ui.KeyLeft:
		return "left"
	case ui.KeyRight:
		return "right"
	case ui.KeyUp:
		return "up"
	case ui.KeyDown:
		return "down"
	}
	if k == ui.KeyUnknown {
		return "unknown"
	}
	letters := []ui.Key{
		ui.KeyA, ui.KeyB, ui.KeyC, ui.KeyD, ui.KeyE, ui.KeyF, ui.KeyG,
		ui.KeyH, ui.KeyI, ui.KeyJ, ui.KeyK, ui.KeyL, ui.KeyM, ui.KeyN,
		ui.KeyO, ui.KeyP, ui.KeyQ, ui.KeyR, ui.KeyS, ui.KeyT, ui.KeyU,
		ui.KeyV, ui.KeyW, ui.KeyX, ui.KeyY, ui.KeyZ,
		ui.Key0, ui.Key1, ui.Key2, ui.Key3, ui.Key4, ui.Key5, ui.Key6,
		ui.Key7, ui.Key8, ui.Key9,
	}
	for i, kk := range letters {
		if kk == k {
			if i < 26 {
				return string(rune('a' + i))
			}
			return string(rune('0' + (i - 26)))
		}
	}
	fkeys := []ui.Key{ui.KeyF1, ui.KeyF2, ui.KeyF3, ui.KeyF4, ui.KeyF5, ui.KeyF6,
		ui.KeyF7, ui.KeyF8, ui.KeyF9, ui.KeyF10, ui.KeyF11, ui.KeyF12}
	for i, kk := range fkeys {
		if kk == k {
			return fmt.Sprintf("f%d", i+1)
		}
	}
	return fmt.Sprintf("key:%d", int(k))
}
