package mygotsx_test

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"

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
