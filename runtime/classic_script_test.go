package runtime_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"mygotsx/protocol"
	"mygotsx/runtime"
)

func TestRunClassicScriptSameRuntimeAndDisableDynamicCode(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `
export function readGlobal() { return globalThis.__classic || 0; }
export function evalProbe() {
  try { eval("1 + 1"); return "allowed"; } catch (e) { return e.name || "blocked"; }
}
`, nil)
	script := runtime.NewScript(c, runtime.SessionOptions{DisableDynamicCode: true, ExecTimeout: time.Second})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatalf("Start: %v", err)
	}
	defer script.Close()

	hot := `
globalThis.__classic = (globalThis.__classic || 0) + 1;
"(count=" + globalThis.__classic + ")"`
	for i := 1; i <= 3; i++ {
		res, err := script.RunClassicScript(context.Background(), "hot.js", hot)
		if err != nil {
			t.Fatalf("RunClassicScript %d: %v", i, err)
		}
		if res != "(count="+string(rune('0'+i))+")" {
			t.Fatalf("completion %d = %#v", i, res)
		}
	}
	val, err := script.Call(context.Background(), "readGlobal")
	if err != nil {
		t.Fatalf("Call readGlobal: %v", err)
	}
	if val != int64(3) {
		t.Fatalf("readGlobal = %#v, want 3 (classic scripts share the Session runtime)", val)
	}
	probe, err := script.Call(context.Background(), "evalProbe")
	if err != nil {
		t.Fatalf("evalProbe: %v", err)
	}
	if probe != "EvalError" {
		t.Fatalf("eval probe under DisableDynamicCode = %#v, want EvalError", probe)
	}
}

func TestRuntimeErrorIncludesJSStack(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `
export function boom() {
  throw new Error("stack-boom");
}
`, nil)
	script := runtime.NewScript(c, runtime.SessionOptions{ExecTimeout: time.Second})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatalf("Start: %v", err)
	}
	defer script.Close()
	_, err := script.Call(context.Background(), "boom")
	var re *protocol.RuntimeError
	if !errors.As(err, &re) {
		t.Fatalf("Call boom error = %T (%v), want RuntimeError", err, err)
	}
	if !strings.Contains(re.Stack, "test.js:4:") || !strings.Contains(re.Stack, "stack-boom") {
		t.Fatalf("Call RuntimeError.Stack = %q, want test.js:4", re.Stack)
	}
	_, err = script.RunClassicScript(context.Background(), "hot-script.js", "function f() {\n  throw new Error('hot-boom');\n}\nf();")
	re = nil
	if !errors.As(err, &re) {
		t.Fatalf("RunClassicScript error = %T (%v), want RuntimeError", err, err)
	}
	if !strings.Contains(re.Stack, "hot-script.js:2:") {
		t.Fatalf("classic script RuntimeError.Stack = %q, want hot-script.js:2", re.Stack)
	}
}

func TestRunClassicScriptErrorsAndFatalState(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `export function ping() { return "pong"; }`, nil)
	script := runtime.NewScript(c, runtime.SessionOptions{ExecTimeout: 150 * time.Millisecond})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatalf("Start: %v", err)
	}
	defer script.Close()

	// Syntax error maps to *CompileError and leaves the Script usable.
	_, err := script.RunClassicScript(context.Background(), "bad.js", "function(")
	var ce *protocol.CompileError
	if !errors.As(err, &ce) {
		t.Fatalf("syntax error = %T (%v), want *CompileError", err, err)
	}
	if strings.Contains(err.Error(), "mygo-tsx") {
		t.Fatalf("unexpected error text: %v", err)
	}
	if script.Failed() != nil {
		t.Fatalf("compile error marked Script failed: %v", script.Failed())
	}
	if res, err := script.RunClassicScript(context.Background(), "ok.js", `"still-ok"`); err != nil || res != "still-ok" {
		t.Fatalf("after compile error: res=%#v err=%v", res, err)
	}

	// A thrown script exception maps to *RuntimeError and is not sticky.
	_, err = script.RunClassicScript(context.Background(), "boom.js", `throw new Error("classic-boom")`)
	var re *protocol.RuntimeError
	if !errors.As(err, &re) || !strings.Contains(re.Message, "classic-boom") {
		t.Fatalf("exception = %T (%v), want RuntimeError classic-boom", err, err)
	}
	if script.Failed() != nil {
		t.Fatalf("script exception marked Script failed: %v", script.Failed())
	}
	if res, err := script.RunClassicScript(context.Background(), "ok2.js", `"after-boom"`); err != nil || res != "after-boom" {
		t.Fatalf("after exception: res=%#v err=%v", res, err)
	}

	// Context cancellation before execution is reported as TimeoutError without
	// killing the Script.
	cctx, cancel := context.WithCancel(context.Background())
	cancel()
	_, err = script.RunClassicScript(cctx, "cancel.js", `1`)
	var te *protocol.TimeoutError
	if !errors.As(err, &te) {
		t.Fatalf("canceled ctx error = %T (%v), want *TimeoutError", err, err)
	}
	if script.Failed() != nil {
		t.Fatalf("pre-canceled context marked Script failed: %v", script.Failed())
	}

	// Synchronous infinite loop hits ExecTimeout, interrupts the runtime and
	// marks the Script failed; later tasks return the sticky fatal error.
	_, err = script.RunClassicScript(context.Background(), "loop.js", "while (true) {}")
	if !errors.As(err, &te) {
		t.Fatalf("timeout error = %T (%v), want *TimeoutError", err, err)
	}
	if script.Failed() == nil {
		t.Fatal("timeout did not mark Script failed")
	}
	if _, err := script.RunClassicScript(context.Background(), "late.js", `1`); err == nil {
		t.Fatal("RunClassicScript after fatal timeout succeeded")
	}

	if err := script.Close(); err != nil {
		t.Fatal(err)
	}
	if _, err := script.RunClassicScript(context.Background(), "closed.js", `1`); !errors.Is(err, protocol.ErrClosed) {
		t.Fatalf("RunClassicScript after Close = %v, want ErrClosed", err)
	}
}
