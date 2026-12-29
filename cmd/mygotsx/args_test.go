package main

import (
	"bytes"
	"strings"
	"testing"
)

func TestParseArgs(t *testing.T) {
	args, err := parseArgs([]string{
		"src/ui.tsx",
		"--outfile", "dist/a.js",
		"--module-id=mod",
		"--manifest", "m.json",
		"--on-reload=echo hi",
		"--on-build", "echo build",
		"--hmr",
	})
	if err != nil {
		t.Fatal(err)
	}
	if args.entry != "src/ui.tsx" || args.outfile != "dist/a.js" || args.moduleID != "mod" ||
		args.manifest != "m.json" || args.onReload != "echo hi" || args.onBuild != "echo build" ||
		!args.hmr || args.release || args.help {
		t.Fatalf("parsed args = %+v", args)
	}
	short, err := parseArgs([]string{"-o", "out.js", "--release", "-h"})
	if err != nil {
		t.Fatal(err)
	}
	if short.outfile != "out.js" || !short.release || !short.help {
		t.Fatalf("short args = %+v", short)
	}
	if eq, err := parseArgs([]string{"--outfile=x.js", "--module-id=", "--manifest="}); err != nil || eq.outfile != "x.js" || eq.moduleID != "" || eq.manifest != "" {
		t.Fatalf("equals args = %+v err=%v", eq, err)
	}
	if _, err := parseArgs([]string{"--outfile"}); err == nil || !strings.Contains(err.Error(), "--outfile requires a path") {
		t.Fatalf("missing outfile error = %v", err)
	}
	if _, err := parseArgs([]string{"--bogus"}); err == nil || !strings.Contains(err.Error(), "unknown option --bogus") {
		t.Fatalf("unknown option error = %v", err)
	}
	if _, err := parseArgs([]string{"a.tsx", "b.tsx"}); err == nil || !strings.Contains(err.Error(), "unexpected argument b.tsx") {
		t.Fatalf("unexpected arg error = %v", err)
	}
}

func TestRunHelpVersionAndUnknownCommand(t *testing.T) {
	var out, errBuf bytes.Buffer
	if code := run([]string{"--version"}, &out, &errBuf); code != 0 || strings.TrimSpace(out.String()) != "0.5.0" {
		t.Fatalf("--version code=%d out=%q err=%q", code, out.String(), errBuf.String())
	}
	out.Reset()
	if code := run(nil, &out, &errBuf); code != 0 || !strings.Contains(out.String(), "mygo-tsx build - compile TSX") {
		t.Fatalf("help code=%d out=%q", code, out.String())
	}
	if !strings.Contains(out.String(), "Import root:") || !strings.Contains(out.String(), "tsconfig.json") {
		t.Fatalf("help missing import-root boundary documentation:\n%s", out.String())
	}
	out.Reset()
	errBuf.Reset()
	if code := run([]string{"nope"}, &out, &errBuf); code != 1 || !strings.Contains(errBuf.String(), "mygo-tsx: unknown command nope") {
		t.Fatalf("unknown command code=%d err=%q", code, errBuf.String())
	}
}
