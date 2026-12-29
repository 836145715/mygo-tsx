// Command mygotsx-bindings generates TypeScript declaration files (.d.ts)
// for typed Go services registered with Engine.RegisterService.
//
// Usage:
//
//	go run ./cmd/mygotsx-bindings --pkg ./bindings --out path/host-bindings.d.ts
//	go run ./cmd/mygotsx-bindings --pkg ./bindings --out path/host-bindings.d.ts --check
//
// Services are discovered from `// mygotsx:service host:<name>` comments on
// struct types in the package, or from repeated --bind host:<name>=Type flags.
package main

import (
	"bytes"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"

	"mygotsx/bindinggen"
)

type bindFlags []string

func (b *bindFlags) String() string { return strings.Join(*b, ",") }
func (b *bindFlags) Set(value string) error {
	*b = append(*b, value)
	return nil
}

func run(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("mygotsx-bindings", flag.ContinueOnError)
	fs.SetOutput(stderr)
	pkg := fs.String("pkg", "", "Go package to inspect (as accepted by `go list`, e.g. ./bindings)")
	out := fs.String("out", "", "output .d.ts path (required)")
	check := fs.Bool("check", false, "verify --out is up to date without writing; exit non-zero on mismatch")
	var binds bindFlags
	fs.Var(&binds, "bind", "extra service mapping host:name=Type (repeatable)")
	fs.Usage = func() {
		fmt.Fprintln(stderr, "Usage: mygotsx-bindings --pkg <go-package> --out <file.d.ts> [--check] [--bind host:name=Type]...")
		fs.PrintDefaults()
	}
	if err := fs.Parse(args); err != nil {
		if err == flag.ErrHelp {
			return 0
		}
		return 2
	}
	if fs.NArg() > 0 {
		fmt.Fprintf(stderr, "mygotsx-bindings: unexpected argument %q\n", fs.Arg(0))
		return 2
	}
	if *pkg == "" {
		fmt.Fprintln(stderr, "mygotsx-bindings: --pkg is required")
		return 2
	}
	outPath := strings.TrimSpace(*out)
	if outPath == "" {
		fmt.Fprintln(stderr, "mygotsx-bindings: --out is required")
		return 2
	}
	generated, err := bindinggen.Generate(bindinggen.Options{Pkg: *pkg, Bindings: binds})
	if err != nil {
		fmt.Fprintf(stderr, "mygotsx-bindings: %v\n", err)
		return 1
	}
	if *check {
		existing, err := os.ReadFile(outPath)
		if err != nil {
			fmt.Fprintf(stderr, "mygotsx-bindings: --check: cannot read %s: %v\n", outPath, err)
			return 1
		}
		if !bytes.Equal(existing, generated) {
			fmt.Fprintf(stderr, "mygotsx-bindings: --check: %s is out of date; regenerate with --pkg %s --out %s\n", outPath, *pkg, outPath)
			return 1
		}
		fmt.Fprintf(stdout, "mygotsx-bindings: %s is up to date\n", outPath)
		return 0
	}
	if dir := filepath.Dir(outPath); dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			fmt.Fprintf(stderr, "mygotsx-bindings: create output directory: %v\n", err)
			return 1
		}
	}
	if err := os.WriteFile(outPath, generated, 0o644); err != nil {
		fmt.Fprintf(stderr, "mygotsx-bindings: write %s: %v\n", outPath, err)
		return 1
	}
	fmt.Fprintf(stdout, "mygotsx-bindings: wrote %s (%d bytes)\n", outPath, len(generated))
	return 0
}

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))
}
