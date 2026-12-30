// Package gallerydev provides in-process TSX source loading and hot update
// support for the mygoui-tsx Gallery example. It is internal to the module and
// does not depend on MyGo windows so the loading/watching behavior can be
// exercised headlessly in tests.
package gallerydev

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"mygotsx/compiler"
)

const (
	// EnvSource overrides the Gallery source directory (or a direct ui.tsx
	// entry file path). Relative values resolve against the working directory.
	EnvSource = "MYGO_TSX_GALLERY_SRC"
	// EnvUI overrides the prebuilt Gallery artifact path (wins over EnvGenericUI).
	EnvUI = "MYGO_TSX_GALLERY_UI"
	// EnvGenericUI is the shared example prebuilt artifact override.
	EnvGenericUI = "MYGO_TSX_UI"
	// EnvWatch disables automatic source watching when set to 0/false/off/no.
	EnvWatch = "MYGO_TSX_GALLERY_WATCH"

	defaultEntry      = "ui.tsx"
	galleryExampleRel = "examples/mygoui-tsx-gallery"
	workspacePackage  = "mygoui-tsx"
)

// PrebuiltPath returns the explicit prebuilt artifact override path from the
// environment, or "" when source compilation should be used.
func PrebuiltPath() string {
	return PrebuiltPathFrom(os.Getenv)
}

// PrebuiltPathFrom is PrebuiltPath with an injected environment lookup.
func PrebuiltPathFrom(getenv func(string) string) string {
	for _, name := range []string{EnvUI, EnvGenericUI} {
		if p := strings.TrimSpace(getenv(name)); p != "" {
			return p
		}
	}
	return ""
}

// WatchEnabled reports whether automatic Gallery source watching is enabled.
// Watching is on by default; EnvWatch=0/false/off/no opts out.
func WatchEnabled() bool {
	return WatchEnabledFrom(os.Getenv)
}

// WatchEnabledFrom is WatchEnabled with an injected environment lookup.
func WatchEnabledFrom(getenv func(string) string) bool {
	switch strings.ToLower(strings.TrimSpace(getenv(EnvWatch))) {
	case "0", "false", "off", "no":
		return false
	default:
		return true
	}
}

// SourceConfig is the resolved Gallery source layout.
type SourceConfig struct {
	// SourceDir is the directory containing Entry (the fs.FS root).
	SourceDir string
	// Entry is the slash-separated entry path relative to SourceDir.
	Entry string
	// Packages contains workspace package sources such as mygoui-tsx.
	Packages []compiler.PackageSource
	// WatchDirs are directories recursively polled for dev updates.
	WatchDirs []string
}

// DiscoverOptions controls source discovery.
type DiscoverOptions struct {
	// SourceDir overrides EnvSource; it may be a source directory, an example
	// root containing src/ui.tsx, or the entry .tsx file itself.
	SourceDir string
	// Entry is an optional entry filename override (default ui.tsx).
	Entry string
	// Cwd defaults to os.Getwd.
	Cwd string
	// ExePath defaults to os.Executable.
	ExePath string
}

// Discover resolves the Gallery source directory, entry and workspace
// packages. An explicit directory/file override (options or EnvSource) is
// honored first; otherwise the working directory, executable directory and
// their ancestors are searched for the common repository/example layout.
func Discover(opts DiscoverOptions) (SourceConfig, error) {
	cwd := strings.TrimSpace(opts.Cwd)
	if cwd == "" {
		if wd, err := os.Getwd(); err == nil {
			cwd = wd
		}
	}
	if cwd != "" {
		if abs, err := filepath.Abs(cwd); err == nil {
			cwd = abs
		}
	}
	exePath := strings.TrimSpace(opts.ExePath)
	if exePath == "" {
		if exe, err := os.Executable(); err == nil {
			exePath = exe
		}
	}
	exeDir := ""
	if exePath != "" {
		if abs, err := filepath.Abs(exePath); err == nil {
			exePath = abs
		}
		exeDir = filepath.Dir(exePath)
	}
	entryName := strings.TrimSpace(opts.Entry)
	if entryName == "" {
		entryName = defaultEntry
	}

	explicit := strings.TrimSpace(opts.SourceDir)
	if explicit == "" {
		explicit = strings.TrimSpace(os.Getenv(EnvSource))
	}
	var sourceDir, entry string
	if explicit != "" {
		var err error
		sourceDir, entry, err = resolveExplicitSource(cwd, explicit, entryName)
		if err != nil {
			return SourceConfig{}, err
		}
	} else {
		var err error
		sourceDir, entry, err = discoverSource(cwd, exeDir, entryName)
		if err != nil {
			return SourceConfig{}, err
		}
	}

	cfg := SourceConfig{
		SourceDir: filepath.Clean(sourceDir),
		Entry:     filepath.ToSlash(entry),
		WatchDirs: []string{filepath.Clean(sourceDir)},
	}
	if pkgDir, pkgEntry := findWorkspacePackage(sourceDir); pkgDir != "" {
		cfg.Packages = []compiler.PackageSource{{
			Specifier: workspacePackage,
			FS:        os.DirFS(pkgDir),
			Entry:     pkgEntry,
		}}
		watchDir := filepath.Join(pkgDir, "src")
		if st, err := os.Stat(watchDir); err != nil || !st.IsDir() {
			watchDir = pkgDir
		}
		cfg.WatchDirs = appendUniquePath(cfg.WatchDirs, watchDir)
	}
	return cfg, nil
}

func resolveExplicitSource(cwd, explicit, entryName string) (string, string, error) {
	p := explicit
	if !filepath.IsAbs(p) {
		base := cwd
		if base == "" {
			base = "."
		}
		p = filepath.Join(base, p)
	}
	p = filepath.Clean(p)
	st, err := os.Stat(p)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return "", "", fmt.Errorf("gallerydev: source override %q not found: set %s to a directory containing %s (or the entry .tsx file) or %s to a prebuilt artifact",
				explicit, EnvSource, entryName, EnvGenericUI)
		}
		return "", "", fmt.Errorf("gallerydev: stat source override %q: %w", p, err)
	}
	if !st.IsDir() {
		return filepath.Dir(p), filepath.Base(p), nil
	}
	// Accept either the source directory itself or the example root containing src/.
	if entry, ok := existingEntry(p, entryName); ok {
		return p, entry, nil
	}
	if entry, ok := existingEntry(filepath.Join(p, "src"), entryName); ok {
		return filepath.Join(p, "src"), entry, nil
	}
	return "", "", fmt.Errorf("gallerydev: source directory %q has no %s (searched %s and %s); set %s to the directory containing %s or %s to a prebuilt artifact",
		p, entryName, filepath.Join(p, entryName), filepath.Join(p, "src", entryName), EnvSource, entryName, EnvGenericUI)
}

func existingEntry(dir, entryName string) (string, bool) {
	p := filepath.Join(dir, entryName)
	st, err := os.Stat(p)
	if err != nil || st.IsDir() {
		return "", false
	}
	return filepath.Base(p), true
}

func discoverSource(cwd, exeDir, entryName string) (string, string, error) {
	var candidates []string
	seen := map[string]bool{}
	add := func(dir string) {
		if dir == "" {
			return
		}
		for _, rel := range []string{entryName, filepath.Join("src", entryName), filepath.Join(filepath.FromSlash(galleryExampleRel), "src", entryName)} {
			p := filepath.Clean(filepath.Join(dir, rel))
			if seen[p] {
				continue
			}
			seen[p] = true
			candidates = append(candidates, p)
		}
	}
	addAncestors := func(start string) {
		dir := filepath.Clean(start)
		for {
			parent := filepath.Dir(dir)
			if parent == dir {
				return
			}
			dir = parent
			p := filepath.Clean(filepath.Join(dir, filepath.FromSlash(galleryExampleRel), "src", entryName))
			if !seen[p] {
				seen[p] = true
				candidates = append(candidates, p)
			}
		}
	}
	if cwd != "" {
		add(cwd)
		addAncestors(cwd)
	}
	if exeDir != "" {
		add(exeDir)
		if exeDir != cwd {
			addAncestors(exeDir)
		}
	}
	for _, p := range candidates {
		st, err := os.Stat(p)
		if err == nil && !st.IsDir() {
			return filepath.Dir(p), filepath.Base(p), nil
		}
	}
	return "", "", fmt.Errorf("gallerydev: Gallery source %s not found; searched %v. Set %s to the source directory (or entry .tsx file), or set %s to a prebuilt artifact",
		entryName, candidates, EnvSource, EnvUI)
}

func findWorkspacePackage(starts ...string) (string, string) {
	for _, start := range starts {
		if strings.TrimSpace(start) == "" {
			continue
		}
		dir, err := filepath.Abs(start)
		if err != nil {
			continue
		}
		for {
			candidate := filepath.Join(dir, "packages", workspacePackage)
			for _, entry := range []string{"src/index.ts", "src/index.tsx", "index.ts", "index.tsx"} {
				p := filepath.Join(candidate, filepath.FromSlash(entry))
				if st, err := os.Stat(p); err == nil && !st.IsDir() {
					return candidate, entry
				}
			}
			parent := filepath.Dir(dir)
			if parent == dir {
				break
			}
			dir = parent
		}
	}
	return "", ""
}

func appendUniquePath(paths []string, p string) []string {
	p = filepath.Clean(p)
	for _, existing := range paths {
		if filepath.Clean(existing) == p {
			return paths
		}
	}
	return append(paths, p)
}
