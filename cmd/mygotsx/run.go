package main

import (
	"context"
	"fmt"
	"io"
	"os"
	"sync"
)

// run executes the CLI with argv (without the program name) and returns the
// process exit code. It is the single testable entry point used by main.
func run(argv []string, stdout, stderr io.Writer) int {
	out := &lockedWriter{w: stdout}
	errOut := &lockedWriter{w: stderr}
	if len(argv) == 0 {
		_, _ = io.WriteString(out, usage())
		return 0
	}
	cmd := argv[0]
	switch cmd {
	case "--help", "-h", "help":
		_, _ = io.WriteString(out, usage())
		return 0
	case "--version", "-v":
		_, _ = fmt.Fprintln(out, "0.4.0")
		return 0
	case "build":
		return runBuildCommand(argv[1:], out, errOut)
	case "dev":
		return runDevCommand(argv[1:], out, errOut)
	default:
		_, _ = fmt.Fprintf(errOut, "mygo-tsx: unknown command %s\n\n%s", cmd, usage())
		return 1
	}
}

func runBuildCommand(argv []string, stdout, stderr io.Writer) int {
	args, err := parseArgs(argv)
	if err != nil {
		_, _ = fmt.Fprintf(stderr, "mygo-tsx: %v\n", err)
		return 1
	}
	if args.help {
		_, _ = io.WriteString(stdout, usage())
		return 0
	}
	cwd, err := os.Getwd()
	if err != nil {
		_, _ = fmt.Fprintf(stderr, "mygo-tsx: %v\n", err)
		return 1
	}
	entry := resolveFrom(cwd, defaultString(args.entry, "src/ui.tsx"))
	outfile := resolveFrom(cwd, defaultString(args.outfile, "dist/ui.js"))
	code, err := buildOnce(context.Background(), buildOptions{
		cwd:      cwd,
		entry:    entry,
		outfile:  outfile,
		moduleID: args.moduleID,
		hmr:      args.hmr,
		release:  args.release,
		write:    true,
	})
	if err != nil {
		_, _ = fmt.Fprintf(stderr, "mygo-tsx: compile error: %s\n", formatErrorMessage(err))
		return 1
	}
	mode := ""
	if args.hmr {
		mode = ", HMR schema 1 (development)"
	} else if args.release {
		mode = ", release"
	}
	_, _ = fmt.Fprintf(stdout, "mygo-tsx: built %s (%d bytes, protocol %d%s)\n", relativePath(cwd, outfile), len(code), protocolVersion, mode)
	return 0
}

func runDevCommand(argv []string, stdout, stderr io.Writer) int {
	args, err := parseArgs(argv)
	if err != nil {
		_, _ = fmt.Fprintf(stderr, "mygo-tsx: %v\n", err)
		return 1
	}
	if args.help {
		_, _ = io.WriteString(stdout, usage())
		return 0
	}
	cwd, err := os.Getwd()
	if err != nil {
		_, _ = fmt.Fprintf(stderr, "mygo-tsx: %v\n", err)
		return 1
	}
	ctx, stop := shutdownContext()
	defer stop()
	return runDev(ctx, args, cwd, stdout, stderr)
}

// lockedWriter serializes concurrent writes from the watch loop and
// asynchronous build callback commands.
type lockedWriter struct {
	mu sync.Mutex
	w  io.Writer
}

func (l *lockedWriter) Write(p []byte) (int, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.w.Write(p)
}
