package mygotsx_test

import (
	"math"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// TestOneTimeCodeInputRuntime covers the core OneTimeCodeInput binding:
// single RoleTextField ARIA with name/value/focusability, native box layout,
// keyboard editing/completion/submit, reactive masked/invalid/disabled and
// dynamic length/groups.
func TestOneTimeCodeInputRuntime(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Text, Button, OneTimeCodeInput } from "@mygo-tsx/core";
export default function App() {
  const code = signal("482");
  const changed = signal("");
  const complete = signal("");
  const submitted = signal("");
  const masked = signal(false);
  const disabled = signal(false);
  const invalid = signal(false);
  const length = signal(6);
  const groups = signal<number[]>([]);
  return (
    <Column style={{ w: 420, h: 260, p: 24, gap: 10, align: "start" }}>
      <OneTimeCodeInput
        label="Verification code"
        value={code}
        length={length}
        groups={groups}
        masked={masked}
        disabled={disabled}
        invalid={invalid}
        style={{ gap: 8, radius: 12, fontSize: 18, fontWeight: 500, fontFeatures: "tnum" }}
        onChange={(e) => {
          const v = String(e.value ?? "");
          code.set(v);
          changed.set(v);
        }}
        onComplete={(e) => complete.set(String(e.value ?? ""))}
        onSubmit={(e) => submitted.set(String(e.value ?? ""))}
      />
      <Text>{() => "code: " + (code.get() || "(empty)")}</Text>
      <Text>{() => "changed: " + (changed.get() || "-")}</Text>
      <Text>{() => "complete: " + (complete.get() || "-")}</Text>
      <Text>{() => "submit: " + (submitted.get() || "-")}</Text>
      <Button label="mask-on" onClick={() => masked.set(true)}>mask-on</Button>
      <Button label="invalid-on" onClick={() => invalid.set(true)}>invalid-on</Button>
      <Button label="disable-on" onClick={() => disabled.set(true)}>disable-on</Button>
      <Button label="group-on" onClick={() => groups.set([3, 3])}>group-on</Button>
      <Button label="length-4" onClick={() => { groups.set([]); length.set(4); }}>length-4</Button>
    </Column>
  );
}
`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("code: 482") && tt.HasExactText("complete: -")
	}, "otp mount")
	info, ok := tt.AccessByRole(ui.RoleTextField, "Verification code")
	if !ok {
		t.Fatalf("missing single RoleTextField; access=%+v", tt.AccessAll())
	}
	if info.Value != "482" || info.Disabled || !info.Focusable {
		t.Fatalf("initial OTP ARIA = %+v", info)
	}
	if math.Abs(float64(info.Bounds.W-268)) > 1 || math.Abs(float64(info.Bounds.H-42)) > 1 {
		t.Fatalf("native OTP bounds = %v, want ~268x42", info.Bounds)
	}
	if _, ok := tt.AccessByRole(ui.RoleTextField, "Digit 1"); ok {
		t.Fatalf("unexpected Digit-slot ARIA: %+v", tt.AccessAll())
	}

	if err := tt.Focus("Verification code"); err != nil {
		t.Fatalf("focus OTP: %v", err)
	}
	tt.Type("1")
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("code: 4821") && tt.HasExactText("changed: 4821") }, "otp typed")
	if got, _ := tt.AccessByRole(ui.RoleTextField, "Verification code"); got.Value != "4821" {
		t.Fatalf("typed ARIA value = %q, want 4821", got.Value)
	}
	// Backspace removes the last box; Enter submits the current value.
	tt.Key(0, ui.KeyBackspace)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("code: 482") }, "otp backspace")
	tt.Key(0, ui.KeyEnter)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("submit: 482") }, "otp submit")
	// Typing to the last box fires OnComplete once with the full code.
	tt.Type("135")
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("code: 482135") && tt.HasExactText("complete: 482135")
	}, "otp complete")

	// Reactive groups widen the boxes (6*38 + 4*8 + one wider group gap = 284).
	if err := tt.Click("group-on"); err != nil {
		t.Fatalf("groups toggle: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		i, ok := tt.AccessByRole(ui.RoleTextField, "Verification code")
		return ok && math.Abs(float64(i.Bounds.W-284)) <= 1
	}, "otp groups width")
	// Clearing groups and setting length 4 resizes to 4*38 + 3*8 = 176.
	if err := tt.Click("length-4"); err != nil {
		t.Fatalf("length toggle: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		i, ok := tt.AccessByRole(ui.RoleTextField, "Verification code")
		return ok && math.Abs(float64(i.Bounds.W-176)) <= 1
	}, "otp length width")

	// Masked turns the single field into a password ARIA node.
	if err := tt.Click("mask-on"); err != nil {
		t.Fatalf("masked toggle: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		i, ok := tt.AccessByRole(ui.RoleTextField, "Verification code")
		return ok && i.Password && i.Value == ""
	}, "otp masked ARIA")

	// Invalid surfaces ARIA invalid; disabled blocks further edits.
	if err := tt.Click("invalid-on"); err != nil {
		t.Fatalf("invalid toggle: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		i, ok := tt.AccessByRole(ui.RoleTextField, "Verification code")
		return ok && i.Invalid
	}, "otp invalid ARIA")
	if err := tt.Click("disable-on"); err != nil {
		t.Fatalf("disabled toggle: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		i, ok := tt.AccessByRole(ui.RoleTextField, "Verification code")
		return ok && i.Disabled
	}, "otp disabled ARIA")
	before := tt.Texts()
	tt.Type("9")
	tt.Frame()
	after := tt.Texts()
	if len(before) != len(after) {
		t.Fatalf("disabled OTP text list changed: %q -> %q", before, after)
	}
}

// TestUIArcOTPFieldUsesNativeOneTimeCodeInput verifies the Headless/UIArc OTP
// path consumes the native single-editor node with the reference styling,
// error text and ARIA state instead of Digit-slot Inputs.
func TestUIArcOTPFieldUsesNativeOneTimeCodeInput(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Text, Button } from "@mygo-tsx/core";
import { ThemeProvider, createAppearance, UIArcOTPField } from "mygoui-tsx";
export default function App() {
  const app = createAppearance({ dark: false, accent: "Neutral" });
  const code = signal("482");
  const err = signal("");
  const masked = signal(false);
  return (
    <ThemeProvider appearance={app}>
      <Column style={{ w: 420, h: 220, p: 24, gap: 12, align: "start" }}>
        <UIArcOTPField
          label="Two-factor code"
          length={6}
          value={code}
          masked={masked}
          error={err}
        />
        <Text>{() => "code: " + (code.get() || "(empty)")}</Text>
        <Button label="show-error" onClick={() => err.set("Verification code expired.")}>show-error</Button>
        <Button label="mask" onClick={() => masked.set(true)}>mask</Button>
      </Column>
    </ThemeProvider>
  );
}
`
	ins, tt := loadMygouiTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool { return tt.HasExactText("code: 482") }, "uiarc otp mount")
	info, ok := tt.AccessByRole(ui.RoleTextField, "Two-factor code")
	if !ok {
		t.Fatalf("UIArc OTP missing native field; access=%+v", tt.AccessAll())
	}
	if info.Value != "482" || info.Disabled || !info.Focusable {
		t.Fatalf("UIArc OTP ARIA = %+v", info)
	}
	if math.Abs(float64(info.Bounds.W-268)) > 1 || math.Abs(float64(info.Bounds.H-42)) > 1 {
		t.Fatalf("UIArc OTP bounds = %v, want reference ~268x42", info.Bounds)
	}
	if _, ok := tt.AccessByRole(ui.RoleTextField, "Digit 1"); ok {
		t.Fatalf("UIArc OTP still exposes Digit-slot fields: %+v", tt.AccessAll())
	}
	if err := tt.Focus("Two-factor code"); err != nil {
		t.Fatalf("focus UIArc OTP: %v", err)
	}
	tt.Type("1")
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("code: 4821") }, "uiarc otp typed")

	if err := tt.Click("show-error"); err != nil {
		t.Fatalf("show error: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		i, ok := tt.AccessByRole(ui.RoleTextField, "Two-factor code")
		return ok && i.Invalid && tt.HasExactText("Verification code expired.")
	}, "uiarc otp error")
	if err := tt.Click("mask"); err != nil {
		t.Fatalf("mask toggle: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		i, ok := tt.AccessByRole(ui.RoleTextField, "Two-factor code")
		return ok && i.Password
	}, "uiarc otp masked")
}
