package mygotsx_test

import (
	"math"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// TestRadioGroupReferenceParityAndSelectMotion guards the mygoui v0.6.0
// reference parity fixes for UIArc/Headless RadioGroup: ARIA orientation stays
// unset (horizontal), rows stretch to the widest label like the reference
// column, Right selects and focuses the next radio, and selection colors keep
// the Snappy spring transition.
func TestRadioGroupReferenceParityAndSelectMotion(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	ins, tt := loadMygouiTSX(t, eng, `
import { Column, Text, signal } from "@mygo-tsx/core";
import { ThemeProvider, UIArcRadioGroup, createAppearance, themedTokens } from "mygoui-tsx";

export default function App() {
  const selected = signal("alpha");
  const app = createAppearance({ dark: false, accent: "Neutral" });
  const t = () => themedTokens(app);
  const items = [
    { value: "alpha", label: "Alpha" },
    { value: "beta", label: "Beta" },
  ];
  return (
    <ThemeProvider appearance={app}>
      <Column
        label="accept-root"
        style={() => ({
          w: 420, h: 160, minW: 0, minH: 0,
          p: 24, gap: 12, align: "start",
          bg: t().background,
        })}
      >
        <UIArcRadioGroup label="Accept radio group" items={items} value={selected} />
        <Text>{() => "radio: " + selected.get()}</Text>
      </Column>
    </ThemeProvider>
  );
}`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool { return tt.HasExactText("radio: alpha") }, "radiogroup initial")
	tt.Frame()
	tt.Advance(1200 * time.Millisecond)
	tt.Frame()

	access := func(role ui.AccessRole, name string) ui.AccessInfo {
		t.Helper()
		info, ok := tt.AccessByRole(role, name)
		if !ok {
			t.Fatalf("missing access role=%v name=%q; all=%+v", role, name, tt.AccessAll())
		}
		return info
	}
	group := access(ui.RoleRadioGroup, "Accept radio group")
	alpha := access(ui.RoleRadio, "Alpha")
	beta := access(ui.RoleRadio, "Beta")
	if group.Vertical {
		t.Fatalf("radio group ARIA orientation = vertical, want unset/horizontal: %+v", group)
	}
	if !alpha.Checked || beta.Checked || !alpha.Focusable || alpha.Disabled {
		t.Fatalf("radio default ARIA alpha=%+v beta=%+v", alpha, beta)
	}
	// Reference radio rows stretch to the widest label inside the column.
	if math.Abs(float64(alpha.Bounds.W-beta.Bounds.W)) > 0.01 || math.Abs(float64(group.Bounds.W-alpha.Bounds.W)) > 0.01 {
		t.Fatalf("radio row widths not stretched: group=%+v alpha=%+v beta=%+v", group.Bounds, alpha.Bounds, beta.Bounds)
	}
	if group.Bounds.H < 63 || group.Bounds.H > 65 {
		t.Fatalf("radio group height = %v, want 64 (two 28 rows + 8 gap)", group.Bounds.H)
	}

	// Keyboard: one Tab stop lands on the checked radio; Right selects and
	// focuses the next radio.
	if err := tt.Focus("Alpha"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyRight)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("radio: beta") }, "radio Right")
	beta = access(ui.RoleRadio, "Beta")
	alpha = access(ui.RoleRadio, "Alpha")
	if !beta.Checked || !beta.Focused || alpha.Checked {
		t.Fatalf("Right did not select/focus Beta: alpha=%+v beta=%+v", alpha, beta)
	}
	tt.Advance(1200 * time.Millisecond)
	tt.Frame()

	// Selection colors animate with the Snappy spring instead of snapping.
	// Select Alpha again through the keyboard first, then click Beta.
	tt.Key(0, ui.KeyRight)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("radio: alpha") }, "radio Right wraps")
	tt.Advance(1200 * time.Millisecond)
	tt.Frame()
	beta = access(ui.RoleRadio, "Beta")
	ringTop := ui.Point{X: beta.Bounds.X + 9, Y: beta.Bounds.Y + 5}
	before := tt.Image().RGBAAt(int(ringTop.X), int(ringTop.Y))

	tt.ClickAt(beta.Bounds.Center())
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("radio: beta") }, "radio click Beta")
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("radio selection snap: expected Snappy color/pose animation to be running")
	}
	mid := tt.Image().RGBAAt(int(ringTop.X), int(ringTop.Y))
	tt.Advance(1200 * time.Millisecond)
	tt.Frame()
	if tt.Animating() {
		t.Fatal("radio selection still animating at 1200ms")
	}
	end := tt.Image().RGBAAt(int(ringTop.X), int(ringTop.Y))
	if end.R >= before.R-50 {
		t.Fatalf("radio ring did not settle to the checked color: unselected=%v selected=%v", before, end)
	}
	if mid == end {
		t.Fatalf("radio selection color snapped immediately (mid=%v end=%v); expected spring tween", mid, end)
	}
	if after := access(ui.RoleRadio, "Beta"); !after.Checked {
		t.Fatalf("beta not checked after click: %+v", after)
	}
}
