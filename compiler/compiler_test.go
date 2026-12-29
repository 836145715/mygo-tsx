package compiler_test

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"testing/fstest"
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

func TestTransformTSXRejectsLocalFileImports(t *testing.T) {
	dir := t.TempDir()
	secretPath := filepath.Join(dir, "secret.json")
	marker := "MYGO_TSX_SECRET_MARKER_8f3a9c"
	if err := os.WriteFile(secretPath, []byte(`{"token":"`+marker+`"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	tsxPath := filepath.Join(dir, "ui.tsx")
	specifiers := []string{
		"../secret.json",
		"./secret.json",
		secretPath,
		filepath.ToSlash(secretPath),
		"file:///" + filepath.ToSlash(secretPath),
	}
	var ce *protocol.CompileError
	for _, spec := range specifiers {
		src := "import cfg from " + strconv.Quote(spec) + ";\nexport default function App() { return <Text>{String(cfg)}</Text>; }\n"
		out, diags, err := compiler.TransformTSX(tsxPath, src)
		if err == nil {
			t.Fatalf("import %q unexpectedly compiled (%d bytes, %d diags)", spec, len(out), len(diags))
		}
		if out != nil {
			t.Fatalf("import %q returned output on failure", spec)
		}
		if !errors.As(err, &ce) {
			t.Fatalf("import %q err = %T (%v), want *protocol.CompileError", spec, err, err)
		}
		if protocol.CodeOf(err) != protocol.CodeCompile {
			t.Fatalf("import %q code = %q, want compile", spec, protocol.CodeOf(err))
		}
		if !strings.Contains(strings.ToLower(ce.Message), "not allowed") {
			t.Fatalf("import %q message = %q, want clear not-allowed error", spec, ce.Message)
		}
		for _, d := range diags {
			if strings.Contains(d.Text, marker) {
				t.Fatalf("import %q leaked file content in diagnostic: %+v", spec, d)
			}
		}
		if strings.Contains(ce.Message, marker) || strings.Contains(fmt.Sprint(diags), marker) {
			t.Fatalf("import %q leaked secret marker", spec)
		}
	}
	// A cancelable context is honored, and oversized sources are rejected.
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	_, _, err := compiler.TransformTSXContext(ctx, tsxPath, simpleTSX)
	var te *protocol.TimeoutError
	if !errors.As(err, &te) || protocol.CodeOf(err) != protocol.CodeTimeout {
		t.Fatalf("canceled ctx err = %T (%v), want TimeoutError", err, err)
	}
	_, _, err = compiler.TransformTSX(tsxPath, strings.Repeat(" ", compiler.MaxTransformSourceBytes+1))
	if !errors.As(err, &ce) || !strings.Contains(ce.Message, "too large") {
		t.Fatalf("oversized source err = %T (%v), want CompileError too large", err, err)
	}
	// Registered host module specifiers remain external (no disk read) and
	// resolve at Load time.
	hostTSX := `import { who } from "host:who";
export default function App() { return <Text>{who()}</Text>; }`
	hostOut, _, err := compiler.TransformTSX(tsxPath, hostTSX)
	if err != nil {
		t.Fatalf("host import should stay external: %v", err)
	}
	if !strings.Contains(string(hostOut), "host:who") {
		t.Fatalf("compiled output lost external host specifier")
	}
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

func TestTransformFSRelativeImportsAndLoad(t *testing.T) {
	srcFS := fstest.MapFS{
		"src/ui.tsx": {Data: []byte(`
import { signal, Column, Row, Text, Button } from "@mygo-tsx/core";
import { Card } from "./components/Card";
import { label } from "./format";

export default function App() {
  const n = signal(0);
  return (
    <Column style={{ p: 8, gap: 4 }}>
      <Text>{"FS: "}{() => label(n.get())}</Text>
      <Card title="card" />
      <Button onClick={() => n.update((v) => v + 1)}>Add</Button>
    </Column>
  );
}
`)},
		"src/components/Card.tsx": {Data: []byte(`
import { Text } from "@mygo-tsx/core";
export function Card(props: { title: string }) {
  return <Text>{"Card: " + props.title}</Text>;
}
`)},
		"src/format.ts": {Data: []byte(`
export function label(n: number): string {
  return "count=" + n;
}
`)},
	}
	out, diags, err := compiler.TransformFS(context.Background(), srcFS, "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFS: %v (diags=%+v)", err, diags)
	}
	if len(diags) != 0 {
		t.Fatalf("unexpected diagnostics: %+v", diags)
	}
	if _, found, err := protocol.ParseMeta(out); err != nil || !found {
		t.Fatalf("compiled artifact missing protocol header: found=%v err=%v", found, err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(context.Background(), mygotsx.FromBytesNamed("ui.js", out), mygotsx.MountOptions{})
	if err != nil {
		t.Fatalf("Load compiled FS artifact: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 360, 220)
	defer tt.Close()
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		if tt.HasExactText("FS: count=0") && tt.HasExactText("Card: card") {
			break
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
		if tt.HasExactText("FS: count=1") {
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

func TestTransformFSPackageAndErrors(t *testing.T) {
	uiFS := fstest.MapFS{
		"src/ui.tsx": {Data: []byte(`
import { Text } from "@mygo-tsx/core";
import { Hello } from "mygoui-tsx";
export default function App() {
  return <Text>{Hello("pkg")}</Text>;
}
`)},
	}
	pkgFS := fstest.MapFS{
		"src/index.ts": {Data: []byte(`
export { Hello } from "./hello";
`)},
		"src/hello.ts": {Data: []byte(`
export function Hello(name: string) { return "Hello " + name; }
`)},
	}
	out, _, err := compiler.TransformFS(context.Background(), uiFS, "src/ui.tsx", compiler.PackageSource{Specifier: "mygoui-tsx", FS: pkgFS})
	if err != nil {
		t.Fatalf("TransformFS with package: %v", err)
	}
	if strings.Contains(string(out), "mygoui-tsx") {
		t.Fatalf("package import was left external in compiled output")
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(context.Background(), mygotsx.FromBytesNamed("ui.js", out), mygotsx.MountOptions{})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 240, 120)
	defer tt.Close()
	deadline := time.Now().Add(2 * time.Second)
	for {
		tt.Frame()
		if tt.HasExactText("Hello pkg") {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out; texts=%q", tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
	_ = ins.Close()
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}

	var ce *protocol.CompileError
	// Missing relative module -> structured compile error naming the file.
	broken := fstest.MapFS{
		"src/ui.tsx": {Data: []byte(`import { X } from "./missing"; export default function App() { return <X />; }`)},
	}
	_, _, err = compiler.TransformFS(context.Background(), broken, "src/ui.tsx")
	if !errors.As(err, &ce) || protocol.CodeOf(err) != protocol.CodeCompile {
		t.Fatalf("missing import err = %T (%v), want CompileError", err, err)
	}
	// Entry missing and absolute/file-scheme imports are rejected clearly.
	_, _, err = compiler.TransformFS(context.Background(), uiFS, "src/nope.tsx")
	if !errors.As(err, &ce) {
		t.Fatalf("missing entry err = %T (%v), want CompileError", err, err)
	}
	for _, spec := range []string{"/abs/secret.ts", "file:///secret.ts", "https://example.com/x.js"} {
		bad := fstest.MapFS{
			"src/ui.tsx": {Data: []byte("import x from " + strconv.Quote(spec) + "; export default function App() { return <Text>{x}</Text>; }")},
		}
		_, _, err = compiler.TransformFS(context.Background(), bad, "src/ui.tsx")
		if !errors.As(err, &ce) || protocol.CodeOf(err) != protocol.CodeCompile {
			t.Fatalf("import %q err = %T (%v), want CompileError", spec, err, err)
		}
		if !strings.Contains(strings.ToLower(ce.Message), "not allowed") {
			t.Fatalf("import %q message = %q", spec, ce.Message)
		}
	}
	// Canceled context yields TimeoutError.
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	_, _, err = compiler.TransformFS(ctx, uiFS, "src/ui.tsx")
	var te *protocol.TimeoutError
	if !errors.As(err, &te) || protocol.CodeOf(err) != protocol.CodeTimeout {
		t.Fatalf("canceled TransformFS err = %T (%v), want TimeoutError", err, err)
	}
	// Syntax errors carry the FS path rather than an internal namespace prefix.
	syntax := fstest.MapFS{
		"src/ui.tsx": {Data: []byte("export default function App() { return <Column>; }")},
	}
	_, diags, err := compiler.TransformFS(context.Background(), syntax, "src/ui.tsx")
	if !errors.As(err, &ce) {
		t.Fatalf("syntax err = %T (%v), want CompileError", err, err)
	}
	if len(diags) == 0 || !strings.Contains(diags[0].File, "src/ui.tsx") || strings.Contains(diags[0].File, "mygo-tsx-fs:") {
		t.Fatalf("diagnostic file = %+v, want src/ui.tsx without namespace prefix", diags)
	}
}
