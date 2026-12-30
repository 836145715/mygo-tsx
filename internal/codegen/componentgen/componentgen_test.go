package componentgen

import (
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func fixtureRoot() string { return filepath.Join("testdata") }

func TestRenderDeterministicAndGolden(t *testing.T) {
	manifests, err := Load(fixtureRoot())
	if err != nil {
		t.Fatal(err)
	}
	first, err := Render(manifests)
	if err != nil {
		t.Fatal(err)
	}
	second, err := Render(manifests)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(first, second) {
		t.Fatal("Render is not deterministic across repeated calls")
	}
	if len(first) != len(GeneratedPaths()) {
		t.Fatalf("Render produced %d files, want %d", len(first), len(GeneratedPaths()))
	}
	goldenRoot := filepath.Join("testdata", "golden")
	update := os.Getenv("COMPONENTGEN_UPDATE_GOLDEN") == "1"
	for _, rel := range GeneratedPaths() {
		if _, ok := first[rel]; !ok {
			t.Fatalf("Render missing output %s", rel)
		}
		goldenPath := filepath.Join(goldenRoot, filepath.FromSlash(rel))
		if update {
			if err := os.MkdirAll(filepath.Dir(goldenPath), 0o755); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(goldenPath, first[rel], 0o644); err != nil {
				t.Fatal(err)
			}
			continue
		}
		want, err := os.ReadFile(goldenPath)
		if err != nil {
			t.Fatalf("read golden %s: %v (run COMPONENTGEN_UPDATE_GOLDEN=1 go test ./internal/codegen/componentgen)", rel, err)
		}
		if string(want) != string(first[rel]) {
			t.Fatalf("golden mismatch for %s\nwant:\n%s\ngot:\n%s", rel, want, first[rel])
		}
	}
}

func writeTestFile(t *testing.T, root, rel, text string) {
	t.Helper()
	abs := filepath.Join(root, filepath.FromSlash(rel))
	if err := os.MkdirAll(filepath.Dir(abs), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(abs, []byte(text), 0o644); err != nil {
		t.Fatal(err)
	}
}

func makeGeneratorFixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	schemaDir := filepath.Join(fixtureRoot(), "schema", "components")
	entries, err := os.ReadDir(schemaDir)
	if err != nil {
		t.Fatal(err)
	}
	for _, entry := range entries {
		if !strings.HasSuffix(entry.Name(), ".json") {
			continue
		}
		data, err := os.ReadFile(filepath.Join(schemaDir, entry.Name()))
		if err != nil {
			t.Fatal(err)
		}
		writeTestFile(t, root, "schema/components/"+entry.Name(), string(data))
	}
	// Minimal hand-written source/page files required by coverage validation.
	writeTestFile(t, root, "packages/mygoui-tsx/src/headless/types.ts", "export type HeadlessKind = string;\n")
	writeTestFile(t, root, "packages/mygoui-tsx/src/headless/controls/index.ts", "export function HeadlessButton() {}\n")
	writeTestFile(t, root, "packages/mygoui-tsx/src/uiarc/button.tsx", "export function UIArcButton() {}\n")
	writeTestFile(t, root, "packages/mygoui-tsx/src/blocks/kpi.tsx", "export interface KpiBlockProps {}\nexport function KpiBlock() {}\n")
	writeTestFile(t, root, "packages/mygoui-tsx/src/screens/metrics.tsx", "export interface MetricsScreenProps {}\nexport function MetricsScreen() {}\n")
	writeTestFile(t, root, "examples/mygoui-tsx-gallery/src/pages/controls/button.tsx", "export default {};\n")
	writeTestFile(t, root, "examples/mygoui-tsx-gallery/src/pages/uiarc/uiarc-tabs.tsx", "export default {};\n")
	writeTestFile(t, root, "examples/mygoui-tsx-gallery/src/pages/uiarc/copy-button.tsx", "export default {};\n")
	writeTestFile(t, root, "examples/mygoui-tsx-gallery/src/pages/blocks/kpi.tsx", "export default {};\n")
	writeTestFile(t, root, "examples/mygoui-tsx-gallery/src/pages/screens/metrics.tsx", "export default {};\n")
	writeTestFile(t, root, "docs/notes/CURRENT.md", "1/1 Headless 页、3/3 UIArc 预览页；Blocks 1/1、Screens 1/1。\n")
	writeTestFile(t, root, "examples/mygoui-tsx-gallery/README.md", strings.Join([]string{
		"- `Headless`：1 组 / 1 个示例（**1/1 已实现**）",
		"- `UIArc`：1 组 / 3 个组件页（**3/3 接入真实预览**）",
		"- `Blocks`：1 组 / 1 页（**1/1 已实现**）；`Screens`：1 组 / 1 页（**1/1 已实现**）",
		"进度 1/1 与 3/3",
	}, "\n")+"\n")
	writeTestFile(t, root, "packages/mygoui-tsx/README.md", "Headless 1 组/1 页（**1/1 已实现**），UIArc 1 组/3 页（**3/3 接入**），Blocks 1 组/1 页（**1/1 已实现**），Screens 1 组/1 页（**1/1 已实现**）\n")
	return root
}

func TestWriteCheckAndDocsFixture(t *testing.T) {
	root := makeGeneratorFixture(t)
	changed, err := Write(root, WriteOptions{})
	if err != nil {
		t.Fatal(err)
	}
	if len(changed) == 0 {
		t.Fatal("Write reported no changes on a fresh fixture")
	}
	issues, err := Check(root)
	if err != nil {
		t.Fatal(err)
	}
	if len(issues) != 0 {
		t.Fatalf("fresh fixture issues = %#v", issues)
	}
	// Re-running Write is a no-op.
	changed, err = Write(root, WriteOptions{})
	if err != nil {
		t.Fatal(err)
	}
	if len(changed) != 0 {
		t.Fatalf("second Write changed %v", changed)
	}
	// Mutating a generated file must fail Check with a regenerate hint.
	genPath := filepath.Join(root, filepath.FromSlash(GalleryCatalogRel))
	data, err := os.ReadFile(genPath)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(genPath, append(data, []byte("\n// drift\n")...), 0o644); err != nil {
		t.Fatal(err)
	}
	issues, err = Check(root)
	if err != nil {
		t.Fatal(err)
	}
	joined := strings.Join(issues, "\n")
	if !strings.Contains(joined, GalleryCatalogRel+" is stale") {
		t.Fatalf("stale generated file not reported:\n%s", joined)
	}
	if _, err := Write(root, WriteOptions{}); err != nil {
		t.Fatal(err)
	}
	// Stale docs count tokens are reported by Check and fixed only by -update-docs.
	docPath := filepath.Join(root, "docs", "notes", "CURRENT.md")
	if err := os.WriteFile(docPath, []byte("9/9 Headless 页、9/9 UIArc 预览页；Blocks 9/9、Screens 9/9。\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	issues, err = Check(root)
	if err != nil {
		t.Fatal(err)
	}
	joined = strings.Join(issues, "\n")
	if !strings.Contains(joined, "stale Headless fraction count") || !strings.Contains(joined, "-update-docs") {
		t.Fatalf("stale docs count not reported:\n%s", joined)
	}
	changed, err = Write(root, WriteOptions{UpdateDocs: true})
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(changed, []string{"docs/notes/CURRENT.md"}) {
		t.Fatalf("UpdateDocs changed %v", changed)
	}
	issues, err = Check(root)
	if err != nil {
		t.Fatal(err)
	}
	if len(issues) != 0 {
		t.Fatalf("issues after -update-docs = %#v", issues)
	}
}

func TestValidateReportsBrokenManifest(t *testing.T) {
	root := makeGeneratorFixture(t)
	if err := os.Remove(filepath.Join(root, "examples", "mygoui-tsx-gallery", "src", "pages", "controls", "button.tsx")); err != nil {
		t.Fatal(err)
	}
	manifests, err := Load(root)
	if err != nil {
		t.Fatal(err)
	}
	issues := strings.Join(Validate(root, manifests), "\n")
	if !strings.Contains(issues, "missing Gallery page controls/button.tsx") {
		t.Fatalf("missing page not reported:\n%s", issues)
	}
}

func TestCheckDetectsManifestDriftAgainstRepository(t *testing.T) {
	root := makeGeneratorFixture(t)
	if _, err := Write(root, WriteOptions{}); err != nil {
		t.Fatal(err)
	}
	// Add a manifest page entry pointing at a non-existent page module.
	uiarcPath := filepath.Join(root, "schema", "components", "uiarc.json")
	data, err := os.ReadFile(uiarcPath)
	if err != nil {
		t.Fatal(err)
	}
	text := strings.Replace(string(data), `"page": "controls/button"`, `"page": "controls/missing"`, 1)
	if err := os.WriteFile(uiarcPath, []byte(text), 0o644); err != nil {
		t.Fatal(err)
	}
	issues, err := Check(root)
	if err != nil {
		t.Fatal(err)
	}
	joined := strings.Join(issues, "\n")
	if !strings.Contains(joined, "missing Gallery page controls/missing.tsx") {
		t.Fatalf("invalid manifest page not reported:\n%s", joined)
	}
}
