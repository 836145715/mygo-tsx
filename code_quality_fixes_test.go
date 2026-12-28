package mygotsx_test

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// H-1: a controlled input whose onChange rejects a native edit (writing back
// the same JS signal value) must still restore the native field text; a
// controlled checkbox rejection must restore the checked state too.
func TestControlledRejectRestoresNativeControl(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Box, Text, Input, Checkbox } from "@mygo-tsx/core";
export default function App() {
  const value = signal("keep");
  const attempts = signal(0);
  const checked = signal(true);
  const checks = signal(0);
  return <Column style={{ p: 8, gap: 8, w: 360 }}>
    <Input label="field" value={() => value.get()}
      onChange={() => { attempts.update((n) => n + 1); value.set("keep"); }} />
    <Checkbox label="agree" checked={() => checked.get()}
      onChange={() => { checks.update((n) => n + 1); checked.set(true); }} />
    <Text>{() => "model:" + value.get() + " attempts:" + attempts.get() + " checks:" + checks.get()}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("model:keep attempts:0 checks:0")
	}, "reject test mount")

	if err := tt.Focus("field"); err != nil {
		t.Fatalf("Focus field: %v", err)
	}
	tt.Type("x")
	waitCond(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleTextField, "field")
		return ok && info.Value == "keep" && tt.HasExactText("model:keep attempts:1 checks:0")
	}, "controlled input rejection restores native text")

	if err := tt.Click("agree"); err != nil {
		t.Fatalf("Click agree: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleCheckBox, "agree")
		return ok && info.Checked && tt.HasExactText("model:keep attempts:1 checks:1")
	}, "controlled checkbox rejection restores checked state")
	closeAndDone(t, ins, tt)
}

// H-1: rapid typing/backspacing followed by controlled echo writeback keeps
// the native text and JS model in order without dropping the last key.
func TestControlledFastTypingOrder(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Text, Input, Button } from "@mygo-tsx/core";
export default function App() {
  const query = signal("");
  return <Column style={{ p: 8, gap: 8, w: 320 }}>
    <Input label="search" value={() => query.get()} onChange={(e: any) => query.set(String(e.value ?? ""))} />
    <Text>{() => "q:" + query.get()}</Text>
    <Button label="external" onClick={() => query.set("external")}>external</Button>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("q:") }, "fast typing mount")
	if err := tt.Focus("search"); err != nil {
		t.Fatalf("Focus search: %v", err)
	}
	tt.Type("docszzz")
	for i := 0; i < 3; i++ {
		tt.Key(0, ui.KeyBackspace)
		tt.Frame()
	}
	waitCond(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleTextField, "search")
		return ok && info.Value == "docs" && tt.HasExactText("q:docs")
	}, "fast backspace ends at docs")

	// IME composition commits into the controlled model without resetting
	// the field mid-composition.
	tt.Compose("ni", 2)
	tt.Frame()
	tt.Type("你")
	waitCond(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleTextField, "search")
		return ok && info.Value == "docs你" && tt.HasExactText("q:docs你")
	}, "IME composition commit updates model and native text")

	// External JS state update writes through to the native field.
	if err := tt.Click("external"); err != nil {
		t.Fatalf("Click external: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleTextField, "search")
		return ok && info.Value == "external" && tt.HasExactText("q:external")
	}, "external controlled value update")
	closeAndDone(t, ins, tt)
}

// M-1/H-3: dynamic getters returning undefined restore defaults (disabled /
// style clear) and StyleSpec field getters update the native layout.
func TestDynamicDefaultsClearAndStyleFieldGetters(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Box, ButtonBase, Text } from "@mygo-tsx/core";
export default function App() {
  const active = signal(true);
  return <Column style={{ p: 12, gap: 8, w: 360, align: "start" }}>
    <Box label="field-style" style={{ w: 120, h: () => (active.get() ? 20 : 60), bg: "#ff0000" }} />
    <Box label="dynamic-style" style={() => (active.get() ? { w: 80, h: 30, bg: "#00ff00" } : undefined)} />
    <ButtonBase label="toggle" onClick={() => active.set(!active.get())}>
      <Text>toggle</Text>
    </ButtonBase>
    <ButtonBase label="conditional-disable" disabled={() => (active.get() ? true : undefined)}>
      <Text>conditional</Text>
    </ButtonBase>
    <Text>{() => "active:" + active.get()}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("active:true") }, "style/clear mount")

	field, ok := tt.Find("field-style")
	if !ok || field.H != 20 {
		t.Fatalf("field-style initial rect = %+v ok=%v, want H=20", field, ok)
	}
	dyn, ok := tt.Find("dynamic-style")
	if !ok || dyn.W != 80 || dyn.H != 30 {
		t.Fatalf("dynamic-style initial rect = %+v ok=%v, want 80x30", dyn, ok)
	}
	if info, ok := tt.AccessByRole(ui.RoleButton, "conditional-disable"); !ok || !info.Disabled {
		t.Fatalf("conditional disable initial info = %+v ok=%v, want disabled", info, ok)
	}

	clickAndWait(t, tt, ins, "toggle", func() bool {
		info, ok := tt.AccessByRole(ui.RoleButton, "conditional-disable")
		return ok && !info.Disabled && tt.HasExactText("active:false")
	}, "toggle restores disabled default and sets active false")

	field, _ = tt.Find("field-style")
	if field.H != 60 || field.W != 120 {
		t.Fatalf("field-style after toggle = %+v, want W=120 H=60 (field getter)", field)
	}
	dyn, _ = tt.Find("dynamic-style")
	if dyn.W == 80 && dyn.H == 30 {
		t.Fatalf("dynamic-style kept stale style after getter returned undefined: %+v", dyn)
	}
	closeAndDone(t, ins, tt)
}
