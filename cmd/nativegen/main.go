// Command nativegen generates native prop/event/ARIA adapter tables,
// TypeScript declarations and table-driven tests from schema/native/*.json.
//
// Usage:
//
//	go run ./cmd/nativegen            # write generated artifacts
//	go run ./cmd/nativegen -check     # fail if generated artifacts are stale
//	go run ./cmd/nativegen -root DIR  # operate on another repository checkout
package main

import (
	"flag"
	"fmt"
	"io"
	"os"

	"mygotsx/internal/nativegen"
)

func run(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("nativegen", flag.ContinueOnError)
	fs.SetOutput(stderr)
	check := fs.Bool("check", false, "verify generated artifacts and index.d.ts wiring without writing")
	rootFlag := fs.String("root", "", "repository root (defaults to nearest ancestor with go.mod and schema/native)")
	fs.Usage = func() {
		fmt.Fprintf(fs.Output(), "Usage: go run ./cmd/nativegen [-check] [-root DIR]\n\n")
		fmt.Fprintf(fs.Output(), "Generates Go adapter tables, TS declarations and tests from %s/*.json.\n", nativegen.SchemaDirRel)
		fs.PrintDefaults()
	}
	if err := fs.Parse(args); err != nil {
		if err == flag.ErrHelp {
			return 0
		}
		return 2
	}
	if fs.NArg() != 0 {
		fmt.Fprintf(stderr, "nativegen: unexpected arguments %v\n", fs.Args())
		return 2
	}
	root := *rootFlag
	if root == "" {
		cwd, err := os.Getwd()
		if err != nil {
			fmt.Fprintf(stderr, "nativegen: getwd: %v\n", err)
			return 1
		}
		found, err := nativegen.FindRoot(cwd)
		if err != nil {
			fmt.Fprintf(stderr, "%v\n", err)
			return 1
		}
		root = found
	}
	bundle, err := nativegen.Load(root)
	if err != nil {
		fmt.Fprintf(stderr, "%v\n", err)
		return 1
	}
	if *check {
		issues, summary, err := nativegen.Check(root)
		if err != nil {
			fmt.Fprintf(stderr, "%v\n", err)
			return 1
		}
		if len(issues) > 0 {
			for _, issue := range issues {
				fmt.Fprintln(stderr, "nativegen: "+issue)
			}
			fmt.Fprintln(stderr, "nativegen: generated artifacts are stale; run `go run ./cmd/nativegen` and commit the result")
			return 1
		}
		fmt.Fprintf(stdout, "nativegen: up to date (%s)\n", summary)
		return 0
	}
	changed, err := nativegen.Write(root, bundle)
	if err != nil {
		fmt.Fprintf(stderr, "%v\n", err)
		return 1
	}
	if len(changed) == 0 {
		fmt.Fprintln(stdout, "nativegen: up to date")
		return 0
	}
	for _, rel := range changed {
		fmt.Fprintln(stdout, "nativegen: wrote "+rel)
	}
	fmt.Fprintf(stdout, "nativegen: generated %d artifacts\n", len(changed))
	return 0
}

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))
}
