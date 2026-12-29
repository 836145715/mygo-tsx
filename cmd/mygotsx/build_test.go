package main

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"mygotsx/protocol"
)

const simpleUI = `import { Column, Text } from "@mygo-tsx/core";
export default function App() { return <Column><Text>hello-cli</Text></Column>; }
`

func writeProjectFile(t *testing.T, dir, name, content string) string {
	t.Helper()
	full := filepath.Join(dir, filepath.FromSlash(name))
	if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(full, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
	return full
}

func TestBuildOnceDefaultReleaseModuleIDAndHMR(t *testing.T) {
	dir := t.TempDir()
	entry := writeProjectFile(t, dir, "src/ui.tsx", simpleUI)
	outfile := filepath.Join(dir, "dist", "ui.js")

	code, err := buildOnce(context.Background(), buildOptions{cwd: dir, entry: entry, outfile: outfile, write: true})
	if err != nil {
		t.Fatal(err)
	}
	meta, found, err := protocol.ParseMeta(code)
	if err != nil || !found || meta.ProtocolVersion != 1 || meta.MinEngineVersion != "0.4.0" || meta.ModuleID != "" || meta.Format != "" {
		t.Fatalf("default meta=%+v found=%v err=%v", meta, found, err)
	}
	if !strings.Contains(string(code), "__mygo_devtools_set_enabled") || !strings.Contains(string(code), "__mygo_devtools_snapshot") {
		t.Fatalf("default artifact missing devtools helper exports")
	}
	if onDisk, err := os.ReadFile(outfile); err != nil || !bytes.Equal(onDisk, code) {
		t.Fatalf("outfile mismatch err=%v", err)
	}

	withID, err := buildOnce(context.Background(), buildOptions{cwd: dir, entry: entry, outfile: outfile, moduleID: "demo-module"})
	if err != nil {
		t.Fatal(err)
	}
	if meta, found, err := protocol.ParseMeta(withID); err != nil || !found || meta.ModuleID != "demo-module" {
		t.Fatalf("moduleId meta=%+v found=%v err=%v", meta, found, err)
	}

	hostEntry := writeProjectFile(t, dir, "src/host.tsx", `import { callHost } from "host:demo";
import { Column, Text } from "@mygo-tsx/core";
export default function App() { return <Column><Text>{String(callHost())}</Text></Column>; }
`)
	rel, err := buildOnce(context.Background(), buildOptions{cwd: dir, entry: hostEntry, outfile: outfile, release: true, moduleID: "rel-mod"})
	if err != nil {
		t.Fatal(err)
	}
	relMeta, found, err := protocol.ParseMeta(rel)
	if err != nil || !found || relMeta.ProtocolVersion != 1 || relMeta.MinEngineVersion != "0.4.0" || relMeta.ModuleID != "rel-mod" {
		t.Fatalf("release meta=%+v found=%v err=%v", relMeta, found, err)
	}
	if !strings.Contains(string(rel), `from "host:demo"`) {
		t.Fatalf("release artifact dropped bare host module import")
	}
	for _, marker := range []string{
		"mygo-tsx-hmr",
		"__createHMRKernel",
		"globalThis.__mygo_hmr",
		"__mygo_devtools_set_enabled",
		"__mygo_devtools_snapshot",
		"__mygo_core_metrics",
		"sourceMappingURL",
		"sourcesContent",
	} {
		if strings.Contains(string(rel), marker) {
			t.Fatalf("release artifact leaked %q", marker)
		}
	}

	hmrCode, err := buildOnce(context.Background(), buildOptions{cwd: dir, entry: entry, outfile: outfile, hmr: true})
	if err != nil {
		t.Fatal(err)
	}
	hmrMeta, found, err := protocol.ParseMeta(hmrCode)
	if err != nil || !found || hmrMeta.Format != protocol.FormatHMR || hmrMeta.HMRSchema != 1 || hmrMeta.EntryID != "src/ui.tsx" {
		t.Fatalf("hmr meta=%+v found=%v err=%v", hmrMeta, found, err)
	}
	if hmrMeta.ModuleID != "" || !strings.Contains(string(hmrCode), `module("src/ui.tsx"`) {
		t.Fatalf("hmr bootstrap missing module/meta: %+v", hmrMeta)
	}
	hmrWithID, err := buildOnce(context.Background(), buildOptions{cwd: dir, entry: entry, outfile: outfile, hmr: true, moduleID: "hmr-mod"})
	if err != nil {
		t.Fatal(err)
	}
	if m, _, err := protocol.ParseMeta(hmrWithID); err != nil || m.ModuleID != "hmr-mod" {
		t.Fatalf("hmr moduleId meta=%+v err=%v", m, err)
	}

	if _, err := buildOnce(context.Background(), buildOptions{cwd: dir, entry: entry, outfile: outfile, hmr: true, release: true}); err == nil || !strings.Contains(err.Error(), "mutually exclusive") {
		t.Fatalf("hmr+release error = %v", err)
	}
	missing := filepath.Join(dir, "missing.tsx")
	if _, err := buildOnce(context.Background(), buildOptions{cwd: dir, entry: missing, outfile: outfile}); err == nil || !strings.Contains(err.Error(), "entry file not found") {
		t.Fatalf("missing entry error = %v", err)
	}
}

func TestBuildOnceCompileError(t *testing.T) {
	dir := t.TempDir()
	entry := writeProjectFile(t, dir, "src/ui.tsx", `import { Text } from "@mygo-tsx/core"; export default function App(){ return <Text>broken`)
	outfile := filepath.Join(dir, "dist", "ui.js")
	_, err := buildOnce(context.Background(), buildOptions{cwd: dir, entry: entry, outfile: outfile, write: true})
	if err == nil {
		t.Fatal("expected compile error")
	}
	if _, statErr := os.Stat(outfile); !os.IsNotExist(statErr) {
		t.Fatalf("failed build should not write outfile (stat err=%v)", statErr)
	}
	if !strings.Contains(formatErrorMessage(err), "src/ui.tsx") {
		t.Fatalf("formatted error = %q", formatErrorMessage(err))
	}
}

func TestBuildCommandOutputAndExitCodes(t *testing.T) {
	dir := t.TempDir()
	entry := writeProjectFile(t, dir, "src/ui.tsx", simpleUI)
	outfile := filepath.Join(dir, "dist", "ui.js")
	var out, errBuf bytes.Buffer
	if code := run([]string{"build", entry, "--outfile", outfile, "--release"}, &out, &errBuf); code != 0 {
		t.Fatalf("build exit=%d stdout=%q stderr=%q", code, out.String(), errBuf.String())
	}
	if !strings.Contains(out.String(), "built") || !strings.Contains(out.String(), ", release)") || !strings.Contains(out.String(), "protocol 1") {
		t.Fatalf("build stdout = %q", out.String())
	}
	if _, err := os.Stat(outfile); err != nil {
		t.Fatal(err)
	}
	bad := writeProjectFile(t, dir, "src/bad.tsx", `<not-tsx`)
	out.Reset()
	errBuf.Reset()
	if code := run([]string{"build", bad, "--outfile", filepath.Join(dir, "dist", "bad.js")}, &out, &errBuf); code != 1 {
		t.Fatalf("bad build exit=%d", code)
	}
	if !strings.Contains(errBuf.String(), "mygo-tsx: compile error:") {
		t.Fatalf("bad build stderr = %q", errBuf.String())
	}
}
