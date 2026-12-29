// Package demo holds small helpers shared by the reference examples. It is
// internal to examples/ so it is not part of the public mygo-tsx API.
package demo

import (
	"context"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	mygotsx "mygotsx"
	"mygotsx/quickstart"
)

// RunSource runs an embedded TSX source in a MyGo window. When MYGO_TSX_UI is
// set, it runs that precompiled artifact instead so examples and tests can
// point at a CLI build without recompiling the embedded source.
func RunSource(fsys fs.FS, entry string, opts quickstart.Options) {
	if p := strings.TrimSpace(os.Getenv("MYGO_TSX_UI")); p != "" {
		quickstart.RunFile(p, opts)
		return
	}
	quickstart.RunSource(fsys, entry, opts)
}

// ReloadSource recompiles and reloads embedded TSX source, or reloads the
// MYGO_TSX_UI artifact when that environment variable is set.
func ReloadSource(ctx context.Context, inst *mygotsx.Instance, fsys fs.FS, entry string) error {
	if p := strings.TrimSpace(os.Getenv("MYGO_TSX_UI")); p != "" {
		src, err := mygotsx.FromFile(p)
		if err != nil {
			return err
		}
		return inst.Reload(ctx, src)
	}
	return quickstart.ReloadSource(ctx, inst, fsys, entry)
}

// FindUI locates a precompiled example artifact: MYGO_TSX_UI wins, then the
// repository-relative and executable-relative dist/ui.js paths. The error
// message includes the Go CLI command that builds the example.
func FindUI(example string) (string, error) {
	if p := os.Getenv("MYGO_TSX_UI"); p != "" {
		return p, nil
	}
	candidates := []string{
		filepath.Join("examples", example, "dist", "ui.js"),
		filepath.Join("dist", "ui.js"),
	}
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Dir(exe)
		candidates = append(candidates,
			filepath.Join(dir, "dist", "ui.js"),
			filepath.Join(dir, "examples", example, "dist", "ui.js"),
		)
	}
	for _, c := range candidates {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			abs, _ := filepath.Abs(c)
			return abs, nil
		}
	}
	return "", fmt.Errorf("dist/ui.js not found; run `go run ./cmd/mygotsx build examples/%s/src/ui.tsx --outfile examples/%s/dist/ui.js` or set MYGO_TSX_UI (searched: %v)", example, example, candidates)
}
