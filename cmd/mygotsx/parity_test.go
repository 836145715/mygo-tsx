package main

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"mygotsx/compiler"
	"mygotsx/devbridge"
	"mygotsx/protocol"
)

const parityUI = `import { Button, Column, Text, signal } from "@mygo-tsx/core";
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

const parityLib = `export function label(n: number): string { return "parity=" + n; }
`

func findRepoRoot(t *testing.T) string {
	t.Helper()
	dir, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			return dir
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			t.Fatal("go.mod not found")
		}
		dir = parent
	}
}

// requireNodeCLI locates the Node CLI and skips when Node/esbuild are not
// installed in the checkout. The Go CLI tests themselves never depend on Node.
func requireNodeCLI(t *testing.T) string {
	t.Helper()
	nodePath, err := exec.LookPath("node")
	if err != nil {
		t.Skip("node not available for Node CLI parity comparison")
	}
	root := findRepoRoot(t)
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	cmd := exec.Command(nodePath, cli, "--version")
	cmd.Dir = root
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Skipf("Node CLI not runnable (node_modules/esbuild missing?): %v\n%s", err, out)
	}
	return cli
}

func writeParityProject(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	writeProjectFile(t, dir, "src/ui.tsx", parityUI)
	writeProjectFile(t, dir, "src/lib.ts", parityLib)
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

func TestNodeCLIParityBuildOutputs(t *testing.T) {
	nodeCLI := requireNodeCLI(t)
	dir := writeParityProject(t)
	runNode := func(args ...string) (string, int, bool) {
		return runCLICommand(t, dir, "node", append([]string{nodeCLI}, args...)...)
	}
	runGo := func(args ...string) (string, int, bool) {
		return runCLICommand(t, dir, cliBinary, args...)
	}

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
		{name: "moduleId", args: []string{"--module-id", "parity-mod"}, moduleID: "parity-mod"},
		{name: "hmr", args: []string{"--hmr"}, wantMode: ", HMR schema 1 (development)", hmr: true},
		{name: "hmrModuleId", args: []string{"--hmr", "--module-id", "parity-hmr"}, wantMode: ", HMR schema 1 (development)", hmr: true, moduleID: "parity-hmr"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			nodeOut := "dist/node-" + tc.name + ".js"
			goOut := "dist/go-" + tc.name + ".js"
			nodeStdout, nodeCode, nodeOK := runNode(append([]string{"build", "src/ui.tsx", "--outfile", nodeOut}, tc.args...)...)
			goStdout, goCode, goOK := runGo(append([]string{"build", "src/ui.tsx", "--outfile", goOut}, tc.args...)...)
			if !nodeOK || !goOK || nodeCode != 0 || goCode != 0 {
				t.Fatalf("build failed: node code=%d ok=%v out=%q; go code=%d ok=%v out=%q", nodeCode, nodeOK, nodeStdout, goCode, goOK, goStdout)
			}
			if !strings.HasPrefix(nodeStdout, "mygo-tsx: built ") || !strings.HasPrefix(goStdout, "mygo-tsx: built ") {
				t.Fatalf("stdout mismatch: node=%q go=%q", nodeStdout, goStdout)
			}
			if tc.wantMode != "" && (!strings.Contains(nodeStdout, tc.wantMode) || !strings.Contains(goStdout, tc.wantMode)) {
				t.Fatalf("mode marker missing: node=%q go=%q want=%q", nodeStdout, goStdout, tc.wantMode)
			}
			if tc.wantMode == "" && (strings.Contains(goStdout, ", release") || strings.Contains(goStdout, "HMR schema")) {
				t.Fatalf("unexpected mode marker in go stdout: %q", goStdout)
			}
			nodeBytes, err := os.ReadFile(filepath.Join(dir, filepath.FromSlash(nodeOut)))
			if err != nil {
				t.Fatal(err)
			}
			goBytes, err := os.ReadFile(filepath.Join(dir, filepath.FromSlash(goOut)))
			if err != nil {
				t.Fatal(err)
			}
			nodeMeta, nf, err := protocol.ParseMeta(nodeBytes)
			if err != nil || !nf {
				t.Fatalf("node meta: found=%v err=%v", nf, err)
			}
			goMeta, gf, err := protocol.ParseMeta(goBytes)
			if err != nil || !gf {
				t.Fatalf("go meta: found=%v err=%v", gf, err)
			}
			if !reflect.DeepEqual(nodeMeta, goMeta) {
				t.Fatalf("meta mismatch:\nnode=%+v\ngo  =%+v", nodeMeta, goMeta)
			}
			if nodeMeta.ModuleID != tc.moduleID {
				t.Fatalf("moduleId meta = %q want %q", nodeMeta.ModuleID, tc.moduleID)
			}
			if tc.hmr {
				nh := hmrModuleHeaderLines(string(nodeBytes))
				gh := hmrModuleHeaderLines(string(goBytes))
				if len(nh) == 0 || !reflect.DeepEqual(nh, gh) {
					t.Fatalf("HMR module headers mismatch:\nnode=%q\ngo  =%q", nh, gh)
				}
				if !strings.Contains(string(nodeBytes), "sourcesContent") || !strings.Contains(string(goBytes), "sourcesContent") {
					t.Fatalf("HMR artifacts missing embedded source maps")
				}
				return
			}
			for _, artifact := range []string{string(nodeBytes), string(goBytes)} {
				if !strings.Contains(artifact, "__mygo_mount") || !strings.Contains(artifact, "__mygo_dispatch") || !strings.Contains(artifact, "__mygo_tsx_meta__") {
					t.Fatalf("artifact missing required exports")
				}
			}
			if tc.name == "default" {
				if !strings.Contains(string(nodeBytes), "__mygo_devtools_set_enabled") || !strings.Contains(string(goBytes), "__mygo_devtools_set_enabled") {
					t.Fatalf("default artifact missing devtools exports")
				}
			}
			if tc.name == "release" {
				for _, marker := range []string{
					"mygo-tsx-hmr", "__createHMRKernel", "globalThis.__mygo_hmr",
					"__mygo_devtools_set_enabled", "__mygo_devtools_snapshot", "__mygo_core_metrics",
					"sourceMappingURL", "sourcesContent",
				} {
					if strings.Contains(string(nodeBytes), marker) || strings.Contains(string(goBytes), marker) {
						t.Fatalf("release artifact leaked %q", marker)
					}
				}
			}
			// Both artifacts load and render the same UI.
			for label, bytes := range map[string][]byte{"node": nodeBytes, "go": goBytes} {
				ins, tt := loadArtifact(t, bytes, false, "parity-"+tc.name+"-"+label)
				waitText(t, tt, ins, "parity=0", label+" artifact render")
				if err := tt.Click("Add"); err != nil {
					t.Fatalf("%s click Add: %v", label, err)
				}
				waitText(t, tt, ins, "parity=1", label+" artifact click")
				closeArtifact(t, ins, tt)
			}
		})
	}

	t.Run("mutualExclusionAndMissingEntry", func(t *testing.T) {
		nodeOut, nodeCode, nodeOK := runNode("build", "src/ui.tsx", "--hmr", "--release")
		goOut, goCode, goOK := runGo("build", "src/ui.tsx", "--hmr", "--release")
		if nodeOK || goOK || nodeCode == 0 || goCode == 0 {
			t.Fatalf("mutually exclusive flags should fail: node=%v/%q go=%v/%q", nodeOK, nodeOut, goOK, goOut)
		}
		if !strings.Contains(nodeOut, "mutually exclusive") || !strings.Contains(goOut, "mutually exclusive") {
			t.Fatalf("mutually exclusive message: node=%q go=%q", nodeOut, goOut)
		}
		nodeOut, _, nodeOK = runNode("build", "src/missing.tsx", "--outfile", "dist/missing.js")
		goOut, _, goOK = runGo("build", "src/missing.tsx", "--outfile", "dist/missing.js")
		if nodeOK || goOK || !strings.Contains(nodeOut, "entry file not found") || !strings.Contains(goOut, "entry file not found") {
			t.Fatalf("missing entry errors: node=%q go=%q", nodeOut, goOut)
		}
	})
}

func normalizeManifestMap(t *testing.T, manifestPath, dir string) map[string]any {
	t.Helper()
	data, err := os.ReadFile(manifestPath)
	if err != nil {
		t.Fatal(err)
	}
	var m map[string]any
	if err := json.Unmarshal(data, &m); err != nil {
		t.Fatalf("decode manifest: %v\n%s", err, data)
	}
	normalizeManifestValue(m, dir)
	return m
}

func normalizeManifestValue(m map[string]any, dir string) {
	delete(m, "builtAt")
	for _, key := range []string{"outfile", "entry", "updateFile", "mapFile"} {
		if s, ok := m[key].(string); ok {
			m[key] = strings.ReplaceAll(strings.ReplaceAll(s, dir, "<DIR>"), filepath.ToSlash(dir), "<DIR>")
		}
	}
	if s, ok := m["error"].(string); ok && s != "" {
		m["error"] = "<ERROR>"
	}
	if arr, ok := m["sourceMaps"].([]any); ok {
		for _, item := range arr {
			if sm, ok := item.(map[string]any); ok {
				normalizeManifestValue(sm, dir)
			}
		}
	}
}

func normalizeCallbackRecord(t *testing.T, rec callbackEnvRecord, dir string) map[string]any {
	t.Helper()
	replaceDir := func(s string) string {
		return strings.ReplaceAll(strings.ReplaceAll(s, dir, "<DIR>"), filepath.ToSlash(dir), "<DIR>")
	}
	out := map[string]any{
		"schema":        rec.Schema,
		"ok":            rec.OK,
		"generation":    rec.Generation,
		"builtAt":       "",
		"mode":          rec.Mode,
		"hmr":           rec.HMR,
		"hmrGeneration": rec.HMRGeneration,
		"entry":         replaceDir(rec.Entry),
		"file":          replaceDir(rec.File),
		"updateFile":    replaceDir(rec.UpdateFile),
		"moduleId":      rec.ModuleID,
	}
	if rec.Error != "" {
		out["error"] = "<ERROR>"
	} else {
		out["error"] = ""
	}
	if rec.UpdateManifest != "" {
		var v any
		if err := json.Unmarshal([]byte(rec.UpdateManifest), &v); err != nil {
			t.Fatalf("callback updateManifest JSON: %v\n%s", err, rec.UpdateManifest)
		}
		out["updateManifest"] = v
	} else {
		out["updateManifest"] = ""
	}
	if rec.SourceMaps != "" {
		var arr []map[string]any
		if err := json.Unmarshal([]byte(rec.SourceMaps), &arr); err != nil {
			t.Fatalf("callback sourceMaps JSON: %v\n%s", err, rec.SourceMaps)
		}
		for _, item := range arr {
			if s, ok := item["mapFile"].(string); ok {
				item["mapFile"] = replaceDir(s)
			}
		}
		out["sourceMaps"] = arr
	} else {
		out["sourceMaps"] = ""
	}
	return out
}

func normalizeRecordForDir(t *testing.T, rec callbackEnvRecord, dir string) map[string]any {
	t.Helper()
	return normalizeCallbackRecord(t, rec, dir)
}

func waitRecord(t *testing.T, base, suffix, logPath, what string, pred func(callbackEnvRecord) bool) callbackEnvRecord {
	t.Helper()
	return waitCallback(t, base, suffix, logPath, what, pred)
}

func TestNodeCLIParityDevReloadInitialSuccessAndFailure(t *testing.T) {
	nodeCLI := requireNodeCLI(t)
	onBuild, err := callbackCommand("TestCLICallbackHelperBuild")
	if err != nil {
		t.Fatal(err)
	}
	onReload, err := callbackCommand("TestCLICallbackHelperReload")
	if err != nil {
		t.Fatal(err)
	}

	runPair := func(t *testing.T, source string, wantOK bool) (dirNode, dirGo string, procs []*devProcess, markers []string) {
		t.Helper()
		dirNode = t.TempDir()
		dirGo = t.TempDir()
		writeProjectFile(t, dirNode, "src/ui.tsx", source)
		writeProjectFile(t, dirGo, "src/ui.tsx", source)
		markerNode := filepath.Join(t.TempDir(), "cb-node")
		markerGo := filepath.Join(t.TempDir(), "cb-go")
		envFor := func(marker string) []string {
			return []string{"GO_CLI_TEST_HELPER=1", "GO_CLI_TEST_CALLBACK_LOG=" + marker}
		}
		devArgs := []string{"dev", "src/ui.tsx", "--outfile", filepath.Join("dist", "ui.js"),
			"--manifest", "manifest.json", "--on-build", onBuild, "--on-reload", onReload}
		nodeProc := startProgram(t, dirNode, envFor(markerNode), "node", append([]string{nodeCLI}, devArgs...)...)
		goProc := startProgram(t, dirGo, envFor(markerGo), cliBinary, devArgs...)
		procs = []*devProcess{nodeProc, goProc}
		markers = []string{markerNode, markerGo}
		dirs := []string{dirNode, dirGo}
		for i := range dirs {
			manifest := filepath.Join(dirs[i], "manifest.json")
			waitManifestEvent(t, manifest, procs[i].logPath, "initial reload manifest", func(ev devbridge.Event) bool {
				return ev.OK == wantOK && ev.Schema == 1 && ev.Mode == "reload" && ev.Outfile == filepath.Join(dirs[i], "dist", "ui.js")
			})
			waitField := func(what string) callbackEnvRecord {
				return waitRecord(t, markers[i], ".build", procs[i].logPath, what, func(rec callbackEnvRecord) bool {
					if wantOK {
						return rec.OK == "1" && rec.Generation == "1"
					}
					return rec.OK == "0" && rec.Generation == "0" && rec.Error != ""
				})
			}
			rec := waitField("initial on-build")
			a := normalizeCallbackRecord(t, rec, dirs[i])
			b := normalizeCallbackRecord(t, rec, dirs[i])
			if !reflect.DeepEqual(a, b) {
				t.Fatalf("self normalization unstable")
			}
			if wantOK {
				rel := waitRecord(t, markers[i], ".reload", procs[i].logPath, "initial on-reload", func(rec callbackEnvRecord) bool {
					return rec.OK == "1" && rec.Generation == "1"
				})
				if rel.Mode != "" || rel.Error != "" {
					t.Fatalf("on-reload env = %+v", rel)
				}
			}
		}
		return dirNode, dirGo, procs, markers
	}

	t.Run("success", func(t *testing.T) {
		dirNode, dirGo, _, markers := runPair(t, reloadSource("reload-v1"), true)
		a := normalizeManifestMap(t, filepath.Join(dirNode, "manifest.json"), dirNode)
		b := normalizeManifestMap(t, filepath.Join(dirGo, "manifest.json"), dirGo)
		if !reflect.DeepEqual(a, b) {
			t.Fatalf("initial reload manifest mismatch:\nnode=%v\ngo  =%v", a, b)
		}
		for _, suffix := range []string{".build", ".reload"} {
			nodeDir := dirNode
			goDir := dirGo
			nodeRecs := readCallbackRecords(markers[0] + suffix)
			goRecs := readCallbackRecords(markers[1] + suffix)
			if len(nodeRecs) == 0 || len(goRecs) == 0 {
				t.Fatalf("missing callbacks %s: node=%+v go=%+v", suffix, nodeRecs, goRecs)
			}
			na := normalizeRecordForDir(t, nodeRecs[0], nodeDir)
			nb := normalizeRecordForDir(t, goRecs[0], goDir)
			if !reflect.DeepEqual(na, nb) {
				t.Fatalf("initial %s callback env mismatch:\nnode=%v\ngo  =%v", suffix, na, nb)
			}
		}
	})

	t.Run("failure", func(t *testing.T) {
		dirNode, dirGo, _, markers := runPair(t, `import { Text } from "@mygo-tsx/core"; export default function App(){ return <Text>broken`, false)
		a := normalizeManifestMap(t, filepath.Join(dirNode, "manifest.json"), dirNode)
		b := normalizeManifestMap(t, filepath.Join(dirGo, "manifest.json"), dirGo)
		if !reflect.DeepEqual(a, b) {
			t.Fatalf("failed reload manifest mismatch:\nnode=%v\ngo  =%v", a, b)
		}
		nodeRecs := readCallbackRecords(markers[0] + ".build")
		goRecs := readCallbackRecords(markers[1] + ".build")
		if len(nodeRecs) == 0 || len(goRecs) == 0 {
			t.Fatalf("missing failure callbacks: node=%+v go=%+v", nodeRecs, goRecs)
		}
		na := normalizeRecordForDir(t, nodeRecs[0], dirNode)
		nb := normalizeRecordForDir(t, goRecs[0], dirGo)
		if !reflect.DeepEqual(na, nb) {
			t.Fatalf("failure .build callback env mismatch:\nnode=%v\ngo  =%v", na, nb)
		}
	})
}

func TestNodeCLIParityDevHMRInitialAndUpdate(t *testing.T) {
	nodeCLI := requireNodeCLI(t)
	onBuild, err := callbackCommand("TestCLICallbackHelperBuild")
	if err != nil {
		t.Fatal(err)
	}
	onReload, err := callbackCommand("TestCLICallbackHelperReload")
	if err != nil {
		t.Fatal(err)
	}

	runPair := func(t *testing.T, source string, wantOK bool) (dirNode, dirGo string, procs []*devProcess, markers []string) {
		t.Helper()
		dirNode = t.TempDir()
		dirGo = t.TempDir()
		writeProjectFile(t, dirNode, "src/ui.tsx", source)
		writeProjectFile(t, dirGo, "src/ui.tsx", source)
		if wantOK {
			writeProjectFile(t, dirNode, "src/lib.ts", parityLib)
			writeProjectFile(t, dirGo, "src/lib.ts", parityLib)
		}
		markerNode := filepath.Join(t.TempDir(), "cb-node")
		markerGo := filepath.Join(t.TempDir(), "cb-go")
		envFor := func(marker string) []string {
			return []string{"GO_CLI_TEST_HELPER=1", "GO_CLI_TEST_CALLBACK_LOG=" + marker}
		}
		devArgs := []string{"dev", "src/ui.tsx", "--hmr", "--outfile", filepath.Join("dist", "ui.js"),
			"--manifest", "manifest.json", "--on-build", onBuild, "--on-reload", onReload}
		nodeProc := startProgram(t, dirNode, envFor(markerNode), "node", append([]string{nodeCLI}, devArgs...)...)
		goProc := startProgram(t, dirGo, envFor(markerGo), cliBinary, devArgs...)
		procs = []*devProcess{nodeProc, goProc}
		markers = []string{markerNode, markerGo}
		dirs := []string{dirNode, dirGo}
		for i := range dirs {
			manifest := filepath.Join(dirs[i], "manifest.json")
			waitManifestEvent(t, manifest, procs[i].logPath, "initial HMR manifest", func(ev devbridge.Event) bool {
				return ev.OK == wantOK && ev.Schema == 1 && ev.Mode == "hmr" && ev.Outfile == filepath.Join(dirs[i], "dist", "ui.js")
			})
			rec := waitRecord(t, markers[i], ".build", procs[i].logPath, "initial HMR on-build", func(rec callbackEnvRecord) bool {
				if wantOK {
					return rec.OK == "1" && rec.Generation == "1"
				}
				return rec.OK == "0" && rec.Generation == "0" && rec.Error != ""
			})
			_ = rec
			if wantOK {
				waitRecord(t, markers[i], ".reload", procs[i].logPath, "initial HMR on-reload", func(rec callbackEnvRecord) bool {
					return rec.OK == "1" && rec.Generation == "1"
				})
			}
		}
		return dirNode, dirGo, procs, markers
	}

	t.Run("initialSuccess", func(t *testing.T) {
		dirNode, dirGo, _, markers := runPair(t, parityUI, true)
		a := normalizeManifestMap(t, filepath.Join(dirNode, "manifest.json"), dirNode)
		b := normalizeManifestMap(t, filepath.Join(dirGo, "manifest.json"), dirGo)
		if !reflect.DeepEqual(a, b) {
			t.Fatalf("initial HMR manifest mismatch:\nnode=%v\ngo  =%v", a, b)
		}
		for _, suffix := range []string{".build", ".reload"} {
			nodeRecs := readCallbackRecords(markers[0] + suffix)
			goRecs := readCallbackRecords(markers[1] + suffix)
			if len(nodeRecs) == 0 || len(goRecs) == 0 {
				t.Fatalf("missing HMR callbacks %s: node=%+v go=%+v", suffix, nodeRecs, goRecs)
			}
			na := normalizeRecordForDir(t, nodeRecs[0], dirNode)
			nb := normalizeRecordForDir(t, goRecs[0], dirGo)
			if !reflect.DeepEqual(na, nb) {
				t.Fatalf("initial HMR %s callback env mismatch:\nnode=%v\ngo  =%v", suffix, na, nb)
			}
		}
		nodeBoot := readFileMaybe(filepath.Join(dirNode, "dist", "ui.js"))
		goBoot := readFileMaybe(filepath.Join(dirGo, "dist", "ui.js"))
		if !reflect.DeepEqual(hmrModuleHeaderLines(nodeBoot), hmrModuleHeaderLines(goBoot)) {
			t.Fatalf("initial HMR bootstrap module headers mismatch:\nnode=%q\ngo=%q", hmrModuleHeaderLines(nodeBoot), hmrModuleHeaderLines(goBoot))
		}
	})

	t.Run("initialFailure", func(t *testing.T) {
		dirNode, dirGo, _, markers := runPair(t, `export default function App( {`, false)
		a := normalizeManifestMap(t, filepath.Join(dirNode, "manifest.json"), dirNode)
		b := normalizeManifestMap(t, filepath.Join(dirGo, "manifest.json"), dirGo)
		if !reflect.DeepEqual(a, b) {
			t.Fatalf("failed HMR manifest mismatch:\nnode=%v\ngo  =%v", a, b)
		}
		nodeRecs := readCallbackRecords(markers[0] + ".build")
		goRecs := readCallbackRecords(markers[1] + ".build")
		if len(nodeRecs) == 0 || len(goRecs) == 0 {
			t.Fatalf("missing HMR failure callbacks: node=%+v go=%+v", nodeRecs, goRecs)
		}
		na := normalizeRecordForDir(t, nodeRecs[0], dirNode)
		nb := normalizeRecordForDir(t, goRecs[0], dirGo)
		if !reflect.DeepEqual(na, nb) {
			t.Fatalf("HMR failure callback env mismatch:\nnode=%v\ngo  =%v", na, nb)
		}
	})

	t.Run("incrementalUpdateMatchesNodeBuilder", func(t *testing.T) {
		root := findRepoRoot(t)
		v1Dir := writeParityProject(t)
		v2Dir := writeParityProject(t)
		writeProjectFile(t, v2Dir, "src/lib.ts", `export function label(n: number): string { return "parity-v2=" + n; }
`)
		scriptDir := t.TempDir()
		script := filepath.Join(scriptDir, "update-parity.mjs")
		scriptBody := `import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [repo, v1Dir, v2Dir] = process.argv.slice(2);
const mod = await import(pathToFileURL(path.join(repo, "packages", "cli", "src", "hmr-build.mjs")).href);
const prev = await mod.buildHMRFromFiles({ entry: "src/ui.tsx", cwd: v1Dir });
const next = await mod.buildHMRFromFiles({ entry: "src/ui.tsx", cwd: v2Dir });
const { script, manifest } = mod.buildHMRUpdate(prev, next, 1);
process.stdout.write(JSON.stringify({ script, manifest }));
`
		if err := os.WriteFile(script, []byte(scriptBody), 0o644); err != nil {
			t.Fatal(err)
		}
		cmd := exec.Command("node", script, root, v1Dir, v2Dir)
		cmd.Dir = root
		out, err := cmd.CombinedOutput()
		if err != nil {
			t.Fatalf("node update parity script: %v\n%s", err, out)
		}
		var expected struct {
			Script   string         `json:"script"`
			Manifest map[string]any `json:"manifest"`
		}
		if err := json.Unmarshal(out, &expected); err != nil {
			t.Fatalf("decode node update parity output: %v\n%s", err, out)
		}

		// Run only the Go CLI dev --hmr watcher and compare its first update
		// event/script against the Node builder's deterministic output.
		goDir := writeParityProject(t)
		marker := filepath.Join(t.TempDir(), "cb-go")
		env := []string{"GO_CLI_TEST_HELPER=1", "GO_CLI_TEST_CALLBACK_LOG=" + marker}
		proc := startCLI(t, goDir, env, "dev", "src/ui.tsx", "--hmr",
			"--outfile", filepath.Join("dist", "ui.js"),
			"--manifest", "manifest.json",
			"--on-build", onBuild, "--on-reload", onReload)
		manifestPath := filepath.Join(goDir, "manifest.json")
		waitManifestEvent(t, manifestPath, proc.logPath, "initial Go HMR manifest", func(ev devbridge.Event) bool {
			return ev.OK && ev.Mode == "hmr" && ev.Generation == 1
		})
		writeProjectFile(t, goDir, "src/lib.ts", `export function label(n: number): string { return "parity-v2=" + n; }
`)
		ev := waitManifestEvent(t, manifestPath, proc.logPath, "Go HMR update manifest", func(ev devbridge.Event) bool {
			return ev.OK && ev.Mode == "hmr" && ev.UpdateFile != "" && ev.HMRGeneration >= 1
		})
		var updateManifest map[string]any
		if err := json.Unmarshal(ev.UpdateManifest, &updateManifest); err != nil {
			t.Fatalf("decode Go updateManifest: %v\n%s", err, ev.UpdateManifest)
		}
		if !reflect.DeepEqual(updateManifest, expected.Manifest) {
			t.Fatalf("updateManifest mismatch:\nnode=%v\ngo  =%v", expected.Manifest, updateManifest)
		}
		if ev.Generation != 2 || ev.HMRGeneration != 1 {
			t.Fatalf("Go update generations = event %d hmr %d", ev.Generation, ev.HMRGeneration)
		}
		if ev.UpdateFile != filepath.Join(goDir, "dist", "ui.js.update.1.js") {
			t.Fatalf("updateFile = %q", ev.UpdateFile)
		}
		gotScript := readFileMaybe(ev.UpdateFile)
		if !reflect.DeepEqual(hmrModuleHeaderLines(gotScript), hmrModuleHeaderLines(expected.Script)) || len(hmrModuleHeaderLines(gotScript)) == 0 {
			t.Fatalf("update script module headers mismatch:\nnode=%q\ngo  =%q", hmrModuleHeaderLines(expected.Script), hmrModuleHeaderLines(gotScript))
		}
		var gotMan compiler.HMRManifest
		if err := json.Unmarshal(ev.UpdateManifest, &gotMan); err != nil {
			t.Fatal(err)
		}
		if gotMan.HMRSchema != 1 || gotMan.Generation != 1 || gotMan.Entry != "src/ui.tsx" {
			t.Fatalf("Go update manifest struct = %+v", gotMan)
		}
		raw := normalizeManifestMap(t, manifestPath, goDir)
		for _, key := range []string{"schema", "mode", "generation", "ok", "outfile", "entry", "protocolVersion", "hmrGeneration", "updateFile", "updateManifest", "sourceMaps"} {
			if _, ok := raw[key]; !ok {
				t.Fatalf("Go HMR update manifest missing key %q: %v", key, raw)
			}
		}
	})
}
