package drift

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"sort"
	"strings"
	"time"

	"mygotsx/internal/codegen/componentgen"
)

func mergeEnv(base []string, overrides map[string]string) []string {
	if len(overrides) == 0 {
		return base
	}
	keys := make([]string, 0, len(overrides))
	for k := range overrides {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	out := make([]string, 0, len(base)+len(overrides))
	for _, entry := range base {
		eq := strings.IndexByte(entry, '=')
		key := entry
		if eq >= 0 {
			key = entry[:eq]
		}
		if _, replaced := overrides[key]; replaced {
			continue
		}
		out = append(out, entry)
	}
	for _, k := range keys {
		out = append(out, k+"="+overrides[k])
	}
	return out
}

func runCommand(rootDir string, timeout time.Duration, env map[string]string, name string, args ...string) (string, error) {
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, name, args...)
	cmd.Dir = rootDir
	cmd.Env = mergeEnv(os.Environ(), env)
	out, err := cmd.CombinedOutput()
	if errors.Is(ctx.Err(), context.DeadlineExceeded) {
		return string(out), fmt.Errorf("timed out after %s", timeout)
	}
	return string(out), err
}

func trimCommandOutput(text string, limit int) string {
	s := strings.TrimSpace(text)
	if s == "" {
		return ""
	}
	if limit <= 0 {
		limit = 12000
	}
	if len(s) <= limit {
		return s
	}
	half := limit / 2
	return s[:half] + "\n... (truncated) ...\n" + s[len(s)-half:]
}

// CheckCoreVirtual delegates the virtual-module sync check to the Go core
// bundler (`go run ./cmd/build-core -check`).
func CheckCoreVirtual(rootDir string) []string {
	out, err := runCommand(rootDir, 240*time.Second, map[string]string{"CGO_ENABLED": "0"}, "go", "run", "./cmd/build-core", "-check")
	if err != nil {
		detail := trimCommandOutput(out, 12000)
		if detail == "" {
			detail = err.Error()
		}
		return []string{fmt.Sprintf("core virtual modules out of sync or build-core check failed (run `go run ./cmd/build-core` to sync):\n%s", detail)}
	}
	return nil
}

// CheckTypedBindings delegates the generated declaration check to
// cmd/mygotsx-bindings --check.
func CheckTypedBindings(rootDir string) (issues []string, summary string) {
	args := []string{
		"run", "./cmd/mygotsx-bindings",
		"--pkg", "./examples/typed-bindings/bindings",
		"--out", "examples/typed-bindings/src/host-bindings.d.ts",
		"--check",
	}
	out, err := runCommand(rootDir, 180*time.Second, map[string]string{"CGO_ENABLED": "0"}, "go", args...)
	if err != nil {
		detail := trimCommandOutput(out, 12000)
		if detail == "" {
			detail = "(no output)"
		}
		return []string{fmt.Sprintf(
			"generated declaration is out of date (run `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts`)\n%s",
			detail,
		)}, ""
	}
	return nil, "host-bindings.d.ts up to date"
}

// CheckComponentgen delegates the generated component barrel/catalog check to
// internal/codegen/componentgen (the same verification as cmd/componentgen
// -check).
func CheckComponentgen(rootDir string) (issues []string, summary string) {
	issues, err := componentgen.Check(rootDir)
	if err != nil {
		return []string{fmt.Sprintf("componentgen check failed: %v", err)}, "failed"
	}
	if len(issues) == 0 {
		return nil, "generated component files/docs in sync"
	}
	return issues, fmt.Sprintf("%d stale or invalid generated entries", len(issues))
}
