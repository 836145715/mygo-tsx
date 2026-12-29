package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"sort"
	"strings"
	"time"
)

type stepResult struct {
	step        step
	ok          bool
	output      string
	seconds     float64
	commandText string
}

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

func trimOutput(text string, limit int) string {
	s := strings.TrimSpace(text)
	if s == "" {
		return ""
	}
	if limit <= 0 {
		limit = 16000
	}
	if len(s) <= limit {
		return s
	}
	half := limit / 2
	return s[:half] + "\n... (truncated) ...\n" + s[len(s)-half:]
}

func indent(text, prefix string) string {
	lines := strings.Split(strings.ReplaceAll(text, "\r\n", "\n"), "\n")
	for i, line := range lines {
		lines[i] = prefix + line
	}
	return strings.Join(lines, "\n")
}

func runStep(rootDir string, s step) stepResult {
	started := time.Now()
	commandText := s.commandText
	if commandText == "" {
		commandText = s.command + " " + strings.Join(s.args, " ")
	}
	ok := false
	output := ""
	if s.check != nil {
		func() {
			defer func() {
				if r := recover(); r != nil {
					ok = false
					output = fmt.Sprintf("%v", r)
				}
			}()
			ok, output = s.check(rootDir)
		}()
	} else {
		timeout := s.timeout
		if timeout <= 0 {
			timeout = 600 * time.Second
		}
		ctx, cancel := context.WithTimeout(context.Background(), timeout)
		defer cancel()
		cmd := exec.CommandContext(ctx, s.command, s.args...)
		cmd.Dir = rootDir
		cmd.Env = mergeEnv(os.Environ(), s.env)
		out, err := cmd.CombinedOutput()
		switch {
		case errors.Is(ctx.Err(), context.DeadlineExceeded):
			output = fmt.Sprintf("timed out after %s", timeout)
			if strings.TrimSpace(string(out)) != "" {
				output += "\n" + string(out)
			}
			ok = false
		case err != nil:
			var exitErr *exec.ExitError
			if errors.As(err, &exitErr) {
				output = string(out) + fmt.Sprintf("\nexit status: %d", exitErr.ExitCode())
			} else {
				output = fmt.Sprintf("failed to run %s: %v", s.command, err)
			}
			ok = false
		default:
			ok = true
			output = string(out)
		}
	}
	seconds := time.Since(started).Seconds()
	return stepResult{
		step:        s,
		ok:          ok,
		output:      trimOutput(output, 16000),
		seconds:     seconds,
		commandText: commandText,
	}
}

// runVerify executes the selected steps, prints progress and the summary, and
// returns the process exit code (0 when every selected step passed).
func runVerify(rootDir, mode string, steps []step, opts options, out io.Writer) int {
	log := func(format string, args ...any) {
		fmt.Fprintf(out, format+"\n", args...)
	}
	log("verify (%s): %d step(s)", mode, len(steps))
	var results []stepResult
	stoppedEarly := false
	for idx, s := range steps {
		log("\n[%d/%d] %s: %s", idx+1, len(steps), s.name, s.commandText)
		result := runStep(rootDir, s)
		results = append(results, result)
		status := "FAIL"
		if result.ok {
			status = "PASS"
		}
		log("[%d/%d] %s %s (%.2fs)", idx+1, len(steps), status, s.name, result.seconds)
		if !result.ok {
			if result.output != "" {
				log("  command output:")
				log("%s", indent(result.output, "    "))
			}
			if opts.failFast {
				stoppedEarly = true
				break
			}
		} else if (opts.verbose || s.showOutput) && result.output != "" {
			log("%s", indent(result.output, "    "))
		}
	}

	passed := 0
	var failed []stepResult
	totalSeconds := 0.0
	for _, r := range results {
		if r.ok {
			passed++
		} else {
			failed = append(failed, r)
		}
		totalSeconds += r.seconds
	}
	log("\n=== verify summary ===")
	for _, r := range results {
		status := "FAIL"
		if r.ok {
			status = "PASS"
		}
		log("%s  %-16s %7.2fs  %s", status, r.step.name, r.seconds, r.commandText)
	}
	if stoppedEarly {
		ran := map[string]bool{}
		for _, r := range results {
			ran[r.step.name] = true
		}
		var notRun []string
		for _, s := range steps {
			if !ran[s.name] {
				notRun = append(notRun, s.name)
			}
		}
		log("stopped early (--fail-fast); not run: %s", strings.Join(notRun, ", "))
	}
	log("%d passed, %d failed, %.2fs total", passed, len(failed), totalSeconds)
	if len(failed) > 0 {
		log("\nFailed commands:")
		for _, r := range failed {
			log("  %s: %s", r.step.name, r.commandText)
		}
	}
	if mode == "full" {
		log("%s", strings.Join([]string{
			"",
			"Opt-in checks are not run by verify:",
			"  Phase 4 metrics: MYGO_TSX_PHASE4_METRICS=1 CGO_ENABLED=0 go test . -run 'TestPhase4MetricsOptIn|TestPhase4MixedReloadStability' -count=1 -v -timeout 240s",
			"  Launcher metrics: MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v -timeout 180s",
			"  Gallery metrics: MYGO_TSX_GALLERY_METRICS=1 go test ./examples/mygoui-tsx-gallery -run TestGalleryMetrics -count=1 -v -timeout 300s",
			"  Real window: MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowSmoke -count=1 -v -timeout 180s",
			"  See docs/testing-and-performance.md and docs/verification.md (PowerShell uses $env:NAME='1').",
		}, "\n"))
	}
	if len(failed) > 0 {
		return 1
	}
	return 0
}
