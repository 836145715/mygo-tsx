package mygotsx_test

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// TestNativeChangeFrameSyncInputTiming guards the platform timing contract for
// native text edits: Tester.Type triggers the native OnChange during the
// TextInput event and the JS onChange state/filter update must commit in the
// same frame, including the controlled value writeback, derived text/Show
// nodes, ARIA value and t=0 animation state. Normal typing continues to append
// and backspace continues to update in its frame.
func TestNativeChangeFrameSyncInputTiming(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Box, Input, Show, Text } from "@mygo-tsx/core";
export default function App() {
  const value = signal("");
  const upper = () => value.get().toUpperCase();
  return (
    <Column style={{ w: 320, h: 280, p: 12, gap: 8, align: "start" }}>
      <Input
        label="Query"
        value={value}
        onChange={(e) => value.set(String(e.value ?? ""))}
        style={{ w: 200, h: 32 }}
      />
      <Box
        label="motion-bar"
        style={() => ({
          w: value.get().length > 0 ? 140 : 40,
          h: 10,
          bg: "#3366ff",
          animate: { duration: 400, easing: "linear", width: true },
        })}
      />
      <Text label="value-state">{() => "value:" + value.get()}</Text>
      <Text label="match-state">{() => "match:" + upper()}</Text>
      <Show when={() => value.get().length > 0}>
        <Box label="filter-popup" role="list" style={{ w: 180, h: 48, bg: "#ffffff" }}>
          <Text>{() => "popup:" + upper()}</Text>
        </Box>
      </Show>
    </Column>
  );
}
`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("value:") && tt.HasExactText("match:") && !tt.HasExactText("popup:")
	}, "input mount")
	if err := tt.Focus("Query"); err != nil {
		t.Fatalf("focus Query: %v", err)
	}
	before, ok := tt.Find("motion-bar")
	if !ok || before.W < 39 || before.W > 41 {
		t.Fatalf("initial motion-bar = %+v ok=%v, want width 40", before, ok)
	}

	// tt.Type sends TextInput and one Frame: onChange/derived text/Show/filter
	// and ARIA value must all be visible in that same frame (no waitCond).
	tt.Type("a")
	if !tt.HasExactText("value:a") || !tt.HasExactText("match:A") || !tt.HasExactText("popup:A") {
		t.Fatalf("Typed state did not commit in the Type frame; texts=%q", tt.Texts())
	}
	if info, ok := tt.AccessByRole(ui.RoleTextField, "Query"); !ok || info.Value != "a" {
		t.Fatalf("ARIA input value after Type = %+v ok=%v, want a", info, ok)
	}
	if _, ok := tt.AccessByRole(ui.RoleList, "filter-popup"); !ok {
		t.Fatalf("filter popup missing in Type frame; access=%+v", tt.AccessAll())
	}
	first, ok := tt.Find("motion-bar")
	if !ok || first.W < before.W-0.1 || first.W > before.W+0.1 {
		t.Fatalf("Type frame motion t=0 = %+v ok=%v, want width %.2f", first, ok, before.W)
	}
	if !tt.Animating() {
		t.Fatal("onChange motion did not start in the Type frame")
	}
	tt.Frame()
	next, ok := tt.Find("motion-bar")
	if !ok || next.W <= before.W || next.W >= 140 {
		t.Fatalf("next frame motion-bar = %+v ok=%v, want 40 < w < 140", next, ok)
	}

	// Normal typing keeps appending and the controlled value writeback stays
	// stable without losing or duplicating characters.
	tt.Type("b")
	if !tt.HasExactText("value:ab") || !tt.HasExactText("match:AB") || !tt.HasExactText("popup:AB") {
		t.Fatalf("second Type did not commit in frame; texts=%q", tt.Texts())
	}
	if info, ok := tt.AccessByRole(ui.RoleTextField, "Query"); !ok || info.Value != "ab" {
		t.Fatalf("ARIA input value after second Type = %+v ok=%v, want ab", info, ok)
	}
	tt.Frame()
	if info, _ := tt.AccessByRole(ui.RoleTextField, "Query"); info.Value != "ab" {
		t.Fatalf("controlled value drifted after settled frame: %+v", info)
	}

	// Backspace through a native key edit also updates in its Key frame.
	tt.Key(0, ui.KeyBackspace)
	if !tt.HasExactText("value:a") || !tt.HasExactText("match:A") {
		t.Fatalf("Backspace state did not commit in Key frame; texts=%q", tt.Texts())
	}
	if info, _ := tt.AccessByRole(ui.RoleTextField, "Query"); info.Value != "a" {
		t.Fatalf("ARIA input value after Backspace = %+v, want a", info)
	}
	tt.Key(0, ui.KeyBackspace)
	if !tt.HasExactText("value:") || !tt.HasExactText("match:") || tt.HasExactText("popup:") {
		t.Fatalf("clearing Backspace did not hide filter popup in frame; texts=%q", tt.Texts())
	}
	tt.Advance(600 * time.Millisecond)
	if tt.Animating() {
		t.Fatal("motion did not settle after 600ms")
	}
}

// TestNativeChangeFrameSyncTagInputOpenAtZero verifies the Wave 6C tag-input
// open-0ms path through the real UIArcTagInput: after Escape closes the
// suggestion popup, Tester.Type must filter and reopen the popup in the same
// frame while the input keeps focus and reports its native ARIA value.
func TestNativeChangeFrameSyncTagInputOpenAtZero(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Text } from "@mygo-tsx/core";
import { ThemeProvider, createAppearance, UIArcTagInput } from "mygoui-tsx";
export default function App() {
  const app = createAppearance({ dark: false, accent: "Neutral" });
  const tags = signal<string[]>([]);
  return (
    <ThemeProvider appearance={app}>
      <Column style={{ w: 360, h: 260, p: 16, gap: 10, align: "start" }}>
        <UIArcTagInput
          label="Labels"
          placeholder="Add tag and press Enter"
          value={tags}
          suggestions={["Design", "Platform", "Security", "Performance"]}
          style={{ w: 320 }}
        />
        <Text>{() => "tags:" + tags.get().join(",")}</Text>
      </Column>
    </ThemeProvider>
  );
}
`
	ins, tt := loadMygouiTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool { return tt.HasExactText("tags:") }, "tag-input mount")
	field, ok := tt.AccessByRole(ui.RoleTextField, "Labels")
	if !ok {
		t.Fatalf("tag-input field missing; access=%+v", tt.AccessAll())
	}
	inputFocused := func() bool {
		info, ok := tt.AccessByRole(ui.RoleTextField, "Labels")
		return ok && info.Focused
	}
	// The outer group also carries the object label "Labels", so focus the
	// input directly by its bounds.
	tt.ClickAt(field.Bounds.Center())
	if !inputFocused() {
		t.Fatalf("click did not focus tag-input; access=%+v", tt.AccessAll())
	}
	// Focus may open the suggestion overlay asynchronously; wait for it, then
	// close with Escape so the next Type starts from a closed popup.
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleListItem, "Design")
		return ok
	}, "tag-input suggestions open on focus")
	tt.Key(0, ui.KeyEscape)
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleListItem, "Design")
		return !ok
	}, "tag-input popup closed with Escape")
	if !inputFocused() {
		t.Fatal("Escape moved focus off tag-input")
	}

	// open-0ms: Type filters the suggestions and reopens the popup in the same
	// frame, with native ARIA reflecting the draft and focus staying on input.
	tt.Type("Des")
	if _, ok := tt.AccessByRole(ui.RoleListItem, "Design"); !ok {
		t.Fatalf("Design suggestion not open in Type frame; access=%+v", tt.AccessAll())
	}
	if _, ok := tt.AccessByRole(ui.RoleListItem, "Platform"); ok {
		t.Fatalf("unfiltered Platform suggestion still shown; access=%+v", tt.AccessAll())
	}
	info, ok := tt.AccessByRole(ui.RoleTextField, "Labels")
	if !ok || info.Value != "Des" {
		t.Fatalf("tag-input ARIA value = %+v ok=%v, want Des", info, ok)
	}
	if !inputFocused() {
		t.Fatal("typing moved focus off tag-input")
	}

	// Continue typing: a narrowed filter updates in that Type frame too.
	tt.Type("i")
	if _, ok := tt.AccessByRole(ui.RoleListItem, "Design"); !ok {
		t.Fatalf("Design suggestion disappeared after refined Type; access=%+v", tt.AccessAll())
	}
	if info, _ := tt.AccessByRole(ui.RoleTextField, "Labels"); info.Value != "Desi" {
		t.Fatalf("refined tag-input ARIA value = %+v, want Desi", info)
	}
	if !inputFocused() {
		t.Fatal("refined typing moved focus off tag-input")
	}
	// Backspace narrows back to "Des" and keeps the popup/filter in frame.
	tt.Key(0, ui.KeyBackspace)
	if info, _ := tt.AccessByRole(ui.RoleTextField, "Labels"); info.Value != "Des" {
		t.Fatalf("tag-input ARIA value after Backspace = %+v, want Des", info)
	}
	if _, ok := tt.AccessByRole(ui.RoleListItem, "Design"); !ok {
		t.Fatalf("Design suggestion missing after Backspace; access=%+v", tt.AccessAll())
	}
}
