package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"time"

	"mygotsx/compiler"
	"mygotsx/devbridge"
)

var hmrUnsafeModuleName = regexp.MustCompile(`[^A-Za-z0-9._-]+`)

func safeModuleName(id string) string {
	return hmrUnsafeModuleName.ReplaceAllString(id, "_")
}

func writeHMRSidecarMaps(outfile string, modules []compiler.HMRModule) ([]devbridge.SourceMapRef, error) {
	dir := filepath.Dir(outfile)
	base := filepath.Base(outfile)
	refs := make([]devbridge.SourceMapRef, 0)
	for _, m := range modules {
		if m.SourceMap == "" {
			continue
		}
		mapFile := filepath.Join(dir, base+"."+safeModuleName(m.ID)+".map")
		if err := os.WriteFile(mapFile, []byte(m.SourceMap), 0o644); err != nil {
			return nil, err
		}
		source := m.SourceName
		if source == "" {
			source = m.ID
		}
		refs = append(refs, devbridge.SourceMapRef{Module: m.ID, Source: source, MapFile: mapFile})
	}
	return refs, nil
}

func runDevHMR(ctx context.Context, args parsedArgs, cwd string, stdout, stderr io.Writer) int {
	entry := resolveFrom(cwd, defaultString(args.entry, "src/ui.tsx"))
	outfile := resolveFrom(cwd, defaultString(args.outfile, "dist/ui.js"))
	manifestPath := ""
	if args.manifest != "" {
		manifestPath = resolveFrom(cwd, args.manifest)
	}
	onReload := args.onReload
	if onReload == "" {
		onReload = os.Getenv("MYGO_TSX_ON_RELOAD")
	}
	onBuild := args.onBuild
	if onBuild == "" {
		onBuild = os.Getenv("MYGO_TSX_ON_BUILD")
	}

	var generation uint64
	var hmrGeneration uint64
	var lastBuild *compiler.HMRBuild
	entryID := filepath.ToSlash(relativePath(cwd, entry))

	watcher := newPollWatcher(entry, outfile, manifestPath)
	watcher.refresh()
	changes := make(chan struct{}, 1)
	go watcher.run(ctx, changes)

	fmt.Fprintf(stdout, "mygo-tsx: dev --hmr watching %s\n", relativePath(cwd, entry))

	rebuild := func(reason string) {
		next, err := compileHMR(context.Background(), cwd, entry)
		if next != nil {
			entryID = next.EntryID
		}
		var bootstrap []byte
		if err == nil {
			bootstrap = next.Bootstrap
			if args.moduleID != "" {
				bootstrap, err = rewriteMetaModuleID(bootstrap, args.moduleID)
			}
		}
		var updateScript []byte
		var updateManifest []byte
		var updateFile string
		var manifests []compiler.HMRModule
		nextHMRGeneration := hmrGeneration
		if err == nil {
			if lastBuild == nil {
				manifests = next.Modules
			} else {
				nextHMRGeneration = hmrGeneration + 1
				updateScript, updateManifest, err = compiler.BuildHMRUpdate(lastBuild, next, nextHMRGeneration)
				if err == nil {
					var parsed compiler.HMRManifest
					if uerr := json.Unmarshal(updateManifest, &parsed); uerr != nil {
						err = uerr
					} else if parsed.Generation != nextHMRGeneration || parsed.BaseGeneration != hmrGeneration || parsed.PrevHashes == nil {
						err = fmt.Errorf("mygo-tsx dev --hmr: update manifest baseline mismatch (generation=%d base=%d want base=%d)",
							parsed.Generation, parsed.BaseGeneration, hmrGeneration)
					} else {
						updated := make(map[string]bool, len(parsed.UpdatedModules))
						for _, id := range parsed.UpdatedModules {
							updated[id] = true
						}
						for _, m := range next.Modules {
							if updated[m.ID] {
								manifests = append(manifests, m)
							}
						}
					}
				}
			}
		}
		var sourceMaps []devbridge.SourceMapRef
		if err == nil {
			if werr := writeArtifact(outfile, bootstrap); werr != nil {
				err = werr
			}
		}
		if err == nil && updateManifest != nil {
			updateFile = filepath.Join(filepath.Dir(outfile), filepath.Base(outfile)+".update."+strconv.FormatUint(nextHMRGeneration, 10)+".js")
			if werr := writeArtifact(updateFile, updateScript); werr != nil {
				err = werr
			}
		}
		if err == nil {
			sourceMaps, err = writeHMRSidecarMaps(outfile, manifests)
		}
		if err == nil {
			generation++
			if lastBuild != nil {
				hmrGeneration++
			}
			builtAt := builtAtNow()
			ev := hmrSuccessEvent{
				Schema:          devBridgeSchema,
				Mode:            "hmr",
				Generation:      generation,
				OK:              true,
				Outfile:         outfile,
				Entry:           next.EntryID,
				ProtocolVersion: protocolVersion,
				BuiltAt:         builtAt,
				SourceMaps:      sourceMaps,
			}
			note := fmt.Sprintf("HMR bootstrap generation %d", generation)
			if lastBuild != nil {
				ev.HMRGeneration = hmrGeneration
				ev.UpdateFile = updateFile
				ev.UpdateManifest = json.RawMessage(updateManifest)
				note = fmt.Sprintf("HMR update %d generation %d", hmrGeneration, generation)
			}
			if args.moduleID != "" {
				ev.ModuleID = args.moduleID
			}
			if werr := writeManifestEvent(manifestPath, ev, devbridge.Event{
				Schema:         devBridgeSchema,
				Mode:           "hmr",
				Generation:     generation,
				OK:             true,
				Outfile:        outfile,
				Entry:          next.EntryID,
				ModuleID:       args.moduleID,
				HMRGeneration:  ev.HMRGeneration,
				UpdateFile:     ev.UpdateFile,
				UpdateManifest: ev.UpdateManifest,
				SourceMaps:     sourceMaps,
				BuiltAt:        time.Now().UTC(),
			}); werr != nil {
				fmt.Fprintf(stderr, "mygo-tsx: dev manifest error: %v\n", werr)
			}
			lastBuild = next
			fmt.Fprintf(stdout, "mygo-tsx: dev --hmr rebuilt %s (%s, %d bytes, %s)\n", relativePath(cwd, outfile), note, len(bootstrap), reason)
			env := map[string]string{
				"MYGO_TSX_RELOAD_SCHEMA":     strconv.Itoa(devBridgeSchema),
				"MYGO_TSX_RELOAD_OK":         "1",
				"MYGO_TSX_RELOAD_FILE":       outfile,
				"MYGO_TSX_RELOAD_GENERATION": strconv.FormatUint(generation, 10),
				"MYGO_TSX_RELOAD_ENTRY":      next.EntryID,
				"MYGO_TSX_RELOAD_BUILT_AT":   builtAt,
				"MYGO_TSX_RELOAD_MODE":       "hmr",
				"MYGO_TSX_RELOAD_HMR":        "1",
			}
			if ev.HMRGeneration > 0 {
				env["MYGO_TSX_RELOAD_HMR_GENERATION"] = strconv.FormatUint(ev.HMRGeneration, 10)
			}
			if ev.UpdateFile != "" {
				env["MYGO_TSX_RELOAD_UPDATE_FILE"] = ev.UpdateFile
			}
			if len(ev.UpdateManifest) > 0 {
				env["MYGO_TSX_RELOAD_UPDATE_MANIFEST"] = string(ev.UpdateManifest)
			}
			if len(sourceMaps) > 0 {
				data, _ := json.Marshal(sourceMaps)
				env["MYGO_TSX_RELOAD_SOURCE_MAPS"] = string(data)
			}
			if args.moduleID != "" {
				env["MYGO_TSX_RELOAD_MODULE_ID"] = args.moduleID
			}
			runShellCommand(onBuild, env, "build notification command failed", stdout, stderr)
			runShellCommand(onReload, env, "reload command failed", stdout, stderr)
			return
		}
		msg := formatErrorMessage(err)
		fmt.Fprintf(stderr, "mygo-tsx: dev --hmr compile error: %s\n", msg)
		ev := newBaseEvent("hmr", generation, false, outfile, entryID, args.moduleID)
		ev.Error = msg
		if werr := writeManifestEvent(manifestPath, ev, devbridge.Event{
			Schema:     devBridgeSchema,
			Mode:       "hmr",
			Generation: generation,
			OK:         false,
			Outfile:    outfile,
			Entry:      entryID,
			ModuleID:   args.moduleID,
			Error:      msg,
			BuiltAt:    time.Now().UTC(),
		}); werr != nil {
			fmt.Fprintf(stderr, "mygo-tsx: dev manifest error: %v\n", werr)
		}
		env := map[string]string{
			"MYGO_TSX_RELOAD_SCHEMA":     strconv.Itoa(devBridgeSchema),
			"MYGO_TSX_RELOAD_MODE":       "hmr",
			"MYGO_TSX_RELOAD_OK":         "0",
			"MYGO_TSX_RELOAD_ERROR":      msg,
			"MYGO_TSX_RELOAD_FILE":       outfile,
			"MYGO_TSX_RELOAD_GENERATION": strconv.FormatUint(generation, 10),
			"MYGO_TSX_RELOAD_ENTRY":      entryID,
			"MYGO_TSX_RELOAD_BUILT_AT":   ev.BuiltAt,
		}
		if args.moduleID != "" {
			env["MYGO_TSX_RELOAD_MODULE_ID"] = args.moduleID
		}
		runShellCommand(onBuild, env, "build notification command failed", stdout, stderr)
	}

	rebuild("initial")
	return runWatchLoop(ctx, changes, rebuild)
}
