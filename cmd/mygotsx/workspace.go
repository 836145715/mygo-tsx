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

// compileFS chooses the fs.FS root and slash-separated entry path used for
// compiler.TransformFS/TransformFSHMR. Entries under the working directory are
// addressed relative to cwd (matching the Node CLI's stable module IDs); entries
// elsewhere fall back to their volume root so absolute entry paths still build.
func compileFS(cwd, entryAbs string) (fsys fs.FS, entryRel string) {
	cleanCwd := filepath.Clean(cwd)
	cleanEntry := filepath.Clean(entryAbs)
	if rel, err := filepath.Rel(cleanCwd, cleanEntry); err == nil && rel != "." && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return os.DirFS(cleanCwd), filepath.ToSlash(rel)
	}
	root := filepath.VolumeName(cleanEntry) + string(filepath.Separator)
	rel := strings.TrimPrefix(cleanEntry, root)
	return os.DirFS(root), filepath.ToSlash(rel)
}

// workspacePackages exposes the optional mygoui-tsx reference library to
// compiler.TransformFS from the workspace packages directory. It searches the
// working directory and its ancestors, then the executable directory and its
// ancestors, mirroring the Node CLI's fixed sibling-package resolution for the
// common repo layout.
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
