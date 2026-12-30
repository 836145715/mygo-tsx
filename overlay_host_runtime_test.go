package mygotsx_test

import (
	"math"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func TestOverlayRuntimeTriggerRefFocusAndMatchWidth(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, createRef, Column, Text, Button, ButtonBase, Overlay } from "@mygo-tsx/core";
export default function App() {
  const open = signal(false);
  const log = signal("idle");
  const overlayRef = createRef();
  return <Column style={{ p: 20, gap: 8, w: 360, h: 300, bg: "#ffffff" }}>
    <Button onClick={() => {
      const h: any = overlayRef.current;
      if (h) {
        log.set("ref:" + String(h.isOpen()) + ":" + typeof h.open + ":" + typeof h.close);
        h.toggle();
      }
    }}>ref-toggle</Button>
    <Button onClick={() => {
      const h: any = overlayRef.current;
      if (h) h.close();
    }}>ref-close</Button>
    <Text>{() => "state:" + (open.get() ? "open" : "closed") + ":" + log.get()}</Text>
    <Overlay
      ref={overlayRef}
      open={() => open.get()}
      onChange={(e: any) => { open.set(Boolean(e.value)); log.set("change:" + String(e.value)); }}
      trigger={<ButtonBase label="trigger" style={{ w: 140, h: 36, bg: "#eeeeee" }}><Text>trigger</Text></ButtonBase>}
      placement="bottom"
      align="start"
      offset={10}
      matchWidth
      autoFocus
      label="panel"
      style={{ h: 60, bg: "#ffdddd" }}
    >
      <Text>panel-body</Text>
      <Button label="inside">inside-btn</Button>
    </Overlay>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("state:closed:idle") && tt.HasExactText("trigger") }, "overlay mount")

	if err := tt.Click("trigger"); err != nil {
		t.Fatalf("click trigger: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("panel-body") && tt.HasExactText("state:open:change:true") }, "trigger open")
	if !tt.Focused("panel") {
		t.Fatalf("autoFocus did not focus panel; trigger focused=%v", tt.Focused("trigger"))
	}
	anchor, ok := tt.Find("trigger")
	if !ok {
		t.Fatalf("trigger bounds missing; texts=%q", tt.Texts())
	}
	panel, ok := tt.Find("panel")
	if !ok {
		t.Fatalf("panel bounds missing; texts=%q", tt.Texts())
	}
	if math.Abs(float64(panel.W-anchor.W)) > 0.5 {
		t.Fatalf("matchWidth panel W=%v, want trigger W=%v", panel.W, anchor.W)
	}
	if math.Abs(float64(panel.Y-(anchor.Y+anchor.H+10))) > 0.5 {
		t.Fatalf("offset panel Y=%v, want %v", panel.Y, anchor.Y+anchor.H+10)
	}
	// Escape dismisses and restores focus to the trigger.
	tt.Key(0, ui.KeyEscape)
	waitCond(t, tt, ins, func() bool { return !tt.HasExactText("panel-body") && tt.HasExactText("state:closed:change:false") }, "escape close")
	if !tt.Focused("trigger") {
		t.Fatal("focus did not return to trigger after Escape")
	}
	// Ref handle open/close/toggle/isOpen methods.
	clickAndWait(t, tt, ins, "ref-toggle", func() bool {
		return tt.HasExactText("panel-body") && tt.HasExactText("state:open:change:true")
	}, "ref toggle open")
	// The log was set to ref:false before toggle; verify via the ref-toggle path
	// reopening from closed produced the expected panel and state.
	if !tt.HasText("change:true") {
		t.Fatalf("ref toggle did not emit change; texts=%q", tt.Texts())
	}
	clickAndWait(t, tt, ins, "ref-close", func() bool {
		return !tt.HasExactText("panel-body") && tt.HasExactText("state:closed:change:false")
	}, "ref close")
	closeAndDone(t, ins, tt)
}

func TestOverlayRuntimeArbitraryAnchorRefPlacement(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, createRef, Column, Text, Button, ButtonBase, Overlay } from "@mygo-tsx/core";
export default function App() {
  const open = signal(false);
  const anchorRef = createRef();
  return <Column style={{ p: 20, gap: 8, w: 420, h: 320, bg: "#ffffff" }}>
    <ButtonBase ref={anchorRef} label="anchor" style={{ w: 120, h: 36, bg: "#eeeeee" }}><Text>anchor</Text></ButtonBase>
    <Button onClick={() => open.set(!open.get())}>open-anchor</Button>
    <Overlay
      anchor={anchorRef}
      open={() => open.get()}
      onChange={(e: any) => open.set(Boolean(e.value))}
      placement="right"
      align="center"
      offset={8}
      label="anchor-panel"
      style={{ w: 90, h: 50, bg: "#dddddd" }}
    >
      <Text>anchor-body</Text>
    </Overlay>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("anchor") && tt.HasExactText("open-anchor") }, "anchor mount")
	clickAndWait(t, tt, ins, "open-anchor", func() bool { return tt.HasExactText("anchor-body") }, "anchor panel open")
	anchor, _ := tt.Find("anchor")
	panel, ok := tt.Find("anchor-panel")
	if !ok {
		t.Fatalf("anchor panel missing; texts=%q", tt.Texts())
	}
	if math.Abs(float64(panel.X-(anchor.X+anchor.W+8))) > 0.5 {
		t.Fatalf("right placement panel X=%v, want %v (anchor=%+v panel=%+v)", panel.X, anchor.X+anchor.W+8, anchor, panel)
	}
	wantY := anchor.Y + anchor.H/2 - panel.H/2
	if math.Abs(float64(panel.Y-wantY)) > 1 {
		t.Fatalf("center align panel Y=%v, want ~%v", panel.Y, wantY)
	}
	// Dismiss by outside press.
	tt.ClickAt(ui.Point{X: 400, Y: 300})
	waitCond(t, tt, ins, func() bool { return !tt.HasExactText("anchor-body") }, "anchor outside dismiss")
	closeAndDone(t, ins, tt)
}

func TestOverlayRuntimeHoverPopupAlias(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { Column, Text, ButtonBase, Popup } from "@mygo-tsx/core";
export default function App() {
  return <Column style={{ p: 20, gap: 8, w: 360, h: 280, bg: "#ffffff" }}>
    <Popup
      trigger={<ButtonBase label="hover-trigger" style={{ w: 120, h: 36, bg: "#eeeeee" }}><Text>hover-trigger</Text></ButtonBase>}
      triggerMode="hover"
      hoverDelay={50}
      leaveDelay={80}
      safeHoverArea
      placement="bottom"
      label="hover-panel"
      style={{ w: 100, h: 40, bg: "#dddddd" }}
    >
      <Text>hover-body</Text>
    </Popup>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("hover-trigger") }, "hover mount")
	if err := tt.Hover("hover-trigger"); err != nil {
		t.Fatalf("hover trigger: %v", err)
	}
	tt.Advance(10 * time.Millisecond)
	if tt.HasExactText("hover-body") {
		t.Fatal("hover popup opened before hoverDelay")
	}
	tt.Advance(60 * time.Millisecond)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("hover-body") }, "hover popup open")
	tt.MoveTo(ui.Point{X: 350, Y: 260})
	tt.Advance(10 * time.Millisecond)
	if !tt.HasExactText("hover-body") {
		t.Fatal("hover popup closed before leaveDelay")
	}
	tt.Advance(120 * time.Millisecond)
	waitCond(t, tt, ins, func() bool { return !tt.HasExactText("hover-body") }, "hover popup close")
	closeAndDone(t, ins, tt)
}

func TestOverlayRuntimeNestedAndModal(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Text, Button, ButtonBase, Overlay } from "@mygo-tsx/core";
export default function App() {
  const modal = signal(false);
  const log = signal("none");
  return <Column style={{ p: 20, gap: 8, w: 420, h: 320, bg: "#ffffff" }}>
    <Button onClick={() => modal.set(true)}>open-modal</Button>
    <Text>{() => "modal:" + log.get()}</Text>
    <Overlay
      trigger={<ButtonBase label="parent-trigger" style={{ w: 120, h: 32, bg: "#eeeeee" }}><Text>parent-trigger</Text></ButtonBase>}
      label="parent-panel"
      style={{ w: 160, h: 80, bg: "#fafafa" }}
    >
      <Text>parent-body</Text>
      <Overlay
        trigger={<ButtonBase label="child-trigger" style={{ w: 100, h: 28, bg: "#dddddd" }}><Text>child-trigger</Text></ButtonBase>}
        placement="right"
        label="child-panel"
        style={{ w: 110, h: 44, bg: "#eeeeee" }}
      >
        <Text>child-body</Text>
      </Overlay>
    </Overlay>
    <Overlay
      open={() => modal.get()}
      onChange={(e: any) => { modal.set(Boolean(e.value)); log.set("change:" + String(e.value)); }}
      modal
      label="modal-panel"
      style={{ w: 200, p: 12, bg: "#ffffff" }}
    >
      <Text>modal-body</Text>
      <Button label="modal-btn">modal-btn</Button>
    </Overlay>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("modal:none") }, "nested mount")
	if err := tt.Click("parent-trigger"); err != nil {
		t.Fatal(err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("parent-body") }, "parent open")
	if err := tt.Click("child-trigger"); err != nil {
		t.Fatal(err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("child-body") }, "child open")
	tt.Key(0, ui.KeyEscape)
	waitCond(t, tt, ins, func() bool { return !tt.HasExactText("child-body") && tt.HasExactText("parent-body") }, "child escape")
	tt.Key(0, ui.KeyEscape)
	waitCond(t, tt, ins, func() bool { return !tt.HasExactText("parent-body") }, "parent escape")

	// Modal layer: backdrop, focus trap, Escape and restore focus.
	if err := tt.Focus("open-modal"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyEnter)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("modal-body") }, "modal open")
	if !tt.Focused("modal-panel") && !tt.Focused("modal-btn") {
		t.Fatalf("modal focus not inside panel; open-modal focused=%v", tt.Focused("open-modal"))
	}
	for i := 0; i < 3; i++ {
		tt.Key(0, ui.KeyTab)
		if tt.Focused("open-modal") {
			t.Fatal("modal focus escaped to view on Tab")
		}
	}
	tt.Key(0, ui.KeyEscape)
	waitCond(t, tt, ins, func() bool { return !tt.HasExactText("modal-body") && tt.HasExactText("modal:change:false") }, "modal escape")
	if !tt.Focused("open-modal") {
		t.Fatal("modal did not restore focus to opener")
	}
	closeAndDone(t, ins, tt)
}

func TestOverlayRuntimeMotionAndCloseOnScroll(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Text, Button, ButtonBase, ScrollView, Overlay } from "@mygo-tsx/core";
export default function App() {
  const open = signal(false);
  return <Column style={{ p: 20, gap: 8, w: 380, h: 300, bg: "#ffffff" }}>
    <ScrollView style={{ w: 300, h: 180, bg: "#f0f0f0" }}>
      <Column style={{ p: 12, gap: 12, h: 600, bg: "#f0f0f0" }}>
        <ButtonBase label="scroll-trigger" style={{ w: 140, h: 36, bg: "#dddddd" }}><Text>scroll-trigger</Text></ButtonBase>
        <Overlay
          open={() => open.get()}
          onChange={(e: any) => open.set(Boolean(e.value))}
          trigger={<ButtonBase label="motion-trigger" style={{ w: 140, h: 36, bg: "#cccccc" }}><Text>motion-trigger</Text></ButtonBase>}
          closeOnScroll
          placement="bottom"
          motion={{ duration: 80, exitDuration: 120, scale: 0.94, y: 6, opacity: 0 }}
          label="motion-panel"
          style={{ w: 140, h: 50, bg: "#ffdddd" }}
        >
          <Text>motion-body</Text>
        </Overlay>
        <Button onClick={() => open.set(true)}>open-motion</Button>
        <Text>scroll-tail</Text>
      </Column>
    </ScrollView>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("scroll-trigger") && tt.HasExactText("scroll-tail") }, "scroll mount")
	clickAndWait(t, tt, ins, "open-motion", func() bool { return tt.HasExactText("motion-body") }, "motion open")
	// Scrolling over the panel/trigger dismisses because closeOnScroll is set.
	rect, ok := tt.Find("motion-panel")
	if !ok {
		t.Fatalf("motion panel bounds missing; texts=%q", tt.Texts())
	}
	tt.Scroll(ui.Point{X: rect.X + rect.W/2, Y: rect.Y + rect.H/2}, 0, 40)
	waitCond(t, tt, ins, func() bool { return !tt.HasExactText("motion-body") }, "close on scroll")
	closeAndDone(t, ins, tt)
}
