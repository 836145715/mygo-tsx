// Command stylegen generates the Go adapter style dispatch/mapping and
// validation tests plus the TypeScript StyleSpec/ConstantStyleSpec
// declarations from schema/native/styles.json.
//
// Regenerate from the repository root with:
//
//	go run ./cmd/stylegen
//	go run ./cmd/stylegen -check
package main

import (
	"flag"
	"fmt"
	"io"
	"os"

	"mygotsx/internal/stylegen"
)

func run(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("stylegen", flag.ContinueOnError)
	fs.SetOutput(stderr)
	check := fs.Bool("check", false, "verify committed generated files, TS keys and adapter encoders match the schema (read-only)")
	rootFlag := fs.String("root", "", "repository root (defaults to the nearest ancestor with go.mod and schema/native/styles.json)")
	fs.Usage = func() {
		fmt.Fprintf(fs.Output(), "Usage: go run ./cmd/stylegen [-check] [-root DIR]\n\n")
		fmt.Fprintf(fs.Output(), "Regenerates native style Go dispatch/tests and TS declarations from %s.\n", stylegen.SchemaRelPath)
		fs.PrintDefaults()
	}
	if err := fs.Parse(args); err != nil {
		if err == flag.ErrHelp {
			return 0
		}
		return 2
	}
	if fs.NArg() != 0 {
		fmt.Fprintf(stderr, "stylegen: unexpected arguments %v\n", fs.Args())
		return 2
	}
	root := *rootFlag
	if root == "" {
		cwd, err := os.Getwd()
		if err != nil {
			fmt.Fprintf(stderr, "stylegen: getwd: %v\n", err)
			return 1
		}
		found, err := stylegen.FindRoot(cwd)
		if err != nil {
			fmt.Fprintf(stderr, "stylegen: %v\n", err)
			return 1
		}
		root = found
	}

	if *check {
		issues, summary, err := stylegen.CheckAll(root)
		if err != nil {
			fmt.Fprintf(stderr, "stylegen: %v\n", err)
			return 1
		}
		if len(issues) > 0 {
			for _, issue := range issues {
				fmt.Fprintln(stderr, "stylegen: "+issue)
			}
			fmt.Fprintln(stderr, "stylegen: generated artifacts or style surfaces are out of sync; run `go run ./cmd/stylegen`")
			return 1
		}
		fmt.Fprintf(stdout, "stylegen: up to date (%s)\n", summary)
		return 0
	}

	schema, err := stylegen.Load(root)
	if err != nil {
		fmt.Fprintf(stderr, "stylegen: %v\n", err)
		return 1
	}
	changed, err := stylegen.Write(root, schema)
	if err != nil {
		fmt.Fprintf(stderr, "stylegen: %v\n", err)
		return 1
	}
	if len(changed) == 0 {
		fmt.Fprintln(stdout, "stylegen: up to date")
		return 0
	}
	for _, rel := range changed {
		fmt.Fprintln(stdout, "stylegen: wrote "+rel)
	}
	return 0
}

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))
}
