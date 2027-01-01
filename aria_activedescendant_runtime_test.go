package mygotsx_test

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// TestActiveDescendantRuntime covers the core reactive aria-activedescendant
// prop and NodeHandle.setActiveDescendant action end to end: the container
// keeps real focus, options stay unfocusable, AT focus follows the highlighted
// option, reactive highlight updates apply, options mount/unmount update or
// clear the relation, and unmounting the active target restores container AT
// focus.
func TestActiveDescendantRuntime(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, createRef, Show, Column, Box, Text } from "@mygo-tsx/core";
export default function App() {
  const highlight = signal(0);
  const showBeta = signal(true);
  const showGamma = signal(true);
  const listRef = createRef();
  const refs: any = [createRef(), createRef(), createRef()];
  return (
    <Column style={{ w: 320, h: 260, p: 16, gap: 8, align: "start" }}>
      <Box
        ref={listRef}
        role="listbox"
        label="Fruits"
        focusable
        style={{ w: 240, h: 140, bg: "#ffffff" }}
        activeDescendant={() => {
          const i = highlight.get();
          if (i === 1 && !showBeta.get()) return null;
          if (i === 2 && !showGamma.get()) return null;
          return refs[i]?.current ?? null;
        }}
        onKeyDown={(e) => {
          if (e.key === "down") {
            e.preventDefault();
            highlight.set((highlight.get() + 1) % 3);
          } else if (e.key === "b") {
            showBeta.set(!showBeta.get());
          } else if (e.key === "g") {
            showGamma.set(!showGamma.get());
          } else if (e.key === "a") {
            listRef.current?.setActiveDescendant(refs[1]?.current ?? null);
          } else if (e.key === "c") {
            listRef.current?.setActiveDescendant(null);
          } else if (e.key === "e") {
            highlight.set(-1);
          }
        }}
      >
        <Box ref={refs[0]} role="option" label="Alpha" style={{ w: 220, h: 32, bg: "#eeeeee" }} />
        <Show when={() => showBeta.get()}>
          <Box ref={refs[1]} role="option" label="Beta" style={{ w: 220, h: 32, bg: "#eeeeee" }} />
        </Show>
        <Show when={() => showGamma.get()}>
          <Box ref={refs[2]} role="option" label="Gamma" style={{ w: 220, h: 32, bg: "#eeeeee" }} />
        </Show>
      </Box>
      <Text>{() => "highlight:" + highlight.get()}</Text>
    </Column>
  );
}
`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool { return tt.HasExactText("highlight:0") }, "active descendant mount")
	if err := tt.Focus("Fruits"); err != nil {
		t.Fatalf("focus listbox: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		a, ok := tt.AccessByRole(ui.RoleListItem, "Alpha")
		return ok && a.Focused
	}, "initial active descendant focused")

	if !tt.Focused("Fruits") {
		t.Fatal("container lost real keyboard focus")
	}
	alpha, ok := tt.AccessByRole(ui.RoleListItem, "Alpha")
	if !ok || !alpha.Focused || alpha.Focusable {
		t.Fatalf("Alpha option = %+v ok=%v (want Focused=true Focusable=false)", alpha, ok)
	}
	if beta, _ := tt.AccessByRole(ui.RoleListItem, "Beta"); beta.Focused || beta.Focusable {
		t.Fatalf("Beta option = %+v (want Focused=false Focusable=false)", beta)
	}
	list, ok := tt.AccessByRole(ui.RoleList, "Fruits")
	if !ok || !list.Focusable || list.Focused {
		t.Fatalf("listbox = %+v ok=%v (want Focusable=true Focused=false while option active)", list, ok)
	}

	// Reactive highlight change via keyboard moves AT focus while the container
	// keeps real focus.
	tt.Key(0, ui.KeyDown)
	waitCond(t, tt, ins, func() bool {
		b, ok := tt.AccessByRole(ui.RoleListItem, "Beta")
		return ok && b.Focused && tt.HasExactText("highlight:1")
	}, "highlight moved to Beta")
	if !tt.Focused("Fruits") {
		t.Fatal("highlight update moved real focus off listbox")
	}
	if alpha, _ := tt.AccessByRole(ui.RoleListItem, "Alpha"); alpha.Focused {
		t.Fatalf("Alpha still AT-focused: %+v", alpha)
	}
	beta, _ := tt.AccessByRole(ui.RoleListItem, "Beta")
	if !beta.Focused || beta.Focusable {
		t.Fatalf("Beta after highlight = %+v", beta)
	}

	// Unmounting the highlighted option clears the active descendant; the
	// listbox regains AT focus while keeping real focus.
	tt.Key(0, ui.KeyB)
	waitCond(t, tt, ins, func() bool {
		list, ok := tt.AccessByRole(ui.RoleList, "Fruits")
		return ok && list.Focused
	}, "unmount active target restores list focus")
	tt.Frame()
	if !tt.Focused("Fruits") {
		t.Fatal("unmounting active target moved real focus off listbox")
	}
	if _, ok := tt.AccessByRole(ui.RoleListItem, "Beta"); ok {
		t.Fatal("Beta still mounted")
	}

	// Remounting the target applies the reactive getter's new node handle.
	tt.Key(0, ui.KeyB)
	waitCond(t, tt, ins, func() bool {
		b, ok := tt.AccessByRole(ui.RoleListItem, "Beta")
		return ok && b.Focused
	}, "remounted Beta takes active descendant")
	if !tt.Focused("Fruits") {
		t.Fatal("remounting active target moved real focus off listbox")
	}

	// Move highlight to Gamma; unmounting it clears the active relation.
	tt.Key(0, ui.KeyDown)
	waitCond(t, tt, ins, func() bool {
		g, ok := tt.AccessByRole(ui.RoleListItem, "Gamma")
		return ok && g.Focused && tt.HasExactText("highlight:2")
	}, "highlight moved to Gamma")
	tt.Key(0, ui.KeyG)
	waitCond(t, tt, ins, func() bool {
		list, ok := tt.AccessByRole(ui.RoleList, "Fruits")
		return ok && list.Focused
	}, "unmount Gamma restores list focus")
	if !tt.Focused("Fruits") {
		t.Fatal("unmounting Gamma moved real focus off listbox")
	}

	// Imperative NodeHandle action: set Beta (mounted) and clear.
	tt.Key(0, ui.KeyA)
	waitCond(t, tt, ins, func() bool {
		b, ok := tt.AccessByRole(ui.RoleListItem, "Beta")
		return ok && b.Focused
	}, "imperative action sets Beta")
	if !tt.Focused("Fruits") {
		t.Fatal("imperative action moved real focus off listbox")
	}
	tt.Key(0, ui.KeyC)
	waitCond(t, tt, ins, func() bool {
		list, ok := tt.AccessByRole(ui.RoleList, "Fruits")
		return ok && list.Focused
	}, "imperative action clears")

	// Clearing the reactive prop keeps AT focus on the listbox.
	tt.Key(0, ui.KeyE)
	waitCond(t, tt, ins, func() bool {
		list, ok := tt.AccessByRole(ui.RoleList, "Fruits")
		return ok && list.Focused && tt.HasExactText("highlight:-1")
	}, "clear active descendant")
	if !tt.Focused("Fruits") {
		t.Fatal("clear moved real focus off listbox")
	}
}
