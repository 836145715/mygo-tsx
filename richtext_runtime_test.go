package mygotsx_test

import (
	"image"
	"image/color"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func richColorStats(img *image.RGBA, r ui.Rect, match func(color.RGBA) bool) (count, bands, rowsMatched int) {
	x0, y0 := int(r.X), int(r.Y)
	x1, y1 := int(r.X+r.W+0.999), int(r.Y+r.H+0.999)
	if x0 < 0 {
		x0 = 0
	}
	if y0 < 0 {
		y0 = 0
	}
	if b := img.Bounds(); x1 > b.Max.X {
		x1 = b.Max.X
	}
	if b := img.Bounds(); y1 > b.Max.Y {
		y1 = b.Max.Y
	}
	rows := map[int]bool{}
	for y := y0; y < y1; y++ {
		for x := x0; x < x1; x++ {
			if match(img.RGBAAt(x, y)) {
				count++
				rows[y] = true
			}
		}
	}
	empty := 0
	inBand := false
	for y := y0; y < y1; y++ {
		if rows[y] {
			if !inBand {
				bands++
				inBand = true
			}
			empty = 0
		} else if inBand {
			empty++
			if empty > 2 {
				inBand = false
			}
		}
	}
	return count, bands, len(rows)
}

func TestRuntimeRichTextCapabilities(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Row, RichText, Button, Text } from "@mygo-tsx/core";
export default function App() {
  const phase = signal(0);
  const linkUrl = signal("none");
  const linkClicks = signal(0);
  const runClick = signal("none");
  const runs = () => phase.get() === 0 ? [
    { text: "BravoCharlieDeltaEchoFoxtrotGolfHotelIndia ", color: "#ff0000", fontWeight: "bold" },
    { text: "inlineCodeSpanLongEnoughToWrapAcrossLines ", code: true, background: "#0000ff", color: "#ffffff" },
    { text: "tail", italic: true, underline: true },
  ] : [
    { text: "UpdatedGreenTextThatAlsoWrapsAcrossLines ", color: "#00aa00" },
  ];
  return <Column style={{ p: 10, gap: 8, w: 300, bg: "#ffffff" }}>
    <RichText
      label="rich-wrap"
      runs={runs}
      style={{ w: 140, fontSize: 16, lineHeight: 1.5, wrap: true, bg: "#ffffff" }}
    />
    <RichText
      label="rich-link"
      style={{ w: "fit", fontSize: 14, bg: "#ffffff" }}
      onLink={(e) => { linkUrl.set(String(e.url)); linkClicks.update((n) => n + 1); }}
      runs={[
        { text: "Go " },
        { text: "the-docs-link", link: "https://example.com/docs" },
      ]}
    />
    <RichText
      label="rich-click"
      style={{ w: "fit", fontSize: 14, bg: "#ffffff" }}
      runs={[
        { text: "click-me", key: "cta", onClick: (e) => runClick.set(String(e.key) + ":" + e.index) },
      ]}
    />
    <RichText
      label="rich-select"
      style={{ w: "fit", fontSize: 14, bg: "#ffffff", selectable: true }}
      runs={[
        { text: "Select " },
        { text: "mixed", fontWeight: "bold" },
        { text: " text" },
      ]}
    />
    <RichText
      label="rich-clamp"
      style={{ w: 140, fontSize: 16, lineHeight: 1.5, maxLines: 2, bg: "#ffffff" }}
      runs={[
        { text: "ClampClampClampClampClampClampClampClampClampClampClampClamp" },
      ]}
    />
    <Row style={{ gap: 8 }}>
      <Button label="update-rich" onClick={() => phase.set(1)}>Update</Button>
      <Text label="rich-status">{() => "link:" + linkUrl.get() + ":n=" + linkClicks.get() + "|run:" + runClick.get()}</Text>
    </Row>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find("rich-wrap")
		_, ok2 := tt.Find("rich-link")
		_, ok3 := tt.Find("rich-click")
		_, ok4 := tt.Find("rich-select")
		_, ok5 := tt.Find("rich-clamp")
		return ok && ok2 && ok3 && ok4 && ok5 && tt.HasExactText("link:none:n=0|run:none")
	}, "richtext mount")

	// Accessible label names the paragraph.
	if _, ok := tt.AccessByRole(ui.RoleText, "rich-wrap"); !ok {
		t.Fatalf("RichText label missing from accessibility tree; access=%v", tt.AccessAll())
	}

	// Mixed-style wrapping: the long red run and the blue code span each wrap
	// onto multiple lines inside the narrow paragraph.
	wrapRect, ok := tt.Find("rich-wrap")
	if !ok {
		t.Fatal("rich-wrap missing")
	}
	if wrapRect.H < 48 {
		t.Fatalf("rich-wrap height = %.1f, want multi-line paragraph", wrapRect.H)
	}
	img := tt.Image()
	redCount, redBands, _ := richColorStats(img, wrapRect, func(c color.RGBA) bool {
		return c.R > 170 && c.G < 90 && c.B < 90
	})
	if redCount < 40 || redBands < 2 {
		t.Errorf("red wrapped run: count=%d bands=%d rect=%+v", redCount, redBands, wrapRect)
	}
	blueCount, _, blueRows := richColorStats(img, wrapRect, func(c color.RGBA) bool {
		return c.B > 170 && c.R < 90 && c.G < 90
	})
	// The code background wraps across at least two lines (line boxes can
	// touch, so check the vertical pixel row span rather than gaps).
	if blueCount < 40 || blueRows < 30 {
		t.Errorf("blue code background span: count=%d rows=%d rect=%+v", blueCount, blueRows, wrapRect)
	}
	// Block paragraph style maxLines clamps the long run to two lines.
	clampRect, ok := tt.Find("rich-clamp")
	if !ok {
		t.Fatal("rich-clamp missing")
	}
	if clampRect.H < 20 || clampRect.H > 70 {
		t.Errorf("rich-clamp height = %.1f, want ~2 lines (wrap height %.1f)", clampRect.H, wrapRect.H)
	}

	// Keyboard Tab focuses the first link; Enter activates it and dispatches
	// onLink with url/index.
	tt.Key(0, ui.KeyTab)
	tt.Key(0, ui.KeyEnter)
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("link:https://example.com/docs:n=1|run:none")
	}, "link keyboard activation")
	// Mouse click on the link run dispatches the same event.
	linkRect, ok := tt.Find("rich-link")
	if !ok {
		t.Fatal("rich-link missing")
	}
	tt.ClickAt(ui.Point{X: linkRect.X + linkRect.W/2, Y: linkRect.Y + linkRect.H/2})
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("link:https://example.com/docs:n=2|run:none")
	}, "link click dispatch")

	// Per-run onClick dispatches with the run key and index.
	clickRect, ok := tt.Find("rich-click")
	if !ok {
		t.Fatal("rich-click missing")
	}
	tt.ClickAt(ui.Point{X: clickRect.X + clickRect.W/2, Y: clickRect.Y + clickRect.H/2})
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("link:https://example.com/docs:n=2|run:cta:0")
	}, "run onClick dispatch")

	// Selectable paragraph selects all text and copies it in run order.
	selRect, ok := tt.Find("rich-select")
	if !ok {
		t.Fatal("rich-select missing")
	}
	tt.ClickAt(ui.Point{X: selRect.X + 4, Y: selRect.Y + selRect.H/2})
	tt.Command("selectAll")
	tt.Command("copy")
	if got := tt.Clipboard(); got != "Select mixed text" {
		t.Errorf("clipboard = %q, want %q", got, "Select mixed text")
	}

	// Reactive runs update recomposes and re-wraps natively.
	if err := tt.Click("update-rich"); err != nil {
		t.Fatalf("click update-rich: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		img := tt.Image()
		r, ok := tt.Find("rich-wrap")
		if !ok {
			return false
		}
		green, greenBands, _ := richColorStats(img, r, func(c color.RGBA) bool {
			return c.G > 120 && c.R < 80 && c.B < 80
		})
		red, _, _ := richColorStats(img, r, func(c color.RGBA) bool {
			return c.R > 170 && c.G < 90 && c.B < 90
		})
		blue, _, _ := richColorStats(img, r, func(c color.RGBA) bool {
			return c.B > 170 && c.R < 90 && c.G < 90
		})
		return green > 30 && greenBands >= 2 && red == 0 && blue == 0
	}, "reactive runs update")

	closeAndDone(t, ins, tt)
}
