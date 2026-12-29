package corebuild

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBuildCoreMatchesCommittedRuntime(t *testing.T) {
	root, err := FindRoot(".")
	if err != nil {
		t.Fatal(err)
	}
	out, err := BuildCore(root)
	if err != nil {
		t.Fatal(err)
	}
	stale, err := CheckCore(root, out)
	if err != nil {
		t.Fatal(err)
	}
	if len(stale) > 0 {
		t.Fatalf("runtime core bundles are stale:\n%s", strings.Join(stale, "\n\n"))
	}
}

func TestDiffSummaryReportsChangedHunk(t *testing.T) {
	summary := DiffSummary("runtime/example.js", []byte("a\nb\nc\n"), []byte("a\nB\nc\n"))
	for _, want := range []string{"runtime/example.js is stale", "--- committed/runtime/example.js", "+++ generated/runtime/example.js", "-b", "+B"} {
		if !strings.Contains(summary, want) {
			t.Fatalf("DiffSummary missing %q:\n%s", want, summary)
		}
	}
}

func TestCheckCoreReportsStaleFile(t *testing.T) {
	root := t.TempDir()
	runtimeDir := filepath.Join(root, "runtime")
	if err := os.MkdirAll(runtimeDir, 0o755); err != nil {
		t.Fatal(err)
	}
	for name, content := range map[string]string{
		"core_virtual.js":        "old-core\n",
		"jsx_runtime_virtual.js": "current-jsx\n",
	} {
		if err := os.WriteFile(filepath.Join(runtimeDir, name), []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	stale, err := CheckCore(root, Output{Core: []byte("new-core\n"), JSXRuntime: []byte("current-jsx\n")})
	if err != nil {
		t.Fatal(err)
	}
	if len(stale) != 1 || !strings.Contains(stale[0], "runtime/core_virtual.js is stale") {
		t.Fatalf("CheckCore stale = %#v, want only runtime/core_virtual.js", stale)
	}
}

func TestRunScriptFailureIncludesStack(t *testing.T) {
	err := RunScript("fail.js", []byte("function boom() {\n  throw new Error('assertion boom');\n}\nboom();\n"), nil)
	if err == nil {
		t.Fatal("RunScript succeeded, want failure")
	}
	text := err.Error()
	if !strings.Contains(text, "assertion boom") || !strings.Contains(text, "fail.js:2:") {
		t.Fatalf("RunScript error missing message/stack: %v", err)
	}
}
