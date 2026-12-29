// Command verify is the Go-first unified local verification runner for
// mygo-tsx, replacing scripts/verify.mjs and scripts/lib/verify-*.mjs.
//
// Usage:
//
//	go run ./cmd/verify [fast|full] [options]
//
// It runs cross-platform via os/exec only, with modes fast (default) and full,
// options --skip=, --only=, --fail-fast, --verbose, --list and --help. It
// never triggers GitHub Actions CI.
package main

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
)

func findRepoRoot(start string) string {
	dir, err := filepath.Abs(start)
	if err != nil {
		return start
	}
	for {
		if st, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil && !st.IsDir() {
			return dir
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return start
		}
		dir = parent
	}
}

func run(argv []string, stdout, stderr io.Writer) int {
	opts, err := parseVerifyArgs(argv)
	if err != nil {
		fmt.Fprintf(stderr, "verify: %v\n\n", err)
		fmt.Fprint(stderr, usage())
		return 2
	}
	if opts.help {
		fmt.Fprint(stdout, usage())
		return 0
	}
	steps, err := selectSteps(opts.mode, opts)
	if err != nil {
		fmt.Fprintf(stderr, "verify: %v\n", err)
		return 2
	}
	if opts.list {
		fmt.Fprintf(stdout, "verify %s steps:\n", opts.mode)
		for _, s := range steps {
			fmt.Fprintf(stdout, "  %-16s %s\n", s.name, s.commandText)
		}
		return 0
	}
	if len(steps) == 0 {
		fmt.Fprintln(stdout, "verify: no steps selected")
		return 0
	}
	cwd, err := os.Getwd()
	if err != nil {
		cwd = "."
	}
	root := findRepoRoot(cwd)
	return runVerify(root, opts.mode, steps, opts, stdout)
}

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))
}
