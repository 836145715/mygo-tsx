package mygo

import (
	"math"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

func numericRegexMatchPrefix(t *testing.T, text, prefix, suffix string) float64 {
	t.Helper()
	if !strings.HasPrefix(text, prefix) || !strings.HasSuffix(text, suffix) {
		t.Fatalf("text %q lacks prefix %q / suffix %q", text, prefix, suffix)
	}
	body := strings.TrimSuffix(strings.TrimPrefix(text, prefix), suffix)
	val, _, ok := parseNumericText(body, numericFormatSpec{})
	if !ok {
		t.Fatalf("text %q is not numeric", text)
	}
	return val
}

func TestParseNumericFormatAndText(t *testing.T) {
	base := numericFormatSpec{}
	value, format, ok := parseNumericText("$49,585", base)
	if !ok || value != 49585 {
		t.Fatalf("parse $49,585 = (%v,%v), want (49585,true)", value, ok)
	}
	if format.prefix != "$" || format.suffix != "" || format.decimals != 0 || !format.grouping || format.groupSep != "," || format.decimalSep != "." {
		t.Fatalf("format for $49,585 = %+v", format)
	}
	if got := formatNumericValue(51206, format); got != "$51,206" {
		t.Fatalf("format $51206 = %q, want $51,206", got)
	}

	value, format, ok = parseNumericText("17.9 ms", base)
	if !ok || math.Abs(value-17.9) > 1e-9 {
		t.Fatalf("parse 17.9 ms = (%v,%v)", value, ok)
	}
	if format.prefix != "" || format.suffix != " ms" || format.decimals != 1 || format.grouping {
		t.Fatalf("format for 17.9 ms = %+v", format)
	}
	if got := formatNumericValue(16.7, format); got != "16.7 ms" {
		t.Fatalf("format 16.7 ms = %q", got)
	}

	value, format, ok = parseNumericText("-1,234.50", base)
	if !ok || value != -1234.5 || format.decimals != 2 || !format.grouping {
		t.Fatalf("parse -1,234.50 = (%v,%+v,%v)", value, format, ok)
	}
	if got := formatNumericValue(-0.0001, numericFormat{decimals: 0, grouping: true, groupSep: ",", decimalSep: "."}); got != "0" {
		t.Fatalf("tiny negative at 0 decimals = %q, want 0", got)
	}
	if got := formatNumericValue(1234.5, numericFormat{decimals: 2, grouping: true, groupSep: ",", decimalSep: "."}); got != "1,234.50" {
		t.Fatalf("grouped decimals = %q", got)
	}
	if got := formatNumericValue(math.NaN(), numericFormat{decimals: 0, grouping: true, groupSep: ",", decimalSep: "."}); got != "0" {
		t.Fatalf("NaN = %q, want 0", got)
	}

	// Explicit format can format raw numeric text while parsing the target.
	explicit := numericFormatSpec{
		hasDecimals: true, decimals: 0,
		hasPrefix: true, prefix: "$",
		hasGrouping: true, grouping: true,
	}
	value, format, ok = parseNumericText("49585", explicit)
	if !ok || value != 49585 || format.prefix != "$" || !format.grouping || format.decimals != 0 {
		t.Fatalf("parse explicit = (%v,%+v,%v)", value, format, ok)
	}
	if got := formatNumericValue(51206, format); got != "$51,206" {
		t.Fatalf("explicit format = %q", got)
	}

	// Locale grouping uses MyGo's CLDR formatter and separators.
	value, format, ok = parseNumericText("1.234,50 €", numericFormatSpec{locale: "de-DE"})
	if !ok || math.Abs(value-1234.5) > 1e-9 || format.decimals != 2 || format.suffix != " €" {
		t.Fatalf("parse de locale = (%v,%+v,%v)", value, format, ok)
	}
	if got := formatNumericValue(1234.5, format); got != "1.234,50 €" {
		t.Fatalf("format de locale = %q, want 1.234,50 €", got)
	}
	// Locale also parses raw numeric text with ASCII decimal points.
	value, format, ok = parseNumericText("1234.5", numericFormatSpec{locale: "de-DE", hasDecimals: true, decimals: 2})
	if !ok || math.Abs(value-1234.5) > 1e-9 {
		t.Fatalf("parse raw de locale = (%v,%+v,%v)", value, format, ok)
	}
	if got := formatNumericValue(value, format); got != "1.234,50" {
		t.Fatalf("format raw de locale = %q, want 1.234,50", got)
	}

	// Non-numeric and malformed targets fail without panicking.
	for _, raw := range []string{"", "N/A", "loading...", "12.3.4"} {
		if _, _, ok := parseNumericText(raw, base); ok {
			t.Fatalf("parseNumericText(%q) unexpectedly succeeded", raw)
		}
	}

	// Invalid format specs are rejected with contextual errors.
	for _, raw := range []any{
		"not-an-object",
		map[string]any{"bogus": true},
		map[string]any{"decimals": -1},
		map[string]any{"decimals": 1.5},
		map[string]any{"decimals": 21},
		map[string]any{"prefix": 1},
		map[string]any{"suffix": true},
		map[string]any{"grouping": "yes"},
		map[string]any{"groupSeparator": ""},
		map[string]any{"decimalSeparator": ""},
		map[string]any{"locale": 1},
		map[string]any{"groupSeparator": ".", "decimalSeparator": "."},
	} {
		if _, err := parseContentTransition(map[string]any{"numeric": true, "format": raw}); err == nil {
			t.Fatalf("invalid format %#v accepted", raw)
		}
	}
}

func newNumericTextFixture(t *testing.T, props map[string]any) (*Adapter, *ui.Tester) {
	t.Helper()
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		createNodeOp(1, "Column", map[string]any{}),
		createNodeOp(2, "Text", props),
		insertChildOp(1, 2),
	)
	tt := ui.NewTester(func() { a.Render() }, 340, 120)
	tt.Frame()
	return a, tt
}

func TestAdapterAnimatedNumericTextInterpolatesAndSettles(t *testing.T) {
	a, tt := newNumericTextFixture(t, map[string]any{
		"text":              "$49,585",
		"contentTransition": map[string]any{"numeric": true},
	})
	defer tt.Close()
	if !tt.HasExactText("$49,585") {
		t.Fatalf("initial texts = %q", tt.Texts())
	}
	if tt.Animating() {
		t.Fatal("at rest initially")
	}

	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "text", Value: "$51,420"})
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("numeric transition did not start")
	}
	startTexts := tt.Texts()
	startVal := numericRegexMatchPrefix(t, startTexts[0], "$", "")
	if startVal < 49585 || startVal >= 51420 {
		t.Fatalf("transition did not start between endpoints, %q", startTexts[0])
	}

	tt.Advance(100 * time.Millisecond)
	midTexts := tt.Texts()
	if len(midTexts) != 1 {
		t.Fatalf("mid texts = %q", midTexts)
	}
	mid := numericRegexMatchPrefix(t, midTexts[0], "$", "")
	if !(mid > startVal && mid < 51420) {
		t.Fatalf("mid value %v (%q) not progressing between endpoints", mid, midTexts[0])
	}

	tt.Advance(time.Second)
	if tt.Animating() {
		t.Fatal("numeric transition did not settle")
	}
	if !tt.HasExactText("$51,420") {
		t.Fatalf("settled texts = %q, want $51,420", tt.Texts())
	}

	// Changing to a smaller value interpolates downward and retargets mid-flight.
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "text", Value: "17.0 ms"})
	tt.Frame()
	downStart := numericRegexMatchPrefix(t, tt.Texts()[0], "", " ms")
	if downStart > 51420 || downStart <= 17.0 {
		t.Fatalf("down transition did not start from previous value, texts=%q", tt.Texts())
	}
	tt.Advance(80 * time.Millisecond)
	beforeRetarget := tt.Texts()[0]
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "text", Value: "17.9 ms"})
	tt.Frame()
	afterRetarget := tt.Texts()[0]
	if afterRetarget != beforeRetarget && afterRetarget == "17.9 ms" {
		t.Fatalf("retarget jumped to final target: %q -> %q", beforeRetarget, afterRetarget)
	}
	beforeVal := numericRegexMatchPrefix(t, beforeRetarget, "", " ms")
	afterVal := numericRegexMatchPrefix(t, afterRetarget, "", " ms")
	if afterVal < 17.0 || afterVal > beforeVal || afterVal == 17.9 {
		t.Fatalf("retarget discontinuity: %v -> %v", beforeVal, afterVal)
	}
	tt.Advance(time.Second)
	if !tt.HasExactText("17.9 ms") || tt.Animating() {
		t.Fatalf("retarget settle texts = %q animating=%v", tt.Texts(), tt.Animating())
	}
}

func TestAdapterAnimatedNumericTextReduceMotionAndCleanup(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		createNodeOp(1, "Column", map[string]any{}),
		createNodeOp(2, "Text", map[string]any{
			"text":              "17.9 ms",
			"contentTransition": map[string]any{"numeric": true},
		}),
		insertChildOp(1, 2),
	)
	tt := ui.NewTesterWith(func() { a.Render() }, 340, 120, ui.TesterOptions{ReduceMotion: true})
	defer tt.Close()
	tt.Frame()
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "text", Value: "16.7 ms"})
	tt.Frame()
	if !tt.HasExactText("16.7 ms") {
		t.Fatalf("reduce motion did not snap, texts=%q", tt.Texts())
	}
	if tt.Animating() {
		t.Fatal("reduce motion should not animate")
	}

	// Non-numeric text snaps and stops an in-flight animation.
	tt.SetReduceMotion(false)
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "text", Value: "20.0 ms"})
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("animation did not start before non-numeric fallback")
	}
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "text", Value: "N/A"})
	tt.Frame()
	if !tt.HasExactText("N/A") || tt.Animating() {
		t.Fatalf("non-numeric fallback texts=%q animating=%v", tt.Texts(), tt.Animating())
	}

	// A numeric target after non-numeric text snaps, and the next target starts
	// a fresh animation. Removing the node during it stops the frame loop.
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "text", Value: "25.0 ms"})
	tt.Frame()
	if !tt.HasExactText("25.0 ms") {
		t.Fatalf("numeric recovery texts=%q", tt.Texts())
	}
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "text", Value: "30.0 ms"})
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("animation did not start before unmount")
	}
	applyOps(t, a, protocol.Op{Op: protocol.OpRemoveChild, Parent: 1, Child: 2})
	tt.Frame()
	if tt.Animating() {
		t.Fatal("unmounted numeric text kept animating")
	}
	if len(tt.Texts()) != 0 {
		t.Fatalf("removed text still present: %q", tt.Texts())
	}
}

func TestAdapterAnimatedNumericTextFormatExplicitAndLocale(t *testing.T) {
	a, tt := newNumericTextFixture(t, map[string]any{
		"text": "49585",
		"contentTransition": map[string]any{
			"numeric": true,
			"format": map[string]any{
				"decimals": 0,
				"prefix":   "$",
				"grouping": true,
			},
		},
	})
	defer tt.Close()
	if !tt.HasExactText("$49,585") {
		t.Fatalf("explicit initial format texts = %q", tt.Texts())
	}
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "text", Value: "51420"})
	tt.Advance(100 * time.Millisecond)
	text := tt.Texts()[0]
	val := numericRegexMatchPrefix(t, text, "$", "")
	if !(val > 49585 && val < 51420) {
		t.Fatalf("explicit format mid %v (%q)", val, text)
	}
	tt.Advance(time.Second)
	if !tt.HasExactText("$51,420") || tt.Animating() {
		t.Fatalf("explicit format settle texts=%q animating=%v", tt.Texts(), tt.Animating())
	}

	// Locale formatting of raw numeric text.
	a2, tt2 := newNumericTextFixture(t, map[string]any{
		"text": "1234.5",
		"contentTransition": map[string]any{
			"numeric": true,
			"format":  map[string]any{"locale": "de-DE", "decimals": 2, "suffix": " €"},
		},
	})
	defer tt2.Close()
	if !tt2.HasExactText("1.234,50 €") {
		t.Fatalf("locale initial texts = %q", tt2.Texts())
	}
	applyOps(t, a2, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "text", Value: "2234.5"})
	tt2.Advance(100 * time.Millisecond)
	if txt := tt2.Texts()[0]; txt == "1.234,50 €" || txt == "2.234,50 €" {
		t.Fatalf("locale transition did not interpolate: %q", txt)
	}
	tt2.Advance(time.Second)
	if !tt2.HasExactText("2.234,50 €") || tt2.Animating() {
		t.Fatalf("locale settle texts=%q animating=%v", tt2.Texts(), tt2.Animating())
	}

	// Dynamic contentTransition updates rebuild the numeric binding cleanly and
	// disabling numeric restores the raw text prop.
	a3, tt3 := newNumericTextFixture(t, map[string]any{
		"text": "$49,585",
		"contentTransition": map[string]any{
			"numeric": true,
			"format":  map[string]any{"decimals": 0, "prefix": "$", "grouping": true},
		},
	})
	defer tt3.Close()
	applyOps(t, a3, protocol.Op{
		Op: protocol.OpSetProp, ID: 2, Key: "contentTransition",
		Value: map[string]any{
			"numeric": true,
			"format":  map[string]any{"decimals": 0, "prefix": "€", "grouping": true},
		},
	})
	tt3.Frame()
	tt3.Frame()
	if !tt3.HasExactText("€49,585") {
		t.Fatalf("dynamic format update texts=%q", tt3.Texts())
	}
	applyOps(t, a3, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "contentTransition", Value: false})
	tt3.Frame()
	tt3.Frame()
	if !tt3.HasExactText("$49,585") || tt3.Animating() {
		t.Fatalf("disabled numeric texts=%q animating=%v", tt3.Texts(), tt3.Animating())
	}
}
