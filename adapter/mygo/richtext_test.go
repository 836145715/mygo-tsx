package mygo

import (
	"testing"

	s "github.com/egoist/mygo/style"
)

func TestParseRichRunsCompilesRunTokens(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	rec := newRecord(1, "RichText", 1)
	value := []any{
		map[string]any{"text": "Plain "},
		map[string]any{
			"text":       "bold-red",
			"fontWeight": "bold",
			"italic":     true,
			"underline":  true,
			"color":      "#ff0000",
			"key":        "b",
		},
		map[string]any{"text": "inline", "code": true},
		map[string]any{"text": "docs", "link": "https://example.com/docs", "clickable": true},
	}
	if err := a.applyProp(rec, "runs", value); err != nil {
		t.Fatalf("applyProp runs: %v", err)
	}
	runs := rec.richRuns().Peek()
	if len(runs) != 4 {
		t.Fatalf("got %d runs, want 4", len(runs))
	}
	if runs[0].HasStyle || runs[0].Text != "Plain " {
		t.Fatalf("plain run = %+v", runs[0])
	}
	if runs[1].Key != "b" || !runs[1].HasStyle {
		t.Fatalf("styled run = %+v", runs[1])
	}
	r := s.Resolve(runs[1].Attr)
	if r.FontWeight() != s.Bold || !r.Italic() || !r.Underline() {
		t.Errorf("bold/italic/underline not compiled: weight=%v italic=%v underline=%v",
			r.FontWeight(), r.Italic(), r.Underline())
	}
	if got := r.TextColor(); got != s.RGB(255, 0, 0) {
		t.Errorf("color = %v, want red", got)
	}
	if !runs[2].HasStyle {
		t.Fatalf("code run has no compiled style")
	}
	code := s.Resolve(runs[2].Attr)
	if code.Font() != "monospace" || code.Background().A == 0 {
		t.Errorf("code defaults missing: font=%q bg=%v", code.Font(), code.Background())
	}
	if !runs[3].Clickable || runs[3].Link != "https://example.com/docs" {
		t.Errorf("link run = %+v", runs[3])
	}

	// Invalid run style fails fast in DevMode with the runs prop context.
	bad := []any{map[string]any{"text": "x", "fontWeight": "ultra"}}
	if err := a.applyProp(rec, "runs", bad); err == nil {
		t.Fatal("invalid run fontWeight accepted in DevMode")
	}
	if got := len(rec.richRuns().Peek()); got != 4 {
		t.Errorf("invalid update changed runs: %d", got)
	}
	// runs is rejected on other component types.
	textRec := newRecord(2, "Text", 1)
	if err := a.applyProp(textRec, "runs", value); err == nil {
		t.Fatal("runs accepted on Text node")
	}
	// Reset clears the runs signal.
	if err := a.resetProp(rec, "runs"); err != nil {
		t.Fatalf("resetProp runs: %v", err)
	}
	if got := len(rec.richRuns().Peek()); got != 0 {
		t.Errorf("reset runs = %d, want 0", got)
	}
}
