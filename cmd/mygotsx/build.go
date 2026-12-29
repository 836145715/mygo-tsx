package main

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"

	"mygotsx/compiler"
	"mygotsx/protocol"
)

type buildOptions struct {
	cwd      string
	entry    string
	outfile  string
	moduleID string
	hmr      bool
	release  bool
	// write controls whether the artifact is written to outfile. dev walks
	// write files themselves so failed builds can keep the last good artifact.
	write bool
}

// buildOnce compiles one artifact using the Go compiler packages and writes it
// to outfile when write is set. It is the single build implementation shared
// by the build and dev commands.
func buildOnce(ctx context.Context, opts buildOptions) ([]byte, error) {
	if opts.hmr && opts.release {
		return nil, errors.New("--hmr and --release are mutually exclusive (HMR artifacts are development-only)")
	}
	if opts.hmr {
		build, err := compileHMR(ctx, opts.cwd, opts.entry)
		if err != nil {
			return nil, err
		}
		code := build.Bootstrap
		if opts.moduleID != "" {
			code, err = rewriteMetaModuleID(code, opts.moduleID)
			if err != nil {
				return nil, err
			}
		}
		if opts.write {
			if err := writeArtifact(opts.outfile, code); err != nil {
				return nil, err
			}
		}
		return code, nil
	}
	if err := checkEntryExists(opts.entry); err != nil {
		return nil, err
	}
	fsys, entryRel := compileFS(opts.cwd, opts.entry)
	code, _, err := compiler.TransformFS(ctx, fsys, entryRel, workspacePackages(opts.cwd)...)
	if err != nil {
		return nil, err
	}
	if opts.moduleID != "" {
		code, err = rewriteMetaModuleID(code, opts.moduleID)
		if err != nil {
			return nil, err
		}
	}
	if opts.release {
		code, err = stripReleaseDevTools(code)
		if err != nil {
			return nil, err
		}
	}
	if opts.write {
		if err := writeArtifact(opts.outfile, code); err != nil {
			return nil, err
		}
	}
	return code, nil
}

func compileHMR(ctx context.Context, cwd, entryAbs string) (*compiler.HMRBuild, error) {
	if err := checkEntryExists(entryAbs); err != nil {
		return nil, err
	}
	fsys, entryRel := compileFS(cwd, entryAbs)
	return compiler.TransformFSHMR(ctx, fsys, entryRel, workspacePackages(cwd)...)
}

func writeArtifact(outfile string, data []byte) error {
	if dir := filepath.Dir(outfile); dir != "" {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return err
		}
	}
	return os.WriteFile(outfile, data, 0o644)
}

// rewriteMetaModuleID replaces the leading static metadata header so it carries
// the requested moduleId. compiler.TransformFS/TransformFSHMR do not accept a
// moduleId, so the CLI patches the header line without touching the artifact
// body.
func rewriteMetaModuleID(code []byte, moduleID string) ([]byte, error) {
	meta, found, err := protocol.ParseMeta(code)
	if err != nil {
		return nil, err
	}
	if !found {
		return code, nil
	}
	meta.ModuleID = moduleID
	header, err := protocol.FormatHeader(meta)
	if err != nil {
		return nil, err
	}
	nl := bytes.IndexByte(code, '\n')
	rest := []byte(nil)
	if nl >= 0 {
		rest = code[nl+1:]
	}
	out := make([]byte, 0, len(header)+1+len(rest))
	out = append(out, header...)
	out = append(out, '\n')
	out = append(out, rest...)
	return out, nil
}

// formatErrorMessage renders compiler errors in the CLI's location form
// (file:line:column: message) instead of repeating the "compile error:" prefix
// that protocol.CompileError.Error() already includes.
func formatErrorMessage(err error) string {
	var ce *protocol.CompileError
	if errors.As(err, &ce) && ce != nil {
		loc := ""
		if ce.File != "" {
			loc = ce.File
			if ce.Line > 0 {
				loc += fmt.Sprintf(":%d", ce.Line)
				if ce.Column > 0 {
					loc += fmt.Sprintf(":%d", ce.Column)
				}
			}
			loc += ": "
		}
		if ce.Message != "" {
			return loc + ce.Message
		}
	}
	return err.Error()
}
