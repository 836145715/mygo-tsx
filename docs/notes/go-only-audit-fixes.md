# Go-only audit fixes

Branch: `836145715/audit-fixes` from `origin/main` (`c707f34`). Scope follows the
Go-only audit report findings H1, M1-M4, L1-L4; L5 is validation-only.

## H1 — HMR bundles workspace `mygoui-tsx`

- `compiler.TransformFSHMR` now accepts variadic `PackageSource` values (same
  shape as `TransformFS`) and validates them with the same entry rules.
- Package modules are transformed into CJS HMR factories and registered under a
  dedicated `__mygo_pkg__/<escaped specifier>/<path>` module ID namespace.
  Requires of bundled package specifiers (including subpaths) are rewritten to
  relative module IDs so the existing HMR kernel resolves them through the same
  registry path logic without changing core runtime code.
- `cmd/mygotsx` `compileHMR` passes `workspacePackages(cwd)`, so `build --hmr`
  and `dev --hmr` produce loadable artifacts for the gallery and workspace
  package fixtures with no remaining `mygoui-tsx` external import.
- Regression tests: `compiler` package bundling/subpath/validation tests;
  `cmd/mygotsx` CLI `build --hmr` for `examples/mygoui-tsx-gallery` (artifact
  loaded and rendered) and `dev --hmr` with a temp workspace package.

## M1 — Explicit CLI project root

- `compileFS` selects one explicit boundary instead of cwd-vs-volume-root:
  1. nearest ancestor of the entry containing `tsconfig.json` or `jsconfig.json`;
  2. otherwise cwd when it contains the entry;
  3. otherwise the entry's own directory.
- Imports above that root are rejected by the compiler; absolute entries no
  longer root the FS at the volume root. Module IDs are relative to the chosen
  root. The boundary is documented in `mygo-tsx --help` (`Import root:`).
- Tests cover cwd-contained entries, monorepo tsconfig root above cwd with
  parent imports, markerless absolute entries, and tsconfig project escapes.

## M2 — Watcher excludes only generated outputs

- `pollWatcher` no longer rejects every file under the outfile directory. It
  excludes the exact outfile, manifest, numeric `--outfile.update.<n>.js`
  payloads, and `.map` sidecars, and skips an `outDir` directory only when it is
  strictly below the watch root.
- Regression tests cover same-directory entry/outfile (reload import change and
  HMR update/map sidecars), outfile in an ancestor directory, and generated
  pattern lookalikes.

## M3 — Stronger JS test runner / assert shim

- `packages/core/test/assert-shim.mjs` now compares Map/Set contents
  (order-independent deep matching), Error name/message/cause/own properties,
  symbol keys/values, typed arrays/DataView/ArrayBuffer, and rejects unsupported
  assert methods with an explicit shim error. `doesNotThrow` explicitly rejects
  async functions and returned promises instead of silently ignoring them.
- `internal/corebuild/testrun.go` tracks unhandled promise rejections and fails
  on rejected/pending top-level promises, reporting rejection reasons.
- Self-tests cover shim assertion failures failing Go tests, Map/Set/Error/
  symbol/typed-array positive and negative cases, unsupported async/method
  cases, unhandled rejections, pending top-level promises, and handled
  rejections.

## M4 — Example TSX build coverage

- Added `cmd/mygotsx` `TestCLIExamplesBuild`, which runs the Go CLI `build` for
  every example entry (including `examples/smoke-window`) into temp outputs.
  CI's existing `go test ./...` covers it; `cmd/verify fast` and `full` also run
  it via the `go-build-examples-tsx` step.

## L1-L4

- L1: `gallery-catalog` drift now evaluates `catalog.ts` via the esbuild Go
  transform + moejs and checks actual `TOTAL_*` values, `uiarcModuleId` mapped
  values and fallback, in addition to the existing structural checks. Tests
  include wrong reduce initial value and malformed expression cases.
- L2: `--release` stripping fails closed when the trailing export block or
  expected devtools exports are missing/partial; malformed-output unit tests
  added.
- L3: reload callbacks now set `MYGO_TSX_RELOAD_MODE=reload` on success and
  failure paths; tests updated.
- L4: launcher CI detail text now reads "Windows + macOS + Linux GitHub Actions".
  Docs/cookbook wording left to the docs worker.

## L5 — Validation-only

Ubuntu runtime behavior (MyGo headless UI, watcher shell handling) is still
unvalidated in this local environment; cross-compile/vet remain green. The next
manual `workflow_dispatch` CI run should validate the Ubuntu leg.

## Deferred / boundaries

- `dev` watchers still watch the entry file's directory (existing contract);
  bundled workspace package source changes are picked up on entry-tree rebuilds
  but edits under `packages/mygoui-tsx` are not themselves watched unless the
  entry directory contains them.
- No docs/README/cookbook edits were made beyond this note; docs worker owns
  those files.
