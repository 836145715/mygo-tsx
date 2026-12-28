package mygotsx

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

func reloadFixture(tag string) string {
	return fixtureMetaForTests + fmt.Sprintf(`
import { registerStyles, createNode, insertChild, addEvent, setProp, batchCommit } from "__mygo_bridge";
let count = 0;
let textId = 0;
export function __mygo_mount() {
  registerStyles({ 1: { p: 8, gap: 4 } });
  const root = createNode("Column", { style: 1 });
  textId = createNode("Text", { text: %q });
  insertChild(root, textId, 0);
  const btn = createNode("Button", { text: "Inc" });
  insertChild(root, btn, 0);
  addEvent(btn, "click", 1);
  batchCommit();
  return root;
}
export function __mygo_dispatch(cbId, payloadJson) {
  if (cbId === 1) {
    count++;
    setProp(textId, "text", %q + ": " + count);
    batchCommit();
  }
}
`, tag+": 0", tag)
}

const fixtureMetaForTests = `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */` + "\n"

func waitCondInternal(t *testing.T, tt *ui.Tester, ins *Instance, cond func() bool, what string) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		if cond() {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("waiting for %s: instance error: %v", what, err)
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; texts=%q", what, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func clickWaitInternal(t *testing.T, tt *ui.Tester, ins *Instance, label string, cond func() bool, what string) {
	t.Helper()
	if err := tt.Click(label); err != nil {
		t.Fatalf("Click %q: %v (texts=%q)", label, err, tt.Texts())
	}
	waitCondInternal(t, tt, ins, cond, what)
}

func TestReloadRebuildsSessionReplaceViewAndInvalidatesOldHandles(t *testing.T) {
	eng := NewEngine(EngineOptions{ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(context.Background(), FromBytes([]byte(reloadFixture("old"))), MountOptions{ID: "reload"})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	waitCondInternal(t, tt, ins, func() bool { return tt.HasExactText("old: 0") }, "initial")
	clickWaitInternal(t, tt, ins, "Inc", func() bool { return tt.HasExactText("old: 1") }, "old click")

	oldSess := ins.session
	oldRoot := oldSess.RootID()
	// Reload to a fresh module. Default state strategy: full rebuild, state resets.
	if err := ins.Reload(context.Background(), FromBytes([]byte(reloadFixture("new")))); err != nil {
		t.Fatalf("Reload: %v", err)
	}
	if ins.session == oldSess {
		t.Fatal("Reload reused the old Session")
	}
	if oldSess.NodeCount() != 0 || oldSess.StyleCount() != 0 || oldSess.CallbackCount() != 0 || oldSess.PendingOps() != 0 {
		t.Fatalf("old handles not invalidated: nodes=%d styles=%d callbacks=%d pending=%d",
			oldSess.NodeCount(), oldSess.StyleCount(), oldSess.CallbackCount(), oldSess.PendingOps())
	}
	// Late events on the old Session must be rejected.
	if oldSess.DispatchEvent(oldRoot, "click", nil) {
		t.Fatal("old Session accepted a late event after Reload")
	}
	if _, err := oldSess.Script().Call(context.Background(), "__mygo_mount"); err == nil {
		t.Fatal("old Session Script still callable after Reload")
	} else if protocol.CodeOf(err) != protocol.CodeClosed && !errors.Is(err, protocol.ErrClosed) {
		t.Fatalf("old Script Call err = %T %v, want closed", err, err)
	}
	// New view appears and old UI is gone; interaction continues.
	waitCondInternal(t, tt, ins, func() bool {
		return tt.HasExactText("new: 0") && !tt.HasExactText("old: 1")
	}, "new view after reload")
	if err := ins.Err(); err != nil {
		t.Fatalf("Err after reload = %v", err)
	}
	clickWaitInternal(t, tt, ins, "Inc", func() bool { return tt.HasExactText("new: 1") }, "new click")

	// Reload while state/pending handles exist, then ensure no goroutine leak.
	before := runtime.NumGoroutine()
	for i := 0; i < 3; i++ {
		tag := fmt.Sprintf("cycle%d", i)
		if err := ins.Reload(context.Background(), FromBytes([]byte(reloadFixture(tag)))); err != nil {
			t.Fatalf("reload cycle %d: %v", i, err)
		}
		waitCondInternal(t, tt, ins, func() bool { return tt.HasExactText(tag + ": 0") }, "cycle view")
	}
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	tt.Close()
	time.Sleep(60 * time.Millisecond)
	runtime.GC()
	after := runtime.NumGoroutine()
	if after > before+2 {
		t.Fatalf("goroutine leak after Reload cycles: before=%d after=%d", before, after)
	}
}

func TestReloadCompileErrorLeavesOldSessionIntact(t *testing.T) {
	eng := NewEngine(EngineOptions{ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(context.Background(), FromBytes([]byte(reloadFixture("keep"))), MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	defer tt.Close()
	waitCondInternal(t, tt, ins, func() bool { return tt.HasExactText("keep: 0") }, "initial")
	oldSess := ins.session
	bad := FromBytes([]byte(fixtureMetaForTests + `export function __mygo_mount( {`))
	err = ins.Reload(context.Background(), bad)
	var ce *protocol.CompileError
	if !errors.As(err, &ce) {
		t.Fatalf("Reload compile err = %T %v, want CompileError", err, err)
	}
	if ins.session != oldSess {
		t.Fatal("compile failure replaced the active Session")
	}
	clickWaitInternal(t, tt, ins, "Inc", func() bool { return tt.HasExactText("keep: 1") }, "old still interactive")
	if err := ins.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	<-ins.Done()
}

func TestErrorCardReloadButtonAndOtherInstanceUnaffected(t *testing.T) {
	eng := NewEngine(EngineOptions{ExecTimeout: 2 * time.Second})
	// Fixture that throws on click; reload button restores the initial state.
	throwJS := fixtureMetaForTests + `
import { registerStyles, createNode, insertChild, addEvent, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  registerStyles({ 1: { p: 8, gap: 4 } });
  const root = createNode("Column", { style: 1 });
  const t = createNode("Text", { text: "healthy-ui" });
  insertChild(root, t, 0);
  const b = createNode("Button", { text: "Trigger" });
  insertChild(root, b, 0);
  addEvent(b, "click", 1);
  batchCommit();
  return root;
}
export function __mygo_dispatch(cbId) { if (cbId === 1) { throw new Error("boom-in-instance"); } }
`
	goodJS := reloadFixture("sibling")

	ins1, err := eng.Load(context.Background(), FromBytes([]byte(throwJS)), MountOptions{ID: "err-instance"})
	if err != nil {
		t.Fatal(err)
	}
	ins2, err := eng.Load(context.Background(), FromBytes([]byte(goodJS)), MountOptions{ID: "good-instance"})
	if err != nil {
		t.Fatal(err)
	}
	tt1 := ui.NewTester(func() { ins1.Render() }, 400, 300)
	defer tt1.Close()
	tt2 := ui.NewTester(func() { ins2.Render() }, 400, 300)
	defer tt2.Close()
	waitCondInternal(t, tt1, ins1, func() bool { return tt1.HasExactText("healthy-ui") }, "instance1 mount")
	// instance2 wait doesn't inspect ins1.Err; normal wait is fine.
	waitCondInternal(t, tt2, ins2, func() bool { return tt2.HasExactText("sibling: 0") }, "instance2 mount")

	// Make instance 1 fail in a native event callback.
	if err := tt1.Click("Trigger"); err != nil {
		t.Fatal(err)
	}
	cardDeadline := time.Now().Add(3 * time.Second)
	for {
		tt1.Frame()
		if tt1.HasExactText("界面渲染错误") && tt1.HasExactText("重新加载") && tt1.HasText("boom-in-instance") {
			break
		}
		if time.Now().After(cardDeadline) {
			t.Fatalf("error card not shown; texts=%q err=%v", tt1.Texts(), ins1.Err())
		}
		time.Sleep(5 * time.Millisecond)
	}
	if protocol.CodeOf(ins1.Err()) != protocol.CodeRuntime {
		t.Fatalf("instance1 err code = %q (%v)", protocol.CodeOf(ins1.Err()), ins1.Err())
	}
	// The error card's text must stay readable to assistive technology and
	// the automation tree: no internal label may replace the summary or the
	// error message.
	var sawTitle, sawMessage, sawReload bool
	for _, a := range tt1.AccessAll() {
		switch {
		case a.Role == ui.RoleText && a.Name == "界面渲染错误":
			sawTitle = true
		case a.Role == ui.RoleText && strings.Contains(a.Name, "boom-in-instance"):
			sawMessage = true
		case a.Role == ui.RoleButton && a.Name == "重新加载":
			sawReload = true
		}
	}
	if !sawTitle || !sawMessage || !sawReload {
		t.Errorf("error card accessible names: title=%v message=%v reload=%v; all=%+v",
			sawTitle, sawMessage, sawReload, tt1.AccessAll())
	}

	// Instance 2 is unaffected by instance 1's error.
	tt2.Frame()
	if !tt2.HasExactText("sibling: 0") {
		t.Fatalf("instance2 UI affected by instance1 error: %q", tt2.Texts())
	}
	clickWaitInternal(t, tt2, ins2, "Inc", func() bool { return tt2.HasExactText("sibling: 1") }, "instance2 still interactive")

	// Click the native reload button: instance 1 reloads its last good source
	// asynchronously, clears the error state and restores the initial view.
	if err := tt1.Click("重新加载"); err != nil {
		t.Fatalf("Click reload button: %v", err)
	}
	deadline := time.Now().Add(4 * time.Second)
	for {
		tt1.Frame()
		if tt1.HasExactText("healthy-ui") && !tt1.HasExactText("界面渲染错误") {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("instance1 did not recover after reload button; texts=%q err=%v", tt1.Texts(), ins1.Err())
		}
		time.Sleep(5 * time.Millisecond)
	}
	deadline = time.Now().Add(2 * time.Second)
	for ins1.Err() != nil && time.Now().Before(deadline) {
		tt1.Frame()
		time.Sleep(5 * time.Millisecond)
	}
	if err := ins1.Err(); err != nil {
		t.Fatalf("instance1 Err after reload = %v", err)
	}

	for _, ins := range []*Instance{ins1, ins2} {
		if err := ins.Close(); err != nil {
			t.Fatal(err)
		}
	}
	tt1.Frame()
	tt2.Frame()
	select {
	case <-ins1.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("ins1 Done timeout")
	}
	select {
	case <-ins2.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("ins2 Done timeout")
	}
}

func TestDevModeStrictErrorsAndReleaseDegradation(t *testing.T) {
	cases := []struct {
		name     string
		source   string
		checkErr func(t *testing.T, err error)
	}{
		{
			name: "unknown component",
			source: fixtureMetaForTests + `
import { createNode, batchCommit } from "__mygo_bridge";
export function __mygo_mount() { const r = createNode("BogusWidget", {}); batchCommit(); return r; }
export function __mygo_dispatch() {}
`,
			checkErr: func(t *testing.T, err error) {
				var re *protocol.RenderError
				if !errors.As(err, &re) {
					t.Fatalf("err = %T (%v), want RenderError", err, err)
				}
				if re.NodeType != "BogusWidget" || re.NodeID == 0 || re.Path != "BogusWidget" || !strings.Contains(re.Message, "unknown component") {
					t.Fatalf("RenderError = %+v", re)
				}
			},
		},
		{
			name: "unknown prop on child with component path",
			source: fixtureMetaForTests + `
import { createNode, insertChild, addEvent, setProp, batchCommit } from "__mygo_bridge";
let child = 0;
export function __mygo_mount() {
  const root = createNode("Column", {});
  child = createNode("Button", { text: "Trigger" });
  insertChild(root, child, 0);
  addEvent(child, "click", 1);
  batchCommit();
  return root;
}
export function __mygo_dispatch(cbId) { if (cbId === 1) { setProp(child, "bogus", true); batchCommit(); } }
`,
			checkErr: func(t *testing.T, err error) {
				var re *protocol.RenderError
				if !errors.As(err, &re) {
					t.Fatalf("err = %T (%v), want RenderError", err, err)
				}
				if re.Prop != "bogus" || re.NodeType != "Button" || re.Path != "Column > Button" {
					t.Fatalf("RenderError = %+v", re)
				}
			},
		},
		{
			name: "illegal style token with node context",
			source: fixtureMetaForTests + `
import { registerStyles, createNode, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  registerStyles({ 1: { bg: "not-a-token" } });
  const root = createNode("Column", { style: 1 });
  batchCommit();
  return root;
}
export function __mygo_dispatch() {}
`,
			checkErr: func(t *testing.T, err error) {
				var re *protocol.RenderError
				if !errors.As(err, &re) {
					t.Fatalf("err = %T (%v), want RenderError", err, err)
				}
				if re.NodeType != "Column" || re.Prop != "style" || re.Path != "Column" || !strings.Contains(re.Message, "unknown color token") {
					t.Fatalf("RenderError = %+v", re)
				}
			},
		},
		{
			name: "illegal prop value type",
			source: fixtureMetaForTests + `
import { createNode, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  const root = createNode("Column", {});
  createNode("Button", { text: 123 });
  batchCommit();
  return root;
}
export function __mygo_dispatch() {}
`,
			checkErr: func(t *testing.T, err error) {
				var re *protocol.RenderError
				if !errors.As(err, &re) {
					t.Fatalf("err = %T (%v), want RenderError", err, err)
				}
				if re.Prop != "text" || !strings.Contains(re.Message, "expected string") {
					t.Fatalf("RenderError = %+v", re)
				}
			},
		},
	}
	for _, tc := range cases {
		t.Run("dev/"+tc.name, func(t *testing.T) {
			eng := NewEngine(EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
			ins, err := eng.Load(context.Background(), FromBytes([]byte(tc.source)), MountOptions{})
			if err != nil {
				t.Fatalf("Load: %v", err)
			}
			tt := ui.NewTester(func() { ins.Render() }, 400, 300)
			defer tt.Close()
			if len(tc.source) > 0 {
				// For the click-driven case, trigger the event after render.
				if strings.Contains(tc.source, "addEvent(child, \"click\", 1)") {
					waitCondInternal(t, tt, ins, func() bool { return tt.HasExactText("Trigger") }, "trigger")
					if err := tt.Click("Trigger"); err != nil {
						t.Fatal(err)
					}
				}
			}
			deadline := time.Now().Add(3 * time.Second)
			for ins.Err() == nil && time.Now().Before(deadline) {
				tt.Frame()
				time.Sleep(5 * time.Millisecond)
			}
			tc.checkErr(t, ins.Err())
			// The native error card is shown for runtime/render errors.
			tt.Frame()
			if !tt.HasExactText("界面渲染错误") {
				t.Fatalf("error card missing; texts=%q", tt.Texts())
			}
			if err := ins.Close(); err != nil {
				t.Fatal(err)
			}
			tt.Frame()
			<-ins.Done()
		})
	}

	t.Run("release degrades", func(t *testing.T) {
		src := fixtureMetaForTests + `
import { registerStyles, createNode, insertChild, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  registerStyles({ 1: { bg: "not-a-token" }, 2: { p: 4 } });
  const root = createNode("Column", { style: 2 });
  const bogus = createNode("BogusWidget", {});
  insertChild(root, bogus, 0);
  const btn = createNode("Button", { text: 42, style: 1 });
  insertChild(root, btn, 0);
  batchCommit();
  return root;
}
export function __mygo_dispatch() {}
`
		eng := NewEngine(EngineOptions{DevMode: false, ExecTimeout: 2 * time.Second})
		ins, err := eng.Load(context.Background(), FromBytes([]byte(src)), MountOptions{})
		if err != nil {
			t.Fatalf("release Load: %v", err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 400, 300)
		defer tt.Close()
		waitCondInternal(t, tt, ins, func() bool {
			return tt.HasExactText("未知组件: BogusWidget")
		}, "release placeholder for unknown component")
		if ins.Err() != nil {
			t.Fatalf("release mode should degrade without error, got %v", ins.Err())
		}
		if err := ins.Close(); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		<-ins.Done()
	})
}

func TestWidgetsMultiEngineIsolation(t *testing.T) {
	fixture := fixtureMetaForTests + `
import { createNode, insertChild, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  const root = createNode("Column", {});
  const w = createNode("Tagger", { text: "x" });
  insertChild(root, w, 0);
  batchCommit();
  return root;
}
export function __mygo_dispatch() {}
`
	mk := func(prefix string) *Engine {
		e := NewEngine(EngineOptions{ExecTimeout: 2 * time.Second})
		if err := e.RegisterWidget("Tagger", func(ctx WidgetContext) (func() Element, error) {
			text, _ := ctx.Prop("text").(string)
			return func() Element {
				return ui.Text(prefix + ":" + text)
			}, nil
		}); err != nil {
			t.Fatal(err)
		}
		return e
	}
	e1, e2 := mk("one"), mk("two")
	i1, err := e1.Load(context.Background(), FromBytes([]byte(fixture)), MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	i2, err := e2.Load(context.Background(), FromBytes([]byte(fixture)), MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	t1 := ui.NewTester(func() { i1.Render() }, 300, 200)
	defer t1.Close()
	t2 := ui.NewTester(func() { i2.Render() }, 300, 200)
	defer t2.Close()
	waitCondInternal(t, t1, i1, func() bool { return t1.HasExactText("one:x") }, "engine1 widget")
	waitCondInternal(t, t2, i2, func() bool { return t2.HasExactText("two:x") }, "engine2 widget")
	// Engine 1's widget registration does not leak into engine 2.
	if t1.HasExactText("two:x") || t2.HasExactText("one:x") {
		t.Fatalf("widget leaked between engines: e1=%q e2=%q", t1.Texts(), t2.Texts())
	}
	// Engine 3 has no widget registered: Release mounts the placeholder card.
	e3 := NewEngine(EngineOptions{ExecTimeout: 2 * time.Second})
	i3, err := e3.Load(context.Background(), FromBytes([]byte(fixture)), MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	t3 := ui.NewTester(func() { i3.Render() }, 300, 200)
	defer t3.Close()
	waitCondInternal(t, t3, i3, func() bool { return t3.HasExactText("未知组件: Tagger") }, "engine3 unknown widget degradation")
	for _, ins := range []*Instance{i1, i2, i3} {
		if err := ins.Close(); err != nil {
			t.Fatal(err)
		}
	}
	t1.Frame()
	t2.Frame()
	t3.Frame()
	<-i1.Done()
	<-i2.Done()
	<-i3.Done()
}

func TestBridgeErrorStructuredFromInvalidHandle(t *testing.T) {
	eng := NewEngine(EngineOptions{ExecTimeout: 2 * time.Second})
	src := fixtureMetaForTests + `
import { createNode, insertChild, addEvent, setProp, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  const root = createNode("Column", {});
  const b = createNode("Button", { text: "Bad" });
  insertChild(root, b, 0);
  addEvent(b, "click", 1);
  batchCommit();
  return root;
}
export function __mygo_dispatch(cbId) { if (cbId === 1) { setProp(9999, "text", "x"); batchCommit(); } }
`
	ins, err := eng.Load(context.Background(), FromBytes([]byte(src)), MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	defer tt.Close()
	waitCondInternal(t, tt, ins, func() bool { return tt.HasExactText("Bad") }, "mount")
	if err := tt.Click("Bad"); err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(3 * time.Second)
	for ins.Err() == nil && time.Now().Before(deadline) {
		tt.Frame()
		time.Sleep(5 * time.Millisecond)
	}
	err = ins.Err()
	var be *protocol.BridgeError
	if !errors.As(err, &be) {
		t.Fatalf("err = %T (%v), want BridgeError", err, err)
	}
	if protocol.CodeOf(err) != protocol.CodeBridge || be.Handle != 9999 {
		t.Fatalf("BridgeError = %+v code=%q", be, protocol.CodeOf(err))
	}
	_ = ins.Close()
	tt.Frame()
	<-ins.Done()
}

func TestStructuredErrorCodesAllTypes(t *testing.T) {
	errs := []error{
		&protocol.CompileError{File: "a.tsx", Line: 1, Column: 1, Message: "bad"},
		&protocol.ProtocolError{Reason: "mismatch"},
		&protocol.RuntimeError{Message: "boom"},
		&protocol.TimeoutError{Stage: "call", Duration: time.Second},
		&protocol.MemoryLimitError{Limit: 10},
		&protocol.BridgeError{Op: "setProp", Handle: 3, Reason: "bad"},
		&protocol.RenderError{NodeType: "Button", NodeID: 2, Prop: "text", Path: "Column > Button", Message: "bad"},
	}
	want := []string{
		protocol.CodeCompile, protocol.CodeProtocol, protocol.CodeRuntime, protocol.CodeTimeout,
		protocol.CodeMemoryLimit, protocol.CodeBridge, protocol.CodeRender,
	}
	for i, err := range errs {
		if got := protocol.CodeOf(err); got != want[i] {
			t.Fatalf("case %d CodeOf = %q, want %q", i, got, want[i])
		}
		var se protocol.StructuredError
		if !errors.As(err, &se) {
			t.Fatalf("case %d is not StructuredError", i)
		}
		if err.Error() == "" {
			t.Fatalf("case %d empty message", i)
		}
	}
	if protocol.CodeOf(protocol.ErrClosed) != protocol.CodeClosed {
		t.Fatal("ErrClosed code")
	}
}

func TestPhase2ReloadMetrics(t *testing.T) {
	eng := NewEngine(EngineOptions{ExecTimeout: 2 * time.Second})
	src := FromBytes([]byte(reloadFixture("metric")))
	ins, err := eng.Load(context.Background(), src, MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	defer tt.Close()
	waitCondInternal(t, tt, ins, func() bool { return tt.HasExactText("metric: 0") }, "mount")
	const n = 10
	start := time.Now()
	for i := 0; i < n; i++ {
		if err := ins.Reload(context.Background(), src); err != nil {
			t.Fatalf("reload %d: %v", i, err)
		}
		tt.Frame()
	}
	t.Logf("Reload avg=%v over %d cached rebuilds (close loop + new runtime + mount + UI frame)", time.Since(start)/n, n)
	if err := ins.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	<-ins.Done()
}

func TestCLIDevWatchRebuildNotifyManifest(t *testing.T) {
	root, err := filepath.Abs(".")
	if err != nil {
		t.Fatal(err)
	}
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	dir := t.TempDir()
	entry := filepath.Join(dir, "ui.tsx")
	outfile := filepath.Join(dir, "dist", "ui.js")
	manifest := filepath.Join(dir, "manifest.json")
	marker := filepath.Join(dir, "marker.txt")
	callback := filepath.Join(dir, "callback.mjs")
	if err := os.WriteFile(entry, []byte(`import { Column, Text } from "@mygo-tsx/core"; export default function App(){ return <Column><Text>watch-v1</Text></Column>; }`), 0o644); err != nil {
		t.Fatal(err)
	}
	cb := fmt.Sprintf(`import fs from "node:fs";
fs.appendFileSync(%q, process.env.MYGO_TSX_RELOAD_GENERATION + ":" + process.env.MYGO_TSX_RELOAD_FILE + "\n");
`, marker)
	if err := os.WriteFile(callback, []byte(cb), 0o644); err != nil {
		t.Fatal(err)
	}
	onReload := fmt.Sprintf(`node "%s"`, callback)
	cmd := exec.Command("node", cli, "dev", entry, "--outfile", outfile, "--manifest", manifest, "--on-reload", onReload)
	cmd.Dir = root
	cmd.WaitDelay = 2 * time.Second
	logPath := filepath.Join(os.TempDir(), fmt.Sprintf("mygotsx-cli-dev-%d.log", time.Now().UnixNano()))
	logFile, _ := os.Create(logPath)
	if logFile != nil {
		cmd.Stdout = logFile
		cmd.Stderr = logFile
	}
	if err := cmd.Start(); err != nil {
		t.Fatalf("start CLI dev: %v", err)
	}
	defer func() {
		if cmd.Process != nil {
			_ = cmd.Process.Kill()
		}
	}()
	waitFile := func(what string, timeout time.Duration, cond func() bool) {
		t.Helper()
		deadline := time.Now().Add(timeout)
		for !cond() {
			if time.Now().After(deadline) {
				if logFile != nil {
					_ = logFile.Sync()
				}
				t.Fatalf("timed out waiting for %s; manifest=%q cli.log=%s", what, readFileMaybe(manifest), readFileMaybe(logPath))
			}
			time.Sleep(20 * time.Millisecond)
		}
	}
	readJSON := func() map[string]any {
		b, err := os.ReadFile(manifest)
		if err != nil {
			return nil
		}
		var m map[string]any
		if json.Unmarshal(b, &m) != nil {
			return nil
		}
		return m
	}
	waitFile("initial dev build", 15*time.Second, func() bool {
		m := readJSON()
		if m == nil {
			return false
		}
		gen, _ := m["generation"].(float64)
		ok, _ := m["ok"].(bool)
		b, _ := os.ReadFile(outfile)
		return ok && gen >= 1 && strings.Contains(string(b), "watch-v1")
	})
	// Let the initial build/callback settle, then touch the entry: the watcher
	// (plus the CLI's content poll) must rebuild and notify both manifest and
	// callback. A retry write is used only if the first save was swallowed
	// during startup on a slow race-instrumented machine.
	time.Sleep(200 * time.Millisecond)
	v2 := `import { Column, Text } from "@mygo-tsx/core"; export default function App(){ return <Column><Text>watch-v2-updated</Text></Column>; }`
	if err := os.WriteFile(entry, []byte(v2), 0o644); err != nil {
		t.Fatal(err)
	}
	rebuildStart := time.Now()
	retried := false
	waitFile("rebuild on change", 15*time.Second, func() bool {
		if !retried && time.Since(rebuildStart) > 4*time.Second {
			retried = true
			_ = os.WriteFile(entry, []byte(v2+"\n// retry\n"), 0o644)
		}
		m := readJSON()
		if m == nil {
			return false
		}
		gen, _ := m["generation"].(float64)
		ok, _ := m["ok"].(bool)
		b, _ := os.ReadFile(outfile)
		return ok && gen >= 2 && strings.Contains(string(b), "watch-v2")
	})
	waitFile("on-reload callback", 10*time.Second, func() bool {
		b, err := os.ReadFile(marker)
		return err == nil && strings.Contains(string(b), ":") && strings.Contains(string(b), "ui.js")
	})
	_ = cmd.Process.Kill()
	done := make(chan error, 1)
	go func() { done <- cmd.Wait() }()
	select {
	case <-done:
	case <-time.After(3 * time.Second):
		if runtime.GOOS == "windows" {
			_ = exec.Command("taskkill", "/F", "/T", "/PID", fmt.Sprint(cmd.Process.Pid)).Run()
		}
		select {
		case <-done:
		case <-time.After(2 * time.Second):
		}
	}
	if logFile != nil {
		_ = logFile.Close()
	}
	_ = os.Remove(logPath)
}

func readFileMaybe(path string) string {
	b, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	return string(b)
}
