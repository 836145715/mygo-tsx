package compiler_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/protocol"
)

const simpleTSX = `
import { signal, Column, Row, Text, Button } from "@mygo-tsx/core";

export default function App(props: any) {
  const n = signal(Number(props.start ?? 0));
  return (
    <Column style={{ p: 8, gap: 4 }}>
      <Text>{"TSX: "}{() => n.get()}</Text>
      <Button onClick={() => n.update((v) => v + 1)}>Add</Button>
    </Column>
  );
}
`

func TestTransformTSXHeaderAndLoadRender(t *testing.T) {
	out, diags, err := compiler.TransformTSX("demo.tsx", simpleTSX)
	if err != nil {
		t.Fatalf("TransformTSX: %v", err)
	}
	if len(diags) != 0 {
		t.Fatalf("unexpected diagnostics: %+v", diags)
	}
	meta, found, err := protocol.ParseMeta(out)
	if err != nil || !found {
		t.Fatalf("ParseMeta: found=%v err=%v", found, err)
	}
	if meta.ProtocolVersion != protocol.ProtocolVersion {
		t.Fatalf("protocolVersion = %d", meta.ProtocolVersion)
	}
	if !strings.Contains(string(out), "__mygo_mount") || !strings.Contains(string(out), "__mygo_bridge") {
		t.Fatalf("compiled output missing expected entry/bridge markers")
	}
	// The artifact imports only the virtual bridge module, not node_modules.
	if strings.Contains(string(out), "node_modules") {
		t.Fatal("compiled output references node_modules")
	}

	engine := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, err := compiler.LoadTSX(context.Background(), engine, "demo.tsx", simpleTSX, mygotsx.MountOptions{
		Props: map[string]any{"start": float64(4)},
	})
	if err != nil {
		t.Fatalf("LoadTSX: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 320, 200)
	defer tt.Close()
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		if tt.HasExactText("TSX: 4") {
			break
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("instance error: %v", err)
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out; texts=%q", tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
	if err := tt.Click("Add"); err != nil {
		t.Fatal(err)
	}
	deadline = time.Now().Add(2 * time.Second)
	for {
		tt.Frame()
		if tt.HasExactText("TSX: 5") {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("click did not update; texts=%q", tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
	if err := ins.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
}

func TestPhase2CompilerTransformLatency(t *testing.T) {
	// Warm up esbuild once.
	if _, _, err := compiler.TransformTSX("warm.tsx", simpleTSX); err != nil {
		t.Fatal(err)
	}
	const n = 20
	start := time.Now()
	for i := 0; i < n; i++ {
		if _, _, err := compiler.TransformTSX("demo.tsx", simpleTSX); err != nil {
			t.Fatal(err)
		}
	}
	t.Logf("TransformTSX avg=%v over %d in-memory compiles", time.Since(start)/n, n)
}

func TestTransformTSXDiagnosticsStructured(t *testing.T) {
	out, diags, err := compiler.TransformTSX("broken.tsx", "export default function App() { return <Column><Text>oops</Text>; }")
	if out != nil {
		t.Fatal("expected nil output on compile error")
	}
	var ce *protocol.CompileError
	if !errors.As(err, &ce) {
		t.Fatalf("err = %T (%v), want *protocol.CompileError", err, err)
	}
	if protocol.CodeOf(err) != protocol.CodeCompile {
		t.Fatalf("code = %q", protocol.CodeOf(err))
	}
	if ce.Line == 0 || ce.Message == "" {
		t.Fatalf("compile error fields = %+v", ce)
	}
	if len(diags) == 0 || diags[0].Line == 0 || diags[0].Text == "" {
		t.Fatalf("diagnostics = %+v", diags)
	}
	// File may be the display filename or absolute path; it must name the file.
	if !strings.Contains(diags[0].File, "broken.tsx") {
		t.Fatalf("diagnostic file = %q", diags[0].File)
	}
	// LoadTSX surfaces the same structured error and does not panic.
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
	_, err = compiler.LoadTSX(context.Background(), engine, "broken.tsx", "export default function App() { return <div>; }", mygotsx.MountOptions{})
	if !errors.As(err, &ce) {
		t.Fatalf("LoadTSX err = %T (%v), want *protocol.CompileError", err, err)
	}
}
