# Phase 5 P0 — TS kernel / Store / DevTools fixes

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

## Changes

- **HMR kernel transactions** (`packages/core/src/hmr/kernel.ts`):
  - All post-commit steps after `txn = null` (`remove-modules`, dispose, accept, store commit, styles, prune, rerender, dispose removed, flush) are individually wrapped with `reportError` isolation so a failing step cannot escape `end()` and masquerade as a rollback after the UI/registry commit point.
  - `commitStoreTransaction` catches per-store `initial()` failures, reports a diagnostic + error, and continues resetting/syncing the remaining stores.
  - Component signatures include the module's own and transitive dependencies' `stateEpoch` (`stateSignature`), and signatures are refreshed for every module at update commit so cross-module state cell resets bump importer signatures and rerender mounted importers.
- **Store boundaries** (`packages/core/src/store.ts`, `store.go`):
  - `createStore` caches one handle per key (getters for mutable metadata), so `StoreProvider` descriptors compare equal across module re-evaluation and subtree remounts preserve local component state.
  - `resetStore` / `resetRecord` / `__mygo_store_apply(deleted)` delete the persisted entry instead of writing the initial value back; deletes win over queued transaction syncs, and `resetOn:"hmr"` reset deletes the persisted entry.
  - `InstanceStore.Clear` / `Restore` notify active JS stores for reset/removed/restored keys; `Restore` validates keys; `sessionStoreBinding` guards overlay/direct swaps with a mutex to close the Reload swap race.
- **Reconcile exception safety** (`packages/core/src/host/reconcile.ts`, `packages/core/src/bridge-ops.ts`):
  - Added op checkpoints (`checkpointOps`/`dropOpsSince`) so failed reconcile rounds drop their queued ops (no orphan host nodes).
  - HMR/plain component renders dispose the new owner/children on failure before replacing old state; `Show`/`For` evaluate conditions/keys before mutating or disposing old branches/effects, stage new rows/branches, clean up newly mounted entries, and keep old effects alive on failure.
- **DevTools snapshot** (`devtools.go`):
  - Removed the 2s timeout `Interrupt` (now uses an unbounded context; `Script.Call` still observes the Session's normal limits), checks script failure, uses `HasExport`, and returns snapshot call/conversion/JSON errors to the caller instead of swallowing them.
- **Generated runtime**: `npm run build:core` synced `runtime/core_virtual.js`.

## Tests

- `packages/core/test/p0-regressions.test.mjs` (added to `core.test.mjs`): post-commit store reset failure isolation, queued-sync delete dominance, cross-module state cell signature bump, stable `createStore` handle/provider local state, JS reset/delete semantics, Show/For reconcile exception orphan-op and recovery coverage.
- `phase5_p0_ts_store_test.go`: cross-module state cell rerender, StoreProvider subtree preservation, `InstanceStore` Delete/Clear/Restore JS sync, `DevToolsSnapshot` error propagation and slow-snapshot non-interruption.

## Verification

- `npm run build:core` — passed, runtime synced.
- `npm run test:core` — passed.
- `CGO_ENABLED=0 go test . -run 'TestPhase5P0' -count=1 -v -timeout 240s` — passed.
- `CGO_ENABLED=0 go test . -run 'TestHMR|TestCLIHMR|TestCLIDevHMR|TestCLIReleaseBuild|TestDevTools|TestReload|TestDevState|TestPhase4|TestPhase5P0' -count=1 -timeout 300s` — passed.
- `CGO_ENABLED=1 go test -race . -run 'TestPhase5P0|TestHMRM2StoreProviderRoutingReload|TestDevTools' -count=1 -timeout 300s` — passed.
- `go vet ./...`, `gofmt -l devtools.go store.go phase5_p0_ts_store_test.go` — clean.

## Remaining notes / risks

- `DevToolsSnapshot` now returns an error when the script is already fatally failed (partial `snap` with Stats/History still returned for diagnostics). Callers that previously relied on a silent snapshot on a failed Session must handle the error.
- Reconcile rollback protects newly created nodes and Show/For branches/effects; entries reused earlier in the same failed sibling round can still have in-place prop/binding mutations applied before the exception, as JS-side entries are mutated during reuse rather than cloned.
- `sessionStoreBinding` locking is covered by `-race` on the Reload/store tests; no dedicated concurrent stress test was added outside the allowed files.
