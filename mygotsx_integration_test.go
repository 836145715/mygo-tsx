package mygotsx_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/protocol"
)

const fixtureMeta = `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */` + "\n"

const fixtureModule = fixtureMeta + `
import {
  registerStyles, createNode, createText, setProp, insertChild, addEvent, batchCommit
} from "__mygo_bridge";

let count = 0;
let textId = 0;

export function __mygo_mount() {
  registerStyles({
    1: { p: 12, gap: 8, bg: "background" },
    2: { fg: "text", fontSize: 18 },
    3: { bg: "accent", fg: "accentText", p: 8, radius: 6, hover: { bg: "accentHover" } }
  });
  const root = createNode("Column", { style: 1 });
  textId = createNode("Text", { text: "count: 0", style: 2 });
  insertChild(root, textId, 0);
  const btn = createNode("Button", { text: "Increment", style: 3 });
  insertChild(root, btn, 0);
  addEvent(btn, "click", 1);
  batchCommit();
  return root;
}

export function __mygo_dispatch(cbId, payloadJson) {
  if (cbId === 1) {
    count++;
    setProp(textId, "text", "count: " + count);
    batchCommit();
  }
}
`

func waitFrameUntil(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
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

func TestRootFixtureMountClick(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: time.Second})
	ins, err := eng.Load(context.Background(), mygotsx.FromBytes([]byte(fixtureModule)), mygotsx.MountOptions{})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	defer tt.Close()
	waitFrameUntil(t, tt, ins, func() bool { return tt.HasExactText("count: 0") }, "initial UI")
	if err := tt.Click("Increment"); err != nil {
		t.Fatalf("Click: %v", err)
	}
	waitFrameUntil(t, tt, ins, func() bool { return tt.HasExactText("count: 1") }, "click update")
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(time.Second):
		t.Fatal("Done not closed")
	}
}

func TestProtocolAndCompileErrors(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{})
	ctx := context.Background()

	// Missing static metadata -> ProtocolError before compilation, even if the
	// JS source has a syntax error (proves validation happens first).
	_, err := eng.Load(ctx, mygotsx.FromBytes([]byte(`export default function {`)), mygotsx.MountOptions{})
	var pe *protocol.ProtocolError
	if !errors.As(err, &pe) {
		t.Fatalf("missing meta err = %T (%v), want *ProtocolError", err, err)
	}
	if protocol.CodeOf(err) != protocol.CodeProtocol {
		t.Fatalf("code = %q", protocol.CodeOf(err))
	}

	// Protocol version mismatch.
	badVersion := `/* __MYGO_TSX_META__ {"protocolVersion":2,"minEngineVersion":"0.1.0"} */` + "\nexport default 1;"
	_, err = eng.Load(ctx, mygotsx.FromBytes([]byte(badVersion)), mygotsx.MountOptions{})
	if !errors.As(err, &pe) {
		t.Fatalf("version mismatch err = %T (%v), want *ProtocolError", err, err)
	}
	if pe.ExpectedVersion != protocol.ProtocolVersion || pe.ActualVersion != 2 {
		t.Fatalf("protocol error fields = %+v", pe)
	}

	// minEngineVersion too new.
	tooNew := `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"9.0.0"} */` + "\nexport default 1;"
	_, err = eng.Load(ctx, mygotsx.FromBytes([]byte(tooNew)), mygotsx.MountOptions{})
	if !errors.As(err, &pe) {
		t.Fatalf("minEngine err = %T (%v), want *ProtocolError", err, err)
	}

	// Syntax error with valid meta -> CompileError with location.
	badSyntax := fixtureMeta + `export function broken( {`
	_, err = eng.Load(ctx, mygotsx.FromBytes([]byte(badSyntax)), mygotsx.MountOptions{})
	var ce *protocol.CompileError
	if !errors.As(err, &ce) {
		t.Fatalf("syntax err = %T (%v), want *CompileError", err, err)
	}
	if ce.Line == 0 || ce.Message == "" {
		t.Fatalf("compile error = %+v", ce)
	}

	// ModuleSource.Meta sidecar works when source has no header.
	noHeader := `import { createNode, batchCommit } from "__mygo_bridge";
export function __mygo_mount() { const r = createNode("Column", {}); batchCommit(); return r; }`
	src := mygotsx.FromBytes([]byte(noHeader))
	src.Meta = &protocol.Meta{ProtocolVersion: 1, MinEngineVersion: "0.1.0"}
	ins, err := eng.Load(ctx, src, mygotsx.MountOptions{})
	if err != nil {
		t.Fatalf("sidecar meta Load: %v", err)
	}
	_ = ins.Close()
}

func actionFixture(action string) string {
	return fixtureMeta + `
import {
  registerStyles, createNode, insertChild, addEvent, batchCommit
} from "__mygo_bridge";
export function __mygo_mount() {
  registerStyles({
    1: { p: 12, gap: 8, bg: "background" },
    2: { bg: "accent", fg: "accentText", p: 8, radius: 6 }
  });
  const root = createNode("Column", { style: 1 });
  const btn = createNode("Button", { text: "Trigger", style: 2 });
  insertChild(root, btn, 0);
  addEvent(btn, "click", 1);
  batchCommit();
  return root;
}
export function __mygo_dispatch(cbId, payloadJson) {
  if (cbId === 1) {
    ACTION
  }
}
` + "\n"
}

func replaceAction(src, action string) string {
	return strings.Replace(src, "ACTION", action, 1)
}

func waitForInstanceError(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, timeout time.Duration, code string) error {
	t.Helper()
	deadline := time.Now().Add(timeout)
	for {
		tt.Frame()
		err := ins.Err()
		if err != nil {
			if protocol.CodeOf(err) != code {
				t.Fatalf("instance error code = %q (%v), want %q", protocol.CodeOf(err), err, code)
			}
			return err
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s error", code)
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func loadAndTrigger(t *testing.T, eng *mygotsx.Engine, action string) (*mygotsx.Instance, *ui.Tester) {
	t.Helper()
	src := mygotsx.FromBytes([]byte(replaceAction(actionFixture("PLACEHOLDER"), action)))
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	waitFrameUntil(t, tt, ins, func() bool { return tt.HasExactText("Trigger") }, "trigger button")
	if err := tt.Click("Trigger"); err != nil {
		t.Fatalf("Click Trigger: %v", err)
	}
	return ins, tt
}

func TestCallbackThrowIsStructuredAndErrorCard(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, tt := loadAndTrigger(t, eng, `throw new Error("callback boom");`)
	defer tt.Close()
	err := waitForInstanceError(t, tt, ins, 3*time.Second, protocol.CodeRuntime)
	var re *protocol.RuntimeError
	if !errors.As(err, &re) || !strings.Contains(re.Message, "callback boom") {
		t.Fatalf("err = %#v, want RuntimeError with callback boom", err)
	}
	// Error card appears in the instance area and hides the normal root.
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		if tt.HasExactText("界面渲染错误") && tt.HasText("callback boom") {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("error card not shown; texts=%q", tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
	if err := ins.Close(); err != nil {
		t.Fatalf("Close after callback error: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
}

func TestInfiniteLoopCallbackTimeout(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 80 * time.Millisecond})
	start := time.Now()
	ins, tt := loadAndTrigger(t, eng, `for (;;) {}`)
	defer tt.Close()
	err := waitForInstanceError(t, tt, ins, 3*time.Second, protocol.CodeTimeout)
	var te *protocol.TimeoutError
	if !errors.As(err, &te) {
		t.Fatalf("err = %T (%v), want TimeoutError", err, err)
	}
	if elapsed := time.Since(start); elapsed > 2*time.Second {
		t.Fatalf("timeout took too long: %v", elapsed)
	}
	closeStart := time.Now()
	if err := ins.Close(); err != nil {
		t.Fatalf("Close after timeout: %v", err)
	}
	if time.Since(closeStart) > 2*time.Second {
		t.Fatal("Close hung after timeout")
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
}

func TestMemoryLimitStructured(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{
		MaxMemoryBytes: 512 << 10,
		ExecTimeout:    3 * time.Second,
	})
	ins, tt := loadAndTrigger(t, eng, `
    const keep = [];
    for (;;) keep.push({ n: keep.length, s: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" });
  `)
	defer tt.Close()
	err := waitForInstanceError(t, tt, ins, 5*time.Second, protocol.CodeMemoryLimit)
	var mle *protocol.MemoryLimitError
	if !errors.As(err, &mle) {
		t.Fatalf("err = %T (%v), want MemoryLimitError", err, err)
	}
	if mle.Limit != 512<<10 {
		t.Fatalf("limit = %d, want %d", mle.Limit, 512<<10)
	}
	if err := ins.Close(); err != nil {
		t.Fatalf("Close after memory limit: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
}

func TestRegisterModuleInjectionAndMultiEngineIsolation(t *testing.T) {
	modJS := fixtureMeta + `
import { createNode, createText, insertChild, batchCommit } from "__mygo_bridge";
import { add } from "host:add";
export function __mygo_mount() {
  const root = createNode("Column", {});
  const t = createText("result: " + add(20, 22));
  insertChild(root, t, 0);
  batchCommit();
  return root;
}
`
	var seenID string
	e1 := mygotsx.NewEngine(mygotsx.EngineOptions{})
	if err := e1.RegisterModule("host:add", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
		seenID = sess.ID()
		return map[string]mygotsx.HostFunc{
			"add": func(args []any) (any, error) {
				sum := int64(0)
				for _, a := range args {
					if n, ok := a.(int64); ok {
						sum += n
					}
				}
				return sum, nil
			},
		}, nil
	}); err != nil {
		t.Fatal(err)
	}
	// Duplicate registration returns an error.
	if err := e1.RegisterModule("host:add", func(mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
		return nil, nil
	}); err == nil {
		t.Fatal("duplicate RegisterModule succeeded")
	}

	src := mygotsx.FromBytes([]byte(modJS))
	ins, err := e1.Load(context.Background(), src, mygotsx.MountOptions{ID: "host-test-1"})
	if err != nil {
		t.Fatalf("Load with module: %v", err)
	}
	if seenID != "host-test-1" {
		t.Fatalf("HostSession.ID = %q, want host-test-1", seenID)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 200)
	waitFrameUntil(t, tt, ins, func() bool { return tt.HasExactText("result: 42") }, "host module result")
	if err := ins.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	<-ins.Done()
	tt.Close()

	// A second Engine without the module registration must fail to resolve it.
	e2 := mygotsx.NewEngine(mygotsx.EngineOptions{})
	_, err = e2.Load(context.Background(), src, mygotsx.MountOptions{})
	var ce *protocol.CompileError
	if !errors.As(err, &ce) {
		t.Fatalf("engine isolation err = %T (%v), want *CompileError", err, err)
	}
	if !strings.Contains(err.Error(), "host:add") {
		t.Fatalf("err = %v, want unresolved host:add", err)
	}
}

func TestRegisterWidgetMinimal(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{})
	var disposed bool
	if err := eng.RegisterWidget("Badge", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
		text, _ := ctx.Prop("text").(string)
		ctx.OnDispose(func() { disposed = true })
		return func() mygotsx.Element {
			return ui.Text("badge:" + text)
		}, nil
	}); err != nil {
		t.Fatal(err)
	}
	if err := eng.RegisterWidget("Badge", func(mygotsx.WidgetContext) (func() mygotsx.Element, error) {
		return nil, nil
	}); err == nil {
		t.Fatal("duplicate RegisterWidget succeeded")
	}
	js := fixtureMeta + `
import { registerStyles, createNode, insertChild, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  registerStyles({ 1: { p: 8, gap: 4 } });
  const root = createNode("Column", { style: 1 });
  const b = createNode("Badge", { text: "ok" });
  insertChild(root, b, 0);
  batchCommit();
  return root;
}
`
	ins, err := eng.Load(context.Background(), mygotsx.FromBytes([]byte(js)), mygotsx.MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 300, 200)
	defer tt.Close()
	waitFrameUntil(t, tt, ins, func() bool { return tt.HasExactText("badge:ok") }, "custom widget")
	if err := ins.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(time.Second):
		t.Fatal("Done timeout")
	}
	if !disposed {
		t.Fatal("custom widget OnDispose was not called on Close")
	}
}

func TestScrollViewComponent(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{})
	js := fixtureMeta + `
import { registerStyles, createNode, createText, insertChild, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  registerStyles({ 1: { w: 200, h: 120 }, 2: { p: 8 } });
  const root = createNode("ScrollView", { style: 1 });
  const inner = createNode("Column", { style: 2 });
  const t = createText("inside-scroll");
  insertChild(inner, t, 0);
  insertChild(root, inner, 0);
  batchCommit();
  return root;
}
`
	ins, err := eng.Load(context.Background(), mygotsx.FromBytes([]byte(js)), mygotsx.MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 320, 240)
	defer tt.Close()
	waitFrameUntil(t, tt, ins, func() bool { return tt.HasExactText("inside-scroll") }, "ScrollView content")
	if err := ins.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	<-ins.Done()
}
