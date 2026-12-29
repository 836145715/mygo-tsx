package mygotsx_test

import (
	"context"
	"errors"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
)

type integrationService struct {
	id      string
	count   int
	onClose func()
}

func (s *integrationService) Add(a, b int) int {
	s.count++
	return a + b
}
func (s *integrationService) Count() int            { return s.count }
func (s *integrationService) Who() string           { return s.id }
func (s *integrationService) Fail(msg string) error { return errors.New(msg) }
func (s *integrationService) Close() error {
	if s.onClose != nil {
		s.onClose()
	}
	return nil
}

func TestRegisterServiceJSBridgeAndErrorCatch(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{})
	var mu sync.Mutex
	var closed []string
	if err := eng.RegisterService("host:calc", func(sess mygotsx.HostSession) any {
		id := sess.ID()
		return &integrationService{id: id, onClose: func() {
			mu.Lock()
			closed = append(closed, id)
			mu.Unlock()
		}}
	}); err != nil {
		t.Fatalf("RegisterService: %v", err)
	}
	tsx := `
import { signal, Column, Text, Button } from "@mygo-tsx/core";
import { Add, Fail, Who } from "host:calc";
export default function App() {
  const msg = signal("start");
  const run = () => {
    const parts: string[] = [];
    parts.push("add=" + Add(20, 22));
    parts.push("who=" + Who());
    try {
      Fail("boom-from-go");
      parts.push("fail=not-thrown");
    } catch (e) {
      parts.push("caught=" + String((e as any)?.message ?? e));
    }
    try {
      Add("bad" as any, 1);
      parts.push("arg=not-thrown");
    } catch (e) {
      parts.push("argcaught=" + String((e as any)?.message ?? e));
    }
    msg.set(parts.join("|"));
  };
  return <Column><Text>{() => msg.get()}</Text><Button onClick={run}>Run</Button></Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{ID: "svc-1"})
	defer tt.Close()
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("start") }, "initial render")
	if err := tt.Click("Run"); err != nil {
		t.Fatalf("Click Run: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasText(`add=42|who=svc-1|caught=service "host:calc": method "Fail": boom-from-go|argcaught=service "host:calc": method "Add": argument 1: expected integer, got string`)
	}, "service calls and error propagation")
	closeAndDone(t, ins, tt)
	mu.Lock()
	defer mu.Unlock()
	if len(closed) != 1 || closed[0] != "svc-1" {
		t.Fatalf("cleanup = %v, want [svc-1]", closed)
	}
}

type badIntegrationService struct{}

func (s badIntegrationService) WithAny(v any) {}

func TestRegisterServiceUnsupportedFailsLoad(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{})
	if err := eng.RegisterService("host:bad", func(mygotsx.HostSession) any {
		return badIntegrationService{}
	}); err != nil {
		t.Fatalf("RegisterService: %v", err)
	}
	modJS := fixtureMeta + `
import { Any } from "host:bad";
export function __mygo_mount() {}
`
	_, err := eng.Load(context.Background(), mygotsx.FromBytes([]byte(modJS)), mygotsx.MountOptions{})
	if err == nil {
		t.Fatal("Load succeeded with unsupported service signature")
	}
	for _, want := range []string{`service "host:bad"`, `method "WithAny"`, "parameter 1", "interface"} {
		if !strings.Contains(err.Error(), want) {
			t.Fatalf("Load error = %q, want substring %q", err.Error(), want)
		}
	}
}

type edgeService struct{}

func (s *edgeService) Ping() string                    { return "pong" }
func (s *edgeService) Panic() string                   { panic("kaboom") }
func (s *edgeService) FloatIdentity(v float64) float64 { return v }
func (s *edgeService) IntEcho(v int64) int64           { return v }
func (s *edgeService) TimeMillis(t time.Time) string {
	return strconv.FormatInt(t.UnixMilli(), 10)
}
func (s *edgeService) StringLen(v string) int { return len(v) }

type edgeProfile struct {
	ID   string `json:"id"`
	Note string `json:"note,omitempty"`
}

func (s *edgeService) EchoProfile(p edgeProfile) edgeProfile { return p }

func TestRegisterServiceEdgeInputsAndPanicRecovery(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	if err := eng.RegisterService("host:edge", func(mygotsx.HostSession) any { return &edgeService{} }); err != nil {
		t.Fatalf("RegisterService edge: %v", err)
	}
	if err := eng.RegisterService("host:unused", func(mygotsx.HostSession) any { return &edgeService{} }); err != nil {
		t.Fatalf("RegisterService unused: %v", err)
	}
	tsx := `
import { signal, Column, Text, Button } from "@mygo-tsx/core";
import { Ping, Panic, FloatIdentity, IntEcho, TimeMillis, StringLen, EchoProfile } from "host:edge";
const message = (e: unknown) => String((e as any)?.message ?? e);
export default function App() {
  const msg = signal("start");
  const run = () => {
    const parts: string[] = [];
    parts.push("ping=" + Ping());
    try {
      Panic();
      parts.push("panic=not-thrown");
    } catch (e) {
      parts.push("panic=" + message(e));
    }
    parts.push("ping2=" + Ping());
    parts.push("int=" + IntEcho(9007199254740991));
    for (const [label, value] of [["intBig", 9007199254740992], ["intFrac", 1.5], ["intNaN", NaN], ["intInf", Infinity], ["intNull", null]] as [string, any][]) {
      try {
        IntEcho(value);
        parts.push(label + "=not-thrown");
      } catch (e) {
        parts.push(label + "=" + message(e));
      }
    }
    for (const [label, value] of [["nan", NaN], ["inf", Infinity]] as [string, number][]) {
      try {
        FloatIdentity(value);
        parts.push(label + "=not-thrown");
      } catch (e) {
        parts.push(label + "=" + message(e));
      }
    }
    parts.push("date=" + TimeMillis(new Date(1700000000000)));
    parts.push("dateStr=" + TimeMillis("2023-11-14T22:13:20Z" as any));
    parts.push("len=" + StringLen("x".repeat(20000)));
    const inherited: any = Object.create({ id: "from-proto" });
    try {
      EchoProfile(inherited);
      parts.push("proto=accepted");
    } catch (e) {
      parts.push("proto=" + message(e));
    }
    const withProto: any = { id: "ok" };
    Object.defineProperty(withProto, "__proto__", { value: "x", enumerable: true });
    try {
      EchoProfile(withProto);
      parts.push("protoOwn=accepted");
    } catch (e) {
      parts.push("protoOwn=" + message(e));
    }
    const throwing: any = {};
    Object.defineProperty(throwing, "id", { enumerable: true, get() { throw new Error("getter-boom"); } });
    try {
      EchoProfile(throwing);
      parts.push("getter=accepted");
    } catch (e) {
      parts.push("getter=" + message(e));
    }
    const hostKeys = Object.keys(globalThis).filter((k) => k.indexOf("__mygo_host_") === 0);
    const liveHosts = hostKeys.filter((k) => (globalThis as any)[k] !== undefined).join(",");
    parts.push("leaked=" + (liveHosts || "none"));
    parts.push("unusedInstalled=" + (hostKeys.length <= 1 ? "no" : "yes"));
    msg.set(parts.join("|"));
  };
  return <Column><Text>{() => msg.get()}</Text><Button onClick={run}>Run Edge</Button></Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{ID: "edge-1"})
	defer tt.Close()
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("start") }, "initial render")
	if err := tt.Click("Run Edge"); err != nil {
		t.Fatalf("Click Run Edge: %v", err)
	}
	want := strings.Join([]string{
		"ping=pong",
		`panic=service "host:edge": method "Panic": panicked: kaboom`,
		"ping2=pong",
		"int=9007199254740991",
		`intBig=service "host:edge": method "IntEcho": argument 1: integer 9007199254740992 exceeds the JavaScript safe integer range ±9007199254740991`,
		`intFrac=service "host:edge": method "IntEcho": argument 1: expected integer, got non-integer number 1.5`,
		`intNaN=service "host:edge": method "IntEcho": argument 1: non-finite number is not supported`,
		`intInf=service "host:edge": method "IntEcho": argument 1: non-finite number is not supported`,
		`intNull=service "host:edge": method "IntEcho": argument 1: expected integer, got null/undefined`,
		`nan=service "host:edge": method "FloatIdentity": argument 1: non-finite number is not supported`,
		`inf=service "host:edge": method "FloatIdentity": argument 1: non-finite number is not supported`,
		"date=1700000000000",
		"dateStr=1700000000000",
		"len=20000",
		`proto=service "host:edge": method "EchoProfile": argument 1: missing required field "id"`,
		`protoOwn=service "host:edge": method "EchoProfile": argument 1: unknown field "__proto__"`,
		"getter=bridge error (EchoProfile): invalid argument 0: Error: getter-boom",
		"leaked=none",
		"unusedInstalled=no",
	}, "|")
	waitCond(t, tt, ins, func() bool { return tt.HasExactText(want) }, "edge service results")
	closeAndDone(t, ins, tt)
}

type lifecycleOrderService struct {
	id     string
	events *[]string
	mu     *sync.Mutex
}

func (s *lifecycleOrderService) Ping() string { return "pong" }
func (s *lifecycleOrderService) Close() error {
	s.mu.Lock()
	*s.events = append(*s.events, "close:"+s.id)
	s.mu.Unlock()
	return nil
}

func TestServiceReloadEagerFactoryBeforeOldCleanup(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	var (
		mu     sync.Mutex
		events []string
	)
	if err := eng.RegisterService("host:order", func(sess mygotsx.HostSession) any {
		id := sess.ID()
		mu.Lock()
		events = append(events, "create:"+id)
		mu.Unlock()
		return &lifecycleOrderService{id: id, events: &events, mu: &mu}
	}); err != nil {
		t.Fatalf("RegisterService: %v", err)
	}
	src := mygotsx.FromBytes([]byte(fixtureModule))
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "order-1"})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	defer tt.Close()
	waitFrameUntil(t, tt, ins, func() bool { return tt.HasExactText("count: 0") }, "initial UI")

	mu.Lock()
	initial := append([]string(nil), events...)
	mu.Unlock()
	if strings.Join(initial, ",") != "create:order-1" {
		t.Fatalf("events after Load = %v, want [create:order-1]", initial)
	}

	if err := ins.Reload(context.Background(), src); err != nil {
		t.Fatalf("Reload: %v", err)
	}
	waitFrameUntil(t, tt, ins, func() bool { return tt.HasExactText("count: 0") }, "reloaded UI")
	mu.Lock()
	afterReload := append([]string(nil), events...)
	mu.Unlock()
	if strings.Join(afterReload, ",") != "create:order-1,create:order-1,close:order-1" {
		t.Fatalf("events after Reload = %v, want [create:order-1 create:order-1 close:order-1]", afterReload)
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
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error: %v", err)
	}
	mu.Lock()
	afterClose := append([]string(nil), events...)
	mu.Unlock()
	if strings.Join(afterClose, ",") != "create:order-1,create:order-1,close:order-1,close:order-1" {
		t.Fatalf("events after Close = %v", afterClose)
	}
}

type asyncIntegrationService struct {
	id           string
	onSlowStart  func()
	onSlowCancel func()
}

func (s *asyncIntegrationService) SyncEcho(v string) string { return "sync:" + v }

func (s *asyncIntegrationService) Fetch(ctx context.Context, name string) (string, error) {
	select {
	case <-time.After(25 * time.Millisecond):
		if name == "fail" {
			return "", errors.New("fetch failed")
		}
		return "hello " + name, nil
	case <-ctx.Done():
		return "", ctx.Err()
	}
}

func (s *asyncIntegrationService) PanicAsync(ctx context.Context) string { panic("boom-async") }

func (s *asyncIntegrationService) Void(ctx context.Context) {}

func (s *asyncIntegrationService) ErrOnly(ctx context.Context) error { return nil }

func (s *asyncIntegrationService) Delay(ctx context.Context, label string, ms int) (string, error) {
	select {
	case <-time.After(time.Duration(ms) * time.Millisecond):
		return label + ":" + strconv.Itoa(ms), nil
	case <-ctx.Done():
		return "", ctx.Err()
	}
}

func (s *asyncIntegrationService) Slow(ctx context.Context) (string, error) {
	if s.onSlowStart != nil {
		s.onSlowStart()
	}
	<-ctx.Done()
	if s.onSlowCancel != nil {
		s.onSlowCancel()
	}
	return "", ctx.Err()
}

func TestRegisterServiceAsyncContextPromises(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	started := make(chan struct{}, 4)
	canceled := make(chan struct{}, 4)
	if err := eng.RegisterService("host:async", func(sess mygotsx.HostSession) any {
		return &asyncIntegrationService{
			id: sess.ID(),
			onSlowStart: func() {
				select {
				case started <- struct{}{}:
				default:
				}
			},
			onSlowCancel: func() {
				select {
				case canceled <- struct{}{}:
				default:
				}
			},
		}
	}); err != nil {
		t.Fatalf("RegisterService: %v", err)
	}
	tsx := `
import { signal, Column, Text, Button } from "@mygo-tsx/core";
import { SyncEcho, Fetch, PanicAsync, Void, ErrOnly, Delay, Slow } from "host:async";
const msg = (e: unknown) => String((e as any)?.message ?? e);
export default function App() {
  const status = signal("ready");
  const error = signal("");
  const ping = signal("-");
  const runBasic = () => {
    status.set("before");
    const p: Promise<string> = Fetch("Ada");
    const isPromise = typeof (p as any)?.then === "function";
    const sync = SyncEcho("now");
    p.then((v) => { status.set("resolved:" + v + "|promise=" + isPromise + "|" + sync); error.set(""); },
           (e) => { error.set("reject:" + msg(e)); });
  };
  const runError = () => {
    Fetch("fail").then(
      () => { error.set("error:unexpected-resolve"); },
      (e) => { error.set("error:" + msg(e) + "|isError=" + String(e instanceof Error)); },
    );
  };
  const runPanic = () => {
    PanicAsync().then(
      () => { error.set("panic:unexpected-resolve"); },
      (e) => { error.set("panic:" + msg(e)); },
    );
  };
  const runVoid = () => {
    let n = 0;
    const done = () => { n++; if (n === 2) { status.set("voids:ok"); error.set(""); } };
    Void().then((v) => { if (v === undefined) done(); else error.set("void:not-undefined"); },
                (e) => { error.set("void:" + msg(e)); });
    ErrOnly().then((v) => { if (v === undefined) done(); else error.set("erronly:not-undefined"); },
                    (e) => { error.set("erronly:" + msg(e)); });
  };
  const runBad = () => {
    Fetch(123 as any).then(
      () => { error.set("arg:unexpected-resolve"); },
      (e) => { error.set("arg:" + msg(e)); },
    );
  };
  const runGetter = () => {
    const bad: any = {};
    Object.defineProperty(bad, "x", { enumerable: true, get() { throw new Error("getter-boom"); } });
    Fetch(bad).then(
      () => { error.set("getter:unexpected-resolve"); },
      (e) => { error.set("getter:" + msg(e)); },
    );
  };
  const runConcurrent = () => {
    const got: string[] = [];
    const finish = (label: string, v: string) => { got.push(label + "=" + v); if (got.length === 2) { got.sort(); status.set("concurrent:" + got.join(",")); error.set(""); } };
    Delay("one", 40).then((v) => finish("one", v), (e) => error.set("conc:" + msg(e)));
    Delay("two", 5).then((v) => finish("two", v), (e) => error.set("conc:" + msg(e)));
  };
  const runSlow = () => {
    status.set("slow:pending");
    Slow().then(
      (v) => { status.set("slow:resolved:" + v); },
      (e) => { status.set("slow:rejected:" + msg(e)); },
    );
  };
  const runPing = () => { ping.set("pong"); };
  return (
    <Column style={{ p: 10, gap: 4 }}>
      <Text style={{ fg: "fg" }}>{() => "status: " + status.get()}</Text>
      <Text style={{ fg: "danger" }}>{() => "error: " + (error.get() || "-")}</Text>
      <Text style={{ fg: "fg" }}>{() => "ping: " + ping.get()}</Text>
      <Button onClick={runBasic}>Run Basic</Button>
      <Button onClick={runError}>Run Error</Button>
      <Button onClick={runPanic}>Run Panic</Button>
      <Button onClick={runVoid}>Run Void</Button>
      <Button onClick={runBad}>Run Bad</Button>
      <Button onClick={runGetter}>Run Getter</Button>
      <Button onClick={runConcurrent}>Run Concurrent</Button>
      <Button onClick={runSlow}>Run Slow</Button>
      <Button onClick={runPing}>Ping</Button>
    </Column>
  );
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{ID: "async-1"})
	defer tt.Close()
	compiled, _, err := compiler.TransformTSX("async.tsx", tsx)
	if err != nil {
		t.Fatalf("TransformTSX: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("status: ready") && tt.HasExactText("error: -") && tt.HasExactText("ping: -")
	}, "initial async render")

	// Promise return + non-blocking loop + sync mixing.
	if err := tt.Click("Run Basic"); err != nil {
		t.Fatalf("Click Run Basic: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("status: resolved:hello Ada|promise=true|sync:now") && tt.HasExactText("error: -")
	}, "async resolve and sync mix")

	// Go error rejects as JS Error with service/method context.
	if err := tt.Click("Run Error"); err != nil {
		t.Fatalf("Click Run Error: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText(`error: error:service "host:async": method "Fetch": fetch failed|isError=true`)
	}, "async error rejection")

	// Panic rejects with the existing panic error format.
	if err := tt.Click("Run Panic"); err != nil {
		t.Fatalf("Click Run Panic: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText(`error: panic:service "host:async": method "PanicAsync": panicked: boom-async`)
	}, "async panic rejection")

	// Void and error-only return Promise<void> resolving undefined.
	if err := tt.Click("Run Void"); err != nil {
		t.Fatalf("Click Run Void: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("status: voids:ok") && tt.HasExactText("error: -")
	}, "async void results")

	// Go-side argument validation and JS conversion failures reject the Promise.
	if err := tt.Click("Run Bad"); err != nil {
		t.Fatalf("Click Run Bad: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText(`error: arg:service "host:async": method "Fetch": argument 1: expected string, got number`)
	}, "async argument validation rejection")
	if err := tt.Click("Run Getter"); err != nil {
		t.Fatalf("Click Run Getter: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText(`error: getter:bridge error (Fetch): invalid argument 0: Error: getter-boom`)
	}, "async JS conversion rejection")

	// Multiple in-flight promises settle independently.
	if err := tt.Click("Run Concurrent"); err != nil {
		t.Fatalf("Click Run Concurrent: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("status: concurrent:one=one:40,two=two:5") && tt.HasExactText("error: -")
	}, "concurrent async promises")

	// A pending async call does not block the JS loop; Reload cancels its context.
	if err := tt.Click("Run Slow"); err != nil {
		t.Fatalf("Click Run Slow: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("status: slow:pending") }, "slow pending")
	select {
	case <-started:
	case <-time.After(2 * time.Second):
		t.Fatal("Slow method did not start")
	}
	if err := tt.Click("Ping"); err != nil {
		t.Fatalf("Click Ping: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("ping: pong") && tt.HasExactText("status: slow:pending")
	}, "JS loop responsive while async pending")
	if err := ins.Reload(context.Background(), mygotsx.FromBytes(compiled)); err != nil {
		t.Fatalf("Reload: %v", err)
	}
	select {
	case <-canceled:
	case <-time.After(2 * time.Second):
		t.Fatal("Reload did not cancel in-flight async context")
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("status: ready") && tt.HasExactText("error: -") && tt.HasExactText("ping: -")
	}, "reloaded async UI reset")

	// Close cancels the reloaded Session's in-flight async call too.
	if err := tt.Click("Run Slow"); err != nil {
		t.Fatalf("Click Run Slow after reload: %v", err)
	}
	select {
	case <-started:
	case <-time.After(2 * time.Second):
		t.Fatal("Slow method after reload did not start")
	}
	closeAndDone(t, ins, tt)
	select {
	case <-canceled:
	case <-time.After(2 * time.Second):
		t.Fatal("Close did not cancel in-flight async context")
	}
}
