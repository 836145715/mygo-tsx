package main

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"mygotsx/compiler"
)

const (
	protocolVersion = 1
	minEngineVer    = "0.4.0"
	devBridgeSchema = 1
)

func defaultString(v, fallback string) string {
	if v == "" {
		return fallback
	}
	return v
}

func resolveFrom(cwd, p string) string {
	if filepath.IsAbs(p) {
		return filepath.Clean(p)
	}
	return filepath.Clean(filepath.Join(cwd, p))
}

// relativePath renders p relative to base for human-readable CLI output.
func relativePath(base, p string) string {
	rel, err := filepath.Rel(base, p)
	if err != nil {
		return p
	}
	return rel
}

// projectMarkerNames are the files that identify an explicit TS/JS project
// root for compileFS. The nearest marker above the entry wins.
var projectMarkerNames = []string{"tsconfig.json", "jsconfig.json"}

// findProjectRoot walks up from start looking for a project marker file.
func findProjectRoot(start string) string {
	dir, err := filepath.Abs(start)
	if err != nil {
		return ""
	}
	for {
		for _, marker := range projectMarkerNames {
			if st, err := os.Stat(filepath.Join(dir, marker)); err == nil && !st.IsDir() {
				return dir
			}
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return ""
		}
		dir = parent
	}
}

// projectRootForEntry chooses the explicit filesystem boundary for a build:
//  1. the nearest ancestor of the entry containing tsconfig.json or
//     jsconfig.json (the standard TS/JS project root);
//  2. otherwise the working directory when it contains the entry;
//  3. otherwise the entry's own directory.
//
// It never falls back to the volume root, so absolute entries outside the
// working directory cannot read arbitrary files on the volume.
func projectRootForEntry(cwd, entryAbs string) string {
	cleanEntry := filepath.Clean(entryAbs)
	if root := findProjectRoot(filepath.Dir(cleanEntry)); root != "" {
		return root
	}
	cleanCwd := filepath.Clean(cwd)
	if rel, err := filepath.Rel(cleanCwd, cleanEntry); err == nil && rel != "." && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return cleanCwd
	}
	return filepath.Dir(cleanEntry)
}

// compileFS chooses the fs.FS root and slash-separated entry path used for
// compiler.TransformFS/TransformFSHMR. The root is an explicit project root
// (see projectRootForEntry): relative imports must stay inside that root and
// imports above it are rejected by the compiler. Module IDs are relative to
// the selected root so they stay stable across absolute/relative entry forms.
func compileFS(cwd, entryAbs string) (fsys fs.FS, entryRel string) {
	cleanEntry := filepath.Clean(entryAbs)
	root := projectRootForEntry(cwd, cleanEntry)
	rel, err := filepath.Rel(root, cleanEntry)
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		root = filepath.Dir(cleanEntry)
		rel = filepath.Base(cleanEntry)
	}
	return os.DirFS(root), filepath.ToSlash(rel)
}

// workspacePackages exposes the optional mygoui-tsx reference library to
// compiler.TransformFS from the workspace packages directory. It searches the
// working directory and its ancestors, then the executable directory and its
// ancestors, for the common repo layout.
func workspacePackages(cwd string) []compiler.PackageSource {
	if dir := findWorkspacePackage(cwd); dir != "" {
		return []compiler.PackageSource{{
			Specifier: "mygoui-tsx",
			FS:        os.DirFS(dir),
			Entry:     "src/index.ts",
		}}
	}
	if exe, err := os.Executable(); err == nil {
		if dir := findWorkspacePackage(filepath.Dir(exe)); dir != "" {
			return []compiler.PackageSource{{
				Specifier: "mygoui-tsx",
				FS:        os.DirFS(dir),
				Entry:     "src/index.ts",
			}}
		}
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

func checkEntryExists(entryAbs string) error {
	if _, err := os.Stat(entryAbs); err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return errors.New("entry file not found: " + entryAbs)
		}
		return err
	}
	return nil
}
