package main

import (
	"fmt"
	"strings"
)

// parsedArgs holds the parsed build/dev command-line arguments. Its shape and
// defaults define the Go CLI flag contract.
type parsedArgs struct {
	entry    string
	outfile  string
	moduleID string
	manifest string
	onReload string
	onBuild  string
	hmr      bool
	release  bool
	help     bool
}

func usage() string {
	return `mygo-tsx build - compile TSX to a single-file ESM artifact for mygo-tsx

Usage:
  mygo-tsx build [entry] [--outfile <path>] [--module-id <id>] [--hmr | --release]
  mygo-tsx dev [entry] [--outfile <path>] [--module-id <id>] [--hmr]
               [--manifest <path>] [--on-reload <command>]
               [--on-build <command>]
  mygo-tsx --help

Defaults:
  entry    src/ui.tsx
  outfile  dist/ui.js

Import root:
  Relative imports must stay inside one explicit project root: the nearest
  ancestor of the entry containing tsconfig.json or jsconfig.json, otherwise
  the working directory when it contains the entry, otherwise the entry's own
  directory. Imports above that root are rejected; absolute entries never
  expose the whole volume root. Module IDs are paths relative to it.

build modes:
  Default / --release (release artifact): a single ESM module (jsx automatic,
  jsxImportSource "@mygo-tsx/core") with a static protocol metadata header:
    /* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.5.0"} */
  and exports __mygo_mount(props) / __mygo_dispatch / __mygo_tsx_meta__.
  It imports only the virtual __mygo_bridge module resolved by the Go runtime,
  embeds no HMR bootstrap/kernel exposure and emits no source maps.
  --release additionally strips optional devtools/HMR helper exports.

  --hmr (opt-in, development only; mutually exclusive with --release) emits a
  Phase 5 HMR bootstrap artifact instead: static header format "mygo-tsx-hmr"
  with hmrSchema 1/entryId/capabilities plus an embedded module registry
  (stable relative module IDs, hashes, initHash, component metadata, local deps
  and CJS-style factories) and embedded DevMode source maps. Load it with
  Engine.Load and drive same-Session updates with Instance.HotUpdate; do not
  ship --hmr artifacts in release builds.

dev:
  Both dev modes write the same schema v1 manifest (devbridge.Event); "mode"
  selects the workflow ("reload" or "hmr").

  Default dev watches the entry file's directory, rebuilds on changes and
  writes a single ESM release artifact (Instance.Reload flow):
    --manifest <path>       write/update JSON
                            {"schema":1,"mode":"reload","generation":N,"ok":true,
                             "outfile":...,"entry":...,"moduleId":...,"builtAt":...}
                            ({"schema":1,"mode":"reload","generation":N,"ok":false,
                             "error":...,"outfile":...,"entry":...,"builtAt":...} on a
                             failed rebuild; the last good artifact stays)
    --on-reload <command>   run a shell command after each successful rebuild
                            with env MYGO_TSX_RELOAD_FILE (absolute outfile),
                            MYGO_TSX_RELOAD_GENERATION, MYGO_TSX_RELOAD_ENTRY,
                            MYGO_TSX_RELOAD_MODE and MYGO_TSX_RELOAD_OK=1.
    --on-build <command>    run a shell command after every build attempt
                            (success or failure) with MYGO_TSX_RELOAD_OK=1|0,
                            MYGO_TSX_RELOAD_ERROR (on failure) plus the fields
                            above; suitable for forwarding to a generic Dev
                            Bridge host.

  dev --hmr watches and writes schema v1 HMR events ("mode":"hmr"):
    - initial build: HMR bootstrap outfile plus a manifest event with
      "schema":1, "mode":"hmr", "generation":1, "ok":true, "outfile", "entry"
      (the HMR entry module ID), "builtAt" and "sourceMaps" notifications;
      hosts load the bootstrap with Reload.
    - later builds: updated bootstrap outfile fallback (for Reload fallback),
      classic-script update payload at "<outfile>.update.<hmrGeneration>.js",
      embedded "updateManifest" (HMRManifest JSON), "hmrGeneration" and
      "sourceMaps" (module/source/sidecar mapFile); hosts prefer
      Instance.HotUpdate and fall back to Instance.Reload(outfile).
    - compile failures write "schema":1, "mode":"hmr", "ok":false and keep the
      last good artifact; callbacks receive MYGO_TSX_RELOAD_MODE=hmr plus
      MYGO_TSX_RELOAD_UPDATE_FILE / _UPDATE_MANIFEST / _HMR_GENERATION /
      _SOURCE_MAPS when present.
  A host can watch the manifest (devbridge.FileWatcher / quickstart Dev) or run
  a callback that forwards the event to devbridge.Host.Apply.
`
}

func parseArgs(argv []string) (parsedArgs, error) {
	var args parsedArgs
	for i := 0; i < len(argv); i++ {
		a := argv[i]
		switch {
		case a == "--help" || a == "-h":
			args.help = true
		case a == "--hmr":
			args.hmr = true
		case a == "--release":
			args.release = true
		case a == "--outfile" || a == "-o":
			i++
			if i >= len(argv) || argv[i] == "" {
				return args, fmt.Errorf("--outfile requires a path")
			}
			args.outfile = argv[i]
		case strings.HasPrefix(a, "--outfile="):
			args.outfile = strings.TrimPrefix(a, "--outfile=")
		case a == "--module-id":
			i++
			if i < len(argv) {
				args.moduleID = argv[i]
			}
		case strings.HasPrefix(a, "--module-id="):
			args.moduleID = strings.TrimPrefix(a, "--module-id=")
		case a == "--manifest":
			i++
			if i < len(argv) {
				args.manifest = argv[i]
			}
		case strings.HasPrefix(a, "--manifest="):
			args.manifest = strings.TrimPrefix(a, "--manifest=")
		case a == "--on-reload":
			i++
			if i < len(argv) {
				args.onReload = argv[i]
			}
		case strings.HasPrefix(a, "--on-reload="):
			args.onReload = strings.TrimPrefix(a, "--on-reload=")
		case a == "--on-build":
			i++
			if i < len(argv) {
				args.onBuild = argv[i]
			}
		case strings.HasPrefix(a, "--on-build="):
			args.onBuild = strings.TrimPrefix(a, "--on-build=")
		case strings.HasPrefix(a, "-"):
			return args, fmt.Errorf("unknown option %s", a)
		case args.entry == "":
			args.entry = a
		default:
			return args, fmt.Errorf("unexpected argument %s", a)
		}
	}
	return args, nil
}
