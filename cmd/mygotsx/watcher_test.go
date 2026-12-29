package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"mygotsx/devbridge"
)

func TestPollWatcherAcceptExcludesOnlyGeneratedOutputs(t *testing.T) {
	dir := t.TempDir()
	entry := filepath.Join(dir, "ui.tsx")
	outfile := filepath.Join(dir, "ui.js")
	manifest := filepath.Join(dir, "manifest.json")
	w := newPollWatcher(entry, outfile, manifest)

	cases := []struct {
		name string
		path string
		want bool
	}{
		{"entry", entry, true},
		{"importedSameDir", filepath.Join(dir, "lib.ts"), true},
		{"importedTsx", filepath.Join(dir, "components", "Panel.tsx"), true},
		{"outfile", outfile, false},
		{"updateFile", filepath.Join(dir, "ui.js.update.1.js"), false},
		{"updateFileMultiDigit", filepath.Join(dir, "ui.js.update.12.js"), false},
		{"sidecarMap", filepath.Join(dir, "ui.js.src_ui_tsx.map"), false},
		{"manifest", manifest, false},
		{"lookalikeUpdateSource", filepath.Join(dir, "ui.js.update.lib.js"), true},
		{"otherJs", filepath.Join(dir, "other.js"), true},
	}
	for _, tc := range cases {
		if got := w.accept(tc.path); got != tc.want {
			t.Errorf("accept(%s) = %v, want %v", tc.name, got, tc.want)
		}
	}

	// Outfile in an ancestor directory of the watch root (common
	// `dev src/ui.tsx --outfile ui.js`) must not hide the whole watched tree.
	srcDir := filepath.Join(dir, "src")
	ancestorOut := filepath.Join(dir, "ui.js")
	ancestorManifest := filepath.Join(dir, "ui.manifest.json")
	wa := newPollWatcher(filepath.Join(srcDir, "ui.tsx"), ancestorOut, ancestorManifest)
	if !wa.accept(filepath.Join(srcDir, "lib.ts")) || !wa.accept(filepath.Join(srcDir, "ui.tsx")) {
		t.Fatalf("ancestor outDir hid watched sources")
	}
	if wa.accept(ancestorOut) {
		t.Fatalf("ancestor outfile accepted")
	}

	// Strict descendant outDir is skipped as a directory during scan.
	descOut := filepath.Join(dir, "dist", "ui.js")
	wd := newPollWatcher(entry, descOut, manifest)
	writeProjectFile(t, dir, "lib.ts", "export const a = 1;\n")
	writeProjectFile(t, dir, "dist/stale.ts", "export const stale = 1;\n")
	writeProjectFile(t, dir, "dist/ui.js", "export const out = 1;\n")
	snap := wd.scan()
	if _, ok := snap[filepath.Join(dir, "dist", "stale.ts")]; ok {
		t.Fatalf("strict descendant outDir was scanned")
	}
	if _, ok := snap[filepath.Join(dir, "lib.ts")]; !ok {
		t.Fatalf("watched source missing from scan: %v", snapKeys(snap))
	}
}

func snapKeys(snap map[string][32]byte) []string {
	out := make([]string, 0, len(snap))
	for k := range snap {
		out = append(out, k)
	}
	return out
}

func TestCLIDevReloadSameDirectoryImportedModule(t *testing.T) {
	dir := t.TempDir()
	entrySource := `import { Column, Text } from "@mygo-tsx/core";
import { label } from "./lib";
export default function App() { return <Column><Text>{label}</Text></Column>; }
`
	writeProjectFile(t, dir, "ui.tsx", entrySource)
	writeProjectFile(t, dir, "lib.ts", `export const label = "same-dir-v1";`+"\n")
	outfile := filepath.Join(dir, "ui.js")
	manifest := filepath.Join(dir, "manifest.json")

	proc := startCLI(t, dir, nil, "dev", "ui.tsx", "--outfile", "ui.js", "--manifest", "manifest.json")
	initial := waitManifestEvent(t, manifest, proc.logPath, "initial same-dir reload manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Mode == "reload" && ev.Generation == 1
	})
	if initial.Outfile != outfile || initial.Entry != filepath.Join(dir, "ui.tsx") {
		t.Fatalf("initial manifest = %+v", initial)
	}
	if artifact := readFileMaybe(outfile); !strings.Contains(artifact, "same-dir-v1") {
		t.Fatalf("initial artifact = %q", artifact)
	}

	writeProjectFile(t, dir, "lib.ts", `export const label = "same-dir-v2";`+"\n")
	updated := waitManifestEvent(t, manifest, proc.logPath, "same-dir imported module rebuild", func(ev devbridge.Event) bool {
		return ev.OK && ev.Generation >= 2 && strings.Contains(readFileMaybe(outfile), "same-dir-v2")
	})
	if updated.Entry != filepath.Join(dir, "ui.tsx") {
		t.Fatalf("updated manifest = %+v", updated)
	}
}

func TestCLIDevHMRUpdateSidecarInSameDirectoryDoesNotLoop(t *testing.T) {
	dir := t.TempDir()
	entrySource := `import { Column, Text, signal } from "@mygo-tsx/core";
import { label } from "./lib";
const count = signal(0);
export default function App() { return <Column><Text>{() => label + count.get()}</Text></Column>; }
`
	writeProjectFile(t, dir, "ui.tsx", entrySource)
	writeProjectFile(t, dir, "lib.ts", `export const label = "hmr-same-dir-v1";`+"\n")
	manifest := filepath.Join(dir, "manifest.json")

	proc := startCLI(t, dir, nil, "dev", "ui.tsx", "--hmr", "--outfile", "ui.js", "--manifest", "manifest.json")
	initial := waitManifestEvent(t, manifest, proc.logPath, "initial same-dir HMR manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Mode == "hmr" && ev.Generation == 1
	})
	if initial.Outfile != filepath.Join(dir, "ui.js") {
		t.Fatalf("initial HMR manifest = %+v", initial)
	}
	// Update sidecar maps and the bootstrap live in the same watched directory;
	// changing the imported module must still produce a single HMR update.
	writeProjectFile(t, dir, "lib.ts", `export const label = "hmr-same-dir-v2";`+"\n")
	ev := waitManifestEvent(t, manifest, proc.logPath, "same-dir HMR update", func(ev devbridge.Event) bool {
		return ev.OK && ev.Mode == "hmr" && ev.UpdateFile != "" && ev.Generation >= 2
	})
	if _, err := os.Stat(ev.UpdateFile); err != nil {
		t.Fatalf("update file %q: %v", ev.UpdateFile, err)
	}
}
