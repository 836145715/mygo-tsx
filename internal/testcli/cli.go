// Package testcli builds and locates the Go mygotsx CLI for Go tests and
// provides the callback helper used by dev CLI integration tests.
package testcli

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"hash"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"testing"
)

var (
	buildOnce  sync.Once
	binaryPath string
	buildErr   error
)

// Root returns the repository root directory containing go.mod.
func Root() (string, error) {
	_, file, _, ok := runtime.Caller(0)
	if ok {
		dir := filepath.Clean(filepath.Join(filepath.Dir(file), "..", ".."))
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			return dir, nil
		}
	}
	dir, err := os.Getwd()
	if err != nil {
		return "", err
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			return dir, nil
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", errors.New("go.mod not found")
		}
		dir = parent
	}
}

// CLI builds ./cmd/mygotsx once per test process (reusing a content-addressed
// cache under the system temp directory) and returns the executable path. The
// build always uses CGO_ENABLED=0 and handles the Windows .exe suffix.
func CLI(t testing.TB) string {
	t.Helper()
	buildOnce.Do(func() {
		binaryPath, buildErr = buildCLI()
	})
	if buildErr != nil {
		t.Fatalf("build Go CLI: %v", buildErr)
	}
	return binaryPath
}

func buildCLI() (string, error) {
	root, err := Root()
	if err != nil {
		return "", err
	}
	sum, err := sourceFingerprint(root)
	if err != nil {
		return "", err
	}
	cacheDir := filepath.Join(os.TempDir(), "mygotsx-testcli-"+sum[:16])
	if err := os.MkdirAll(cacheDir, 0o755); err != nil {
		return "", err
	}
	name := "mygotsx"
	if runtime.GOOS == "windows" {
		name += ".exe"
	}
	finalPath := filepath.Join(cacheDir, name)
	if info, err := os.Stat(finalPath); err == nil && !info.IsDir() && info.Size() > 0 {
		return finalPath, nil
	}
	tmp, err := os.CreateTemp(cacheDir, name+".*.tmp")
	if err != nil {
		return "", err
	}
	tmpPath := tmp.Name()
	_ = tmp.Close()
	cmd := exec.Command("go", "build", "-o", tmpPath, "./cmd/mygotsx")
	cmd.Dir = root
	cmd.Env = envWith("CGO_ENABLED", "0")
	if out, err := cmd.CombinedOutput(); err != nil {
		_ = os.Remove(tmpPath)
		return "", fmt.Errorf("go build ./cmd/mygotsx: %w\n%s", err, out)
	}
	if err := os.Rename(tmpPath, finalPath); err != nil {
		// Another test process may have completed the same cached build first.
		if _, statErr := os.Stat(finalPath); statErr == nil {
			_ = os.Remove(tmpPath)
			return finalPath, nil
		}
		_ = os.Remove(tmpPath)
		return "", err
	}
	return finalPath, nil
}

// Command builds an exec.Cmd that runs the Go CLI in dir.
func Command(t testing.TB, dir string, args ...string) *exec.Cmd {
	t.Helper()
	cmd := exec.Command(CLI(t), args...)
	cmd.Dir = dir
	return cmd
}

// Build runs `mygotsx build <entry> --outfile <out>` in root and fails the test
// on error. extra arguments are appended after the outfile flag.
func Build(t testing.TB, root, entry, out string, extra ...string) {
	t.Helper()
	args := []string{"build", entry, "--outfile", out}
	args = append(args, extra...)
	cmd := Command(t, root, args...)
	output, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("Go CLI build failed: %v\n%s", err, output)
	}
}

func sourceFingerprint(root string) (string, error) {
	h := sha256.New()
	err := filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			switch d.Name() {
			case ".git", "node_modules", "examples", "experiments", "docs", "packages":
				return filepath.SkipDir
			}
			return nil
		}
		rel, err := filepath.Rel(root, path)
		if err != nil {
			return err
		}
		rel = filepath.ToSlash(rel)
		include := false
		switch {
		case rel == "go.mod" || rel == "go.sum":
			include = true
		case strings.HasSuffix(rel, ".go") && !strings.HasSuffix(rel, "_test.go"):
			include = true
		case strings.HasPrefix(rel, "runtime/") && strings.HasSuffix(rel, ".js"):
			include = true
		}
		if !include {
			return nil
		}
		data, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		writeHashedFile(h, rel, data)
		return nil
	})
	if err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

func writeHashedFile(h hash.Hash, name string, data []byte) {
	_, _ = h.Write([]byte(name))
	_, _ = h.Write([]byte{0})
	_, _ = h.Write(data)
	_, _ = h.Write([]byte{0})
}

func envWith(key, value string) []string {
	env := os.Environ()
	out := make([]string, 0, len(env)+1)
	for _, kv := range env {
		idx := strings.IndexByte(kv, '=')
		if idx <= 0 {
			out = append(out, kv)
			continue
		}
		name := kv[:idx]
		match := strings.EqualFold(name, key)
		if runtime.GOOS != "windows" {
			match = name == key
		}
		if match {
			continue
		}
		out = append(out, kv)
	}
	return append(out, key+"="+value)
}
