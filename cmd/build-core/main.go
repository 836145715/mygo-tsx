// Command build-core bundles @mygo-tsx/core into the embedded runtime virtual
// modules (runtime/core_virtual.js and runtime/jsx_runtime_virtual.js) using
// pure-Go esbuild. With -check it regenerates in memory, compares against the
// committed files and exits non-zero with a diff summary when they are stale.
package main

import (
	"flag"
	"fmt"
	"os"

	"mygotsx/internal/corebuild"
)

func main() {
	check := flag.Bool("check", false, "verify committed runtime files match regenerated output without writing")
	flag.Parse()

	root, err := corebuild.FindRoot(".")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	out, err := corebuild.BuildCore(root)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}

	if *check {
		stale, err := corebuild.CheckCore(root, out)
		if err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		if len(stale) > 0 {
			for _, summary := range stale {
				fmt.Fprintln(os.Stderr, summary)
			}
			fmt.Fprintln(os.Stderr, "runtime core bundles are stale; run `go run ./cmd/build-core` and commit the result")
			os.Exit(1)
		}
		fmt.Println("runtime core bundles are up to date")
		return
	}

	if err := corebuild.WriteRuntimeFiles(root, out); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Println("synced runtime/core_virtual.js and runtime/jsx_runtime_virtual.js")
}
