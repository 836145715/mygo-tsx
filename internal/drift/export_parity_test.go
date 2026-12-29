package drift

import (
	"os"
	"path/filepath"
	"reflect"
	"sort"
	"strings"
	"testing"
)

func makeParityFixture(t *testing.T, files map[string]string) string {
	t.Helper()
	root := t.TempDir()
	for rel, text := range files {
		abs := filepath.Join(root, filepath.FromSlash(rel))
		if err := os.MkdirAll(filepath.Dir(abs), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(abs, []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return root
}

func TestExportScannerFollowsReexportsAndKinds(t *testing.T) {
	root := makeParityFixture(t, map[string]string{
		"src/a.ts": strings.Join([]string{
			"// export ignoredInComment = 1",
			`const note = "export ignoredInString";`,
			"export interface A { value: number }",
			"export function a(): void {}",
			"export const shared = 1;",
		}, "\n"),
		"src/b.ts": "export type Choices = \"a\" | \"b\";\nexport function b(): number { return 1; }",
		"src/index.ts": strings.Join([]string{
			`export * from "./a";`,
			"export {",
			"  b as bee,",
			"  type Choices as Choice,",
			`} from "./b";`,
			"export type Local<T> = T[];",
			"export const local = 1;",
		}, "\n"),
	})
	exports, errors := CollectModuleExports(root, "src/index.ts", CollectOptions{Mode: "source"})
	if len(errors) != 0 {
		t.Fatalf("errors = %#v", errors)
	}
	names := make([]string, 0, len(exports))
	for name := range exports {
		names = append(names, name)
	}
	sort.Strings(names)
	want := []string{"A", "Choice", "Local", "a", "bee", "local", "shared"}
	if !reflect.DeepEqual(names, want) {
		t.Fatalf("names = %#v, want %#v", names, want)
	}
	for name, kind := range map[string]string{
		"A": "type", "Choice": "type", "Local": "type",
		"a": "value", "bee": "value", "local": "value", "shared": "value",
	} {
		if exports[name] != kind {
			t.Fatalf("export %s kind = %q, want %q", name, exports[name], kind)
		}
	}
}

func TestCompareExportSets(t *testing.T) {
	source := map[string]string{
		"a":       "value",
		"T":       "type",
		"same":    "value",
		"missing": "value",
	}
	decl := map[string]string{
		"a":         "value",
		"T":         "type",
		"same":      "type",
		"stray":     "value",
		"ExtraType": "type",
	}
	base := CompareExportSets(source, decl, CompareOptions{
		AllowedDeclarationOnly: []string{"ExtraType", "stray"},
		DeclarationName:        "pkg/index.d.ts",
	})
	text := strings.Join(base.Issues, "\n")
	if len(base.Issues) != 3 {
		t.Fatalf("issues = %#v", base.Issues)
	}
	for _, want := range []string{
		"missing in pkg/index.d.ts: missing (value)",
		"export kind mismatch for same: source=value, declaration=type",
		"extra in pkg/index.d.ts (not exported by source): stray (value)",
	} {
		if !strings.Contains(text, want) {
			t.Fatalf("issues missing %q:\n%s", want, text)
		}
	}
	if strings.Contains(text, "ExtraType") {
		t.Fatalf("allowlisted type-only extra reported:\n%s", text)
	}
}

func TestPackageExportParity(t *testing.T) {
	cleanFiles := map[string]string{
		"src/a.ts":     "export interface A { x: number }\nexport function a(): void {}",
		"src/b.ts":     "export function b(): number { return 1; }",
		"src/index.ts": "export * from \"./a\";\nexport { b as bee } from \"./b\";\nexport const local = 1;",
		"index.d.ts": strings.Join([]string{
			"export interface A { x: number }",
			"export function a(): void;",
			"export function bee(): number;",
			"export const local: number;",
		}, "\n"),
	}
	cleanRoot := makeParityFixture(t, cleanFiles)
	driftFiles := map[string]string{}
	for k, v := range cleanFiles {
		driftFiles[k] = v
	}
	driftFiles["index.d.ts"] = strings.Join([]string{
		"export interface A { x: number }",
		"export function a(): void;",
		"export const local: number;",
		"export function stray(): void;",
	}, "\n")
	driftRoot := makeParityFixture(t, driftFiles)
	config := []PackageParityConfig{{Name: "demo", Source: "src/index.ts", Declaration: "index.d.ts"}}

	cleanIssues, _ := CheckPackageExportParity(cleanRoot, config)
	if len(cleanIssues) != 0 {
		t.Fatalf("clean issues = %#v", cleanIssues)
	}
	driftIssues, _ := CheckPackageExportParity(driftRoot, config)
	joined := strings.Join(driftIssues, "\n")
	if !strings.Contains(joined, "demo: missing in index.d.ts: bee") {
		t.Fatalf("missing bee not reported:\n%s", joined)
	}
	if !strings.Contains(joined, "demo: extra in index.d.ts (not exported by source): stray") {
		t.Fatalf("extra stray not reported:\n%s", joined)
	}
}

func TestRepositoryPackageExportParity(t *testing.T) {
	repoRoot := findRepoRootForTest(t)
	issues, _ := CheckPackageExportParity(repoRoot, PackageExportParityConfig)
	if len(issues) != 0 {
		t.Fatalf("repository export parity issues:\n%s", strings.Join(issues, "\n"))
	}
}

func TestHMRExportParityCoverage(t *testing.T) {
	apiSource := strings.Join([]string{
		"export interface HotContext { data: any }",
		"export interface HotAcceptContext { moduleId: string }",
		"export const hot: HotContext;",
	}, "\n")
	hmrDecl := strings.Join([]string{
		"export interface HotContext { data: any }",
		"export interface HotAcceptContext { moduleId: string }",
		"export const hot: HotContext;",
	}, "\n")
	cleanFiles := map[string]string{
		"packages/core/src/hmr/api.ts": apiSource,
		"packages/core/hmr.d.ts":       hmrDecl,
		"src/index.ts":                 `export * from "@mygo-tsx/core/hmr";`,
	}
	cleanRoot := makeParityFixture(t, cleanFiles)
	// The source/declaration external module maps must resolve
	// @mygo-tsx/core/hmr so a barrel re-export is followed.
	exports, errs := CollectModuleExports(cleanRoot, "src/index.ts", CollectOptions{Mode: "source"})
	if len(errs) != 0 {
		t.Fatalf("hmr source export collection errors = %#v", errs)
	}
	for _, name := range []string{"hot", "HotContext", "HotAcceptContext"} {
		if exports[name] == "" {
			t.Fatalf("@mygo-tsx/core/hmr re-export %q not resolved: %#v", name, exports)
		}
	}
	config := []PackageParityConfig{{
		Name:        "@mygo-tsx/core/hmr",
		Source:      "packages/core/src/hmr/api.ts",
		Declaration: "packages/core/hmr.d.ts",
	}}
	if issues, _ := CheckPackageExportParity(cleanRoot, config); len(issues) != 0 {
		t.Fatalf("clean hmr parity issues = %#v", issues)
	}
	driftFiles := map[string]string{}
	for k, v := range cleanFiles {
		driftFiles[k] = v
	}
	driftFiles["packages/core/hmr.d.ts"] = "export interface HotContext { data: any }\n"
	driftIssues, _ := CheckPackageExportParity(makeParityFixture(t, driftFiles), config)
	if joined := strings.Join(driftIssues, "\n"); !strings.Contains(joined, "missing in packages/core/hmr.d.ts: hot") {
		t.Fatalf("hmr declaration drift not reported:\n%s", joined)
	}
	// The repository parity configuration must include the hmr entry.
	found := false
	for _, cfg := range PackageExportParityConfig {
		if cfg.Name == "@mygo-tsx/core/hmr" && cfg.Source == "packages/core/src/hmr/api.ts" && cfg.Declaration == "packages/core/hmr.d.ts" {
			found = true
			break
		}
	}
	if !found {
		t.Fatal("@mygo-tsx/core/hmr missing from PackageExportParityConfig")
	}
}

func findRepoRootForTest(t *testing.T) string {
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
