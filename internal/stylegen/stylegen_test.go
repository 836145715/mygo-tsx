package stylegen

import (
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func fixtureRoot() string { return filepath.Join("testdata") }

func TestRenderDeterministicAndGolden(t *testing.T) {
	schema, err := Load(fixtureRoot())
	if err != nil {
		t.Fatal(err)
	}
	first := GeneratedFiles(schema)
	second := GeneratedFiles(schema)
	if !reflect.DeepEqual(first, second) {
		t.Fatal("GeneratedFiles is not deterministic across repeated calls")
	}
	if len(first) != 3 {
		t.Fatalf("GeneratedFiles produced %d files, want 3", len(first))
	}
	goldenRoot := filepath.Join("testdata", "golden")
	update := os.Getenv("STYLEGEN_UPDATE_GOLDEN") == "1"
	for _, f := range first {
		goldenPath := filepath.Join(goldenRoot, filepath.FromSlash(f.rel))
		if update {
			if err := os.MkdirAll(filepath.Dir(goldenPath), 0o755); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(goldenPath, f.content, 0o644); err != nil {
				t.Fatal(err)
			}
			continue
		}
		want, err := os.ReadFile(goldenPath)
		if err != nil {
			t.Fatalf("read golden %s: %v (run STYLEGEN_UPDATE_GOLDEN=1 go test ./internal/stylegen)", f.rel, err)
		}
		if string(want) != string(f.content) {
			t.Fatalf("golden mismatch for %s\nwant:\n%s\ngot:\n%s", f.rel, want, f.content)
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

const fixtureAdapterStubs = `package mygo

func asLength(v any) (int, error) { return 0, nil }
func asOffsetLength(v any) (int, error) { return 0, nil }
func asFloat(v any) (float32, error) { return 0, nil }
func asBool(v any) (bool, error) { return false, nil }
func asString(v any) (string, error) { return "", nil }
func resolveColor(v any) (int, error) { return 0, nil }
func parseAlignment(s string) (int, error) { return 0, nil }
func encodeStyleShadow(key string, v any) (int, error) { return 0, nil }
func compileBorderWidthAttr(spec map[string]any) (*int, error) { return nil, nil }
func encodeStyleMetaKey(key string, v any, flags *int) error { return nil }
func compileTransition(spec map[string]any, hasMatch bool, matchVal any) (*int, error) { return nil, nil }
`

func makeGeneratorFixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	data, err := os.ReadFile(filepath.Join(fixtureRoot(), "schema", "native", "styles.json"))
	if err != nil {
		t.Fatal(err)
	}
	writeTestFile(t, root, SchemaRelPath, string(data))
	writeTestFile(t, root, "adapter/mygo/style_stubs.go", fixtureAdapterStubs)
	writeTestFile(t, root, "packages/core/index.d.ts", strings.Join([]string{
		`import type { StyleSpec, ConstantStyleSpec } from "./src/style.generated";`,
		`export type { StyleSpec, ConstantStyleSpec } from "./src/style.generated";`,
		``,
		`export interface CommonProps { style?: StyleSpec; }`,
	}, "\n")+"\n")
	return root
}

func TestWriteCheckAndDriftFixture(t *testing.T) {
	root := makeGeneratorFixture(t)
	schema, err := Load(root)
	if err != nil {
		t.Fatal(err)
	}
	changed, err := Write(root, schema)
	if err != nil {
		t.Fatal(err)
	}
	if len(changed) != 3 {
		t.Fatalf("Write changed %v, want 3 fresh files", changed)
	}
	issues, summary, err := CheckAll(root)
	if err != nil {
		t.Fatal(err)
	}
	if len(issues) != 0 {
		t.Fatalf("fresh fixture issues = %#v (summary %q)", issues, summary)
	}
	changed, err = Write(root, schema)
	if err != nil {
		t.Fatal(err)
	}
	if len(changed) != 0 {
		t.Fatalf("second Write changed %v", changed)
	}

	// Mutating a generated file must fail staleness/drift checks.
	dispatchPath := filepath.Join(root, filepath.FromSlash(GoDispatchRelPath))
	data, err := os.ReadFile(dispatchPath)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(dispatchPath, append(data, []byte("\n// drift\n")...), 0o644); err != nil {
		t.Fatal(err)
	}
	issues, _, err = CheckAll(root)
	if err != nil {
		t.Fatal(err)
	}
	joined := strings.Join(issues, "\n")
	if !strings.Contains(joined, GoDispatchRelPath+" is stale") {
		t.Fatalf("stale generated file not reported:\n%s", joined)
	}
	if _, err := Write(root, schema); err != nil {
		t.Fatal(err)
	}

	// Mutating a TS interface key must report bidirectional key drift.
	tsPath := filepath.Join(root, filepath.FromSlash(TSDeclarationRelPath))
	tsData, err := os.ReadFile(tsPath)
	if err != nil {
		t.Fatal(err)
	}
	drifted := strings.Replace(string(tsData), "  opacity?: number;", "  opacityRenamed?: number;", 1)
	if drifted == string(tsData) {
		t.Fatal("fixture TS declaration did not contain expected opacity field")
	}
	if err := os.WriteFile(tsPath, []byte(drifted), 0o644); err != nil {
		t.Fatal(err)
	}
	issues, _, err = CheckAll(root)
	if err != nil {
		t.Fatal(err)
	}
	joined = strings.Join(issues, "\n")
	if !strings.Contains(joined, "missing schema keys: opacity") || !strings.Contains(joined, "keys not in schema/native/styles.json: opacityRenamed") {
		t.Fatalf("TS key drift not reported:\n%s", joined)
	}
	if _, err := Write(root, schema); err != nil {
		t.Fatal(err)
	}

	// Hand-written duplicate StyleSpec declarations must be rejected.
	indexPath := filepath.Join(root, "packages", "core", "index.d.ts")
	indexData, err := os.ReadFile(indexPath)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(indexPath, append(indexData, []byte("\nexport interface StyleSpec { extra?: number; }\n")...), 0o644); err != nil {
		t.Fatal(err)
	}
	issues, _, err = CheckAll(root)
	if err != nil {
		t.Fatal(err)
	}
	joined = strings.Join(issues, "\n")
	if !strings.Contains(joined, "hand-written StyleSpec declaration duplicates generated style.generated.d.ts") {
		t.Fatalf("hand-written duplicate StyleSpec not reported:\n%s", joined)
	}
	if err := os.WriteFile(indexPath, indexData, 0o644); err != nil {
		t.Fatal(err)
	}

	// A schema encoder without a matching adapter/mygo function must fail.
	stubPath := filepath.Join(root, "adapter", "mygo", "style_stubs.go")
	if err := os.WriteFile(stubPath, []byte(strings.Replace(fixtureAdapterStubs, "func encodeStyleShadow(key string, v any) (int, error) { return 0, nil }\n", "", 1)), 0o644); err != nil {
		t.Fatal(err)
	}
	issues, _, err = CheckAll(root)
	if err != nil {
		t.Fatal(err)
	}
	joined = strings.Join(issues, "\n")
	if !strings.Contains(joined, "references missing adapter/mygo function encodeStyleShadow") {
		t.Fatalf("missing custom encoder not reported:\n%s", joined)
	}
}

func TestParseRejectsInvalidSchema(t *testing.T) {
	data, err := os.ReadFile(filepath.Join(fixtureRoot(), "schema", "native", "styles.json"))
	if err != nil {
		t.Fatal(err)
	}
	cases := []struct {
		name string
		text string
		want string
	}{
		{
			name: "duplicate key",
			text: strings.Replace(string(data), `"key": "opacity"`, `"key": "w"`, 1),
			want: `duplicate style key`,
		},
		{
			name: "missing tests",
			text: strings.Replace(string(data), `"tests": {"valid": [{"value": 0.5}], "invalid": [{"value": "half", "errorContains": "expected number"}]}`, `"tests": {}`, 1),
			want: `needs at least one valid and one invalid test`,
		},
		{
			name: "unknown field",
			text: strings.Replace(string(data), `"schemaVersion": 1`, `"schemaVersion": 1, "bogus": true`, 1),
			want: `unknown field`,
		},
		{
			name: "relaxed nesting rules",
			text: strings.Replace(string(data), `"statesMayContainStates": false`, `"statesMayContainStates": true`, 1),
			want: `nestingRules must forbid`,
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := Parse([]byte(tc.text))
			if err == nil {
				t.Fatal("invalid schema accepted")
			}
			if !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("error = %v, want substring %q", err, tc.want)
			}
		})
	}
}
