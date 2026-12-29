# Phase 5 P1 hardening

Branch: `836145715/p1-hardening` (worktree from `origin/main` `c707f34`; not merged into main).

## Scope and changes

1. **HMR baseline validation (C-2)**
   - `compiler.BuildHMRUpdate` now writes `baseGeneration` (`generation-1`) and the previous module hash set (`prevHashes`) into both `HMRManifest` and the classic-script `__hmr.begin()` info; generation 0 updates are rejected.
   - CLI `dev --hmr` verifies the parsed update manifest generation/base/hash baseline before writing an event.
   - The core HMR kernel validates `baseGeneration == committed generation`, `generation == baseGeneration+1` (no jump/skip), and an exact `prevHashes` module ID/hash match before starting any transaction or executing delta module code. Missing/mismatched baseline fails the script before commit; `Host.Apply` falls back to full `Reload(Outfile)`.
   - Tests: `compiler.TestBuildHMRUpdateBaselineMetadata` + assertions in `TestTransformFSHMRMetadataAndDelta`; core `p1-hardening.test.mjs` baseline matching/missing/mismatched/jump coverage; root `TestHMRBaselineValidationAndGenerationLedger`; devbridge `TestHostApplyBaselineMismatchFallsBackToReload`; updated CLI dev HMR rollback/recovery test to expect full Reload fallback when the runtime ledger is behind the build generation.

2. **DevBridge `Host.Apply` ordering and formatting**
   - `Host.Apply` is serialized with an apply mutex; successful events are filtered by monotonic `Generation` (must be newer than `LastGoodGeneration`), so stale/duplicate/reconnect-replayed events are skipped with `devbridge.ErrStaleEvent` without touching the Instance or running fallback Reload. `LastGoodGeneration` only advances monotonically.
   - `FormatResult` renders every non-nil `Err` result with `ok=false` (including failed fallback reloads and stale events).
   - Tests: `devbridge.TestHostApplySerializesStaleEventsAndFormatResult`, `TestHostApplyStaleManifestReconnect` (FileWatcher manifest drop/recreate replay and older generation).

3. **HotUpdate generation ledger consistency**
   - `Instance.HotUpdate` requires the requested generation to be exactly the next generation after the last committed update.
   - `reconciler.Session.ApplyHotUpdateForGeneration` (used by `Instance.HotUpdate`; `ApplyHotUpdate` retained for low-level callers) validates requested generation vs manifest generation/base/prevHashes vs committed generation and vs the generation returned by the JS kernel. Mismatches fail with stage/source/precheck/script errors without committing staged UI buffers; prior UI/state stays intact.
   - Tests: root `TestHMRBaselineValidationAndGenerationLedger` (manifest generation mismatch, missing baseline, script begin jump, kernel return generation mismatch, subsequent matching update still works).

4. **Show/For effect cleanup**
   - `Owner.removeDisposable` detaches explicitly disposed effects from owner cleanups/active-cleanup metrics; `Effect.dispose` now detaches itself. This fixes stale cleanup accumulation when Show/For control effects are re-installed on HMR parent updates; branch/row effects were verified disposed on replacement, key change and unmount.
   - Show/For control effect wrappers report errors through the render failure path without changing failure-safety behavior.
   - Tests: core `p1-hardening.test.mjs` (Show/For branch/row replacement, key change, unmount, repeated HMR parent updates assert activeEffects/activeCleanups stable).

5. **RenderFailures stats**
   - Added render-error accounting (`reportRenderError`/`resetRenderFailures`/`renderFailureTotal`) used by plain function component mounts/reuse, Show/For control effects and For row renders, plus HMR proxy renders. `hmrFailedInstances` reports the max of the current pass render failures and failed proxy instances scoped to the kernel, and the kernel returns it as `RenderFailures`.
   - Tests: core `p1-hardening.test.mjs` for plain component, Show branch and For row failures + recovery; root `TestHMRP1RenderFailurePlainShow`.

6. **`__mygo_bridge` declarations/parity**
   - `packages/core/src/bridge.d.ts` aligned with `runtime/bridge.js` (`windowSize(): string`, `createNode`/`batchCommit` unknown params, comments).
   - Added `reconciler.TestBridgeHostParity` comparing the Go bridge host function table, `runtime/bridge.js` exports and `bridge.d.ts` declarations; existing drift export-parity covers `runtime/bridge.js` vs declarations (now 19/19).

7. **`@mygo-tsx/core/hmr` export parity**
   - Added `@mygo-tsx/core/hmr` to `internal/drift` external module resolution maps and `PackageExportParityConfig` (source `packages/core/src/hmr/api.ts`, declaration `packages/core/hmr.d.ts`), added tsconfig path mapping, and added `TestHMRExportParityCoverage`. Drift now reports `@mygo-tsx/core/hmr 3/3`.

## Verification (local, no CI)

- `go run ./cmd/build-core` + `go run ./cmd/build-core -check` — passed.
- `go test ./compiler ./devbridge ./reconciler ./internal/drift ./packages/core/test ./packages/mygoui-tsx/test -count=1` — passed.
- `go run ./cmd/check-drift` — 6/6 passed (including `@mygo-tsx/core/hmr 3/3`, bridge 19/19).
- Root targeted tests `go test . -run 'TestHMR|TestCLI|TestPhase5|TestDevBridge|TestReload|TestDevState' -count=1` — passed.
- `go run ./cmd/verify full` — passed (14/14 steps, 407.08s total; includes drift, typechecks, core/mygoui tests, vet/gofmt, `go test ./...`, gallery headless and `-race`).

## Deferred / notes

- Broad docs rewrites and route/DevTools acceptance wording were intentionally left out of this code-hardening scope.
- The legacy compiler `@mygo-tsx/core/hmr` inert shim in `compiler/compiler.go` remains a minimal built-in stub; the source/declaration parity rule now covers `packages/core/src/hmr/api.ts` vs `packages/core/hmr.d.ts`.
- `ApplyHotUpdate` without explicit requested generation remains as a low-level entry point; the manifest and kernel baseline checks still apply whenever a manifest/script carries baseline metadata.
