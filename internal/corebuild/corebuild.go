// Package corebuild builds the @mygo-tsx/core runtime bundles and bundles and
// executes the package JavaScript test suites with pure-Go esbuild and moejs.
//
// It replaces the Node-based scripts/build-core.mjs, scripts/test-core.mjs
// and scripts/test-mygoui.mjs entry points while keeping the committed
// runtime/*_virtual.js files as the single source of truth checked by
// cmd/build-core -check.
package corebuild

import (
	"bytes"
	"fmt"
	"os"
	"path/filepath"

	"github.com/evanw/esbuild/pkg/api"
)

// Output is the generated embedded runtime sources for @mygo-tsx/core.
type Output struct {
	Core       []byte
	JSXRuntime []byte
}

// FindRoot walks up from start looking for the repository root (the
// directory containing go.mod and packages/core/src/index.ts).
func FindRoot(start string) (string, error) {
	dir, err := filepath.Abs(start)
	if err != nil {
		return "", fmt.Errorf("corebuild: resolve start directory: %w", err)
	}
	if st, err := os.Stat(dir); err == nil && !st.IsDir() {
		dir = filepath.Dir(dir)
	}
	for {
		if isRepoRoot(dir) {
			return dir, nil
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", fmt.Errorf("corebuild: repository root not found from %q (need go.mod and packages/core/src/index.ts)", start)
		}
		dir = parent
	}
}

func isRepoRoot(dir string) bool {
	if _, err := os.Stat(filepath.Join(dir, "go.mod")); err != nil {
		return false
	}
	if _, err := os.Stat(filepath.Join(dir, "packages", "core", "src", "index.ts")); err != nil {
		return false
	}
	return true
}

// BuildCore bundles packages/core/src/index.ts and jsx-runtime.ts as ESM
// bundles for the Go runtime. Build options mirror the former Node script:
// ESM, neutral platform, ES2022 target and __mygo_bridge kept external.
func BuildCore(root string) (Output, error) {
	core, err := bundleCoreEntry(root, "index.ts")
	if err != nil {
		return Output{}, fmt.Errorf("corebuild: bundle packages/core/src/index.ts: %w", err)
	}
	jsx, err := bundleCoreEntry(root, "jsx-runtime.ts")
	if err != nil {
		return Output{}, fmt.Errorf("corebuild: bundle packages/core/src/jsx-runtime.ts: %w", err)
	}
	return Output{Core: core, JSXRuntime: jsx}, nil
}

func bundleCoreEntry(root, entry string) ([]byte, error) {
	result := api.Build(api.BuildOptions{
		EntryPoints:   []string{filepath.Join(root, "packages", "core", "src", entry)},
		AbsWorkingDir: root,
		Bundle:        true,
		Format:        api.FormatESModule,
		Platform:      api.PlatformNeutral,
		Target:        api.ES2022,
		External:      []string{"__mygo_bridge"},
		Write:         false,
		LogLevel:      api.LogLevelSilent,
	})
	if len(result.Errors) > 0 {
		return nil, fmt.Errorf("%s", formatMessages(result.Errors))
	}
	if len(result.OutputFiles) == 0 {
		return nil, fmt.Errorf("esbuild produced no output")
	}
	return append([]byte(nil), result.OutputFiles[0].Contents...), nil
}

// RuntimeFile pairs a repository-relative runtime file with generated source.
type RuntimeFile struct {
	Path    string
	Content []byte
}

// RuntimeFiles returns the repository-relative embedded runtime files and
// their generated contents in deterministic order.
func (o Output) RuntimeFiles() []RuntimeFile {
	return []RuntimeFile{
		{Path: "runtime/core_virtual.js", Content: o.Core},
		{Path: "runtime/jsx_runtime_virtual.js", Content: o.JSXRuntime},
	}
}

// WriteRuntimeFiles writes the generated bundles to root/runtime.
func WriteRuntimeFiles(root string, out Output) error {
	for _, f := range out.RuntimeFiles() {
		if err := os.WriteFile(filepath.Join(root, filepath.FromSlash(f.Path)), f.Content, 0o644); err != nil {
			return fmt.Errorf("corebuild: write %s: %w", f.Path, err)
		}
	}
	return nil
}

// CheckCore compares the generated bundles with the committed runtime files.
// It returns one human-readable diff summary per stale file; an empty slice
// means every file is up to date.
func CheckCore(root string, out Output) ([]string, error) {
	var stale []string
	for _, f := range out.RuntimeFiles() {
		committed, err := os.ReadFile(filepath.Join(root, filepath.FromSlash(f.Path)))
		if err != nil {
			if os.IsNotExist(err) {
				stale = append(stale, fmt.Sprintf("%s is missing (generated %d bytes)", f.Path, len(f.Content)))
				continue
			}
			return nil, fmt.Errorf("corebuild: read %s: %w", f.Path, err)
		}
		if bytes.Equal(committed, f.Content) {
			continue
		}
		stale = append(stale, DiffSummary(f.Path, committed, f.Content))
	}
	return stale, nil
}

func formatMessages(msgs []api.Message) string {
	var b bytes.Buffer
	for i, m := range msgs {
		if i > 0 {
			b.WriteByte('\n')
		}
		if m.Location != nil {
			fmt.Fprintf(&b, "%s:%d:%d: %s", m.Location.File, m.Location.Line, m.Location.Column+1, m.Text)
		} else {
			b.WriteString(m.Text)
		}
	}
	return b.String()
}
