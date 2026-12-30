package bridgegen

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func testSchema() *Schema {
	return &Schema{
		Version:     1,
		Module:      "__mygo_bridge",
		Description: "test bridge schema",
		Types: []TypeDef{
			{Name: "TestEntry", TS: "interface TestEntry {\n    value: number;\n  }"},
		},
		Methods: []Method{
			{
				Name:        "syncOne",
				GoHandler:   "hostSyncOne",
				Async:       false,
				Category:    "render",
				Params:      []Param{{Name: "id", Type: "number"}},
				Returns:     "void",
				Description: "sync test method",
			},
			{
				Name:                "asyncOne",
				GoHandler:           "bridgeAsyncOne",
				Async:               true,
				Category:            "hostAction",
				OptionalHost:        "HostActions",
				Capability:          "clipboard",
				RequiresHostActions: true,
				Params:              []Param{{Name: "text", Type: "string"}},
				Returns:             "Promise<void>",
				Description:         "async test method",
			},
		},
		Events: []EventDef{
			{Name: "change", Via: "syncOne", PayloadType: "TestEntry"},
		},
	}
}

func writeContractFixture(t *testing.T, schema *Schema) string {
	t.Helper()
	root := t.TempDir()
	data, err := json.MarshalIndent(schema, "", "  ")
	if err != nil {
		t.Fatalf("marshal schema: %v", err)
	}
	writeFixtureFile(t, root, SchemaRelPath, string(data)+"\n")
	if _, err := Write(root, schema); err != nil {
		t.Fatalf("Write: %v", err)
	}
	writeFixtureFile(t, root, RuntimeBridgeRelPath, strings.Join([]string{
		"export function syncOne(id) { return undefined; }",
		"export function asyncOne(text) { return undefined; }",
	}, "\n")+"\n")
	writeFixtureFile(t, root, GoBridgeHandlersRelPath, `package reconciler

func (s *Session) bridgeHost() map[string]any {
	return map[string]any{
		"syncOne": nil,
	}
}

func (s *Session) bridgeAsyncHost() map[string]any {
	return map[string]any{
		"asyncOne": nil,
	}
}
`)
	return root
}

func writeFixtureFile(t *testing.T, root, rel, content string) {
	t.Helper()
	path := filepath.Join(root, filepath.FromSlash(rel))
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestRepositoryBridgeContract(t *testing.T) {
	root, err := FindRoot(".")
	if err != nil {
		t.Fatal(err)
	}
	schema, err := Load(root)
	if err != nil {
		t.Fatal(err)
	}
	if len(schema.Methods) == 0 {
		t.Fatal("repository schema has no methods")
	}
	issues, summary, err := CheckAll(root)
	if err != nil {
		t.Fatal(err)
	}
	if len(issues) != 0 {
		t.Fatalf("repository bridge contract issues:\n%s", strings.Join(issues, "\n"))
	}
	if !strings.Contains(summary, "in sync") {
		t.Fatalf("summary = %q", summary)
	}
}

func TestRenderGeneratedArtifacts(t *testing.T) {
	schema := testSchema()
	if err := schema.Validate(); err != nil {
		t.Fatalf("test schema invalid: %v", err)
	}
	files := GeneratedFiles(schema)
	first := make(map[string][]byte, len(files))
	for _, f := range files {
		first[f.rel] = f.content
		text := string(f.content)
		if !strings.Contains(text, "// Code generated") || !strings.Contains(text, "DO NOT EDIT") {
			t.Fatalf("%s missing generated header", f.rel)
		}
	}
	// Rendering twice must be byte-identical.
	for _, f := range GeneratedFiles(schema) {
		if !bytes.Equal(first[f.rel], f.content) {
			t.Fatalf("%s render is not deterministic", f.rel)
		}
	}
	ts := string(first[TSDeclarationRelPath])
	stub := string(first[TestStubRelPath])
	goContract := string(first[GoContractRelPath])
	for _, m := range schema.Methods {
		if !strings.Contains(ts, "export function "+m.Name+"(") {
			t.Fatalf("TS declaration missing method %s:\n%s", m.Name, ts)
		}
		if !strings.Contains(stub, "export function "+m.Name+"(") {
			t.Fatalf("test stub missing method %s:\n%s", m.Name, stub)
		}
		if !strings.Contains(goContract, "\t"+m.GoHandler+"(") {
			t.Fatalf("Go contract missing handler %s:\n%s", m.GoHandler, goContract)
		}
	}
	if strings.Contains(ts, "export interface") || strings.Contains(ts, "export type") {
		t.Fatalf("generated TS declaration must not export helper types (export parity tracks methods only):\n%s", ts)
	}
}

func TestSchemaValidationRejectsInvalidContract(t *testing.T) {
	cases := []struct {
		name   string
		mutate func(*Schema)
		want   string
	}{
		{
			name:   "duplicate method",
			mutate: func(s *Schema) { s.Methods[1].Name = s.Methods[0].Name },
			want:   "duplicate method",
		},
		{
			name:   "duplicate handler",
			mutate: func(s *Schema) { s.Methods[1].GoHandler = s.Methods[0].GoHandler },
			want:   "duplicate goHandler",
		},
		{
			name:   "async return mismatch",
			mutate: func(s *Schema) { s.Methods[1].Returns = "void" },
			want:   "async=true",
		},
		{
			name:   "promise sync mismatch",
			mutate: func(s *Schema) { s.Methods[0].Returns = "Promise<void>" },
			want:   "async=false",
		},
		{
			name:   "unknown parameter type",
			mutate: func(s *Schema) { s.Methods[0].Params[0].Type = "MissingType" },
			want:   "unknown type reference",
		},
		{
			name: "required after optional",
			mutate: func(s *Schema) {
				s.Methods[0].Params[0].Optional = true
				s.Methods[0].Params = append(s.Methods[0].Params, Param{Name: "tail", Type: "number"})
			},
			want: "after optional",
		},
		{
			name:   "capability without host actions",
			mutate: func(s *Schema) { s.Methods[1].OptionalHost = "StoreHost" },
			want:   "requires optionalHost HostActions",
		},
		{
			name:   "requires host actions without capability",
			mutate: func(s *Schema) { s.Methods[0].RequiresHostActions = true },
			want:   "requiresHostActions set without capability",
		},
		{
			name:   "unknown capability",
			mutate: func(s *Schema) { s.Methods[1].Capability = "bogus" },
			want:   "unknown capability",
		},
		{
			name:   "unknown event payload",
			mutate: func(s *Schema) { s.Events[0].PayloadType = "MissingEvent" },
			want:   "unknown payloadType",
		},
		{
			name:   "unknown event via",
			mutate: func(s *Schema) { s.Events[0].Via = "missingMethod" },
			want:   "unknown via method",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			schema := testSchema()
			tc.mutate(schema)
			err := schema.Validate()
			if err == nil {
				t.Fatal("Validate succeeded, want error")
			}
			if !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("error = %q, want substring %q", err, tc.want)
			}
		})
	}
}

func TestParseRejectsUnknownFields(t *testing.T) {
	schema := testSchema()
	if err := schema.Validate(); err != nil {
		t.Fatal(err)
	}
	data, err := json.Marshal(schema)
	if err != nil {
		t.Fatal(err)
	}
	text := strings.Replace(string(data), `"version":1`, `"version":1,"bogusField":true`, 1)
	if _, err := Parse([]byte(text)); err == nil || !strings.Contains(err.Error(), "unknown field") {
		t.Fatalf("Parse error = %v, want unknown field", err)
	}
}

func TestFixtureContractCleanAndDrift(t *testing.T) {
	schema := testSchema()

	t.Run("clean", func(t *testing.T) {
		root := writeContractFixture(t, schema)
		issues, summary, err := CheckAll(root)
		if err != nil {
			t.Fatal(err)
		}
		if len(issues) != 0 {
			t.Fatalf("clean fixture issues:\n%s", strings.Join(issues, "\n"))
		}
		if !strings.Contains(summary, "2 methods") {
			t.Fatalf("summary = %q", summary)
		}
	})

	t.Run("stale generated declaration", func(t *testing.T) {
		root := writeContractFixture(t, schema)
		data, err := os.ReadFile(filepath.Join(root, filepath.FromSlash(TSDeclarationRelPath)))
		if err != nil {
			t.Fatal(err)
		}
		writeFixtureFile(t, root, TSDeclarationRelPath, string(data)+"// stale\n")
		issues, _, err := CheckAll(root)
		if err != nil {
			t.Fatal(err)
		}
		joined := strings.Join(issues, "\n")
		if !strings.Contains(joined, TSDeclarationRelPath+" is stale") || !strings.Contains(joined, "go run ./cmd/bridgegen") {
			t.Fatalf("stale declaration not reported with regenerate hint:\n%s", joined)
		}
	})

	t.Run("runtime export missing", func(t *testing.T) {
		root := writeContractFixture(t, schema)
		writeFixtureFile(t, root, RuntimeBridgeRelPath, "export function syncOne(id) { return undefined; }\nexport function stray() {}\n")
		issues, _, err := CheckAll(root)
		if err != nil {
			t.Fatal(err)
		}
		joined := strings.Join(issues, "\n")
		if !strings.Contains(joined, "runtime/bridge.js is missing schema bridge methods: asyncOne") {
			t.Fatalf("missing runtime export not reported:\n%s", joined)
		}
		if !strings.Contains(joined, "runtime/bridge.js has methods not in schema/bridge.json: stray") {
			t.Fatalf("extra runtime export not reported:\n%s", joined)
		}
	})

	t.Run("go handler table missing", func(t *testing.T) {
		root := writeContractFixture(t, schema)
		writeFixtureFile(t, root, GoBridgeHandlersRelPath, `package reconciler

func (s *Session) bridgeHost() map[string]any {
	return map[string]any{
		"syncOne": nil,
		"extra":   nil,
	}
}

func (s *Session) bridgeAsyncHost() map[string]any {
	return map[string]any{}
}
`)
		issues, _, err := CheckAll(root)
		if err != nil {
			t.Fatal(err)
		}
		joined := strings.Join(issues, "\n")
		if !strings.Contains(joined, "reconciler/bridge.go bridgeAsyncHost is missing schema bridge methods: asyncOne") {
			t.Fatalf("missing async handler not reported:\n%s", joined)
		}
		if !strings.Contains(joined, "reconciler/bridge.go bridgeHost has methods not in schema/bridge.json: extra") {
			t.Fatalf("extra sync handler not reported:\n%s", joined)
		}
	})

	t.Run("stub export missing", func(t *testing.T) {
		root := writeContractFixture(t, schema)
		data, err := os.ReadFile(filepath.Join(root, filepath.FromSlash(TestStubRelPath)))
		if err != nil {
			t.Fatal(err)
		}
		text := strings.Replace(string(data), "export function asyncOne(", "export function hiddenAsyncOne(", 1)
		writeFixtureFile(t, root, TestStubRelPath, text)
		issues, _, err := CheckAll(root)
		if err != nil {
			t.Fatal(err)
		}
		joined := strings.Join(issues, "\n")
		if !strings.Contains(joined, TestStubRelPath+" is stale") {
			t.Fatalf("stale stub not reported:\n%s", joined)
		}
		if !strings.Contains(joined, "is missing schema bridge methods: asyncOne") {
			t.Fatalf("missing stub export not reported:\n%s", joined)
		}
	})
}
