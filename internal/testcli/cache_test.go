package testcli

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func writeCachedFixture(t *testing.T, root, label string) {
	t.Helper()
	dir := filepath.Join(root, "src")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	source := `import { Column, Text } from "@mygo-tsx/core";
export default function App() { return <Column><Text>` + label + `</Text></Column>; }
`
	if err := os.WriteFile(filepath.Join(dir, "ui.tsx"), []byte(source), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestBuildCachedReusesProcessAndDiskCache(t *testing.T) {
	root := t.TempDir()
	writeCachedFixture(t, root, "cached-v1")
	first := BuildCached(t, root, "src/ui.tsx", "ui.js", nil)
	data, err := os.ReadFile(first)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(data), "cached-v1") {
		t.Fatalf("first artifact missing marker")
	}
	second := BuildCached(t, root, "src/ui.tsx", "ui.js", nil)
	if second != first {
		t.Fatalf("process cache miss: %q != %q", second, first)
	}
	// Drop the in-process map to verify the cross-process disk cache path is
	// reused without rebuilding.
	artifactMu.Lock()
	artifactCache = map[string]string{}
	artifactMu.Unlock()
	third := BuildCached(t, root, "src/ui.tsx", "ui.js", nil)
	if third != first {
		t.Fatalf("disk cache miss: %q != %q", third, first)
	}
	if leftovers, _ := filepath.Glob(filepath.Join(filepath.Dir(first), "*.tmp")); len(leftovers) != 0 {
		t.Fatalf("temporary files left after cached build: %v", leftovers)
	}

	writeCachedFixture(t, root, "cached-v2")
	updated := BuildCached(t, root, "src/ui.tsx", "ui.js", nil)
	if updated == first {
		t.Fatalf("source change did not invalidate cache: %q", updated)
	}
	updatedData, err := os.ReadFile(updated)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(updatedData), "cached-v2") {
		t.Fatalf("updated artifact missing marker")
	}

	t.Setenv("MYGO_TSX_TEST_CACHED_UI", "/tmp/override.js")
	if got := BuildCached(t, root, "src/ui.tsx", "ui.js", []string{"MYGO_TSX_TEST_CACHED_UI"}); got != "/tmp/override.js" {
		t.Fatalf("env override = %q, want /tmp/override.js", got)
	}
}
