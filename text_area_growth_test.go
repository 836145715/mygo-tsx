package mygotsx_test

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func textFieldHeight(t *testing.T, tt *ui.Tester, name string) float32 {
	t.Helper()
	info, ok := tt.AccessByRole(ui.RoleTextField, name)
	if !ok {
		t.Fatalf("text field %q not found; access=%v", name, tt.AccessAll())
	}
	return info.Bounds.H
}

func TestTextAreaLineGrowthCapability(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, Column, Row, Button, Input, Text } from "@mygo-tsx/core";
export default function App() {
  const short = signal("one");
  const fixed = signal("one");
  const growMax = signal(6);
  const growVal = signal("1\n2\n3\n4\n5");
  const rows = (v: string) => v.split("\n").length;
  return <Column style={{ p: 4, gap: 2, bg: "#ffffff", w: "fill" }}>
    <Row style={{ gap: 4, wrap: true }}>
      <Button onClick={() => short.set("1\n2\n3\n4\n5")}>five</Button>
      <Button onClick={() => short.set("1\n2\n3\n4\n5\n6\n7\n8\n9\n10")}>ten</Button>
      <Button onClick={() => short.set("one")}>short</Button>
      <Button onClick={() => fixed.set("1\n2\n3\n4\n5")}>fixed-five</Button>
      <Button onClick={() => growMax.set(4)}>growth-4</Button>
      <Button onClick={() => growMax.set(6)}>growth-6</Button>
    </Row>
    <Input label="grow" multiline rows={3} maxRows={6}
      value={() => short.get()} onChange={(e: any) => short.set(String(e.value ?? ""))}
      style={{ w: 180, fontSize: 18, p: 8 }} />
    <Input label="fixed" multiline rows={2}
      value={() => fixed.get()} onChange={(e: any) => fixed.set(String(e.value ?? ""))}
      style={{ w: 180, fontSize: 18, p: 8 }} />
    <Input label="dynamic" multiline rows={2} maxRows={() => growMax.get()}
      value={() => growVal.get()}
      style={{ w: 180, fontSize: 18, p: 8 }} />
    <Text>{() => "grow-lines:" + rows(short.get())}</Text>
    <Text>{() => "fixed-lines:" + rows(fixed.get())}</Text>
    <Text>{() => "max-rows:" + growMax.get()}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	tt.Resize(600, 1000)
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleTextField, "grow")
		return ok && tt.HasExactText("grow-lines:1") && tt.HasExactText("max-rows:6")
	}, "text area growth mount")

	h3 := textFieldHeight(t, tt, "grow")
	hFixed2 := textFieldHeight(t, tt, "fixed")
	hDynamic5 := textFieldHeight(t, tt, "dynamic")

	// rows + maxRows: 5 paragraphs grow above the 3-line minimum.
	if err := tt.Click("five"); err != nil {
		t.Fatalf("Click five: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		if !tt.HasExactText("grow-lines:5") {
			return false
		}
		info, ok := tt.AccessByRole(ui.RoleTextField, "grow")
		return ok && info.Bounds.H > h3+4
	}, "text area grows to 5 lines")
	h5 := textFieldHeight(t, tt, "grow")
	lineHeight := (h5 - h3) / 2
	if lineHeight <= 0 {
		t.Fatalf("line height estimate = %v (h3=%v h5=%v)", lineHeight, h3, h5)
	}

	// 10 paragraphs are capped at maxRows=6: one more line than 5, not seven.
	if err := tt.Click("ten"); err != nil {
		t.Fatalf("Click ten: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		if !tt.HasExactText("grow-lines:10") {
			return false
		}
		info, ok := tt.AccessByRole(ui.RoleTextField, "grow")
		return ok && info.Bounds.H > h5+lineHeight*0.5
	}, "text area grows to maxRows cap")
	h6 := textFieldHeight(t, tt, "grow")
	if got := (h6 - h5) / lineHeight; got < 0.8 || got > 1.25 {
		t.Fatalf("height from 5 to maxRows=6 = %v lines (h5=%v h6=%v line=%v)", got, h5, h6, lineHeight)
	}
	if h6 >= h3+7*lineHeight {
		t.Fatalf("height %v exceeded maxRows=6 (base=%v line=%v)", h6, h3, lineHeight)
	}

	if err := tt.Click("short"); err != nil {
		t.Fatalf("Click short: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		if !tt.HasExactText("grow-lines:1") {
			return false
		}
		info, ok := tt.AccessByRole(ui.RoleTextField, "grow")
		return ok && diffAbs(info.Bounds.H-h3) < 1.5
	}, "text area shrinks back to min lines")

	// rows without maxRows keeps the legacy fixed line count.
	if err := tt.Click("fixed-five"); err != nil {
		t.Fatalf("Click fixed-five: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("fixed-lines:5") }, "fixed text updated")
	tt.Frame()
	if h := textFieldHeight(t, tt, "fixed"); diffAbs(h-hFixed2) > 1.5 {
		t.Fatalf("fixed rows=2 height changed with text: %v -> %v", hFixed2, h)
	}

	// Dynamic maxRows: 5 paragraphs with rows=2 maxRows=6 = 5 lines;
	// lowering maxRows to 4 clamps the height to 4 lines.
	if err := tt.Click("growth-4"); err != nil {
		t.Fatalf("Click growth-4: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		if !tt.HasExactText("max-rows:4") {
			return false
		}
		info, ok := tt.AccessByRole(ui.RoleTextField, "dynamic")
		return ok && info.Bounds.H < hDynamic5-1
	}, "dynamic maxRows lowers height")
	hDynamic4 := textFieldHeight(t, tt, "dynamic")
	if got := (hDynamic5 - hDynamic4) / lineHeight; got < 0.8 || got > 1.25 {
		t.Fatalf("dynamic maxRows 6->4 height delta = %v lines (h6=%v h4=%v line=%v)", got, hDynamic5, hDynamic4, lineHeight)
	}
	if err := tt.Click("growth-6"); err != nil {
		t.Fatalf("Click growth-6: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		if !tt.HasExactText("max-rows:6") {
			return false
		}
		info, ok := tt.AccessByRole(ui.RoleTextField, "dynamic")
		return ok && diffAbs(info.Bounds.H-hDynamic5) < 1.5
	}, "dynamic maxRows restores height")
}

func diffAbs(v float32) float32 {
	if v < 0 {
		return -v
	}
	return v
}
