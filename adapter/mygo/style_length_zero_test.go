package mygo

import (
	"math"
	"testing"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

// MyGo treats the zero Length (0) as "not set" and drops it when building an
// attribute. Numeric style lengths must therefore convert through s.Px/s.Offset
// so an explicit zero (JS minW: 0, w: 0, basis: 0, ...) reaches layout as the
// explicit zero Length (lengthZero) instead of disappearing.
func TestStyleZeroNumericLengthEncoding(t *testing.T) {
	sizing := []struct {
		name string
		spec map[string]any
		get  func(s.Resolved) s.Length
	}{
		{"w", map[string]any{"w": float64(0)}, func(r s.Resolved) s.Length { return r.Width() }},
		{"h", map[string]any{"h": float64(0)}, func(r s.Resolved) s.Length { return r.Height() }},
		{"minW", map[string]any{"minW": float64(0)}, func(r s.Resolved) s.Length { return r.MinWidth() }},
		{"minH", map[string]any{"minH": float64(0)}, func(r s.Resolved) s.Length { return r.MinHeight() }},
		{"maxW", map[string]any{"maxW": float64(0)}, func(r s.Resolved) s.Length { return r.MaxWidth() }},
		{"maxH", map[string]any{"maxH": float64(0)}, func(r s.Resolved) s.Length { return r.MaxHeight() }},
		{"basis", map[string]any{"basis": float64(0)}, func(r s.Resolved) s.Length { return r.Basis() }},
	}
	for _, tc := range sizing {
		t.Run(tc.name, func(t *testing.T) {
			attr, err := compileStyleSpec(tc.spec)
			if err != nil {
				t.Fatalf("compile %s: %v", tc.name, err)
			}
			got := tc.get(s.Resolve(attr))
			if got != s.Px(0) {
				t.Fatalf("%s resolves to Length(%v), want explicit zero Length(1) from s.Px(0)", tc.name, float32(got))
			}
			if v, ok := got.Resolve(0); !ok || v != 0 {
				t.Fatalf("%s Resolve(0) = (%v, %v), want (0, true)", tc.name, v, ok)
			}
		})
	}

	// Size shorthand (uniform, pair and object forms) must preserve zero too.
	sizeCases := []struct {
		name string
		spec map[string]any
	}{
		{"size", map[string]any{"size": float64(0)}},
		{"size pair", map[string]any{"size": []any{float64(0), float64(0)}}},
		{"size object", map[string]any{"size": map[string]any{"w": float64(0), "h": float64(0)}}},
	}
	for _, tc := range sizeCases {
		t.Run(tc.name, func(t *testing.T) {
			attr, err := compileStyleSpec(tc.spec)
			if err != nil {
				t.Fatalf("compile %s: %v", tc.name, err)
			}
			res := s.Resolve(attr)
			if res.Width() != s.Px(0) || res.Height() != s.Px(0) {
				t.Fatalf("%s resolves to (%v, %v), want explicit zero width/height", tc.name, float32(res.Width()), float32(res.Height()))
			}
		})
	}

	// Negative sizing numbers clamp to the explicit zero length, matching
	// MyGo's s.Width(-4) numeric conversion (s.Px).
	negAttr, err := compileStyleSpec(map[string]any{"w": float64(-4)})
	if err != nil {
		t.Fatalf("compile negative w: %v", err)
	}
	if got := s.Resolve(negAttr).Width(); got != s.Px(0) {
		t.Fatalf("w=-4 resolves to %v, want s.Px(0)", float32(got))
	}

	// Inset properties use the offset conversion: zero stays explicit and
	// negative values encode a real offset past the parent edge.
	insets := []struct {
		name  string
		key   string
		value float64
		get   func(s.Resolved) s.Length
		want  s.Length
	}{
		{"top 0", "top", 0, func(r s.Resolved) s.Length { return r.Top() }, s.Offset(0)},
		{"right 0", "right", 0, func(r s.Resolved) s.Length { return r.Right() }, s.Offset(0)},
		{"bottom 0", "bottom", 0, func(r s.Resolved) s.Length { return r.Bottom() }, s.Offset(0)},
		{"left 0", "left", 0, func(r s.Resolved) s.Length { return r.Left() }, s.Offset(0)},
		{"insetStart 0", "insetStart", 0, func(r s.Resolved) s.Length { return r.InsetStart() }, s.Offset(0)},
		{"insetEnd 0", "insetEnd", 0, func(r s.Resolved) s.Length { return r.InsetEnd() }, s.Offset(0)},
		{"left -4", "left", -4, func(r s.Resolved) s.Length { return r.Left() }, s.Offset(-4)},
		{"insetStart -6", "insetStart", -6, func(r s.Resolved) s.Length { return r.InsetStart() }, s.Offset(-6)},
	}
	for _, tc := range insets {
		t.Run(tc.name, func(t *testing.T) {
			attr, err := compileStyleSpec(map[string]any{tc.key: tc.value})
			if err != nil {
				t.Fatalf("compile %s: %v", tc.name, err)
			}
			got := tc.get(s.Resolve(attr))
			if got != tc.want {
				t.Fatalf("%s resolves to %v, want %v", tc.name, float32(got), float32(tc.want))
			}
			if tc.value == 0 {
				if v, ok := got.Resolve(0); !ok || v != 0 {
					t.Fatalf("%s Resolve(0) = (%v, %v), want (0, true)", tc.name, v, ok)
				}
			} else if v, ok := got.Resolve(0); !ok || v >= 0 {
				t.Fatalf("%s Resolve(0) = (%v, %v), want negative offset", tc.name, v, ok)
			}
		})
	}
}

// A flex row with minW: 0 on its growing group must be able to shrink search
// below its requested 200px so the fixed actions stay on the same line; when
// minW: 0 is dropped the group keeps 200px and wraps actions to the next row
// (matching the filter-toolbar regression).
func TestStyleZeroMinWidthEnablesFlexShrinkWithoutOverlap(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(320), "direction": "horizontal", "wrap": true, "minW": float64(0), "gap": float64(10)},
			2: {"direction": "horizontal", "wrap": true, "grow": float64(1), "minW": float64(0), "gap": float64(8)},
			3: {"w": float64(200), "minW": float64(150), "h": float64(36), "shrink": float64(1)},
			4: {"w": float64(120), "minW": float64(0), "h": float64(36), "shrink": float64(0)},
		}},
		createNodeOp(1, "Row", map[string]any{"style": float64(1)}),
		createNodeOp(2, "Row", map[string]any{"style": float64(2)}),
		createNodeOp(3, "Box", map[string]any{"style": float64(3)}),
		createNodeOp(4, "Box", map[string]any{"style": float64(4)}),
		insertChildOp(1, 2),
		insertChildOp(2, 3),
		insertChildOp(1, 4),
	)
	tt := ui.NewTester(func() { a.Render() }, 400, 200)
	tt.Frame()
	// First query requests bounds; the following frame snapshots them.
	if _, _, _, _, ok := a.BoundsNode(3); ok {
		t.Fatal("search bounds unexpectedly available before measurement frame")
	}
	a.BoundsNode(4)
	tt.Frame()
	sx, sy, sw, sh, ok := a.BoundsNode(3)
	if !ok {
		t.Fatal("search bounds unavailable after measurement frame")
	}
	ax, ay, aw, ah, ok := a.BoundsNode(4)
	if !ok {
		t.Fatal("actions bounds unavailable after measurement frame")
	}
	if math.Abs(sw-190) > 0.5 {
		t.Fatalf("search width = %v, want 190 (shrunk from 200 within minW 150)", sw)
	}
	if sh <= 0 || ah <= 0 || math.Abs(sh-36) > 0.5 || math.Abs(ah-36) > 0.5 {
		t.Fatalf("row heights = search %v actions %v, want 36", sh, ah)
	}
	if math.Abs(sy-ay) > 0.5 {
		t.Fatalf("actions wrapped to y=%v (search y=%v); minW: 0 should keep them on one row", ay, sy)
	}
	if ax+0.5 < sx+sw {
		t.Fatalf("actions overlap search: search=[%v,%v] actions=[%v,%v]", sx, sx+sw, ax, ax+aw)
	}
	if math.Abs(ax-(sx+sw+10)) > 0.5 {
		t.Fatalf("actions x = %v, want %v after search + gap 10", ax, sx+sw+10)
	}
}
