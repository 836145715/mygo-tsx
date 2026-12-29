package main

import (
	"context"
	"fmt"
	"io"
	"os"
	"strconv"
	"time"

	"mygotsx/devbridge"
)

func runDev(ctx context.Context, args parsedArgs, cwd string, stdout, stderr io.Writer) int {
	if args.hmr {
		return runDevHMR(ctx, args, cwd, stdout, stderr)
	}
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
	watcher := newPollWatcher(entry, outfile, manifestPath)
	watcher.refresh()
	changes := make(chan struct{}, 1)
	go watcher.run(ctx, changes)

	fmt.Fprintf(stdout, "mygo-tsx: dev watching %s\n", relativePath(cwd, entry))

	rebuild := func(reason string) {
		code, err := buildOnce(context.Background(), buildOptions{
			cwd:      cwd,
			entry:    entry,
			outfile:  outfile,
			moduleID: args.moduleID,
		})
		if err == nil {
			err = writeArtifact(outfile, code)
		}
		if err == nil {
			generation++
			ev := newBaseEvent("reload", generation, true, outfile, entry, args.moduleID)
			fmt.Fprintf(stdout, "mygo-tsx: dev rebuilt %s (generation %d, %d bytes, %s)\n", relativePath(cwd, outfile), generation, len(code), reason)
			if werr := writeManifestEvent(manifestPath, ev, devbridge.Event{
				Schema:     devBridgeSchema,
				Mode:       "reload",
				Generation: generation,
				OK:         true,
				Outfile:    outfile,
				Entry:      entry,
				ModuleID:   args.moduleID,
				BuiltAt:    time.Now().UTC(),
			}); werr != nil {
				fmt.Fprintf(stderr, "mygo-tsx: dev manifest error: %v\n", werr)
			}
			env := map[string]string{
				"MYGO_TSX_RELOAD_SCHEMA":     strconv.Itoa(devBridgeSchema),
				"MYGO_TSX_RELOAD_MODE":       "reload",
				"MYGO_TSX_RELOAD_OK":         "1",
				"MYGO_TSX_RELOAD_FILE":       outfile,
				"MYGO_TSX_RELOAD_GENERATION": strconv.FormatUint(generation, 10),
				"MYGO_TSX_RELOAD_ENTRY":      entry,
				"MYGO_TSX_RELOAD_BUILT_AT":   ev.BuiltAt,
			}
			if args.moduleID != "" {
				env["MYGO_TSX_RELOAD_MODULE_ID"] = args.moduleID
			}
			runShellCommand(onBuild, env, "build notification command failed", stdout, stderr)
			runShellCommand(onReload, env, "reload command failed", stdout, stderr)
			return
		}
		msg := formatErrorMessage(err)
		fmt.Fprintf(stderr, "mygo-tsx: dev compile error: %s\n", msg)
		ev := newBaseEvent("reload", generation, false, outfile, entry, args.moduleID)
		ev.Error = msg
		if werr := writeManifestEvent(manifestPath, ev, devbridge.Event{
			Schema:     devBridgeSchema,
			Mode:       "reload",
			Generation: generation,
			OK:         false,
			Outfile:    outfile,
			Entry:      entry,
			ModuleID:   args.moduleID,
			Error:      msg,
			BuiltAt:    time.Now().UTC(),
		}); werr != nil {
			fmt.Fprintf(stderr, "mygo-tsx: dev manifest error: %v\n", werr)
		}
		env := map[string]string{
			"MYGO_TSX_RELOAD_SCHEMA":     strconv.Itoa(devBridgeSchema),
			"MYGO_TSX_RELOAD_MODE":       "reload",
			"MYGO_TSX_RELOAD_OK":         "0",
			"MYGO_TSX_RELOAD_ERROR":      msg,
			"MYGO_TSX_RELOAD_FILE":       outfile,
			"MYGO_TSX_RELOAD_GENERATION": strconv.FormatUint(generation, 10),
			"MYGO_TSX_RELOAD_ENTRY":      entry,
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

// runWatchLoop debounces change notifications by 50ms and runs rebuild until
// ctx is canceled.
func runWatchLoop(ctx context.Context, changes <-chan struct{}, rebuild func(reason string)) int {
	var timer *time.Timer
	var timerC <-chan time.Time
	reason := "file change"
	stopTimer := func() {
		if timer != nil {
			if !timer.Stop() {
				select {
				case <-timer.C:
				default:
				}
			}
			timer = nil
			timerC = nil
		}
	}
	for {
		select {
		case <-ctx.Done():
			stopTimer()
			return 0
		case <-changes:
			stopTimer()
			timer = time.NewTimer(50 * time.Millisecond)
			timerC = timer.C
		case <-timerC:
			timer = nil
			timerC = nil
			rebuild(reason)
		}
	}
}
