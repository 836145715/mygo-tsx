package main

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"mygotsx/compiler"
	"mygotsx/devbridge"
	"mygotsx/protocol"
)

func u64str(v uint64) string {
	return strconv.FormatUint(v, 10)
}

func reloadSource(label string) string {
	return `import { Column, Text } from "@mygo-tsx/core";
export default function App() { return <Column><Text>` + label + `</Text></Column>; }
`
}

func TestGoCLIDevReloadWorkflow(t *testing.T) {
	dir := t.TempDir()
	entry := writeProjectFile(t, dir, "src/ui.tsx", reloadSource("reload-v1"))
	outfile := filepath.Join(dir, "dist", "ui.js")
	manifest := filepath.Join(dir, "manifest.json")
	markerBase := filepath.Join(t.TempDir(), "callback")

	onBuild, err := callbackCommand("TestCLICallbackHelperBuild")
	if err != nil {
		t.Fatal(err)
	}
	onReload, err := callbackCommand("TestCLICallbackHelperReload")
	if err != nil {
		t.Fatal(err)
	}
	env := []string{
		"GO_CLI_TEST_HELPER=1",
		"GO_CLI_TEST_CALLBACK_LOG=" + markerBase,
	}
	proc := startCLI(t, dir, env, "dev", "src/ui.tsx",
		"--outfile", outfile,
		"--manifest", manifest,
		"--on-build", onBuild,
		"--on-reload", onReload,
	)

	initial := waitManifestEvent(t, manifest, proc.logPath, "initial reload manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Schema == 1 && ev.Mode == "reload" && ev.Generation >= 1 && ev.Outfile == outfile && ev.Entry == entry
	})
	if initial.Generation != 1 || initial.ModuleID != "" || initial.Error != "" {
		t.Fatalf("initial reload event = %+v", initial)
	}
	rawManifest := readFileMaybe(manifest)
	if !strings.Contains(rawManifest, `"moduleId": null`) || !strings.Contains(rawManifest, `"protocolVersion": 1`) || !strings.Contains(rawManifest, `"mode": "reload"`) {
		t.Fatalf("reload manifest shape = %s", rawManifest)
	}
	if !strings.Contains(readFileMaybe(outfile), "reload-v1") {
		t.Fatalf("initial artifact missing reload-v1")
	}

	buildRec := waitCallback(t, markerBase, ".build", proc.logPath, "initial on-build callback", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == "1"
	})
	reloadRec := waitCallback(t, markerBase, ".reload", proc.logPath, "initial on-reload callback", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == "1"
	})
	for _, rec := range []callbackEnvRecord{buildRec, reloadRec} {
		if rec.Schema != "1" || rec.File != outfile || rec.Entry != entry || rec.Mode != "reload" || rec.HMR != "" || rec.Error != "" || rec.ModuleID != "" {
			t.Fatalf("initial callback env = %+v", rec)
		}
		if len(rec.BuiltAt) < 20 || !strings.HasSuffix(rec.BuiltAt, "Z") {
			t.Fatalf("callback builtAt = %q", rec.BuiltAt)
		}
	}

	writeProjectFile(t, dir, "src/ui.tsx", reloadSource("reload-v2"))
	v2 := waitManifestEvent(t, manifest, proc.logPath, "reload v2 manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Generation >= 2 && strings.Contains(readFileMaybe(outfile), "reload-v2")
	})
	if v2.Mode != "reload" || v2.Outfile != outfile || v2.Entry != entry {
		t.Fatalf("v2 manifest = %+v", v2)
	}
	waitCallback(t, markerBase, ".reload", proc.logPath, "v2 on-reload callback", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == "2"
	})

	// Compile failure keeps the last good artifact and reports ok=false.
	writeProjectFile(t, dir, "src/ui.tsx", `import { Text } from "@mygo-tsx/core"; export default function App(){ return <Text>broken`)
	failed := waitManifestEvent(t, manifest, proc.logPath, "reload failure manifest", func(ev devbridge.Event) bool {
		return !ev.OK && ev.Error != "" && ev.Generation >= 2
	})
	if failed.Mode != "reload" || failed.Outfile != outfile || failed.Entry != entry {
		t.Fatalf("failed manifest = %+v", failed)
	}
	if artifact := readFileMaybe(outfile); !strings.Contains(artifact, "reload-v2") || strings.Contains(artifact, "broken") {
		t.Fatalf("failed rebuild replaced last good artifact: %q", artifact)
	}
	failRec := waitCallback(t, markerBase, ".build", proc.logPath, "failure on-build callback", func(rec callbackEnvRecord) bool {
		return rec.OK == "0" && rec.Generation == u64str(failed.Generation) && rec.Error != ""
	})
	if failRec.Schema != "1" || failRec.File != outfile || failRec.Entry != entry || failRec.Mode != "reload" {
		t.Fatalf("failure callback env = %+v", failRec)
	}
	for _, rec := range readCallbackRecords(markerBase + ".reload") {
		if rec.OK != "1" || rec.Error != "" {
			t.Fatalf("on-reload should not receive failed build: %+v", rec)
		}
	}

	// Fixing the source recovers, increments generation and rewrites artifact.
	writeProjectFile(t, dir, "src/ui.tsx", reloadSource("reload-v3"))
	fixed := waitManifestEvent(t, manifest, proc.logPath, "recovered reload manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Generation >= 3 && strings.Contains(readFileMaybe(outfile), "reload-v3")
	})
	if fixed.Mode != "reload" || fixed.Entry != entry {
		t.Fatalf("recovered manifest = %+v", fixed)
	}
	waitCallback(t, markerBase, ".reload", proc.logPath, "recovered on-reload callback", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == u64str(fixed.Generation)
	})
}

const goCLIHMRV1 = `
import { Button, Column, Text, signal } from "@mygo-tsx/core";
const count = signal(0);
export default function App() {
  return (
    <Column>
      <Button onClick={() => count.update((n: number) => n + 1)}>Inc</Button>
      <Text>{() => "go-cli-hmr-v1 count=" + count.get()}</Text>
    </Column>
  );
}
`

func TestGoCLIDevHMRWorkflow(t *testing.T) {
	dir := t.TempDir()
	writeProjectFile(t, dir, "src/ui.tsx", goCLIHMRV1)
	outfile := filepath.Join(dir, "dist", "ui.js")
	manifest := filepath.Join(dir, "manifest.json")
	markerBase := filepath.Join(t.TempDir(), "callback")

	onBuild, err := callbackCommand("TestCLICallbackHelperBuild")
	if err != nil {
		t.Fatal(err)
	}
	onReload, err := callbackCommand("TestCLICallbackHelperReload")
	if err != nil {
		t.Fatal(err)
	}
	env := []string{
		"GO_CLI_TEST_HELPER=1",
		"GO_CLI_TEST_CALLBACK_LOG=" + markerBase,
	}
	proc := startCLI(t, dir, env, "dev", "src/ui.tsx", "--hmr",
		"--outfile", outfile,
		"--manifest", manifest,
		"--on-build", onBuild,
		"--on-reload", onReload,
	)

	initial := waitManifestEvent(t, manifest, proc.logPath, "initial HMR manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Schema == 1 && ev.Mode == "hmr" && ev.Generation >= 1 && ev.UpdateFile == "" && ev.Outfile == outfile && ev.Entry == "src/ui.tsx"
	})
	if len(initial.SourceMaps) == 0 || initial.HMRGeneration != 0 || initial.Error != "" {
		t.Fatalf("initial HMR event = %+v", initial)
	}
	for _, sm := range initial.SourceMaps {
		data, err := os.ReadFile(sm.MapFile)
		if err != nil || !strings.Contains(string(data), "sourcesContent") {
			t.Fatalf("initial source map %q = %d bytes err=%v", sm.MapFile, len(data), err)
		}
	}
	artifact, err := os.ReadFile(outfile)
	if err != nil {
		t.Fatal(err)
	}
	meta, found, err := protocol.ParseMeta(artifact)
	if err != nil || !found || meta.Format != protocol.FormatHMR || meta.HMRSchema != 1 || meta.EntryID != "src/ui.tsx" {
		t.Fatalf("initial HMR artifact meta=%+v found=%v err=%v", meta, found, err)
	}
	rawInitial := readFileMaybe(manifest)
	if !strings.Contains(rawInitial, `"mode": "hmr"`) {
		t.Fatalf("initial HMR manifest = %s", rawInitial)
	}

	ins, tt := loadArtifact(t, artifact, true, "go-cli-hmr")
	defer closeArtifact(t, ins, tt)
	waitText(t, tt, ins, "go-cli-hmr-v1 count=0", "initial HMR UI")
	if err := tt.Click("Inc"); err != nil {
		t.Fatalf("Click Inc: %v", err)
	}
	waitText(t, tt, ins, "go-cli-hmr-v1 count=1", "count=1 before HMR")

	initBuild := waitCallback(t, markerBase, ".build", proc.logPath, "initial HMR on-build", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == "1" && rec.Mode == "hmr"
	})
	if initBuild.Schema != "1" || initBuild.HMR != "1" || initBuild.File != outfile || initBuild.Entry != "src/ui.tsx" ||
		initBuild.HMRGeneration != "" || initBuild.UpdateFile != "" || initBuild.UpdateManifest != "" || initBuild.Error != "" {
		t.Fatalf("initial HMR callback env = %+v", initBuild)
	}
	if len(initBuild.SourceMaps) == 0 || !strings.HasPrefix(initBuild.SourceMaps, "[") {
		t.Fatalf("initial HMR callback sourceMaps = %q", initBuild.SourceMaps)
	}
	waitCallback(t, markerBase, ".reload", proc.logPath, "initial HMR on-reload", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == "1" && rec.Mode == "hmr"
	})

	// Incremental update changes only the component body.
	v2Source := strings.Replace(goCLIHMRV1, "go-cli-hmr-v1", "go-cli-hmr-v2", 1)
	writeProjectFile(t, dir, "src/ui.tsx", v2Source)
	ev2 := waitManifestEvent(t, manifest, proc.logPath, "HMR update manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Mode == "hmr" && ev.UpdateFile != "" && ev.HMRGeneration >= 1 && ev.Generation >= 2
	})
	if ev2.Entry != "src/ui.tsx" || len(ev2.UpdateManifest) == 0 || len(ev2.SourceMaps) == 0 {
		t.Fatalf("HMR update event = %+v", ev2)
	}
	var updateManifest compiler.HMRManifest
	if err := json.Unmarshal(ev2.UpdateManifest, &updateManifest); err != nil {
		t.Fatalf("decode updateManifest: %v", err)
	}
	if updateManifest.HMRSchema != 1 || updateManifest.Generation != ev2.HMRGeneration || updateManifest.Entry != "src/ui.tsx" {
		t.Fatalf("updateManifest = %+v (event hmrGeneration=%d)", updateManifest, ev2.HMRGeneration)
	}
	wantUpdateFile := filepath.Join(filepath.Dir(outfile), filepath.Base(outfile)+".update."+u64str(ev2.HMRGeneration)+".js")
	if ev2.UpdateFile != wantUpdateFile {
		t.Fatalf("updateFile = %q want %q", ev2.UpdateFile, wantUpdateFile)
	}
	if script := readFileMaybe(ev2.UpdateFile); !strings.Contains(script, "__hmr.begin(") {
		t.Fatalf("update payload missing begin call: %q", script)
	}
	for _, sm := range ev2.SourceMaps {
		data, err := os.ReadFile(sm.MapFile)
		if err != nil || !strings.Contains(string(data), "sourcesContent") {
			t.Fatalf("update source map %q = %d bytes err=%v", sm.MapFile, len(data), err)
		}
	}
	host := &devbridge.Host{Instance: ins, ReloadTimeout: 5 * time.Second}
	res2 := host.Apply(context.Background(), ev2)
	if res2.Err != nil || !res2.HotUpdated || res2.Reloaded || res2.Fallback {
		t.Fatalf("apply HMR update = %+v", res2)
	}
	waitText(t, tt, ins, "go-cli-hmr-v2 count=1", "HMR v2 with preserved state")
	updateRec := waitCallback(t, markerBase, ".build", proc.logPath, "HMR update on-build", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == u64str(ev2.Generation) && rec.UpdateFile == ev2.UpdateFile
	})
	if updateRec.HMR != "1" || updateRec.Mode != "hmr" || updateRec.HMRGeneration != u64str(ev2.HMRGeneration) ||
		updateRec.File != outfile || updateRec.Entry != "src/ui.tsx" || updateRec.Error != "" {
		t.Fatalf("HMR update callback env = %+v", updateRec)
	}
	var envManifest compiler.HMRManifest
	if err := json.Unmarshal([]byte(updateRec.UpdateManifest), &envManifest); err != nil || envManifest.Generation != ev2.HMRGeneration {
		t.Fatalf("callback updateManifest = %q err=%v", updateRec.UpdateManifest, err)
	}
	var envMaps []devbridge.SourceMapRef
	if err := json.Unmarshal([]byte(updateRec.SourceMaps), &envMaps); err != nil || len(envMaps) == 0 {
		t.Fatalf("callback sourceMaps = %q err=%v", updateRec.SourceMaps, err)
	}

	// Compile error: manifest ok=false, last good artifact stays, host keeps UI.
	lastGoodBootstrap := readFileMaybe(outfile)
	writeProjectFile(t, dir, "src/ui.tsx", `export default function App( {`)
	errEv := waitManifestEvent(t, manifest, proc.logPath, "HMR compile failure event", func(ev devbridge.Event) bool {
		return !ev.OK && ev.Mode == "hmr" && ev.Error != "" && ev.Generation == ev2.Generation
	})
	if errEv.Entry != "src/ui.tsx" {
		t.Fatalf("failed HMR event = %+v", errEv)
	}
	if bootstrap := readFileMaybe(outfile); bootstrap != lastGoodBootstrap {
		t.Fatalf("failed HMR build replaced last good bootstrap")
	}
	errRes := host.Apply(context.Background(), errEv)
	var ce *protocol.CompileError
	if !errors.As(errRes.Err, &ce) || errRes.HotUpdated || errRes.Reloaded {
		t.Fatalf("apply failed HMR event = %+v", errRes)
	}
	tt.Frame()
	if !strings.Contains(strings.Join(tt.Texts(), " | "), "go-cli-hmr-v2 count=1") {
		t.Fatalf("compile failure changed UI: %q", tt.Texts())
	}
	failRec := waitCallback(t, markerBase, ".build", proc.logPath, "HMR failure on-build", func(rec callbackEnvRecord) bool {
		return rec.OK == "0" && rec.Mode == "hmr" && rec.Error != "" && rec.Generation == u64str(ev2.Generation)
	})
	if failRec.HMR != "" || failRec.UpdateFile != "" || failRec.UpdateManifest != "" || failRec.SourceMaps != "" {
		t.Fatalf("HMR failure callback env = %+v", failRec)
	}

	// Fix after failure: update continues from the last good build and keeps state.
	v3Source := strings.Replace(goCLIHMRV1, "go-cli-hmr-v1", "go-cli-hmr-v3", 1)
	writeProjectFile(t, dir, "src/ui.tsx", v3Source)
	ev3 := waitManifestEvent(t, manifest, proc.logPath, "recovered HMR update manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Mode == "hmr" && ev.UpdateFile != "" && ev.HMRGeneration > ev2.HMRGeneration
	})
	res3 := host.Apply(context.Background(), ev3)
	if res3.Err != nil || !res3.HotUpdated || res3.Fallback {
		t.Fatalf("apply recovered HMR update = %+v", res3)
	}
	waitText(t, tt, ins, "go-cli-hmr-v3 count=1", "recovered HMR UI with preserved state")
}
