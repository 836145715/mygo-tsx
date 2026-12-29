# Go CLI Stage 1 — `cmd/mygotsx`

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

## Scope / structure

New Go-native CLI command `cmd/mygotsx` (pure Go, `CGO_ENABLED=0` buildable) mirroring the Node CLI `packages/cli` for:

- `build [entry] [--outfile] [--module-id] [--hmr | --release]`
- `dev [entry] [--outfile] [--module-id] [--hmr] [--manifest] [--on-reload] [--on-build]`
- `--help` / `--version` (0.4.0) / unknown-command handling and argument parsing/error text matching `packages/cli/src/args.mjs`.

Files (one responsibility each):

- `args.go` — usage text and Node-compatible argument parser.
- `run.go` — command dispatch and CLI output/exit codes.
- `workspace.go` — path resolution, cwd-relative `fs.FS` root selection, `mygoui-tsx` workspace package discovery.
- `build.go` — `compiler.TransformFS` / `compiler.TransformFSHMR` builds, header `moduleId` rewrite, error formatting.
- `release.go` — `--release` devtools helper stripping (removes the two devtools export specifiers and runs one tree-shaking esbuild pass with the header preserved; compiler internals untouched).
- `manifest.go` — Node-compatible schema v1 manifest JSON (`protocolVersion`, `moduleId: null` on reload/failed events, field order) validated through `devbridge.Event.Validate` and written atomically (temp file + rename with direct-write fallback).
- `callbacks.go`, `shell_windows.go`, `shell_other.go` — async shell callbacks with merged env and Node-compatible `MYGO_TSX_*` variables; `cmd.exe /d /s /c` on Windows, `/bin/sh -c` elsewhere.
- `dev.go`, `dev_hmr.go` — Reload and HMR watch/rebuild flows, 50ms debounce, generation/HMR generation tracking, last-good artifact retention, sidecar source maps, update payload/manifest, callbacks.
- `watcher.go` — portable recursive polling watcher (100ms) with content hashing, Node extension filter, outdir/manifest ignore rules and entry always watched; replaces Node `fs.watch` + entry poll.
- `signals_windows.go`, `signals_other.go` — graceful SIGINT/SIGTERM(/SIGHUP) shutdown.

Reused packages: `compiler.TransformFS`, `compiler.TransformFSHMR`, `compiler.BuildHMRUpdate`, `compiler.HMRBuild`/`HMRManifest`/`HMRModule`, `devbridge.Event` schema validation and `devbridge.Host` target compatibility, `protocol` meta parsing/formatting, `internal/testwait` in tests.

No changes to `compiler/`, `devbridge/`, `quickstart/`, `packages/**`, `runtime/`, `reconciler/`, `scripts/`, CI, `package.json`, `CURRENT.md` or `CHANGELOG.md`.

## Verified behavior

Go integration tests (`cmd/mygotsx/integration_test.go`) spawn the built Go CLI binary and exercise:

- `build` default / `--release` / `--hmr` / `--module-id` artifacts (meta, markers, bare host imports preserved on release).
- `dev` Reload: schema v1 `mode:"reload"` manifest with `protocolVersion`/`moduleId:null`, initial rebuild, file-change rebuild, callback env for `--on-build`/`--on-reload`, compile failure `ok:false` keeping last good artifact and not firing `--on-reload`, recovery generation increment.
- `dev --hmr`: initial bootstrap artifact + source-map sidecars, incremental update payload `<outfile>.update.<hmrGeneration>.js`, embedded `updateManifest`, updated source maps, `devbridge.Host.Apply` `HotUpdate` preserving signal state, callbacks/env for initial/update/failure, compile failure keeping last good bootstrap/generation and recovery update from last good build.

Node parity tests (`cmd/mygotsx/parity_test.go`, skipped automatically when Node/esbuild are not installed) compare against the unchanged Node CLI:

- build meta, release stripping markers, module headers/hashes/meta for HMR (`--hmr`, `--module-id`), mutual-exclusion/missing-entry errors, artifact render/click parity.
- dev Reload initial success and initial failure manifests and callback env normalization.
- dev `--hmr` initial success/failure manifests, callback env, bootstrap module headers, and Go dev update event/script against the Node HMR builder (`hmr-build.mjs`) for the same before/after sources.

Local verification (Windows, Go 1.27.3, Node 23.11.1 with `npm ci --ignore-scripts` for parity tests):

- `go test ./cmd/mygotsx -count=1 -v -timeout 240s` — PASS (including Node parity).
- `CGO_ENABLED=0 go test ./cmd/mygotsx -count=1 -timeout 240s` — PASS.
- `go test -race ./cmd/mygotsx -count=1 -timeout 240s` — PASS.
- `gofmt -l cmd/mygotsx` — no output; `go vet ./cmd/mygotsx` — clean.

## Known parity gaps / follow-ups (no compiler changes in stage 1)

1. **HMR bootstrap/update payload serialization differs in bytes** (`compiler/hmr.go` `writeHMRModuleCall` vs Node `hmr-serialize.mjs`):
   - Go marshals the module source-info object from a map, emitting sorted keys `{"lineOffset":...,"sourceMap":...,"sourceName":...}`; Node emits `{"sourceName":...,"lineOffset":...,"sourceMap":...}`.
   - Go `json.Marshal` HTML-escapes `<`, `>`, `&` in the embedded `sourceMap` `sourcesContent` (e.g. `\u003cColumn\u003e`); Node `JSON.stringify` keeps raw characters.
   - Go emits an extra blank line before the closing `}, {...});` because the transformed module code already ends with `\n` and the writer adds another `\n`; Node has no blank line.
   - Module ID/hash/initHash/components/deps header lines are identical, `lineOffset` is identical and both embedded maps are valid JSON, so runtime HMR/source-map semantics match; byte-identical scripts would need a compiler serialization fix.
2. **HMR module IDs for entries outside the working directory**: Node uses `path.relative(cwd, abs)` IDs (which can contain `..`); `compiler.TransformFSHMR` validates `fs.ValidPath` and rejects `..`. `cmd/mygotsx` roots the fs at cwd when the entry is under cwd (IDs match Node) and otherwise falls back to volume-root-relative IDs. Matching Node outside-cwd `../` IDs needs an HMR compiler/fs abstraction change.
3. **Normal build output bytes differ**: `compiler.TransformFS` bundles the prebuilt `runtime/core_virtual.js` plus its own wrapper, while Node bundles `packages/core/src` fresh; esbuild output formatting/size differs. Meta, exports, render/click behavior and release marker stripping match; byte-identical artifacts are not claimed.
4. **Release stripping is a CLI post-process**: `compiler.TransformFS` always emits the devtools wrapper exports. `cmd/mygotsx` removes the export specifiers and re-runs esbuild tree shaking (header preserved, all imports external). A compiler release option would avoid the second pass in stage 2.
5. **Imports escaping cwd**: `compiler.TransformFS` only reads the supplied `fs.FS`; for entries under cwd the CLI roots at cwd, so relative imports escaping cwd (`../shared.ts`) fail while Node bundles from disk. Entries outside cwd use the volume root and can reach siblings within that volume.
6. **`mygoui-tsx` workspace resolution**: Node hardcodes the sibling `packages/mygoui-tsx/src/index.ts`. The Go CLI searches cwd ancestors, then executable ancestors, for `packages/mygoui-tsx` and exposes it as `PackageSource` `mygoui-tsx` (`src/index.ts`). A standalone binary relocated away from any repo layout cannot auto-locate it; stage 2 packaging should place/embed the package predictably.
7. **Compile error text**: Go/Node both report `ok:false` with non-empty location-bearing errors, but the exact esbuild diagnostic formatting/column differs (`protocol.CompileError` text vs Node's `formatBuildError`).
8. **Callback help text mismatch inherited from Node**: the shared help text mentions `MYGO_TSX_RELOAD_MODE` for Reload `--on-reload`, but the current Node CLI actually sets it only for HMR; the Go CLI matches the Node CLI's actual environment variables.
9. **Watcher transport**: Go polls at 100ms with content hashes instead of Node `fs.watch` + 120ms entry poll. Behavior is compatible and avoids Node's duplicate rebuild race; duplicate rebuild timing is therefore not replicated (generations are deterministic per actual rebuild).
