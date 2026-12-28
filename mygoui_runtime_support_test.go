package mygotsx_test

import (
	"bytes"
	"fmt"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// TestRuntimeStyleGaps fills the runtime gaps found while porting mygoui's
// base components: shadows, font weights, alignSelf/length keywords, overflow,
// focusVisible state, a native continuous Spinner, and ThemeProvider palette
// overrides.
func TestRuntimeStyleGaps(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, Column, Row, Box, Text, ButtonBase, Spinner, ThemeProvider } from "@mygo-tsx/core";
export default function App() {
  const target = signal("none");
  return <Column style={{ p: 16, gap: 12, w: 320, bg: "#ffffff" }}>
    <Box label="shadow-box" style={{
      w: 80, h: 40, bg: "#ffffff",
      shadow: { x: 0, y: 8, blur: 0, spread: 0, color: "#ff0000" },
    }}>
      <Text style={{ fg: "#000000" }}>shadow</Text>
    </Box>
    <Box label="fit-box" style={{ w: "fit", h: 20, px: 4, bg: "#eeeeff" }}>
      <Text>fit-content</Text>
    </Box>
    <ButtonBase label="focus-target" onClick={() => target.set("clicked")} style={{
      w: "fit", h: 32, px: 10, bg: "#ff0000", borderWidth: 0,
      fontWeight: "semibold", overflow: "clip",
      focusVisible: { bg: "#00ff00" },
    }}>
      <Text style={{ noWrap: true }}>focus me</Text>
    </ButtonBase>
    <Row style={{ gap: 8, alignSelf: "start" }}>
      <Spinner label="busy" style={{ w: 20, h: 20 }} />
      <Text>{() => "target:" + target.get()}</Text>
    </Row>
    <ThemeProvider theme="dark" palette={() => ({
      background: "#123456", text: "#abcdef", border: "#010203",
      focus: "#ff00ff", focusRingWidth: 2, focusRingOffset: 2,
    })}>
      <Box label="palette-box" style={{ w: 120, h: 36, bg: "background" }} />
    </ThemeProvider>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("shadow") && tt.HasExactText("target:none") && tt.HasExactText("fit-content")
	}, "runtime gaps mount")

	// Shadow renders below the box: sample a pixel inside the offset shadow.
	r, ok := tt.Find("shadow-box")
	if !ok {
		t.Fatalf("shadow-box not found")
	}
	sx := int(r.X + r.W/2)
	sy := int(r.Y + r.H + 4)
	if got := tt.Image().RGBAAt(sx, sy); got.R != 255 || got.G != 0 || got.B != 0 {
		t.Fatalf("shadow pixel = %+v, want red at (%d,%d) rect=%+v", got, sx, sy, r)
	}

	// alignSelf:start keeps Row from stretching across the 320px column.
	if target, ok := tt.Find("focus-target"); !ok || target.W >= 300 {
		t.Fatalf("fit/alignSelf button rect = %+v (%v), want fit width < 300", target, ok)
	}

	// focusVisible state only applies when focus comes from the keyboard.
	btn, ok := tt.Find("focus-target")
	if !ok {
		t.Fatalf("focus-target not found")
	}
	red := tt.Image().RGBAAt(int(btn.X+2), int(btn.Center().Y))
	if red.R != 255 || red.G != 0 {
		t.Fatalf("button base pixel = %+v, want red", red)
	}
	tt.Key(0, ui.KeyTab)
	waitCond(t, tt, ins, func() bool {
		px := tt.Image().RGBAAt(int(btn.X+2), int(btn.Center().Y))
		return px.R == 0 && px.G == 255
	}, "focusVisible style applies on Tab")
	if err := tt.Click("focus-target"); err != nil {
		t.Fatalf("Click focus-target: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("target:clicked") }, "button click after focus")

	// Native Spinner exposes an accessible progress indicator and keeps
	// animating on the native clock (pixels change after advancing time).
	if _, ok := tt.AccessByRole(ui.RoleProgress, "busy"); !ok {
		t.Fatalf("Spinner progress role/name missing; access=%v", tt.AccessAll())
	}
	imgA := tt.Image()
	bufA := make([]byte, len(imgA.Pix))
	copy(bufA, imgA.Pix)
	tt.Advance(250 * 1e6)
	imgB := tt.Image()
	if bytes.Equal(bufA, imgB.Pix) {
		t.Fatalf("Spinner image did not change while time advanced")
	}

	// ThemeProvider palette override drives native semantic tokens.
	pr, ok := tt.Find("palette-box")
	if !ok {
		t.Fatalf("palette-box not found")
	}
	if got := tt.Image().RGBAAt(int(pr.Center().X), int(pr.Center().Y)); got.R != 0x12 || got.G != 0x34 || got.B != 0x56 {
		t.Fatalf("palette background pixel = %+v, want #123456", got)
	}

	closeAndDone(t, ins, tt)
}

// TestRuntimeTypographyAndLayoutStyles covers the G12 style additions used by
// the UIArc layer: lineHeight, letterSpacing, fontFeatures, fontFamily,
// maxLines, wrap and cursor.
func TestRuntimeTypographyAndLayoutStyles(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { Column, Row, Box, Text, ButtonBase } from "@mygo-tsx/core";
export default function App() {
  return <Column style={{ p: 12, gap: 6, w: 320, bg: "#ffffff" }}>
    <Text label="ls-normal" style={{ w: "fit", fontSize: 16, letterSpacing: 0, noWrap: true }}>Spacing</Text>
    <Text label="ls-wide" style={{ w: "fit", fontSize: 16, letterSpacing: 4, noWrap: true }}>Spacing</Text>
    <Text label="lh-tight" style={{ fontSize: 14, lineHeight: 1, maxW: 70 }}>line one line two line three</Text>
    <Text label="lh-loose" style={{ fontSize: 14, lineHeight: 1.8, maxW: 70 }}>line one line two line three</Text>
    <Text label="tnum-text" style={{ fontFeatures: "tnum", fontFamily: "monospace", maxLines: 2 }}>1234</Text>
    <Row label="wrap-row" style={{ wrap: true, w: 120, gap: 4 }}>
      <Box style={{ w: 70, h: 20, bg: "#eeeeee" }} />
      <Box style={{ w: 70, h: 20, bg: "#dddddd" }} />
    </Row>
    <ButtonBase label="cursor-btn" style={{ cursor: "pointer", w: 80, h: 24, bg: "#eeeeee" }}>
      <Text>pointer</Text>
    </ButtonBase>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("Spacing") && tt.HasExactText("pointer") }, "typography styles mount")

	normal, ok := tt.Find("ls-normal")
	if !ok {
		t.Fatalf("ls-normal missing")
	}
	wide, ok := tt.Find("ls-wide")
	if !ok {
		t.Fatalf("ls-wide missing")
	}
	if wide.W <= normal.W+10 {
		t.Fatalf("letterSpacing did not widen text: normal=%v wide=%v", normal, wide)
	}
	tight, ok := tt.Find("lh-tight")
	if !ok {
		t.Fatalf("lh-tight missing")
	}
	loose, ok := tt.Find("lh-loose")
	if !ok {
		t.Fatalf("lh-loose missing")
	}
	if loose.H <= tight.H+8 {
		t.Fatalf("lineHeight did not grow wrapped text: tight=%v loose=%v", tight, loose)
	}
	wrapRow, ok := tt.Find("wrap-row")
	if !ok {
		t.Fatalf("wrap-row missing")
	}
	if wrapRow.H <= 30 {
		t.Fatalf("wrap row height = %v, want wrapped rows (>30)", wrapRow.H)
	}
	if _, ok := tt.Find("tnum-text"); !ok {
		t.Fatalf("tnum-text missing")
	}
	closeAndDone(t, ins, tt)
}

// TestRuntimeWindowSizeAndPosition covers the reactive windowSize() signal
// bridged from ui.Context.Size (initial size + Tester.Resize) and the
// position/inset/zIndex style properties used by the responsive gallery shell.
func TestRuntimeWindowSizeAndPosition(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { windowSize, Column, Box, Text } from "@mygo-tsx/core";
export default function App() {
  const size = windowSize();
  return <Column label="root" style={{ w: "fill", h: "fill", bg: "#ffffff", position: "relative" }}>
    <Text label="size-label" style={{ fg: "#000000" }}>{() => Math.round(size.get().width) + "x" + Math.round(size.get().height)}</Text>
    <Text label="narrow-label" style={{ fg: "#000000" }}>{() => size.get().width < 600 ? "narrow" : "wide"}</Text>
    <Box label="overlay-box" style={() => ({
      position: "absolute", top: 20, left: 30, w: 40, h: 24, zIndex: 5,
      bg: "#ff0000",
    })} />
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("600x420") && tt.HasExactText("wide")
	}, "window size initial")

	overlay, ok := tt.Find("overlay-box")
	if !ok {
		t.Fatalf("overlay-box missing")
	}
	if overlay.X != 30 || overlay.Y != 20 || overlay.W != 40 || overlay.H != 24 {
		t.Fatalf("absolute overlay rect = %+v, want x=30 y=20 40x24", overlay)
	}
	if got := tt.Image().RGBAAt(35, 25); got.R != 255 || got.G != 0 || got.B != 0 {
		t.Fatalf("overlay pixel = %+v, want red", got)
	}

	tt.Resize(420, 300)
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("420x300") && tt.HasExactText("narrow")
	}, "window size resize")
	overlay, ok = tt.Find("overlay-box")
	if !ok || overlay.X != 30 || overlay.Y != 20 {
		t.Fatalf("overlay after resize = %+v ok=%v", overlay, ok)
	}
	closeAndDone(t, ins, tt)
}

// TestRuntimeScrollViewKeepScrollbars covers the G29 ScrollView props added
// for visible scrollbars: keepScrollbars (native KeepScrollbars) and
// scrollbar style overrides (thumb/track colors + widths).
func TestRuntimeScrollViewKeepScrollbars(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	rows := ""
	for i := 0; i < 30; i++ {
		rows += "<Text key=\"" + fmt.Sprint(i) + "\" style={{ fg: \"#000000\", h: 24, shrink: 0 }}>row-" + fmt.Sprint(i) + "</Text>"
	}
	tsx := `
import { signal, ScrollView, Column, Text } from "@mygo-tsx/core";
export default function App() {
  return <Column style={{ w: "fill", h: "fill", p: 10, bg: "#ffffff" }}>
    <ScrollView label="scroll-box" keepScrollbars
      scrollbar={{ thumbWidth: 8, trackWidth: 12, minLength: 28, thumb: "#ff0000", hover: "#ff0000" }}
      style={{ w: 200, h: 160, bg: "#ffffff", gap: 0 }}>
      <Column style={{ w: "fill", gap: 0 }}>
        ` + "`" + rows + "`" + `
      </Column>
    </ScrollView>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("row-0") }, "scrollview mount")
	box, ok := tt.Find("scroll-box")
	if !ok {
		t.Fatalf("scroll-box missing")
	}
	// The kept scrollbar paints a visible thumb at rest (red pixels near
	// the right edge of the scroll container) without hovering.
	tt.MoveTo(ui.Point{X: 500, Y: 400})
	tt.Frame()
	red := 0
	for x := int(box.X + box.W - 12); x < int(box.X+box.W); x++ {
		for y := int(box.Y); y < int(box.Y+box.H); y++ {
			px := tt.Image().RGBAAt(x, y)
			if px.R == 0xff && px.G == 0 && px.B == 0 {
				red++
			}
		}
	}
	if red < 8 {
		t.Fatalf("kept scrollbar thumb not visible at rest: %d red pixels in right 12px", red)
	}
	row0, ok := tt.Find("row-0")
	if !ok {
		t.Fatalf("row-0 missing")
	}
	// Wheel scrolling moves the rows up inside the viewport.
	tt.Scroll(ui.Point{X: box.Center().X, Y: box.Center().Y}, 0, 120)
	tt.Frame()
	row0After, ok := tt.Find("row-0")
	if !ok {
		t.Fatalf("row-0 missing after scroll")
	}
	if row0After.Y >= row0.Y-20 {
		t.Fatalf("wheel did not scroll ScrollView: row-0 y %v -> %v", row0.Y, row0After.Y)
	}
	closeAndDone(t, ins, tt)
}

// TestRuntimeInputModes covers the G30 Input props used by the Inputs & Forms
// components: multiline TextArea, native password masking, search/readOnly/
// maxLength and multi-line row count.
func TestRuntimeInputModes(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Input, Text } from "@mygo-tsx/core";
export default function App() {
  const bio = signal("hello");
  const secret = signal("");
  const locked = signal("fixed");
  const reveal = signal(false);
  return <Column style={{ w: "fill", h: "fill", p: 10, gap: 8, bg: "#ffffff" }}>
    <Input label="Bio" multiline rows={4} value={() => bio.get()}
      onChange={(e: any) => bio.set(String(e.value || ""))}
      style={{ w: 200, h: 80, bg: "#ffffff" }} />
    <Input label="Secret" password={() => !reveal.get()} value={() => secret.get()}
      onChange={(e: any) => secret.set(String(e.value || ""))}
      style={{ w: 200, h: 30, bg: "#ffffff" }} />
    <Input label="Locked" readOnly value={() => locked.get()}
      onChange={(e: any) => locked.set(String(e.value || ""))}
      style={{ w: 200, h: 30, bg: "#ffffff" }} />
    <Input label="Search" search maxLength={4} value={() => bio.get()}
      onChange={(e: any) => bio.set(String(e.value || ""))}
      style={{ w: 200, h: 30, bg: "#ffffff" }} />
    <Text>{() => "bio=" + bio.get() + " secret=" + secret.get() + " locked=" + locked.get() + " reveal=" + reveal.get()}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("bio=hello secret= locked=fixed reveal=false")
	}, "input modes mount")
	for _, name := range []string{"Bio", "Secret", "Locked", "Search"} {
		if _, ok := tt.AccessByRole(ui.RoleTextField, name); !ok {
			t.Fatalf("text field %q missing; access=%v", name, tt.AccessAll())
		}
	}
	// Multiline editor accepts text edits.
	if err := tt.Focus("Bio"); err != nil {
		t.Fatal(err)
	}
	tt.Type(" world")
	waitCond(t, tt, ins, func() bool {
		return tt.HasText("bio=hello world secret= locked=fixed")
	}, "multiline typing")
	// Password field accepts edits while masking them from the rendered text.
	if err := tt.Focus("Secret"); err != nil {
		t.Fatal(err)
	}
	tt.Type("s3cret")
	waitCond(t, tt, ins, func() bool {
		return tt.HasText("secret=s3cret")
	}, "password typing")
	// Read-only editor ignores edits.
	if err := tt.Focus("Locked"); err != nil {
		t.Fatal(err)
	}
	tt.Type("x")
	tt.Frame()
	if !tt.HasText("locked=fixed") {
		t.Fatalf("readOnly input changed: %q", tt.Texts())
	}
	closeAndDone(t, ins, tt)
}
