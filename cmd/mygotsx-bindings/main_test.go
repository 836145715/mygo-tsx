package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestCLIWriteAndCheck(t *testing.T) {
	out := filepath.Join(t.TempDir(), "nested", "host-bindings.d.ts")
	pkg := "../../bindinggen/testdata/basic"
	var stdout, stderr bytes.Buffer
	if code := run([]string{"--pkg", pkg, "--out", out}, &stdout, &stderr); code != 0 {
		t.Fatalf("write run code=%d stderr=%s", code, stderr.String())
	}
	got, err := os.ReadFile(out)
	if err != nil {
		t.Fatalf("read output: %v", err)
	}
	want, err := os.ReadFile("../../bindinggen/testdata/basic/want.d.ts")
	if err != nil {
		t.Fatalf("read golden: %v", err)
	}
	if !bytes.Equal(got, want) {
		t.Fatalf("CLI output differs from golden")
	}

	// --check succeeds when up to date and does not rewrite the file.
	before, _ := os.Stat(out)
	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"--pkg", pkg, "--out", out, "--check"}, &stdout, &stderr); code != 0 {
		t.Fatalf("check up-to-date code=%d stderr=%s", code, stderr.String())
	}
	if !strings.Contains(stdout.String(), "up to date") {
		t.Fatalf("check output = %q", stdout.String())
	}
	after, _ := os.Stat(out)
	if !before.ModTime().Equal(after.ModTime()) {
		t.Fatal("--check rewrote the output file")
	}

	// --check fails when the file drifts, leaving it untouched for inspection.
	if err := os.WriteFile(out, append(got, []byte("\n// stale\n")...), 0o644); err != nil {
		t.Fatal(err)
	}
	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"--pkg", pkg, "--out", out, "--check"}, &stdout, &stderr); code == 0 {
		t.Fatal("--check succeeded for stale file")
	}
	if !strings.Contains(stderr.String(), "out of date") {
		t.Fatalf("stale check stderr = %q", stderr.String())
	}
	stale, _ := os.ReadFile(out)
	if !bytes.HasSuffix(stale, []byte("// stale\n")) {
		t.Fatal("--check modified stale output")
	}

	// --check fails when the output is missing.
	if code := run([]string{"--pkg", pkg, "--out", filepath.Join(t.TempDir(), "missing.d.ts"), "--check"}, &stdout, &stderr); code == 0 {
		t.Fatal("--check succeeded for missing output")
	}

	// --bind maps an unmarked package type.
	bindOut := filepath.Join(t.TempDir(), "manual.d.ts")
	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"--pkg", "../../bindinggen/testdata/manual", "--out", bindOut, "--bind", "host:manual=*Manual"}, &stdout, &stderr); code != 0 {
		t.Fatalf("--bind run code=%d stderr=%s", code, stderr.String())
	}
	bindText, _ := os.ReadFile(bindOut)
	if !strings.Contains(string(bindText), `declare module "host:manual"`) {
		t.Fatalf("bind output = %s", bindText)
	}

	// Usage and generation errors.
	for _, args := range [][]string{
		{},
		{"--out", "x.d.ts"},
		{"--pkg", pkg},
		{"--pkg", pkg, "--out", out, "extra"},
		{"--unknown"},
	} {
		stdout.Reset()
		stderr.Reset()
		if code := run(args, &stdout, &stderr); code == 0 {
			t.Fatalf("args %v unexpectedly succeeded", args)
		}
	}
	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"--pkg", "./does-not-exist", "--out", out}, &stdout, &stderr); code == 0 {
		t.Fatal("bad package unexpectedly succeeded")
	}
}
