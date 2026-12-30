// Command bridgegen generates the JS <-> Go bridge contract artifacts from
// schema/bridge.json: the ambient TypeScript declaration for __mygo_bridge,
// the core test stub, the Go handler contract guard and its method-set test.
//
// Usage:
//
//	go run ./cmd/bridgegen            # write generated artifacts
//	go run ./cmd/bridgegen -check     # fail if generated artifacts or contract sync are stale
//	go run ./cmd/bridgegen -root DIR  # operate on another repository checkout
package main

import (
	"flag"
	"fmt"
	"os"

	"mygotsx/internal/bridgegen"
)

func main() {
	check := flag.Bool("check", false, "verify generated artifacts and contract parity without writing")
	rootFlag := flag.String("root", "", "repository root (default: discover from working directory)")
	flag.Parse()
	if args := flag.Args(); len(args) > 0 {
		fmt.Fprintf(os.Stderr, "bridgegen: unexpected arguments %v\n", args)
		os.Exit(2)
	}

	start := *rootFlag
	if start == "" {
		cwd, err := os.Getwd()
		if err != nil {
			fmt.Fprintf(os.Stderr, "bridgegen: getwd: %v\n", err)
			os.Exit(1)
		}
		start = cwd
	}
	root := start
	if *rootFlag == "" {
		found, err := bridgegen.FindRoot(start)
		if err != nil {
			fmt.Fprintf(os.Stderr, "%v\n", err)
			os.Exit(1)
		}
		root = found
	}

	schema, err := bridgegen.Load(root)
	if err != nil {
		fmt.Fprintf(os.Stderr, "%v\n", err)
		os.Exit(1)
	}
	summary := fmt.Sprintf("%d methods (%d sync, %d async) from %s",
		len(schema.Methods), len(schema.SyncMethods()), len(schema.AsyncMethods()), bridgegen.SchemaRelPath)

	if *check {
		issues, paritySummary, err := bridgegen.CheckAll(root)
		if err != nil {
			fmt.Fprintf(os.Stderr, "%v\n", err)
			os.Exit(1)
		}
		if len(issues) > 0 {
			for _, issue := range issues {
				fmt.Fprintln(os.Stderr, "bridgegen: "+issue)
			}
			fmt.Fprintln(os.Stderr, "bridgegen: generated artifacts are stale; run `go run ./cmd/bridgegen` and commit the result")
			os.Exit(1)
		}
		fmt.Printf("bridgegen: up to date (%s)\n", paritySummary)
		return
	}

	written, err := bridgegen.Write(root, schema)
	if err != nil {
		fmt.Fprintf(os.Stderr, "%v\n", err)
		os.Exit(1)
	}
	for _, rel := range written {
		fmt.Printf("bridgegen: wrote %s\n", rel)
	}
	fmt.Printf("bridgegen: generated %d artifacts (%s)\n", len(written), summary)
}
