package main

import (
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"mygotsx/compiler"
	"mygotsx/devbridge"
	"mygotsx/protocol"
)

const cliSampleUI = `import { Button, Column, Text, signal } from "@mygo-tsx/core";
import { label } from "./lib";
const n = signal(0);
export default function App() {
  return (
    <Column>
      <Button onClick={() => n.update((v: number) => v + 1)}>Add</Button>
      <Text>{() => label(n.get())}</Text>
    </Column>
  );
}
`

const cliSampleLib = `export function label(n: number): string { return "cli-sample=" + n; }
`

func writeCLIProject(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	writeProjectFile(t, dir, "src/ui.tsx", cliSampleUI)
	writeProjectFile(t, dir, "src/lib.ts", cliSampleLib)
	return dir
}

func runCLICommand(t *testing.T, dir, program string, args ...string) (string, int, bool) {
	t.Helper()
	cmd := exec.Command(program, args...)
	cmd.Dir = dir
	cmd.WaitDelay = 2 * time.Second
	out, err := cmd.CombinedOutput()
	if err == nil {
		return string(out), 0, true
	}
	if ee, ok := err.(*exec.ExitError); ok {
		return string(out), ee.ExitCode(), false
	}
	t.Fatalf("run %s %v: %v", program, args, err)
	return "", 1, false
}

func hmrModuleHeaderLines(code string) []string {
	var out []string
	for _, line := range strings.Split(code, "\n") {
		if strings.Contains(line, ".module(") && strings.Contains(line, "function (module, exports, require) {") {
			out = append(out, strings.TrimSpace(line))
		}
	}
	return out
}

func TestCLIBuildArtifactModes(t *testing.T) {
	dir := writeCLIProject(t)

	type buildCase struct {
		name     string
		args     []string
		wantMode string
		hmr      bool
		moduleID string
	}
	cases := []buildCase{
		{name: "default"},
		{name: "release", args: []string{"--release"}, wantMode: ", release"},
		{name: "moduleId", args: []string{"--module-id", "cli-mod"}, moduleID: "cli-mod"},
		{name: "hmr", args: []string{"--hmr"}, wantMode: ", HMR schema 1 (development)", hmr: true},
		{name: "hmrModuleId", args: []string{"--hmr", "--module-id", "cli-hmr"}, wantMode: ", HMR schema 1 (development)", hmr: true, moduleID: "cli-hmr"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			outfile := "dist/" + tc.name + ".js"
			stdout, code, ok := runCLICommand(t, dir, cliBinary, append([]string{"build", "src/ui.tsx", "--outfile", outfile}, tc.args...)...)
			if !ok || code != 0 {
				t.Fatalf("build failed: code=%d ok=%v out=%q", code, ok, stdout)
			}
			if !strings.HasPrefix(stdout, "mygo-tsx: built ") {
				t.Fatalf("stdout = %q", stdout)
			}
			if tc.wantMode != "" && !strings.Contains(stdout, tc.wantMode) {
				t.Fatalf("mode marker missing: stdout=%q want=%q", stdout, tc.wantMode)
			}
			if tc.wantMode == "" && (strings.Contains(stdout, ", release") || strings.Contains(stdout, "HMR schema")) {
				t.Fatalf("unexpected mode marker in stdout: %q", stdout)
			}
			artifact, err := os.ReadFile(filepath.Join(dir, filepath.FromSlash(outfile)))
			if err != nil {
				t.Fatal(err)
			}
			meta, found, err := protocol.ParseMeta(artifact)
			if err != nil || !found {
				t.Fatalf("ParseMeta: found=%v err=%v", found, err)
			}
			if meta.ProtocolVersion != 1 || meta.MinEngineVersion != "0.5.0" {
				t.Fatalf("meta protocol fields = %+v", meta)
			}
			if meta.ModuleID != tc.moduleID {
				t.Fatalf("moduleId meta = %q want %q", meta.ModuleID, tc.moduleID)
			}
			if tc.hmr {
				if meta.Format != protocol.FormatHMR || meta.HMRSchema != 1 || meta.EntryID != "src/ui.tsx" {
					t.Fatalf("HMR meta = %+v", meta)
				}
				headers := hmrModuleHeaderLines(string(artifact))
				if len(headers) < 2 || !strings.Contains(string(artifact), `"src/ui.tsx"`) || !strings.Contains(string(artifact), `"src/lib.ts"`) {
					t.Fatalf("HMR module headers=%q", headers)
				}
				if !strings.Contains(string(artifact), "sourcesContent") {
					t.Fatalf("HMR artifact missing embedded source maps")
				}
			} else {
				if meta.Format != "" || meta.HMRSchema != 0 || meta.EntryID != "" {
					t.Fatalf("non-HMR meta = %+v", meta)
				}
				for _, marker := range []string{"__mygo_mount", "__mygo_dispatch", "__mygo_tsx_meta__"} {
					if !strings.Contains(string(artifact), marker) {
						t.Fatalf("artifact missing required export %q", marker)
					}
				}
				for _, marker := range []string{"mygo-tsx-hmr", "__createHMRKernel", "globalThis.__mygo_hmr", "sourceMappingURL", "sourcesContent"} {
					if strings.Contains(string(artifact), marker) {
						t.Fatalf("non-HMR artifact leaked %q", marker)
					}
				}
				if tc.name == "default" {
					if !strings.Contains(string(artifact), "__mygo_devtools_set_enabled") {
						t.Fatalf("default artifact missing devtools exports")
					}
				}
				if tc.name == "release" {
					for _, marker := range []string{
						"mygo-tsx-hmr", "__createHMRKernel", "globalThis.__mygo_hmr",
						"__mygo_devtools_set_enabled", "__mygo_devtools_snapshot", "__mygo_core_metrics",
						"sourceMappingURL", "sourcesContent",
					} {
						if strings.Contains(string(artifact), marker) {
							t.Fatalf("release artifact leaked %q", marker)
						}
					}
				}
			}

			// The built artifact loads and renders in the runtime.
			ins, tt := loadArtifact(t, artifact, tc.hmr, "cli-build-"+tc.name)
			waitText(t, tt, ins, "cli-sample=0", tc.name+" artifact render")
			if err := tt.Click("Add"); err != nil {
				t.Fatalf("click Add: %v", err)
			}
			waitText(t, tt, ins, "cli-sample=1", tc.name+" artifact click")
			closeArtifact(t, ins, tt)
		})
	}
}

func TestCLIBuildErrors(t *testing.T) {
	dir := writeCLIProject(t)

	t.Run("mutualExclusion", func(t *testing.T) {
		out, code, ok := runCLICommand(t, dir, cliBinary, "build", "src/ui.tsx", "--hmr", "--release")
		if ok || code == 0 {
			t.Fatalf("mutually exclusive flags should fail: code=%d out=%q", code, out)
		}
		if !strings.Contains(out, "mutually exclusive") {
			t.Fatalf("mutually exclusive message = %q", out)
		}
	})

	t.Run("missingEntry", func(t *testing.T) {
		out, code, ok := runCLICommand(t, dir, cliBinary, "build", "src/missing.tsx", "--outfile", "dist/missing.js")
		if ok || code == 0 {
			t.Fatalf("missing entry should fail: code=%d out=%q", code, out)
		}
		if !strings.Contains(out, "entry file not found") {
			t.Fatalf("missing entry message = %q", out)
		}
	})
}

func TestCLIDevInitialFailureRecovers(t *testing.T) {
	dir := t.TempDir()
	writeProjectFile(t, dir, "src/ui.tsx", `import { Text } from "@mygo-tsx/core"; export default function App(){ return <Text>broken`)
	outfile := filepath.Join(dir, "dist", "ui.js")
	manifest := filepath.Join(dir, "manifest.json")
	entry := filepath.Join(dir, "src", "ui.tsx")
	markerBase := filepath.Join(t.TempDir(), "callback")
	onBuild, err := callbackCommand("TestCLICallbackHelperBuild")
	if err != nil {
		t.Fatal(err)
	}
	onReload, err := callbackCommand("TestCLICallbackHelperReload")
	if err != nil {
		t.Fatal(err)
	}
	env := []string{"GO_CLI_TEST_HELPER=1", "GO_CLI_TEST_CALLBACK_LOG=" + markerBase}
	proc := startCLI(t, dir, env, "dev", "src/ui.tsx",
		"--outfile", outfile,
		"--manifest", manifest,
		"--on-build", onBuild,
		"--on-reload", onReload,
	)

	failed := waitManifestEvent(t, manifest, proc.logPath, "initial failed reload manifest", func(ev devbridge.Event) bool {
		return !ev.OK && ev.Schema == 1 && ev.Mode == "reload" && ev.Generation == 0 && ev.Error != ""
	})
	if failed.Outfile != outfile || failed.Entry != entry {
		t.Fatalf("failed initial manifest = %+v", failed)
	}
	failRec := waitCallback(t, markerBase, ".build", proc.logPath, "initial failure on-build", func(rec callbackEnvRecord) bool {
		return rec.OK == "0" && rec.Generation == "0" && rec.Error != ""
	})
	if failRec.Schema != "1" || failRec.File != outfile || failRec.Entry != entry || failRec.Mode != "reload" {
		t.Fatalf("initial failure callback env = %+v", failRec)
	}
	if recs := readCallbackRecords(markerBase + ".reload"); len(recs) != 0 {
		t.Fatalf("on-reload should not run for failed initial build: %+v", recs)
	}
	if _, err := os.Stat(outfile); !os.IsNotExist(err) {
		t.Fatalf("failed initial build wrote outfile (stat err=%v)", err)
	}

	writeProjectFile(t, dir, "src/ui.tsx", reloadSource("recovered-v1"))
	recovered := waitManifestEvent(t, manifest, proc.logPath, "recovered reload manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Schema == 1 && ev.Mode == "reload" && ev.Generation == 1 && ev.Error == ""
	})
	if recovered.Outfile != outfile || recovered.Entry != entry {
		t.Fatalf("recovered manifest = %+v", recovered)
	}
	waitCallback(t, markerBase, ".reload", proc.logPath, "recovered on-reload", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == "1"
	})
	if artifact := readFileMaybe(outfile); !strings.Contains(artifact, "recovered-v1") {
		t.Fatalf("recovered artifact = %q", artifact)
	}
}

func TestCLIDevHMRInitialFailureRecovers(t *testing.T) {
	dir := t.TempDir()
	writeProjectFile(t, dir, "src/ui.tsx", `export default function App( {`)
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
	env := []string{"GO_CLI_TEST_HELPER=1", "GO_CLI_TEST_CALLBACK_LOG=" + markerBase}
	proc := startCLI(t, dir, env, "dev", "src/ui.tsx", "--hmr",
		"--outfile", outfile,
		"--manifest", manifest,
		"--on-build", onBuild,
		"--on-reload", onReload,
	)

	failed := waitManifestEvent(t, manifest, proc.logPath, "initial failed HMR manifest", func(ev devbridge.Event) bool {
		return !ev.OK && ev.Schema == 1 && ev.Mode == "hmr" && ev.Generation == 0 && ev.Error != ""
	})
	if failed.Outfile != outfile || failed.Entry != "src/ui.tsx" {
		t.Fatalf("failed initial HMR manifest = %+v", failed)
	}
	failRec := waitCallback(t, markerBase, ".build", proc.logPath, "initial HMR failure on-build", func(rec callbackEnvRecord) bool {
		return rec.OK == "0" && rec.Generation == "0" && rec.Error != "" && rec.Mode == "hmr"
	})
	if failRec.Schema != "1" || failRec.File != outfile || failRec.Entry != "src/ui.tsx" || failRec.HMR != "" {
		t.Fatalf("initial HMR failure callback env = %+v", failRec)
	}
	if recs := readCallbackRecords(markerBase + ".reload"); len(recs) != 0 {
		t.Fatalf("on-reload should not run for failed initial HMR build: %+v", recs)
	}
	if _, err := os.Stat(outfile); !os.IsNotExist(err) {
		t.Fatalf("failed initial HMR build wrote outfile (stat err=%v)", err)
	}

	writeProjectFile(t, dir, "src/ui.tsx", reloadSource("hmr-recovered-v1"))
	recovered := waitManifestEvent(t, manifest, proc.logPath, "recovered HMR bootstrap manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Schema == 1 && ev.Mode == "hmr" && ev.Generation == 1 && ev.Entry == "src/ui.tsx" && len(ev.SourceMaps) > 0
	})
	if recovered.Outfile != outfile || recovered.UpdateFile != "" || recovered.HMRGeneration != 0 {
		t.Fatalf("recovered HMR manifest = %+v", recovered)
	}
	buildRec := waitCallback(t, markerBase, ".build", proc.logPath, "recovered HMR on-build", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == "1" && rec.Mode == "hmr"
	})
	if buildRec.HMR != "1" || buildRec.Entry != "src/ui.tsx" || buildRec.UpdateFile != "" {
		t.Fatalf("recovered HMR on-build env = %+v", buildRec)
	}
	waitCallback(t, markerBase, ".reload", proc.logPath, "recovered HMR on-reload", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == "1" && rec.Mode == "hmr"
	})
	if artifact, err := os.ReadFile(outfile); err != nil {
		t.Fatal(err)
	} else if meta, found, err := protocol.ParseMeta(artifact); err != nil || !found || meta.Format != protocol.FormatHMR || meta.EntryID != "src/ui.tsx" {
		t.Fatalf("recovered HMR artifact meta = %+v found=%v err=%v", meta, found, err)
	}
}

func TestCLIDevHMRUpdateMatchesCompiler(t *testing.T) {
	dir := writeCLIProject(t)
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
	env := []string{"GO_CLI_TEST_HELPER=1", "GO_CLI_TEST_CALLBACK_LOG=" + markerBase}
	proc := startCLI(t, dir, env, "dev", "src/ui.tsx", "--hmr",
		"--outfile", outfile,
		"--manifest", manifest,
		"--on-build", onBuild,
		"--on-reload", onReload,
	)
	waitManifestEvent(t, manifest, proc.logPath, "initial HMR bootstrap manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Schema == 1 && ev.Mode == "hmr" && ev.Generation == 1 && ev.UpdateFile == "" && ev.Outfile == outfile && ev.Entry == "src/ui.tsx"
	})
	waitCallback(t, markerBase, ".build", proc.logPath, "initial HMR on-build", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == "1" && rec.Mode == "hmr"
	})
	waitCallback(t, markerBase, ".reload", proc.logPath, "initial HMR on-reload", func(rec callbackEnvRecord) bool {
		return rec.OK == "1" && rec.Generation == "1" && rec.Mode == "hmr"
	})

	v1 := fstest.MapFS{
		"src/ui.tsx": &fstest.MapFile{Data: []byte(cliSampleUI)},
		"src/lib.ts": &fstest.MapFile{Data: []byte(cliSampleLib)},
	}
	prevBuild, err := compiler.TransformFSHMR(context.Background(), v1, "src/ui.tsx")
	if err != nil {
		t.Fatalf("direct initial TransformFSHMR: %v", err)
	}
	const v2Lib = `export function label(n: number): string { return "cli-v2=" + n; }
`
	writeProjectFile(t, dir, "src/lib.ts", v2Lib)
	v2 := fstest.MapFS{
		"src/ui.tsx": &fstest.MapFile{Data: []byte(cliSampleUI)},
		"src/lib.ts": &fstest.MapFile{Data: []byte(v2Lib)},
	}
	nextBuild, err := compiler.TransformFSHMR(context.Background(), v2, "src/ui.tsx")
	if err != nil {
		t.Fatalf("direct update TransformFSHMR: %v", err)
	}
	wantScript, wantManifestJSON, err := compiler.BuildHMRUpdate(prevBuild, nextBuild, 1)
	if err != nil {
		t.Fatalf("direct BuildHMRUpdate: %v", err)
	}

	ev := waitManifestEvent(t, manifest, proc.logPath, "HMR update manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Schema == 1 && ev.Mode == "hmr" && ev.Generation == 2 && ev.HMRGeneration == 1 && ev.UpdateFile != ""
	})
	if ev.Entry != "src/ui.tsx" || len(ev.UpdateManifest) == 0 || len(ev.SourceMaps) == 0 {
		t.Fatalf("HMR update event = %+v", ev)
	}
	wantUpdateFile := filepath.Join(dir, "dist", "ui.js.update.1.js")
	if ev.UpdateFile != wantUpdateFile {
		t.Fatalf("updateFile = %q want %q", ev.UpdateFile, wantUpdateFile)
	}
	var gotManifest, wantManifest map[string]any
	if err := json.Unmarshal(ev.UpdateManifest, &gotManifest); err != nil {
		t.Fatalf("decode CLI updateManifest: %v\n%s", err, ev.UpdateManifest)
	}
	if err := json.Unmarshal(wantManifestJSON, &wantManifest); err != nil {
		t.Fatalf("decode direct updateManifest: %v\n%s", err, wantManifestJSON)
	}
	if !reflect.DeepEqual(gotManifest, wantManifest) {
		t.Fatalf("updateManifest mismatch:\nwant=%v\ngot =%v", wantManifest, gotManifest)
	}
	gotScript := readFileMaybe(ev.UpdateFile)
	if gotScript != string(wantScript) {
		t.Fatalf("update script mismatch:\nwant=%q\ngot =%q", string(wantScript), gotScript)
	}
	if headers := hmrModuleHeaderLines(gotScript); len(headers) == 0 {
		t.Fatalf("update script missing module headers: %q", gotScript)
	}
	if !strings.Contains(gotScript, "__hmr.begin(") {
		t.Fatalf("update script missing __hmr.begin call: %q", gotScript)
	}
	for _, sm := range ev.SourceMaps {
		data, err := os.ReadFile(sm.MapFile)
		if err != nil || !strings.Contains(string(data), "sourcesContent") {
			t.Fatalf("update source map %q: len=%d err=%v", sm.MapFile, len(data), err)
		}
	}
	rawManifest := readFileMaybe(manifest)
	for _, key := range []string{`"schema"`, `"mode"`, `"generation"`, `"ok"`, `"outfile"`, `"entry"`, `"protocolVersion"`, `"hmrGeneration"`, `"updateFile"`, `"updateManifest"`, `"sourceMaps"`} {
		if !strings.Contains(rawManifest, key) {
			t.Fatalf("HMR update manifest missing key %s: %s", key, rawManifest)
		}
	}
}
