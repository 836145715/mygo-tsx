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
