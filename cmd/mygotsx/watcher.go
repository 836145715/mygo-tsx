package main

import (
	"context"
	"crypto/sha256"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// pollWatcher is a portable polling watcher. It scans the watched directory
// recursively for source files matching the CLI extension filter and reports a
// change whenever a file's content hash appears, disappears or changes.
type pollWatcher struct {
	root     string
	entry    string
	outfile  string
	outDir   string
	manifest string
	interval time.Duration
	snapshot map[string][sha256.Size]byte
}

func newPollWatcher(entry, outfile, manifest string) *pollWatcher {
	root := filepath.Dir(entry)
	outDir := filepath.Dir(outfile)
	interval := 100 * time.Millisecond
	return &pollWatcher{
		root:     filepath.Clean(root),
		entry:    filepath.Clean(entry),
		outfile:  filepath.Clean(outfile),
		outDir:   filepath.Clean(outDir),
		manifest: filepath.Clean(manifest),
		interval: interval,
	}
}

func (w *pollWatcher) isSource(path string) bool {
	lower := strings.ToLower(path)
	for _, ext := range []string{".tsx", ".ts", ".jsx", ".js", ".mjs", ".cjs", ".css"} {
		if strings.HasSuffix(lower, ext) {
			return true
		}
	}
	return false
}

func (w *pollWatcher) isGeneratedOutput(clean string) bool {
	if clean == w.outfile {
		return true
	}
	if strings.HasPrefix(clean, w.outfile+".update.") && strings.HasSuffix(clean, ".js") {
		mid := strings.TrimSuffix(strings.TrimPrefix(clean, w.outfile+".update."), ".js")
		if mid != "" && allDigits(mid) {
			return true
		}
	}
	if strings.HasPrefix(clean, w.outfile+".") && strings.HasSuffix(clean, ".map") {
		return true
	}
	return false
}

func allDigits(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return true
}

func (w *pollWatcher) accept(path string) bool {
	clean := filepath.Clean(path)
	if clean == w.entry {
		return true
	}
	if w.manifest != "" && clean == w.manifest {
		return false
	}
	if w.isGeneratedOutput(clean) {
		return false
	}
	if !w.isSource(clean) {
		return false
	}
	return true
}

func dirStrictlyInside(base, target string) bool {
	cleanBase := filepath.Clean(base)
	cleanTarget := filepath.Clean(target)
	if cleanBase == cleanTarget {
		return false
	}
	rel, err := filepath.Rel(cleanBase, cleanTarget)
	return err == nil && rel != "." && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator))
}

func (w *pollWatcher) scan() map[string][sha256.Size]byte {
	out := make(map[string][sha256.Size]byte)
	skipOutDir := dirStrictlyInside(w.root, w.outDir)
	_ = filepath.WalkDir(w.root, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if d.IsDir() {
			if path == w.root {
				return nil
			}
			name := d.Name()
			if name == ".git" {
				return filepath.SkipDir
			}
			if skipOutDir && filepath.Clean(path) == w.outDir {
				return filepath.SkipDir
			}
			return nil
		}
		if !w.accept(path) {
			return nil
		}
		data, rerr := os.ReadFile(path)
		if rerr != nil {
			return nil
		}
		sum := sha256.Sum256(data)
		out[filepath.Clean(path)] = sum
		return nil
	})
	return out
}

func sameSnapshot(a, b map[string][sha256.Size]byte) bool {
	if len(a) != len(b) {
		return false
	}
	for k, v := range a {
		if bv, ok := b[k]; !ok || bv != v {
			return false
		}
	}
	return true
}

// refresh snapshots the watched tree. Call it before the initial build so
// changes racing startup are still observed.
func (w *pollWatcher) refresh() {
	w.snapshot = w.scan()
}

// run polls until ctx is canceled and sends a non-blocking notification on
// changes whenever a new change is observed.
func (w *pollWatcher) run(ctx context.Context, changes chan<- struct{}) {
	if w.snapshot == nil {
		w.snapshot = w.scan()
	}
	ticker := time.NewTicker(w.interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			cur := w.scan()
			if !sameSnapshot(w.snapshot, cur) {
				w.snapshot = cur
				select {
				case changes <- struct{}{}:
				default:
				}
			}
		}
	}
}
