package testcli

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"hash"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"testing"
)

const artifactCacheFormat = "v1"

var (
	fingerprintMu    sync.Mutex
	fingerprintCache = map[string]string{}

	artifactMu    sync.Mutex
	artifactCache = map[string]string{}
)

// BuildCached compiles entry (relative to root unless absolute) through the
// cached Go CLI and returns the path to the compiled artifact. The build is
// deduplicated in-process by entry/source/compiler content and persisted in a
// content-addressed cache under os.TempDir so repeated test runs reuse the
// artifact. Cache writes use a temporary file plus atomic rename so concurrent
// test processes never observe partial files.
//
// envOverride lists environment variable names checked in order; when the
// first non-empty value is found it is returned unchanged without building.
// extra arguments are appended after --outfile and are part of the cache key.
func BuildCached(t testing.TB, root, entry, outName string, envOverride []string, extra ...string) string {
	t.Helper()
	for _, name := range envOverride {
		if p := strings.TrimSpace(os.Getenv(name)); p != "" {
			return p
		}
	}
	if strings.TrimSpace(outName) == "" {
		outName = "ui.js"
	}
	outName = filepath.Base(outName)
	cliPath := CLI(t)
	path, err := buildCachedArtifact(cliPath, root, entry, outName, extra)
	if err != nil {
		t.Fatalf("Go CLI cached build failed: %v", err)
	}
	return path
}

func cachedSourceFingerprint(root string) (string, error) {
	root = filepath.Clean(root)
	fingerprintMu.Lock()
	defer fingerprintMu.Unlock()
	if fp, ok := fingerprintCache[root]; ok {
		return fp, nil
	}
	fp, err := sourceFingerprint(root)
	if err != nil {
		return "", err
	}
	fingerprintCache[root] = fp
	return fp, nil
}

func buildCachedArtifact(cliPath, root, entry, outName string, extra []string) (string, error) {
	key, err := artifactCacheKey(root, entry, outName, extra)
	if err != nil {
		return "", err
	}
	dir := filepath.Join(os.TempDir(), "mygotsx-testcli-ui", key[:2], key)
	finalPath := filepath.Join(dir, outName)

	artifactMu.Lock()
	defer artifactMu.Unlock()
	if p, ok := artifactCache[key]; ok && fileUsable(p) {
		return p, nil
	}
	if fileUsable(finalPath) {
		artifactCache[key] = finalPath
		return finalPath, nil
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	tmp, err := os.CreateTemp(dir, outName+".*.tmp")
	if err != nil {
		return "", err
	}
	tmpPath := tmp.Name()
	if err := tmp.Close(); err != nil {
		_ = os.Remove(tmpPath)
		return "", err
	}
	args := []string{"build", entry, "--outfile", tmpPath}
	args = append(args, extra...)
	cmd := exec.Command(cliPath, args...)
	cmd.Dir = root
	cmd.Env = envWith("CGO_ENABLED", "0")
	if out, err := cmd.CombinedOutput(); err != nil {
		_ = os.Remove(tmpPath)
		return "", fmt.Errorf("go CLI build %s: %w\n%s", entry, err, out)
	}
	_ = os.Chmod(tmpPath, 0o644)
	if err := os.Rename(tmpPath, finalPath); err != nil {
		// Another test process may have completed the same cached build first
		// (notably on Windows where rename does not replace an existing file).
		if fileUsable(finalPath) {
			_ = os.Remove(tmpPath)
			artifactCache[key] = finalPath
			return finalPath, nil
		}
		_ = os.Remove(tmpPath)
		return "", err
	}
	artifactCache[key] = finalPath
	return finalPath, nil
}

func fileUsable(path string) bool {
	info, err := os.Stat(path)
	return err == nil && !info.IsDir() && info.Size() > 0
}

func artifactCacheKey(root, entry, outName string, extra []string) (string, error) {
	rootClean := filepath.Clean(root)
	compilerFP, err := cachedSourceFingerprint(rootClean)
	if err != nil {
		return "", err
	}
	entryAbs := entry
	if !filepath.IsAbs(entryAbs) {
		entryAbs = filepath.Join(rootClean, filepath.FromSlash(entry))
	}
	entryAbs = filepath.Clean(entryAbs)
	h := sha256.New()
	writeHashedFile(h, "format", []byte(artifactCacheFormat))
	writeHashedFile(h, "compiler", []byte(compilerFP))
	writeHashedFile(h, "entry", []byte(filepath.ToSlash(entry)))
	writeHashedFile(h, "entryAbsName", []byte(filepath.Base(entryAbs)))
	writeHashedFile(h, "out", []byte(outName))
	for _, arg := range extra {
		writeHashedFile(h, "arg", []byte(arg))
	}
	if err := hashSourceDir(h, rootClean, filepath.Dir(entryAbs), "entry"); err != nil {
		return "", err
	}
	if pkgDir := findWorkspacePackage(filepath.Dir(entryAbs)); pkgDir != "" {
		srcDir := filepath.Join(pkgDir, "src")
		if st, err := os.Stat(srcDir); err != nil || !st.IsDir() {
			srcDir = pkgDir
		}
		if err := hashSourceDir(h, rootClean, srcDir, "package"); err != nil {
			return "", err
		}
	}
	for _, cfg := range []string{"tsconfig.json", "jsconfig.json"} {
		p := filepath.Join(rootClean, cfg)
		if data, err := os.ReadFile(p); err == nil {
			writeHashedFile(h, cfg, data)
		}
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

func hashSourceDir(h hash.Hash, root, dir, label string) error {
	info, err := os.Stat(dir)
	if err != nil || !info.IsDir() {
		return nil
	}
	var paths []string
	err = filepath.WalkDir(dir, func(path string, d fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if d.IsDir() {
			switch d.Name() {
			case ".git", "node_modules", "dist":
				if filepath.Clean(path) != filepath.Clean(dir) {
					return filepath.SkipDir
				}
			}
			return nil
		}
		paths = append(paths, path)
		return nil
	})
	if err != nil {
		return err
	}
	sort.Strings(paths)
	for _, path := range paths {
		rel, rerr := filepath.Rel(root, path)
		if rerr != nil || strings.HasPrefix(rel, "..") {
			rel, _ = filepath.Rel(dir, path)
		}
		data, rerr := os.ReadFile(path)
		if rerr != nil {
			return rerr
		}
		writeHashedFile(h, label+":"+filepath.ToSlash(rel), data)
	}
	return nil
}

func findWorkspacePackage(start string) string {
	dir, err := filepath.Abs(start)
	if err != nil {
		return ""
	}
	for {
		candidate := filepath.Join(dir, "packages", "mygoui-tsx")
		for _, entry := range []string{"src/index.ts", "src/index.tsx", "index.ts", "index.tsx"} {
			if st, err := os.Stat(filepath.Join(candidate, filepath.FromSlash(entry))); err == nil && !st.IsDir() {
				return candidate
			}
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return ""
		}
		dir = parent
	}
}
