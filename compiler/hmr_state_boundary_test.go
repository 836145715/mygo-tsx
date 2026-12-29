package compiler_test

import (
	"context"
	"strings"
	"testing"

	"mygotsx/compiler"
)

// TestTransformFSHMRStateCellStrictTopLevelBoundary verifies that only direct
// top-level const/let/var declarations initialized with signal(...) become
// state cells. Calls inside loops, conditionals, object methods, default
// parameters, helper functions or arbitrary expressions must stay untouched.
func TestTransformFSHMRStateCellStrictTopLevelBoundary(t *testing.T) {
	src := `import { signal, Text } from "@mygo-tsx/core";
const top = signal(0);
let renamed = signal("a");
var typed: any = signal(true);
export const exported = signal(3);
const arrow = (x = signal(4)) => signal(5);
function helper(arg = signal(6)) { const inner = signal(7); return inner; }
const obj = { method() { return signal(8); } };
const arr = [signal(9)];
for (let i = 0; i < 2; i++) {
  const loopSignal = signal(i);
  arr.push(loopSignal);
}
if (true) {
  const conditionalSignal = signal(10);
  arr.push(conditionalSignal);
}
export default function App() { return <Text>{() => String(top.get())}</Text>; }
`
	build, err := compiler.TransformFSHMR(context.Background(), hmrFiles(map[string]string{"ui.tsx": src}), "ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR: %v", err)
	}
	code := build.Modules[0].Code
	// Only top, renamed, typed and exported are strict top-level named
	// declarations with a direct signal(...) initializer.
	if got := strings.Count(code, "__mygo_hmr_state)("); got != 4 {
		t.Fatalf("state cell wrappers = %d, want 4 (only strict top-level declarations):\n%s", got, code)
	}
	for _, site := range []string{"__mygo_hmr_state)(0,", "__mygo_hmr_state)(1,", "__mygo_hmr_state)(2,", "__mygo_hmr_state)(3,"} {
		if !strings.Contains(code, site) {
			t.Fatalf("missing expected state cell wrapper %q:\n%s", site, code)
		}
	}
	if strings.Contains(code, "__mygo_hmr_state)(4,") {
		t.Fatalf("unexpected fifth state cell wrapped (loop/conditional/object/default/helper/array):\n%s", code)
	}
}
