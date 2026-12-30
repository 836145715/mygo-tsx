package reconciler

import (
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"testing"
)

var bridgeExportRE = regexp.MustCompile(`(?m)^\s*export\s+function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(`)

// TestBridgeHostParity verifies the Go bridge host function table, the
// runtime/bridge.js wrapper exports and the ambient bridge.d.ts declarations
// expose the exact same callable surface.
func TestBridgeHostParity(t *testing.T) {
	root := filepath.Clean("..")
	goHosts := make([]string, 0)
	hosts := &Session{}
	for name := range hosts.bridgeHost() {
		goHosts = append(goHosts, name)
	}
	for name := range hosts.bridgeAsyncHost() {
		if _, dup := hosts.bridgeHost()[name]; dup {
			t.Fatalf("bridge host %q is both synchronous and asynchronous", name)
		}
		goHosts = append(goHosts, name)
	}
	sort.Strings(goHosts)

	runtimeBridge := filepath.Join(root, "runtime", "bridge.js")
	runtimeData, err := os.ReadFile(runtimeBridge)
	if err != nil {
		t.Fatalf("read %s: %v", runtimeBridge, err)
	}
	runtimeExports := sortedMatches(bridgeExportRE, string(runtimeData))
	if strings.Join(runtimeExports, ",") != strings.Join(goHosts, ",") {
		t.Fatalf("Go bridge host functions %v != runtime/bridge.js exports %v", goHosts, runtimeExports)
	}

	declBridge := filepath.Join(root, "packages", "core", "src", "bridge.d.ts")
	declData, err := os.ReadFile(declBridge)
	if err != nil {
		t.Fatalf("read %s: %v", declBridge, err)
	}
	declExports := sortedMatches(bridgeExportRE, string(declData))
	if strings.Join(declExports, ",") != strings.Join(runtimeExports, ",") {
		t.Fatalf("bridge.d.ts declarations %v != runtime/bridge.js exports %v", declExports, runtimeExports)
	}
}

func sortedMatches(re *regexp.Regexp, text string) []string {
	matches := re.FindAllStringSubmatch(text, -1)
	out := make([]string, 0, len(matches))
	for _, m := range matches {
		out = append(out, m[1])
	}
	sort.Strings(out)
	return out
}
