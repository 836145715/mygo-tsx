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
	switch v {
	case "horizontal":
		return ui.Horizontal, true
	case "vertical":
		return ui.Vertical, true
	case "both":
		return ui.Horizontal | ui.Vertical, true
	default:
		return 0, false
	}
}

func parseAccessRole(v string) (ui.AccessRole, bool) {
	v = strings.ToLower(strings.TrimSpace(v))
	switch v {
	case "":
		return 0, false
	case "none", "presentation":
		return ui.RoleNone, true
	case "group":
		return ui.RoleGroup, true
	case "text":
		return ui.RoleText, true
	case "button":
		return ui.RoleButton, true
	case "checkbox":
		return ui.RoleCheckBox, true
	case "switch":
		return ui.RoleSwitch, true
	case "slider":
		return ui.RoleSlider, true
	case "progressbar":
		return ui.RoleProgress, true
	case "textbox", "textfield":
		return ui.RoleTextField, true
	case "image", "img":
		return ui.RoleImage, true
	case "scroll":
		return ui.RoleScroll, true
	case "radiogroup":
		return ui.RoleRadioGroup, true
	case "radio":
		return ui.RoleRadio, true
	case "togglebutton":
		return ui.RoleToggleButton, true
	case "toolbar":
		return ui.RoleToolbar, true
	case "tablist":
		return ui.RoleTabList, true
	case "tab":
		return ui.RoleTab, true
	case "tabpanel":
		return ui.RoleTabPanel, true
	case "list":
		return ui.RoleList, true
	case "listitem":
		return ui.RoleListItem, true
	case "listbox":
		return ui.RoleListBox, true
	case "option":
		return ui.RoleOption, true
	case "menu":
		return ui.RoleMenu, true
	case "menuitem":
		return ui.RoleMenuItem, true
	case "menuitemcheckbox":
		return ui.RoleMenuItemCheckBox, true
	case "menuitemradio":
		return ui.RoleMenuItemRadio, true
	case "menubar":
		return ui.RoleMenuBar, true
	case "dialog":
		return ui.RoleDialog, true
	case "alertdialog":
		return ui.RoleAlertDialog, true
	case "popup":
		return ui.RolePopup, true
	case "popupbutton", "popup-button":
		return ui.RolePopUpButton, true
	case "separator":
		return ui.RoleSeparator, true
	case "status":
		return ui.RoleStatus, true
	case "link":
		return ui.RoleLink, true
	case "navigation":
		return ui.RoleNavigation, true
	case "region":
		return ui.RoleRegion, true
	case "form":
		return ui.RoleForm, true
	case "heading":
		return ui.RoleHeading, true
	case "tree":
		return ui.RoleTree, true
	case "treeitem":
		return ui.RoleTreeItem, true
	case "treegrid", "tree-grid":
		return ui.RoleTreeGrid, true
	case "grid":
		return ui.RoleGrid, true
	case "table":
		return ui.RoleTable, true
	case "row":
		return ui.RoleRow, true
	case "cell":
		return ui.RoleCell, true
	case "columnheader":
		return ui.RoleColumnHeader, true
	case "rowheader":
		return ui.RoleRowHeader, true
	case "alert":
		return ui.RoleAlert, true
	case "log":
		return ui.RoleLog, true
	case "timer":
		return ui.RoleTimer, true
	case "search":
		return ui.RoleSearch, true
	case "article":
		return ui.RoleArticle, true
	case "main":
		return ui.RoleMain, true
	case "banner":
		return ui.RoleBanner, true
	case "contentinfo":
		return ui.RoleContentInfo, true
	case "complementary":
		return ui.RoleComplementary, true
	case "tooltip":
		return ui.RoleTooltip, true
	case "combobox":
		return ui.RoleComboBox, true
	case "menubutton":
		return ui.RoleMenuButton, true
	case "meter":
		return ui.RoleMeter, true
	case "stepper":
		return ui.RoleStepper, true
	case "colorwell":
		return ui.RoleColorWell, true
	case "splitter":
		return ui.RoleSplitter, true
	case "disclosure":
		return ui.RoleDisclosure, true
	case "deletion", "del":
		return ui.RoleDeletion, true
	case "insertion", "ins":
		return ui.RoleInsertion, true
	default:
		return 0, false
	}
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
