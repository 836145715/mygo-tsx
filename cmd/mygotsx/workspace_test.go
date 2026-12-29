package main

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestCompileFSProjectRootSelection(t *testing.T) {
	t.Run("cwdContainsEntry", func(t *testing.T) {
		dir := t.TempDir()
		entry := writeProjectFile(t, dir, "src/ui.tsx", simpleUI)
		fsys, rel := compileFS(dir, entry)
		if rel != "src/ui.tsx" {
			t.Fatalf("entryRel = %q, want src/ui.tsx", rel)
		}
		if _, err := os.Stat(filepath.Join(dir, "src", "ui.tsx")); err != nil {
			t.Fatal(err)
		}
		f, err := fsys.Open("src/ui.tsx")
		if err != nil {
			t.Fatalf("root does not expose entry: %v", err)
		}
		_ = f.Close()
	})

	t.Run("nearestProjectMarkerAboveCwd", func(t *testing.T) {
		root := t.TempDir()
		writeProjectFile(t, root, "tsconfig.json", "{}\n")
		writeProjectFile(t, root, "shared.ts", `export const sharedLabel: string = "from-monorepo-root";`+"\n")
		appDir := filepath.Join(root, "packages", "app")
		entry := writeProjectFile(t, appDir, "src/ui.tsx",
			`import { Column, Text } from "@mygo-tsx/core";
import { sharedLabel } from "../../../shared";
export default function App() { return <Column><Text>{sharedLabel}</Text></Column>; }
`)
		if _, rel := compileFS(appDir, entry); rel != "packages/app/src/ui.tsx" {
			t.Fatalf("entryRel = %q, want packages/app/src/ui.tsx", rel)
		}
		code, err := buildOnce(context.Background(), buildOptions{cwd: appDir, entry: entry})
		if err != nil {
			t.Fatalf("build with parent-of-cwd project import: %v", err)
		}
		if !strings.Contains(string(code), "from-monorepo-root") {
			t.Fatalf("artifact missing shared module content")
		}
	})

	t.Run("absoluteEntryOutsideCwdNeverUsesVolumeRoot", func(t *testing.T) {
		proj := t.TempDir()
		entry := writeProjectFile(t, proj, "src/ui.tsx",
			`import { Column, Text } from "@mygo-tsx/core";
import { label } from "./lib";
export default function App() { return <Column><Text>{label}</Text></Column>; }
`)
		writeProjectFile(t, proj, "src/lib.ts", `export const label = "inside-entry-dir";`+"\n")
		outside := writeProjectFile(t, proj, "outside.ts", `export const leaked = "must-not-be-readable";`+"\n")
		cwd := t.TempDir()
		fsys, rel := compileFS(cwd, entry)
		if rel != "ui.tsx" {
			t.Fatalf("entryRel = %q, want ui.tsx (entry-dir root)", rel)
		}
		if _, err := fsys.Open("../outside.ts"); err == nil {
			t.Fatalf("fs root exposed file outside entry dir")
		}
		code, err := buildOnce(context.Background(), buildOptions{cwd: cwd, entry: entry})
		if err != nil {
			t.Fatalf("build inside entry dir: %v", err)
		}
		if !strings.Contains(string(code), "inside-entry-dir") {
			t.Fatalf("artifact missing relative module")
		}
		parentEntry := writeProjectFile(t, proj, "src/escape.tsx",
			`import { Column, Text } from "@mygo-tsx/core";
import { leaked } from "../outside";
export default function App() { return <Column><Text>{leaked}</Text></Column>; }
`)
		if _, err := buildOnce(context.Background(), buildOptions{cwd: cwd, entry: parentEntry}); err == nil {
			t.Fatalf("build escaped entry-dir root (outside=%s)", outside)
		}
	})
}

func TestCompileFSMarkerAtEntryDirectory(t *testing.T) {
	root := t.TempDir()
	writeProjectFile(t, root, "tsconfig.json", "{}\n")
	entry := writeProjectFile(t, root, "ui.tsx", simpleUI)
	fsys, rel := compileFS(t.TempDir(), entry)
	if rel != "ui.tsx" {
		t.Fatalf("entryRel = %q, want ui.tsx", rel)
	}
	f, err := fsys.Open("ui.tsx")
	if err != nil {
		t.Fatalf("root does not expose entry: %v", err)
	}
	_ = f.Close()
}

func TestCompileFSAbsoluteEntryWithTsconfigStopsAtProjectRoot(t *testing.T) {
	container := t.TempDir()
	proj := filepath.Join(container, "proj")
	writeProjectFile(t, proj, "tsconfig.json", "{}\n")
	writeProjectFile(t, container, "outside.ts", `export const leaked = "outside-project";`+"\n")
	entry := writeProjectFile(t, proj, "src/ui.tsx",
		`import { Column, Text } from "@mygo-tsx/core";
import { leaked } from "../../outside";
export default function App() { return <Column><Text>{leaked}</Text></Column>; }
`)
	fsys, rel := compileFS(t.TempDir(), entry)
	if rel != "src/ui.tsx" {
		t.Fatalf("entryRel = %q, want src/ui.tsx", rel)
	}
	if f, err := fsys.Open("src/ui.tsx"); err != nil {
		t.Fatalf("root does not expose entry: %v", err)
	} else {
		_ = f.Close()
	}
	if _, err := buildOnce(context.Background(), buildOptions{cwd: t.TempDir(), entry: entry}); err == nil {
		t.Fatalf("absolute entry imported file above tsconfig project root")
	}
}
