package mygotsx_test

import (
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// TestHeadlessRuntimeCapabilities covers the runtime gaps filled for the
// mygoui Headless Controls slice: MyGo base primitives, keyboard/pointer/focus
// events, role/checked/mixed a11y props, checked state styles and italic.
func TestHeadlessRuntimeCapabilities(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Box, Text, ToggleBase, CheckboxBase, SwitchBase, RadioGroup, RadioBase, Slider } from "@mygo-tsx/core";
export default function App() {
  const checked = signal(false);
  const mixed = signal(true);
  const mode = signal("a");
  const vol = signal(20);
  const keys = signal("");
  const ptr = signal("");
  const focus = signal("");
  return <Column style={{ p: 12, gap: 8, w: 360, bg: "#ffffff" }}>
    <CheckboxBase label="check" checked={() => checked.get()} mixed={() => mixed.get()}
      onChange={(e: any) => checked.set(Boolean(e.value))}
      onKeyDown={(e: any) => keys.set(String(e.key))}
      style={{ w: "fit", h: 28, px: 6, bg: "#ffffff", checked: { bg: "#ff0000" } }}>
      <Text>check-label</Text>
    </CheckboxBase>
    <CheckboxBase label="check-hidden" accessHidden
      checked={() => checked.get()}
      onChange={(e: any) => checked.set(Boolean(e.value))}
      style={{ w: "fit", h: 20, bg: "#ffffff", checked: { bg: "#ff0000" } }}>
      <Text>hidden-label</Text>
    </CheckboxBase>
    <SwitchBase label="switch" checked={() => checked.get()}
      onChange={(e: any) => checked.set(Boolean(e.value))}
      style={{ w: "fit", h: 28, px: 6, bg: "#ffffff" }}>
      <Text>switch-label</Text>
    </SwitchBase>
    <ToggleBase label="toggle" checked={() => checked.get()}
      onChange={(e: any) => checked.set(Boolean(e.value))}
      style={{ w: 70, h: 26, bg: "#ffffff", checked: { bg: "#00ff00" } }}>
      <Text>toggle-label</Text>
    </ToggleBase>
    <RadioGroup label="radios" value={() => mode.get()}
      onChange={(e: any) => mode.set(String(e.value))}
      orientation="horizontal" focusGroup="horizontal">
      <RadioBase value="a" label="ra" style={{ w: 60, h: 24, bg: "#ffffff", checked: { bg: "#0000ff" } }}>
        <Text>RA</Text>
      </RadioBase>
      <RadioBase value="b" label="rb" style={{ w: 60, h: 24, bg: "#ffffff", checked: { bg: "#0000ff" } }}>
        <Text>RB</Text>
      </RadioBase>
    </RadioGroup>
    <Slider label="level" value={() => vol.get()} min={0} max={100} step={5}
      onChange={(e: any) => vol.set(Number(e.value))}
      style={{ w: 200, h: 24, bg: "#ffffff", focused: { bg: "#eeeeee" } }} />
    <Box label="pointer-box" role="group" focusable
      onPointer={(e: any) => ptr.set(String(e.kind) + ":" + String(e.button))}
      onFocusChange={(e: any) => focus.set(String(e.value))}
      style={{ w: 80, h: 28, bg: "#ffffff" }}>
      <Text>pointer</Text>
    </Box>
    <Text style={{ italic: true }}>italic-text</Text>
    <Text>{() => "state:" + checked.get() + ":" + mode.get() + ":" + vol.get() + ":key=" + keys.get() + ":ptr=" + ptr.get() + ":focus=" + focus.get()}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("state:false:a:20:key=:ptr=:focus=")
	}, "headless runtime mount")

	// Root role/group and checkbox mixed/checked states are exposed to a11y.
	if info, ok := tt.AccessByRole(ui.RoleGroup, "pointer-box"); !ok {
		t.Fatalf("group role missing: %+v", tt.AccessAll())
	} else if !info.Focusable {
		t.Fatalf("focusable prop not applied: %+v", info)
	}
	if info, ok := tt.AccessByRole(ui.RoleCheckBox, "check"); !ok || !info.Mixed || info.Checked {
		t.Fatalf("checkbox mixed state = %+v ok=%v", info, ok)
	}
	if info, ok := tt.AccessByRole(ui.RoleSwitch, "switch"); !ok || info.Role != ui.RoleSwitch {
		t.Fatalf("switch role missing: %+v ok=%v", info, ok)
	}
	if info, ok := tt.AccessByRole(ui.RoleToggleButton, "toggle"); !ok {
		t.Fatalf("toggle role missing: %+v", tt.AccessAll())
	} else if info.Checked {
		t.Fatalf("toggle initial checked should be false: %+v", info)
	}
	if _, ok := tt.AccessByRole(ui.RoleCheckBox, "check-hidden"); ok {
		t.Fatalf("accessHidden checkbox should be absent from the accessibility tree")
	}
	if _, ok := tt.AccessByRole(ui.RoleRadioGroup, "radios"); !ok {
		t.Fatalf("radiogroup role missing: %+v", tt.AccessAll())
	}
	if info, ok := tt.AccessByRole(ui.RoleRadio, "ra"); !ok || !info.Checked {
		t.Fatalf("radio checked state = %+v ok=%v", info, ok)
	}
	if _, ok := tt.AccessByRole(ui.RoleSlider, "level"); !ok {
		t.Fatalf("slider role missing: %+v", tt.AccessAll())
	}

	// Keyboard: Space toggles the checkbox, onKeyDown payload carries key,
	// and the checked style updates on both checkbox and toggle pixels.
	r, _ := tt.Find("check")
	if px := tt.Image().RGBAAt(int(r.X+3), int(r.Center().Y)); px.R != 0xff || px.G != 0xff || px.B != 0xff {
		t.Fatalf("unchecked checkbox pixel = %+v, want white", px)
	}
	if err := tt.Focus("check"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeySpace)
	waitCond(t, tt, ins, func() bool {
		return tt.HasText("state:true:a:20:key=space")
	}, "checkbox keyboard toggle and key event")
	tt.Frame()
	if px := tt.Image().RGBAAt(int(r.X+3), int(r.Center().Y)); px.R != 0xff || px.G != 0 || px.B != 0 {
		t.Fatalf("checked style checkbox pixel = %+v, want red", px)
	}
	toggle, _ := tt.Find("toggle")
	if px := tt.Image().RGBAAt(int(toggle.X+3), int(toggle.Center().Y)); px.G != 0xff || px.R != 0 {
		t.Fatalf("checked style toggle pixel = %+v, want green", px)
	}

	// RadioGroup arrow selection updates controlled value and checked style.
	if err := tt.Focus("ra"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyRight)
	waitCond(t, tt, ins, func() bool { return tt.HasText("state:true:b:20") }, "radio arrow selection")
	if info, ok := tt.AccessByRole(ui.RoleRadio, "rb"); !ok || !info.Checked {
		t.Fatalf("radio rb checked = %+v ok=%v", info, ok)
	}

	// Slider keyboard range and pointer click update the controlled signal.
	if err := tt.Focus("level"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyEnd)
	waitCond(t, tt, ins, func() bool { return tt.HasText("state:true:b:100") }, "slider End")
	tt.Key(0, ui.KeyHome)
	waitCond(t, tt, ins, func() bool { return tt.HasText("state:true:b:0") }, "slider Home")
	sr, _ := tt.Find("level")
	tt.ClickAt(ui.Point{X: sr.X + sr.W*0.5, Y: sr.Center().Y})
	waitCond(t, tt, ins, func() bool { return tt.HasText("state:true:b:50") }, "slider pointer press")

	// Pointer and focus events on a focusable Box reach JS payloads.
	pr, _ := tt.Find("pointer-box")
	tt.ClickAt(pr.Center())
	waitCond(t, tt, ins, func() bool {
		return tt.HasText("ptr=release:0") || tt.HasText("ptr=press:0")
	}, "pointer event dispatch")
	tt.Focus("pointer-box")
	waitCond(t, tt, ins, func() bool { return tt.HasText(":focus=true") }, "focus change true")

	closeAndDone(t, ins, tt)
}

// TestStyleCheckedAndItalicCompile guards the style additions used by
// Headless controls against DevMode rejection.
func TestStyleCheckedAndItalicCompile(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Text, Box } from "@mygo-tsx/core";
export default function App() {
  const on = signal(true);
  return <Column style={{ p: 8, gap: 4 }}>
    <Box label="checked-box" checked={on} style={() => ({
      w: 40, h: 20, bg: "#ffffff",
      checked: { bg: "#123456" },
    })} />
    <Text style={{ italic: true }}>italic</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("italic") }, "style extensions mount")
	r, ok := tt.Find("checked-box")
	if !ok {
		t.Fatalf("checked-box missing")
	}
	if px := tt.Image().RGBAAt(int(r.Center().X), int(r.Center().Y)); px.R != 0x12 || px.G != 0x34 || px.B != 0x56 {
		t.Fatalf("checked style pixel = %+v, want #123456", px)
	}
	if !strings.Contains(strings.Join(tt.Texts(), ","), "italic") {
		t.Fatalf("italic text missing")
	}
	closeAndDone(t, ins, tt)
}
