package sourcemap_test

import (
	"testing"

	"mygotsx/sourcemap"
)

func TestParseLookupAndOffsets(t *testing.T) {
	mapJSON := `{"version":3,"sources":["src/ui.tsx"],"sourcesContent":["original"],"mappings":"AAAA;AACA"}`
	decoded, err := sourcemap.Parse([]byte(mapJSON))
	if err != nil {
		t.Fatalf("Parse: %v", err)
	}
	loc, ok := decoded.Lookup(1, 1)
	if !ok || loc.File != "src/ui.tsx" || loc.Line != 1 || loc.Column != 1 {
		t.Fatalf("Lookup(1,1) = %+v ok=%v", loc, ok)
	}
	loc, ok = decoded.Lookup(2, 5)
	if !ok || loc.Line != 2 || loc.Column != 1 {
		t.Fatalf("Lookup(2,5) = %+v ok=%v (want line 2 col 1)", loc, ok)
	}
	if _, ok := decoded.Lookup(3, 1); ok {
		t.Fatal("Lookup on unmapped line succeeded")
	}
	if _, err := sourcemap.Parse([]byte(`{"version":3,"mappings":"@@@"}`)); err == nil {
		t.Fatal("invalid VLQ accepted")
	}

	reg := sourcemap.NewRegistry()
	if err := reg.RegisterModule("hot-update-1.js", "src/ui.tsx", "src/ui.tsx", 10, mapJSON); err != nil {
		t.Fatalf("RegisterModule: %v", err)
	}
	// Generated script line 11 -> module code line 2 -> TSX line 2.
	loc, ok = reg.MapFrame("hot-update-1.js", 11, 2)
	if !ok || loc.File != "src/ui.tsx" || loc.Line != 2 || loc.Column != 1 {
		t.Fatalf("MapFrame = %+v ok=%v", loc, ok)
	}
	stack := "Error: boom\n    at App (hot-update-1.js:11:2)\n    at other (@mygo-tsx/core.js:10:3)"
	mapped, first := reg.MapStack(stack)
	if first == nil || first.File != "src/ui.tsx" || first.Line != 2 {
		t.Fatalf("MapStack first = %+v, mapped=%q", first, mapped)
	}
	if mapped != "Error: boom\n    at App (src/ui.tsx:2:1)\n    at other (@mygo-tsx/core.js:10:3)" {
		t.Fatalf("mapped stack = %q", mapped)
	}
	// Unmapped stacks fail over with no mapped result.
	mapped, first = reg.MapStack("Error: x\n    at f (other.js:1:1)")
	if mapped != "" || first != nil {
		t.Fatalf("fallback mapped=%q first=%+v, want empty/nil", mapped, first)
	}
	// An unknown script keeps the raw frame.
	mapped, first = reg.MapStack("Error: x\n    at f (unknown.js:1:1)")
	if mapped != "" || first != nil {
		t.Fatalf("unknown script mapped=%q first=%+v", mapped, first)
	}
	// Same script name reset drops old module mappings (used before a new hot
	// update reuses hot-update.js).
	reg.ResetScript("hot-update-1.js")
	if reg.ScriptCount() != 0 {
		t.Fatalf("ScriptCount after reset = %d", reg.ScriptCount())
	}
	if _, ok := reg.MapFrame("hot-update-1.js", 11, 2); ok {
		t.Fatal("map survived ResetScript")
	}
}
