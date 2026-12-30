package gallerydev

import (
	"crypto/sha256"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

// sourceSnapshot maps clean source file paths to their content hashes.
type sourceSnapshot map[string][sha256.Size]byte

var watchedExtensions = []string{".tsx", ".ts", ".jsx", ".js", ".mjs", ".cjs", ".css", ".json"}

func isWatchedSource(path string) bool {
	lower := strings.ToLower(path)
	for _, ext := range watchedExtensions {
		if strings.HasSuffix(lower, ext) {
			return true
		}
	}
	return false
}

// scanSourceRoots recursively hashes watched source files under roots. Missing
// or unreadable files/directories are skipped so transient editor saves or a
// deleted file surface as a snapshot change instead of crashing the watcher.
func scanSourceRoots(roots []string) sourceSnapshot {
	out := make(sourceSnapshot)
	visited := map[string]bool{}
	for _, root := range roots {
		if strings.TrimSpace(root) == "" {
			continue
		}
		cleanRoot := filepath.Clean(root)
		if visited[cleanRoot] {
			continue
		}
		visited[cleanRoot] = true
		_ = filepath.WalkDir(cleanRoot, func(path string, d fs.DirEntry, err error) error {
			if err != nil {
				return nil
			}
			if d.IsDir() {
				switch d.Name() {
				case ".git", "node_modules", "dist":
					if filepath.Clean(path) != cleanRoot {
						return filepath.SkipDir
					}
				}
				return nil
			}
			if !isWatchedSource(path) {
				return nil
			}
			data, rerr := os.ReadFile(path)
			if rerr != nil {
				return nil
			}
			out[filepath.Clean(path)] = sha256.Sum256(data)
			return nil
		})
	}
	return out
}

func sameSourceSnapshot(a, b sourceSnapshot) bool {
	if len(a) != len(b) {
		return false
	}
	for path, hash := range a {
		if other, ok := b[path]; !ok || other != hash {
			return false
		}
	}
	return true
}
