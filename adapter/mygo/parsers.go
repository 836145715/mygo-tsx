package mygo

import (
	"strconv"
	"strings"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

func parseScrollbarStyle(raw any) (ui.ScrollbarStyle, bool) {
	m, ok := raw.(map[string]any)
	if !ok {
		return ui.ScrollbarStyle{}, false
	}
	var st ui.ScrollbarStyle
	if v, ok := propFloatAny(m["trackWidth"]); ok && v > 0 {
		st.TrackWidth = float32(v)
	}
	if v, ok := propFloatAny(m["thumbWidth"]); ok && v > 0 {
		st.ThumbWidth = float32(v)
	}
	if v, ok := propFloatAny(m["minLength"]); ok && v > 0 {
		st.MinLength = float32(v)
	}
	if v, ok := propFloatAny(m["radius"]); ok && v > 0 {
		st.Radius = float32(v)
	}
	if propBoolAny(m["square"]) {
		st.Square = true
	}
	if propBoolAny(m["flush"]) {
		st.Flush = true
	}
	colorField := func(key string, target *s.Color) {
		raw, ok := m[key]
		if !ok {
			return
		}
		str := propStringAny(raw)
		if str == "" {
			return
		}
		if c, err := s.ParseHex(str); err == nil {
			*target = c
		}
	}
	colorField("track", &st.Track)
	colorField("thumb", &st.Thumb)
	colorField("hover", &st.Hover)
	colorField("active", &st.Active)
	return st, true
}

func parsePlacement(props map[string]any) []ui.Placement {
	p := ui.Placement{}
	switch strings.ToLower(propStringAny(props["placement"])) {
	case "top":
		p.Side = ui.SideTop
	case "right":
		p.Side = ui.SideRight
	case "left":
		p.Side = ui.SideLeft
	case "bottom", "":
		p.Side = ui.SideBottom
	}
	switch strings.ToLower(propStringAny(props["align"])) {
	case "center":
		p.Align = s.Center
	case "end":
		p.Align = s.End
	case "start", "":
		p.Align = s.Start
	}
	if off, ok := propFloatAny(props["offset"]); ok {
		p.Offset = float32(off)
	}
	if _, has := props["placement"]; has {
		return []ui.Placement{p}
	}
	if _, has := props["align"]; has {
		return []ui.Placement{p}
	}
	if _, has := props["offset"]; has {
		return []ui.Placement{p}
	}
	return nil
}

func parseShortcut(props map[string]any) (ui.Key, ui.Modifiers, error) {
	keyStr := strings.ToLower(strings.TrimSpace(propStringAny(props["keyName"])))
	if keyStr == "" {
		keyStr = strings.ToLower(strings.TrimSpace(propStringAny(props["key"])))
	}
	var mods ui.Modifiers
	var modList []string
	if hotkey := strings.TrimSpace(propStringAny(props["hotkey"])); hotkey != "" {
		parts := strings.Split(hotkey, "+")
		if len(parts) == 0 {
			return 0, 0, &protocolErrorString{"shortcut requires key"}
		}
		keyStr = strings.ToLower(strings.TrimSpace(parts[len(parts)-1]))
		modList = append(modList, parts[:len(parts)-1]...)
	}
	if keyStr == "" {
		return 0, 0, &protocolErrorString{"shortcut requires keyName or hotkey (prop name \"key\" is reserved by JSX)"}
	}
	key, err := parseKeyName(keyStr)
	if err != nil {
		return 0, 0, err
	}
	switch m := props["mods"].(type) {
	case string:
		modList = append(modList, strings.Split(m, "+")...)
	case []any:
		for _, x := range m {
			modList = append(modList, propStringAny(x))
		}
	case []string:
		modList = append(modList, m...)
	}
	for _, mod := range modList {
		switch strings.ToLower(strings.TrimSpace(mod)) {
		case "":
			continue
		case "ctrl", "control":
			mods |= ui.Ctrl
		case "shift":
			mods |= ui.Shift
		case "alt", "option", "opt":
			mods |= ui.Alt
		case "super", "meta", "win", "windows":
			mods |= ui.Super
		case "cmd", "command":
			mods |= ui.Cmd
		default:
			return 0, 0, &protocolErrorString{"unknown modifier " + mod}
		}
	}
	return key, mods, nil
}

type protocolErrorString struct{ s string }

func (e *protocolErrorString) Error() string { return e.s }

func parseKeyName(name string) (ui.Key, error) {
	switch strings.ToLower(name) {
	case "escape", "esc":
		return ui.KeyEscape, nil
	case "enter", "return":
		return ui.KeyEnter, nil
	case "space", " ":
		return ui.KeySpace, nil
	case "tab":
		return ui.KeyTab, nil
	case "backspace":
		return ui.KeyBackspace, nil
	case "delete", "del":
		return ui.KeyDelete, nil
	case "insert":
		return ui.KeyInsert, nil
	case "home":
		return ui.KeyHome, nil
	case "end":
		return ui.KeyEnd, nil
	case "pageup", "page-up":
		return ui.KeyPageUp, nil
	case "pagedown", "page-down":
		return ui.KeyPageDown, nil
	case "left", "arrowleft":
		return ui.KeyLeft, nil
	case "right", "arrowright":
		return ui.KeyRight, nil
	case "up", "arrowup":
		return ui.KeyUp, nil
	case "down", "arrowdown":
		return ui.KeyDown, nil
	}
	lower := strings.ToLower(name)
	letters := map[string]ui.Key{
		"a": ui.KeyA, "b": ui.KeyB, "c": ui.KeyC, "d": ui.KeyD, "e": ui.KeyE,
		"f": ui.KeyF, "g": ui.KeyG, "h": ui.KeyH, "i": ui.KeyI, "j": ui.KeyJ,
		"k": ui.KeyK, "l": ui.KeyL, "m": ui.KeyM, "n": ui.KeyN, "o": ui.KeyO,
		"p": ui.KeyP, "q": ui.KeyQ, "r": ui.KeyR, "s": ui.KeyS, "t": ui.KeyT,
		"u": ui.KeyU, "v": ui.KeyV, "w": ui.KeyW, "x": ui.KeyX, "y": ui.KeyY,
		"z": ui.KeyZ,
		"0": ui.Key0, "1": ui.Key1, "2": ui.Key2, "3": ui.Key3, "4": ui.Key4,
		"5": ui.Key5, "6": ui.Key6, "7": ui.Key7, "8": ui.Key8, "9": ui.Key9,
	}
	if k, ok := letters[lower]; ok {
		return k, nil
	}
	if strings.HasPrefix(lower, "f") {
		if n, err := strconv.Atoi(lower[1:]); err == nil && n >= 1 && n <= 12 {
			return ui.KeyF1 + ui.Key(n-1), nil
		}
	}
	return 0, &protocolErrorString{"unknown key " + name}
}

func r2s(v any) string {
	switch x := v.(type) {
	case error:
		return x.Error()
	case string:
		return x
	default:
		return "panic"
	}
}
