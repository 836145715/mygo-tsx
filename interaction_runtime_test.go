package mygotsx_test

import (
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// TestG25ConsumableKeyDown verifies onKeyDown can consume keys by returning
// true or by calling event.preventDefault(), while preserving the payload and
// native behavior when not consumed.
func TestG25ConsumableKeyDown(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Text, Button, CheckboxBase } from "@mygo-tsx/core";
export default function App() {
  const allow = signal(false);
  const checkedA = signal(false);
  const checkedB = signal(false);
  const keys = signal("");
  return <Column style={{ p: 12, gap: 8, w: 320, bg: "#ffffff" }}>
    <CheckboxBase label="check-return" checked={() => checkedA.get()}
      onChange={(e: any) => checkedA.set(Boolean(e.value))}
      onKeyDown={(e: any) => {
        keys.set(String(e.key) + ":" + String(e.mods.length) + ":" + String(e.repeat));
        if (e.key === "space") return !allow.get();
        return false;
      }}
      style={{ w: "fit", h: 28, px: 6, bg: "#ffffff" }}>
      <Text>check-return-label</Text>
    </CheckboxBase>
    <CheckboxBase label="check-prevent" checked={() => checkedB.get()}
      onChange={(e: any) => checkedB.set(Boolean(e.value))}
      onKeyDown={(e: any) => {
        keys.set("prevent:" + String(e.key));
        if (e.key === "space") e.preventDefault();
      }}
      style={{ w: "fit", h: 28, px: 6, bg: "#ffffff" }}>
      <Text>check-prevent-label</Text>
    </CheckboxBase>
    <Button onClick={() => allow.set(true)}>allow-key</Button>
    <Text>{() => "a=" + checkedA.get() + ":b=" + checkedB.get() + ":keys=" + keys.get()}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasText("a=false:b=false:keys=") }, "consume mount")

	// Returning true consumes Space so the native checkbox does not toggle.
	if err := tt.Focus("check-return"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeySpace)
	waitCond(t, tt, ins, func() bool { return tt.HasText("a=false:b=false:keys=space:0:false") }, "return-true consume payload")

	// event.preventDefault() consumes Space on the second checkbox.
	if err := tt.Focus("check-prevent"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeySpace)
	waitCond(t, tt, ins, func() bool { return tt.HasText("a=false:b=false:keys=prevent:space") }, "preventDefault consume")

	// With allow=true the handler returns false and native Space toggles again.
	clickAndWait(t, tt, ins, "allow-key", func() bool { return tt.HasText("keys=prevent:space") }, "allow button click")
	if err := tt.Focus("check-return"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeySpace)
	waitCond(t, tt, ins, func() bool { return tt.HasText("a=true:b=false") }, "native toggle when not consumed")

	closeAndDone(t, ins, tt)
}

// TestG25PointerEnterLeaveMove verifies the hover and move pointer events with
// payloads shaped like onPointer.
func TestG25PointerEnterLeaveMove(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Box, Text } from "@mygo-tsx/core";
export default function App() {
  const enter = signal(0);
  const leave = signal(0);
  const move = signal("");
  const ptr = signal("");
  return <Column style={{ p: 20, gap: 8, w: 320, h: 240, bg: "#ffffff" }}>
    <Box label="hover-box"
      onPointerEnter={(e: any) => enter.set(enter.get() + 1)}
      onPointerLeave={(e: any) => leave.set(leave.get() + 1)}
      onPointerMove={(e: any) => move.set(String(e.kind) + ":" + String(e.x) + ":" + String(e.y))}
      onPointer={(e: any) => ptr.set(String(e.kind))}
      style={{ w: 120, h: 80, bg: "#eeeeee" }}>
      <Text>hover-box-text</Text>
    </Box>
    <Text>{() => "enter=" + enter.get() + ":leave=" + leave.get() + ":move=" + move.get() + ":ptr=" + ptr.get()}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find("hover-box")
		return ok && tt.HasText("enter=0:leave=0")
	}, "pointer mount")

	r, _ := tt.Find("hover-box")
	tt.MoveTo(ui.Point{X: r.Center().X, Y: r.Center().Y})
	waitCond(t, tt, ins, func() bool {
		return tt.HasText("enter=1:leave=0:move=move:") && tt.HasText(":ptr=")
	}, "pointer enter and move")

	// Move away from the box and column to trigger leave.
	tt.MoveTo(ui.Point{X: 560, Y: 400})
	waitCond(t, tt, ins, func() bool { return tt.HasText("enter=1:leave=1") }, "pointer leave")

	closeAndDone(t, ins, tt)
}

// TestG25RefFocusAndSetChanged verifies createRef + NodeHandle.focus() and
// NodeHandle.setChanged() from JS event handlers.
func TestG25RefFocusAndSetChanged(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, createRef, Column, Text, Button, Input } from "@mygo-tsx/core";
export default function App() {
  const inputRef = createRef();
  const value = signal("");
  const changes = signal(0);
  const focusLog = signal("");
  return <Column style={{ p: 12, gap: 8, w: 360, bg: "#ffffff" }}>
    <Input ref={inputRef} label="name-field" value={() => value.get()} placeholder="name"
      onChange={(e: any) => { value.set(String(e.value)); changes.update((n: number) => n + 1); }}
      onFocusChange={(e: any) => focusLog.set(String(e.value))}
      style={{ w: 200, h: 28, bg: "#ffffff" }} />
    <Button onClick={() => inputRef.current?.focus({ preventScroll: true })}>focus-input</Button>
    <Button onClick={() => inputRef.current?.setChanged()}>notify-change</Button>
    <Text>{() => "value=" + value.get() + ":changes=" + changes.get() + ":focus=" + focusLog.get()}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasText("value=:changes=0:focus=") }, "ref mount")

	if err := tt.Click("focus-input"); err != nil {
		t.Fatal(err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.Focused("name-field") && strings.Contains(strings.Join(tt.Texts(), "|"), "focus=true")
	}, "imperative focus")

	// Typing after imperative focus reaches the JS controlled value.
	tt.Type("hello")
	waitCond(t, tt, ins, func() bool { return tt.HasText("value=hello:changes=1") }, "type into focused input")

	// setChanged runs the element's native change handler again.
	if err := tt.Click("notify-change"); err != nil {
		t.Fatal(err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasText("changes=2") }, "setChanged dispatch")

	closeAndDone(t, ins, tt)
}
