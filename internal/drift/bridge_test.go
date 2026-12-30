package drift

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"mygotsx/internal/bridgegen"
)

func TestRepositoryBridgeContract(t *testing.T) {
	root := findRepoRootForTest(t)
	issues, summary := CheckBridge(root)
	if len(issues) != 0 {
		t.Fatalf("repository bridge contract issues:\n%s", strings.Join(issues, "\n"))
	}
	if !strings.Contains(summary, "in sync") {
		t.Fatalf("summary = %q", summary)
	}
}

func TestCheckBridgeReportsRuntimeDrift(t *testing.T) {
	root := t.TempDir()
	const schemaJSON = `{
  "version": 1,
  "module": "__mygo_bridge",
  "description": "fixture",
  "types": [],
  "methods": [
    {"name": "ping", "goHandler": "hostPing", "async": false, "category": "render", "params": [], "returns": "void"},
    {"name": "pingAsync", "goHandler": "bridgePingAsync", "async": true, "category": "hostAction", "optionalHost": "HostActions", "capability": "window", "requiresHostActions": true, "params": [], "returns": "Promise<void>"}
  ],
  "events": []
}`
	write := func(rel, content string) {
		t.Helper()
		path := filepath.Join(root, filepath.FromSlash(rel))
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write(bridgegen.SchemaRelPath, schemaJSON)
	schema, err := bridgegen.Load(root)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := bridgegen.Write(root, schema); err != nil {
		t.Fatal(err)
	}
	write(bridgegen.RuntimeBridgeRelPath, "export function ping() {}\nexport function stray() {}\n")
	write(bridgegen.GoBridgeHandlersRelPath, `package reconciler

func (s *Session) bridgeHost() map[string]any {
	return map[string]any{"ping": nil}
}

func (s *Session) bridgeAsyncHost() map[string]any {
	return map[string]any{"pingAsync": nil}
}
`)
	issues, summary := CheckBridge(root)
	joined := strings.Join(issues, "\n")
	if len(issues) == 0 || summary != "out of sync" {
		t.Fatalf("drift not reported: issues=%v summary=%q", issues, summary)
	}
	if !strings.Contains(joined, "runtime/bridge.js is missing schema bridge methods: pingAsync") {
		t.Fatalf("missing runtime export not reported:\n%s", joined)
	}
	if !strings.Contains(joined, "runtime/bridge.js has methods not in schema/bridge.json: stray") {
		t.Fatalf("extra runtime export not reported:\n%s", joined)
	}
}

func TestCheckBridgeReportsMissingSchema(t *testing.T) {
	root := t.TempDir()
	issues, summary := CheckBridge(root)
	if len(issues) == 0 || summary != "" {
		t.Fatalf("missing schema not reported: issues=%v summary=%q", issues, summary)
	}
	if !strings.Contains(strings.Join(issues, "\n"), "schema/bridge.json") {
		t.Fatalf("issue missing schema path: %v", issues)
	}
}
