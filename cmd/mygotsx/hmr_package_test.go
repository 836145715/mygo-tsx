package main

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"mygotsx/devbridge"
	"mygotsx/protocol"
)

func hasESMImportOf(code, spec string) bool {
	for _, line := range strings.Split(code, "\n") {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, "import ") && strings.Contains(trimmed, `"`+spec+`"`) {
			return true
		}
	}
	return false
}

func hasRequireOf(code, spec string) bool {
	re := regexp.MustCompile(`require\(\s*["']` + regexp.QuoteMeta(spec) + `["']\s*\)`)
	return re.MatchString(code)
}

func TestCLIBuildGalleryHMRBundlesWorkspacePackage(t *testing.T) {
	root := repoRootDir(t)
	outfile := filepath.Join(t.TempDir(), "gallery-hmr.js")
	stdout, code, ok := runCLICommand(t, root, cliBinary,
		"build", "examples/mygoui-tsx-gallery/src/ui.tsx", "--outfile", outfile, "--hmr")
	if !ok || code != 0 {
		t.Fatalf("build gallery --hmr failed: code=%d ok=%v out=%q", code, ok, stdout)
	}
	if !strings.Contains(stdout, "HMR schema 1 (development)") {
		t.Fatalf("stdout = %q", stdout)
	}
	artifact, err := os.ReadFile(outfile)
	if err != nil {
		t.Fatal(err)
	}
	text := string(artifact)
	meta, found, err := protocol.ParseMeta(artifact)
	if err != nil || !found || meta.Format != protocol.FormatHMR || meta.HMRSchema != 1 {
		t.Fatalf("meta=%+v found=%v err=%v", meta, found, err)
	}
	if hasESMImportOf(text, "mygoui-tsx") || hasRequireOf(text, "mygoui-tsx") {
		t.Fatalf("HMR artifact still leaves mygoui-tsx external")
	}
	if !strings.Contains(text, `module("__mygo_pkg__/mygoui-tsx/src/index.ts"`) {
		t.Fatalf("HMR artifact missing bundled mygoui-tsx module")
	}
	ins, tt := loadArtifact(t, artifact, true, "gallery-hmr-pkg")
	defer closeArtifact(t, ins, tt)
	waitText(t, tt, ins, "mygoui-tsx Gallery", "gallery HMR artifact render")
}

func TestCLIDevHMRBundlesWorkspacePackage(t *testing.T) {
	dir := t.TempDir()
	writeProjectFile(t, dir, "packages/mygoui-tsx/src/index.ts",
		`import { Text, jsx } from "@mygo-tsx/core";
export function Label(props: { text: string }) { return jsx(Text, { children: props.text }); }
`)
	writeProjectFile(t, dir, "src/ui.tsx",
		`import { Column } from "@mygo-tsx/core";
import { Label } from "mygoui-tsx";
export default function App() { return <Column><Label text="dev-hmr-pkg-ok" /></Column>; }
`)
	outfile := filepath.Join(dir, "dist", "ui.js")
	manifest := filepath.Join(dir, "manifest.json")
	proc := startCLI(t, dir, nil, "dev", "src/ui.tsx", "--hmr", "--outfile", outfile, "--manifest", manifest)
	initial := waitManifestEvent(t, manifest, proc.logPath, "initial HMR workspace package manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Mode == "hmr" && ev.Generation == 1 && ev.Outfile == outfile
	})
	if initial.Entry != "src/ui.tsx" || len(initial.SourceMaps) == 0 {
		t.Fatalf("initial HMR manifest = %+v", initial)
	}
	artifact, err := os.ReadFile(outfile)
	if err != nil {
		t.Fatal(err)
	}
	text := string(artifact)
	if hasESMImportOf(text, "mygoui-tsx") || hasRequireOf(text, "mygoui-tsx") {
		t.Fatalf("dev --hmr artifact still leaves mygoui-tsx external")
	}
	if !strings.Contains(text, `module("__mygo_pkg__/mygoui-tsx/src/index.ts"`) {
		t.Fatalf("dev --hmr artifact missing bundled workspace package")
	}
	ins, tt := loadArtifact(t, artifact, true, "dev-hmr-pkg")
	defer closeArtifact(t, ins, tt)
	waitText(t, tt, ins, "dev-hmr-pkg-ok", "dev --hmr workspace package render")
}
