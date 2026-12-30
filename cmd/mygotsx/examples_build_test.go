package main

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"mygotsx/protocol"
)

var exampleEntries = []string{
	"counter",
	"custom-theme",
	"custom-widget",
	"dev-state",
	"launcher",
	"mygoui-tsx-gallery",
	"smoke-window",
	"typed-bindings",
	"visuals",
	"workbench",
}

func exampleBuildConcurrency() int {
	n := runtime.GOMAXPROCS(0)
	if n > 4 {
		n = 4
	}
	if n < 1 {
		n = 1
	}
	return n
}

func TestCLIExamplesBuild(t *testing.T) {
	root := repoRootDir(t)
	outDir := t.TempDir()
	sem := make(chan struct{}, exampleBuildConcurrency())
	for _, name := range exampleEntries {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			sem <- struct{}{}
			defer func() { <-sem }()
			entry := filepath.Join("examples", name, "src", "ui.tsx")
			if _, err := os.Stat(filepath.Join(root, entry)); err != nil {
				t.Fatalf("example entry %s: %v", entry, err)
			}
			outfile := filepath.Join(outDir, name+".js")
			stdout, code, ok := runCLICommand(t, root, cliBinary, "build", entry, "--outfile", outfile)
			if !ok || code != 0 {
				t.Fatalf("build %s failed: code=%d ok=%v out=%q", entry, code, ok, stdout)
			}
			artifact, err := os.ReadFile(outfile)
			if err != nil {
				t.Fatal(err)
			}
			if len(artifact) == 0 {
				t.Fatalf("empty artifact for %s", entry)
			}
			meta, found, err := protocol.ParseMeta(artifact)
			if err != nil || !found || meta.ProtocolVersion != 1 {
				t.Fatalf("%s meta=%+v found=%v err=%v", entry, meta, found, err)
			}
			if strings.Contains(string(artifact), "mygo-tsx-hmr") {
				t.Fatalf("%s default artifact leaked HMR", entry)
			}
		})
	}
}
