// Command iconcodegen generates the complete Lucide icon table for
// packages/mygoui-tsx from the pinned source snapshot in
// internal/iconcodegen/testdata/lucide-icons.json.
//
// Usage:
//
//	go run ./cmd/iconcodegen            # write icons.generated.ts and index.d.ts union
//	go run ./cmd/iconcodegen -check     # fail if generated outputs are stale
//	go run ./cmd/iconcodegen -root DIR  # operate on another repository checkout
//
// Source updates: replace internal/iconcodegen/testdata/lucide-icons.json and
// LUCIDE-LICENSE together from an upstream @iconify-json/lucide release, update
// SourceVersion in internal/iconcodegen, then regenerate.
package main

import (
	"flag"
	"fmt"
	"os"

	"mygotsx/internal/iconcodegen"
)

func main() {
	check := flag.Bool("check", false, "verify generated outputs are up to date without writing")
	rootFlag := flag.String("root", "", "repository root (default: discover from working directory)")
	flag.Parse()
	if args := flag.Args(); len(args) > 0 {
		fmt.Fprintf(os.Stderr, "iconcodegen: unexpected arguments %v\n", args)
		os.Exit(2)
	}

	start := *rootFlag
	if start == "" {
		cwd, err := os.Getwd()
		if err != nil {
			fmt.Fprintf(os.Stderr, "iconcodegen: getwd: %v\n", err)
			os.Exit(1)
		}
		start = cwd
	}
	root := start
	if *rootFlag == "" {
		found, err := iconcodegen.FindRoot(start)
		if err != nil {
			fmt.Fprintf(os.Stderr, "%v\n", err)
			os.Exit(1)
		}
		root = found
	}

	data, err := iconcodegen.LoadSource()
	if err != nil {
		fmt.Fprintf(os.Stderr, "%v\n", err)
		os.Exit(1)
	}
	summary := fmt.Sprintf("%d canonical icons, %d aliases (%d exported names incl. %s), source sha256 %s",
		len(data.Canonical), len(data.Aliases), len(data.Canonical)+len(data.Aliases)+1, iconcodegen.CustomBrandIcon, data.SourceSHA)

	if *check {
		issues, err := iconcodegen.Check(root, data)
		if err != nil {
			fmt.Fprintf(os.Stderr, "%v\n", err)
			os.Exit(1)
		}
		if len(issues) > 0 {
			for _, issue := range issues {
				fmt.Fprintln(os.Stderr, "iconcodegen: "+issue)
			}
			os.Exit(1)
		}
		fmt.Printf("iconcodegen: up to date (%s)\n", summary)
		return
	}
	if err := iconcodegen.Write(root, data); err != nil {
		fmt.Fprintf(os.Stderr, "%v\n", err)
		os.Exit(1)
	}
	fmt.Printf("iconcodegen: wrote %s and %s union (%s)\n", iconcodegen.GeneratedRelPath, iconcodegen.DeclarationRelPath, summary)
}
