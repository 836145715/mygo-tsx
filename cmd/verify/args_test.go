package main

import (
	"bytes"
	"reflect"
	"strings"
	"testing"
)

func TestParseVerifyArgs(t *testing.T) {
	opts, err := parseVerifyArgs(nil)
	if err != nil {
		t.Fatal(err)
	}
	if opts.mode != "fast" || len(opts.skip) != 0 || len(opts.only) != 0 || opts.failFast || opts.verbose || opts.list || opts.help {
		t.Fatalf("default opts = %+v", opts)
	}
	opts, err = parseVerifyArgs([]string{"full", "--skip", "go-race,gofmt", "--only=typecheck,drift", "--fail-fast", "-v"})
	if err != nil {
		t.Fatal(err)
	}
	if opts.mode != "full" || !reflect.DeepEqual(opts.skip, []string{"go-race", "gofmt"}) ||
		!reflect.DeepEqual(opts.only, []string{"typecheck", "drift"}) || !opts.failFast || !opts.verbose {
		t.Fatalf("opts = %+v", opts)
	}
	if _, err := parseVerifyArgs([]string{"--skip"}); err == nil || !strings.Contains(err.Error(), "--skip requires") {
		t.Fatalf("missing --skip value err = %v", err)
	}
	if _, err := parseVerifyArgs([]string{"--only="}); err == nil || !strings.Contains(err.Error(), "--only requires") {
		t.Fatalf("empty --only err = %v", err)
	}
	if _, err := parseVerifyArgs([]string{"--bogus"}); err == nil || !strings.Contains(err.Error(), "unknown argument: --bogus") {
		t.Fatalf("unknown arg err = %v", err)
	}
}

func TestSelectSteps(t *testing.T) {
	fast, err := selectSteps("fast", options{mode: "fast"})
	if err != nil {
		t.Fatal(err)
	}
	names := make([]string, 0, len(fast))
	for _, s := range fast {
		names = append(names, s.name)
	}
	wantFast := []string{
		"drift", "typecheck", "typed-bindings-typecheck", "core-tests", "mygoui-tests",
		"drift-tests", "bindings-check", "go-vet", "gofmt",
		"go-build-examples", "go-build-examples-tsx", "go-core-tests",
	}
	if !reflect.DeepEqual(names, wantFast) {
		t.Fatalf("fast steps = %#v, want %#v", names, wantFast)
	}

	selected, err := selectSteps("full", options{mode: "full", only: []string{"drift", "typecheck"}, skip: []string{"typecheck"}})
	if err != nil {
		t.Fatal(err)
	}
	if len(selected) != 1 || selected[0].name != "drift" {
		t.Fatalf("selected = %+v", selected)
	}
	if _, err := selectSteps("fast", options{skip: []string{"nope"}}); err == nil || !strings.Contains(err.Error(), `unknown step "nope"`) {
		t.Fatalf("unknown skip err = %v", err)
	}
	if _, err := selectSteps("fast", options{only: []string{"nope"}}); err == nil || !strings.Contains(err.Error(), "--only: unknown step") {
		t.Fatalf("unknown only err = %v", err)
	}
}

func TestRunListAndHelp(t *testing.T) {
	var stdout, stderr bytes.Buffer
	if code := run([]string{"--list"}, &stdout, &stderr); code != 0 {
		t.Fatalf("list code = %d stderr=%s", code, stderr.String())
	}
	list := stdout.String()
	if !strings.Contains(list, "verify fast steps:") || !strings.Contains(list, "go tool tsgo -p tsconfig.json") ||
		!strings.Contains(list, "go test ./internal/drift/... -count=1") ||
		!strings.Contains(list, "CGO_ENABLED=0 go run ./cmd/check-drift") ||
		!strings.Contains(list, "./internal/iconcodegen") {
		t.Fatalf("list output = %q", list)
	}
	if strings.Count(list, "go run ./cmd/check-drift") != 1 {
		t.Fatalf("fast list must include check-drift exactly once:\n%s", list)
	}

	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"--list", "full"}, &stdout, &stderr); code != 0 {
		t.Fatalf("full list code = %d", code)
	}
	fullList := stdout.String()
	if !strings.Contains(fullList, "CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s") ||
		!strings.Contains(fullList, "CGO_ENABLED=0 go run ./cmd/check-drift") ||
		strings.Contains(fullList, "npm") {
		t.Fatalf("full list output = %q", fullList)
	}

	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"--help"}, &stdout, &stderr); code != 0 {
		t.Fatalf("help code = %d", code)
	}
	if !strings.Contains(stdout.String(), "Usage: go run ./cmd/verify") {
		t.Fatalf("help output = %q", stdout.String())
	}

	stdout.Reset()
	stderr.Reset()
	if code := run([]string{"--skip=unknown"}, &stdout, &stderr); code != 2 {
		t.Fatalf("bad arg code = %d", code)
	}
	if !strings.Contains(stderr.String(), "verify: --skip: unknown step") {
		t.Fatalf("bad arg stderr = %q", stderr.String())
	}
}

func TestRunVerifyFailFast(t *testing.T) {
	pass := step{name: "pass-one", commandText: "check 1", check: func(string) (bool, string) {
		return true, "fine"
	}}
	fail := step{name: "fail-two", commandText: "check 2", check: func(string) (bool, string) {
		return false, "boom"
	}}
	skipped := step{name: "never-three", commandText: "check 3", check: func(string) (bool, string) {
		return true, "never"
	}}
	var out bytes.Buffer
	code := runVerify(t.TempDir(), "fast", []step{pass, fail, skipped}, options{failFast: true, verbose: true}, &out)
	if code != 1 {
		t.Fatalf("code = %d", code)
	}
	text := out.String()
	for _, want := range []string{
		"verify (fast): 3 step(s)",
		"[2/3] FAIL fail-two (",
		"boom",
		"stopped early (--fail-fast); not run: never-three",
		"1 passed, 1 failed",
		"Failed commands:",
		"  fail-two: check 2",
	} {
		if !strings.Contains(text, want) {
			t.Fatalf("output missing %q:\n%s", want, text)
		}
	}
}
