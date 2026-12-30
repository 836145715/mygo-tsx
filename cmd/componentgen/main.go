// Command componentgen generates mygoui-tsx barrels, the public declaration
// shell and Gallery catalog/registry structure from schema/components/*.json.
//
// Regenerate from the repository root with:
//
//	go run ./cmd/componentgen
//	go run ./cmd/componentgen -check
//	go run ./cmd/componentgen -update-docs
package main

import (
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"

	"mygotsx/internal/codegen/componentgen"
)

func findRepoRoot(start string) (string, error) {
	dir, err := filepath.Abs(start)
	if err != nil {
		return "", err
	}
	if st, statErr := os.Stat(dir); statErr == nil && !st.IsDir() {
		dir = filepath.Dir(dir)
	}
	for {
		hasGoMod := false
		if st, statErr := os.Stat(filepath.Join(dir, "go.mod")); statErr == nil && !st.IsDir() {
			hasGoMod = true
		}
		hasSchema := false
		if st, statErr := os.Stat(filepath.Join(dir, filepath.FromSlash(componentgen.SchemaDirRel))); statErr == nil && st.IsDir() {
			hasSchema = true
		}
		if hasGoMod && hasSchema {
			return dir, nil
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", fmt.Errorf("repository root not found from %q (need go.mod and %s)", start, componentgen.SchemaDirRel)
		}
		dir = parent
	}
}

func run(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("componentgen", flag.ContinueOnError)
	fs.SetOutput(stderr)
	check := fs.Bool("check", false, "verify committed generated files and docs counts match the manifest (read-only)")
	updateDocs := fs.Bool("update-docs", false, "also update exact count tokens in current docs while writing")
	rootFlag := fs.String("root", "", "repository root (defaults to the nearest ancestor with go.mod and schema/components)")
	fs.Usage = func() {
		fmt.Fprintf(fs.Output(), "Usage: go run ./cmd/componentgen [-check] [-update-docs] [-root DIR]\n\n")
		fmt.Fprintf(fs.Output(), "Regenerates component barrels, declaration shell and Gallery catalog/registry from %s.\n", componentgen.SchemaDirRel)
		fs.PrintDefaults()
	}
	if err := fs.Parse(args); err != nil {
		if err == flag.ErrHelp {
			return 0
		}
		return 2
	}
	if fs.NArg() != 0 {
		fmt.Fprintf(stderr, "componentgen: unexpected arguments %v\n", fs.Args())
		return 2
	}
	if *check && *updateDocs {
		fmt.Fprintln(stderr, "componentgen: -check and -update-docs cannot be combined")
		return 2
	}
	root := *rootFlag
	if root == "" {
		cwd, err := os.Getwd()
		if err != nil {
			fmt.Fprintf(stderr, "componentgen: getwd: %v\n", err)
			return 1
		}
		found, err := findRepoRoot(cwd)
		if err != nil {
			fmt.Fprintf(stderr, "componentgen: %v\n", err)
			return 1
		}
		root = found
	}

	if *check {
		issues, err := componentgen.Check(root)
		if err != nil {
			fmt.Fprintf(stderr, "componentgen: %v\n", err)
			return 1
		}
		if len(issues) > 0 {
			for _, issue := range issues {
				fmt.Fprintln(stderr, "componentgen: stale: "+issue)
			}
			fmt.Fprintln(stderr, "componentgen: run `go run ./cmd/componentgen` (and `-update-docs` for count tokens) to regenerate")
			return 1
		}
		fmt.Fprintln(stdout, "componentgen: generated files and docs counts up to date")
		return 0
	}

	changed, err := componentgen.Write(root, componentgen.WriteOptions{UpdateDocs: *updateDocs})
	if err != nil {
		fmt.Fprintf(stderr, "componentgen: %v\n", err)
		return 1
	}
	if len(changed) == 0 {
		fmt.Fprintln(stdout, "componentgen: up to date")
		return 0
	}
	for _, rel := range changed {
		fmt.Fprintln(stdout, "componentgen: wrote "+rel)
	}
	return 0
}

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))
}
