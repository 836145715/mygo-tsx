package main

import (
	"context"
	"errors"
	"fmt"
	"os/exec"
	"strings"
	"time"
)

type step struct {
	name        string
	description string
	command     string
	args        []string
	env         map[string]string
	timeout     time.Duration
	commandText string
	showOutput  bool
	// exclusive marks heavy/global steps that run alone as a barrier: the
	// scheduler drains all in-flight parallel steps before launching one, and
	// waits for it to finish before launching any following step.
	exclusive bool
	check     func(rootDir string) (ok bool, output string)
}

var (
	cgoOff = map[string]string{"CGO_ENABLED": "0"}
	cgoOn  = map[string]string{"CGO_ENABLED": "1"}
)

const (
	tsgoTypecheckCmd      = "go tool tsgo -p tsconfig.json"
	tsgoTypedBindingsCmd  = "go tool tsgo -p tsconfig.typed-bindings.json"
	bindingsCheckCmd      = "go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check"
	driftCheckCmd         = "CGO_ENABLED=0 go run ./cmd/check-drift"
	goCoreTestsCmd        = "go test . ./protocol ./runtime ./sourcemap ./reconciler ./registry ./bindinggen ./cmd/mygotsx-bindings ./compiler ./quickstart ./internal/iconcodegen -count=1 -timeout 240s"
	driftTestsCmd         = "go test ./internal/drift/... -count=1"
	coreJSTestsCmd        = "go test ./packages/core/test -count=1"
	mygouiJSTestsCmd      = "go test ./packages/mygoui-tsx/test -count=1"
	goBuildExamplesCmd    = "CGO_ENABLED=0 go build ./examples/..."
	goBuildExamplesTSXCmd = "CGO_ENABLED=0 go test ./cmd/mygotsx -run ^TestCLIExamplesBuild$ -count=1"
	mygotsxSmokeCmd       = "CGO_ENABLED=0 go run ./cmd/mygotsx --version"
	goTestAllCmd          = "CGO_ENABLED=0 go test ./... -count=1 -timeout 300s"
	goRaceCmd             = "CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s"
)

func gofmtCheck(rootDir string) (bool, string) {
	ctx, cancel := context.WithTimeout(context.Background(), 120*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "gofmt", "-l", ".")
	cmd.Dir = rootDir
	out, err := cmd.CombinedOutput()
	if errors.Is(ctx.Err(), context.DeadlineExceeded) {
		return false, "timed out after 120s"
	}
	if err != nil {
		if ee, ok := err.(*exec.ExitError); ok {
			msg := strings.TrimSpace(string(out))
			if msg == "" {
				msg = fmt.Sprintf("gofmt exited %d", ee.ExitCode())
			}
			return false, msg
		}
		return false, "failed to run gofmt: " + err.Error()
	}
	var files []string
	for _, line := range strings.Split(string(out), "\n") {
		line = strings.TrimSpace(line)
		if line != "" {
			files = append(files, line)
		}
	}
	if len(files) > 0 {
		return false, "unformatted Go files (run gofmt -w):\n" + strings.Join(files, "\n")
	}
	return true, ""
}

func driftStep() step {
	return step{
		name:        "drift",
		description: "read-only drift checks (Go)",
		command:     "go",
		args:        []string{"run", "./cmd/check-drift"},
		commandText: driftCheckCmd,
		env:         cgoOff,
		timeout:     240 * time.Second,
		showOutput:  true,
	}
}

func sharedSteps() []step {
	return []step{
		{
			name:        "typecheck",
			description: "tsgo -p tsconfig.json",
			command:     "go",
			args:        []string{"tool", "tsgo", "-p", "tsconfig.json"},
			commandText: tsgoTypecheckCmd,
			timeout:     300 * time.Second,
		},
		{
			name:        "typed-bindings-typecheck",
			description: "tsgo -p tsconfig.typed-bindings.json (skipLibCheck=false strict gate)",
			command:     "go",
			args:        []string{"tool", "tsgo", "-p", "tsconfig.typed-bindings.json"},
			commandText: tsgoTypedBindingsCmd,
			timeout:     300 * time.Second,
		},
		{
			name:        "core-tests",
			description: "@mygo-tsx/core unit tests (Go + moejs runner)",
			command:     "go",
			args:        []string{"test", "./packages/core/test", "-count=1"},
			commandText: coreJSTestsCmd,
			env:         cgoOff,
			timeout:     240 * time.Second,
		},
		{
			name:        "mygoui-tests",
			description: "mygoui-tsx token/component unit tests (Go + moejs runner)",
			command:     "go",
			args:        []string{"test", "./packages/mygoui-tsx/test", "-count=1"},
			commandText: mygouiJSTestsCmd,
			env:         cgoOff,
			timeout:     240 * time.Second,
		},
		{
			name:        "drift-tests",
			description: "internal/drift helper self-tests",
			command:     "go",
			args:        []string{"test", "./internal/drift/...", "-count=1"},
			commandText: driftTestsCmd,
			env:         cgoOff,
			timeout:     180 * time.Second,
		},
		{
			name:        "bindings-check",
			description: "typed-bindings generated declaration --check",
			command:     "go",
			args: []string{
				"run", "./cmd/mygotsx-bindings",
				"--pkg", "./examples/typed-bindings/bindings",
				"--out", "examples/typed-bindings/src/host-bindings.d.ts",
				"--check",
			},
			commandText: bindingsCheckCmd,
			env:         cgoOff,
			timeout:     180 * time.Second,
		},
		{
			name:        "go-vet",
			description: "go vet ./...",
			command:     "go",
			args:        []string{"vet", "./..."},
			commandText: "go vet ./...",
			env:         cgoOff,
			timeout:     180 * time.Second,
		},
		{
			name:        "gofmt",
			description: "gofmt -l . (must be empty)",
			commandText: "gofmt -l .",
			timeout:     120 * time.Second,
			check:       gofmtCheck,
		},
		{
			name:        "go-build-examples",
			description: "compile all example entry points (CGO disabled, no prebuilt dist required)",
			command:     "go",
			args:        []string{"build", "./examples/..."},
			commandText: goBuildExamplesCmd,
			env:         cgoOff,
			timeout:     240 * time.Second,
		},
		{
			name:        "go-build-examples-tsx",
			description: "Go CLI build every example TSX entry (including smoke-window)",
			command:     "go",
			args:        []string{"test", "./cmd/mygotsx", "-run", "^TestCLIExamplesBuild$", "-count=1"},
			commandText: goBuildExamplesTSXCmd,
			env:         cgoOff,
			timeout:     240 * time.Second,
			exclusive:   true,
		},
	}
}

func fastSteps() []step {
	shared := sharedSteps()
	byName := map[string]step{}
	for _, s := range shared {
		byName[s.name] = s
	}
	goCore := step{
		name:        "go-core-tests",
		description: "Go core packages (root + protocol/runtime/sourcemap/reconciler/registry/bindinggen/cmd/compiler/quickstart/internal/iconcodegen)",
		command:     "go",
		args: []string{
			"test", ".", "./protocol", "./runtime", "./sourcemap", "./reconciler", "./registry",
			"./bindinggen", "./cmd/mygotsx-bindings", "./compiler", "./quickstart", "./internal/iconcodegen",
			"-count=1", "-timeout", "240s",
		},
		commandText: goCoreTestsCmd,
		env:         cgoOff,
		timeout:     360 * time.Second,
		exclusive:   true,
	}
	return []step{
		driftStep(),
		byName["typecheck"],
		byName["typed-bindings-typecheck"],
		byName["core-tests"],
		byName["mygoui-tests"],
		byName["drift-tests"],
		byName["bindings-check"],
		byName["go-vet"],
		byName["gofmt"],
		byName["go-build-examples"],
		byName["go-build-examples-tsx"],
		goCore,
	}
}

func fullSteps() []step {
	shared := sharedSteps()
	byName := map[string]step{}
	for _, s := range shared {
		byName[s.name] = s
	}
	mygotsxSmoke := step{
		name:        "mygotsx-smoke",
		description: "Go CLI smoke (mygo-tsx --version)",
		command:     "go",
		args:        []string{"run", "./cmd/mygotsx", "--version"},
		commandText: mygotsxSmokeCmd,
		env:         cgoOff,
		timeout:     180 * time.Second,
	}
	goTestAll := step{
		name:        "go-test-all",
		description: "CGO_ENABLED=0 go test ./... -count=1 -timeout 300s (covers core/mygoui/drift/Gallery/cmd/mygotsx suites once)",
		command:     "go",
		args:        []string{"test", "./...", "-count=1", "-timeout", "300s"},
		commandText: goTestAllCmd,
		env:         cgoOff,
		timeout:     360 * time.Second,
		exclusive:   true,
	}
	goRace := step{
		name:        "go-race",
		description: "CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s (slowest; skip with --skip=go-race)",
		command:     "go",
		args:        []string{"test", "-race", "./...", "-count=1", "-timeout", "480s"},
		commandText: goRaceCmd,
		env:         cgoOn,
		timeout:     600 * time.Second,
		exclusive:   true,
	}
	// go-test-all already runs packages/core/test, packages/mygoui-tsx/test,
	// internal/drift/..., examples/mygoui-tsx-gallery and cmd/mygotsx
	// (including TestCLIExamplesBuild), while drift runs the typed-bindings
	// --check. Keep each suite/check once in full to avoid duplicate work.
	return []step{
		driftStep(),
		byName["typecheck"],
		byName["typed-bindings-typecheck"],
		byName["go-build-examples"],
		byName["go-vet"],
		byName["gofmt"],
		mygotsxSmoke,
		goTestAll,
		goRace,
	}
}

var modes = map[string][]step{
	"fast": fastSteps(),
	"full": fullSteps(),
}

func usage() string {
	return `Usage: go run ./cmd/verify [fast|full] [options]

Modes:
  fast (default)  quick feedback (12 steps): drift/check-drift, tsgo typecheck,
                  typed-bindings strict typecheck, core/mygoui JS unit suites
                  (Go + moejs), drift self-tests, typed-bindings --check, go vet,
                  gofmt, fresh example build + TSX example builds via Go CLI,
                  Go core + compiler/quickstart/internal/iconcodegen tests
  full            release preflight (9 steps, deduplicated): drift (includes
                  typed-bindings --check), tsgo typechecks, go vet/gofmt,
                  fresh example build, Go CLI smoke, go test ./... (covers
                  core/mygoui/drift/Gallery/cmd/mygotsx suites + TSX example
                  builds once), and full go test -race ./...
                  go-race is the slowest step; use --skip=go-race for a quick
                  release preflight (all non-race checks still run)

Options:
  --jobs=<n>      run up to n independent steps in parallel (default auto:
                  min(4, NumCPU)); heavy steps (go-test-all, go-race,
                  go-build-examples-tsx, go-core-tests) run alone
  --skip=<a,b>    skip comma-separated step names (e.g. --skip=go-race)
  --only=<a,b>    run only comma-separated step names
  --fail-fast     stop after the first failing step (already-started parallel
                  steps finish; no new steps are launched)
  --verbose       show output from passing steps
  --list          list steps for the selected mode
  --help          show this help
`
}
