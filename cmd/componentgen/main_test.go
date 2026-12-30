package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"mygotsx/internal/codegen/componentgen"
)

func TestFindRepoRoot(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "go.mod"), []byte("module demo\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	schemaDir := filepath.Join(root, filepath.FromSlash(componentgen.SchemaDirRel))
	if err := os.MkdirAll(schemaDir, 0o755); err != nil {
		t.Fatal(err)
	}
	nested := filepath.Join(root, "a", "b")
	if err := os.MkdirAll(nested, 0o755); err != nil {
		t.Fatal(err)
	}
	for _, start := range []string{root, nested} {
		got, err := findRepoRoot(start)
		if err != nil {
			t.Fatalf("findRepoRoot(%q): %v", start, err)
		}
		if got != root {
			t.Fatalf("findRepoRoot(%q) = %q, want %q", start, got, root)
		}
	}
	if _, err := findRepoRoot(t.TempDir()); err == nil || !strings.Contains(err.Error(), "repository root not found") {
		t.Fatalf("findRepoRoot on missing markers err = %v", err)
	}
}

func TestRunFlags(t *testing.T) {
	var stdout, stderr bytes.Buffer
	if code := run([]string{"-check", "-update-docs"}, &stdout, &stderr); code != 2 {
		t.Fatalf("conflicting flags code = %d", code)
	}
	if !strings.Contains(stderr.String(), "cannot be combined") {
		t.Fatalf("stderr = %q", stderr.String())
	}
	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"extra"}, &stdout, &stderr); code != 2 {
		t.Fatalf("extra arg code = %d", code)
	}
	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"--help"}, &stdout, &stderr); code != 0 {
		t.Fatalf("help code = %d stderr=%s", code, stderr.String())
	}
	if !strings.Contains(stderr.String(), "Usage: go run ./cmd/componentgen") {
		t.Fatalf("help output = %q", stderr.String())
	}
}
