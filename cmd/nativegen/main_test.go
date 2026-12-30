package main

import (
	"bytes"
	"strings"
	"testing"
)

func TestRunFlagsAndCheck(t *testing.T) {
	var stdout, stderr bytes.Buffer
	if code := run([]string{"--help"}, &stdout, &stderr); code != 0 {
		t.Fatalf("help code = %d stderr=%s", code, stderr.String())
	}
	if !strings.Contains(stderr.String(), "Usage: go run ./cmd/nativegen") {
		t.Fatalf("help output = %q", stderr.String())
	}
	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"extra"}, &stdout, &stderr); code != 2 {
		t.Fatalf("extra arg code = %d", code)
	}
	if !strings.Contains(stderr.String(), "unexpected arguments") {
		t.Fatalf("stderr = %q", stderr.String())
	}
	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"-check", "-root", "../.."}, &stdout, &stderr); code != 0 {
		t.Fatalf("repository check code = %d stderr=%s stdout=%s", code, stderr.String(), stdout.String())
	}
	if !strings.Contains(stdout.String(), "nativegen: up to date") {
		t.Fatalf("check output = %q", stdout.String())
	}
	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"-root", "../..", "extra"}, &stdout, &stderr); code != 2 {
		t.Fatalf("root+extra code = %d", code)
	}
	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"-check", "-root", t.TempDir()}, &stdout, &stderr); code != 1 {
		t.Fatalf("missing root code = %d stderr=%s", code, stderr.String())
	}
}
