// Command check-drift runs read-only contract/artifact drift checks for the
// Go-only mygo-tsx repository.
//
// Checks:
//
//	core-virtual    runtime/*_virtual.js match cmd/build-core -check
//	typed-bindings  cmd/mygotsx-bindings --check for examples/typed-bindings
//	componentgen    generated component barrels/declaration shell/Gallery catalog in sync
//	versions        protocol/core meta/Go CLI version surfaces agree
//	gallery-catalog gallery catalog counts vs page files and docs counts
//	bridge          schema/bridge.json, generated bridge artifacts and runtime/Go method sets agree
//	stylegen        native style schema, generated Go dispatch/tests and TS declarations agree
//	nativegen       schema/native/{props,events,aria}.json, generated Go tables/TS/tests and index wiring agree
//	export-parity   source barrels vs hand-written .d.ts exports
//	decoupling      core sources independent of mygoui-tsx; mygoui-tsx imports core only
//	markdown-links  relative links in README.md and docs/**/*.md
//
// It never writes to the repository. Usage:
//
//	go run ./cmd/check-drift
package main

import (
	"fmt"
	"os"
	"path/filepath"

	"mygotsx/internal/drift"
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

func main() {
	for _, arg := range os.Args[1:] {
		if arg == "--help" || arg == "-h" {
			fmt.Println("Usage: go run ./cmd/check-drift\n\nRuns read-only contract/artifact drift checks and exits non-zero on failure.")
			return
		}
		fmt.Fprintf(os.Stderr, "check-drift: unknown argument %s (try --help)\n", arg)
		os.Exit(2)
	}
	cwd, err := os.Getwd()
	if err != nil {
		cwd = "."
	}
	root := findRepoRoot(cwd)
	results := drift.RunAll(root, func(line string) { fmt.Println(line) })
	for _, r := range results {
		if !r.OK {
			os.Exit(1)
		}
	}
}
