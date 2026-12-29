// CLI help text and command-line argument parsing.
export function usage() {
  return `mygo-tsx build - compile TSX to a single-file ESM artifact for mygo-tsx

Usage:
  mygo-tsx build [entry] [--outfile <path>] [--module-id <id>] [--hmr]
  mygo-tsx dev [entry] [--outfile <path>] [--module-id <id>]
               [--manifest <path>] [--on-reload <command>]
               [--on-build <command>]
  mygo-tsx --help

Defaults:
  entry    src/ui.tsx
  outfile  dist/ui.js

build:
  The default output is a single ESM module (jsx automatic, jsxImportSource
  "@mygo-tsx/core") with a static protocol metadata header:
    /* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.4.0"} */
  and exports __mygo_mount(props) / __mygo_dispatch / __mygo_tsx_meta__.
  It imports only the virtual __mygo_bridge module resolved by the Go runtime.

  --hmr (opt-in) emits a Phase 5 HMR bootstrap artifact instead: static header
  format "mygo-tsx-hmr" with hmrSchema 1/entryId/capabilities plus an embedded
  module registry (stable relative module IDs, hashes, initHash, component
  metadata, local deps and CJS-style factories). Load it with Engine.Load and
  drive same-Session updates with Instance.HotUpdate; default builds and hosts
  are unchanged. Incremental dev watch updates are planned for a later
  milestone (dev --hmr is not supported yet).

dev:
  Watches the entry file's directory, rebuilds on changes and writes the
  artifact. Host notification (documented mechanism for Instance.Reload):
    --manifest <path>       write/update JSON
                            {"schema":1,"generation":N,"ok":true,"outfile":...,
                             "entry":...,"moduleId":...,"builtAt":...}
                            ({"schema":1,"generation":N,"ok":false,"error":...,
                             "outfile":...,"entry":...,"builtAt":...} on a
                             failed rebuild; the last good artifact stays)
    --on-reload <command>   run a shell command after each successful rebuild
                            with env MYGO_TSX_RELOAD_FILE (absolute outfile),
                            MYGO_TSX_RELOAD_GENERATION, MYGO_TSX_RELOAD_ENTRY
                            and MYGO_TSX_RELOAD_OK=1.
    --on-build <command>    run a shell command after every build attempt
                            (success or failure) with MYGO_TSX_RELOAD_OK=1|0,
                            MYGO_TSX_RELOAD_ERROR (on failure) plus the fields
                            above; suitable for forwarding to a generic Dev
                            Bridge host.
  A host can watch the manifest or run a reload callback that re-reads the
  outfile and calls Instance.Reload(ctx, FromFile(...)).
`;
}

export function parseArgs(argv) {
  const args = {
    entry: null,
    outfile: null,
    moduleId: null,
    manifest: null,
    onReload: null,
    onBuild: null,
    hmr: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") args.help = true;
    else if (a === "--hmr") args.hmr = true;
    else if (a === "--outfile" || a === "-o") {
      args.outfile = argv[++i];
      if (!args.outfile) throw new Error("--outfile requires a path");
    } else if (a.startsWith("--outfile=")) args.outfile = a.slice("--outfile=".length);
    else if (a === "--module-id") {
      args.moduleId = argv[++i];
    } else if (a.startsWith("--module-id=")) {
      args.moduleId = a.slice("--module-id=".length);
    } else if (a === "--manifest") {
      args.manifest = argv[++i];
    } else if (a.startsWith("--manifest=")) args.manifest = a.slice("--manifest=".length);
    else if (a === "--on-reload") {
      args.onReload = argv[++i];
    } else if (a.startsWith("--on-reload=")) args.onReload = a.slice("--on-reload=".length);
    else if (a === "--on-build") {
      args.onBuild = argv[++i];
    } else if (a.startsWith("--on-build=")) args.onBuild = a.slice("--on-build=".length);
    else if (a.startsWith("-")) {
      throw new Error(`unknown option ${a}`);
    } else if (!args.entry) {
      args.entry = a;
    } else {
      throw new Error(`unexpected argument ${a}`);
    }
  }
  return args;
}
