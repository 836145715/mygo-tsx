# Phase 5 P0 — Go runtime/compiler fixes

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

Branch: `p0-runtime` (worktree from `origin/main` at `83698b4`; main untouched).

## Scope

1. **Compiler state-cell injection boundary** (`compiler/hmr_state.go`)
   - Replaced the free-form top-level `signal(...)` scan with a top-level statement parser that only instruments strict `(const|let|var) x = signal(...)` declarations (including `export const/let/var` and simple type annotations/generic calls).
   - Calls inside loops, conditionals, object methods, default parameters, helper/arrow functions, arrays and arbitrary expressions are no longer wrapped, so `signal(i)` in a loop no longer aliases one state cell created on the first iteration.
   - Site IDs are assigned only to actually instrumented declarations.
   - Tests: `compiler/hmr_state_boundary_test.go` (`TestTransformFSHMRStateCellStrictTopLevelBoundary`) and root runtime check `TestPhase5P0StateCellLoopSignalsNotAliased` (`signal(i)` in a loop renders distinct values).

2. **Reconciler atomicity** (`reconciler/batch.go`, `validate.go`, `handles.go`, `hotupdate.go`, `session.go`)
   - `hostBatchCommit` now snapshots handle tables/pending ops and restores them when any op in the batch fails validation; partial handle-table mutations and pending ops from earlier valid ops in the same batch are discarded.
   - `OpRegisterStyles` validates all style entries (ID 0, duplicates, session limit, value depth) before writing any `styleIDs`; deterministic ID sorting for stable error selection.
   - Hot-update execution now snapshots Go-side handle tables/pending ops and stages batch posts (`hotStaging`/`hotStaged`): staged UI batches are posted only on successful commit; script failure restores Go handle tables/pending ops, drops staged batches and never posts failed-transaction ops to the UI.
   - Tests: `reconciler/phase5_p0_test.go` (`TestHostBatchCommitAtomicValidation`, `TestApplyHotUpdateFailureClearsGoSideBuffers`).

3. **HotUpdate fatal error state** (`reconciler/hotupdate.go`, `reconciler/sourcemap.go`)
   - When `RunClassicScript` fails with a fatal runtime state (`Script.Failed() != nil`, covering timeout, OOM/memory limit and execution-context cancellation), `ApplyHotUpdate` now calls `s.reportError(err)` after rolling back buffers/maps, so `Session.Err()`/`Instance.Err()`, `Diagnostics()` (`state:error`, code, error) and the native error card reflect the fatal state instead of a zombie active instance.
   - Recoverable script failures (module evaluation throw, render failure, compile errors) keep the old behavior: no sticky instance error and old UI stays live; returned error stack still maps via the staged transaction map.
   - Tests: `phase5_p0_runtime_test.go` (`TestPhase5P0HotUpdateFatalErrorsReportInstanceState` subtests timeout / memory_limit / execution_ctx_cancel).

4. **Source map lifecycle** (`sourcemap/sourcemap.go`, `reconciler/sourcemap.go`, `reconciler/hotupdate.go`)
   - Removed the recent-8-scripts FIFO (`order`/`max`) that evicted unchanged modules' maps after the 8th update.
   - Registry now ties each module map to the live script containing its factory (`owners map[moduleID]script`); replacing a module map removes its superseded map from the old script and empty scripts are deleted. Unchanged modules keep their maps in older live scripts indefinitely; removed/inactive modules are pruned on commit.
   - Hot updates use a staged `sourcemap.Transaction`: bridge registrations stay isolated until success (`Commit(active, removed)`), failures `Rollback()` without changing committed maps. Error decoration consults the active transaction's staged maps first (falling back to committed maps) so failed factory stacks still map to TSX, while staged maps are never published on failure.
   - Tests: `sourcemap/sourcemap_lifecycle_test.go` (`TestRegistryKeepsLiveModuleMapsBeyondEightScripts`, `TestRegistryTransactionAtomicReplace`) and root integration `TestPhase5P0SourceMapLifecycleAcrossUpdatesAndFailures` (unchanged `ui.tsx` callback still maps after 10 updates + failed update).

## Verification (local, no CI)

- `go test ./compiler ./reconciler ./sourcemap ./runtime ./protocol -count=1` — passed.
- `go test . -run 'TestHMR|TestPhase5|TestStore' -count=1 -v -timeout 240s` — passed (M2/M3/M4 HMR, source map, CLI-independent paths, new P0 tests).
- `go test . -skip 'TestCLI' -count=1 -timeout 180s` — passed.
- `gofmt -l .` — no output; `go vet ./...` — clean.
- Full `go test .` CLI tests (`TestCLI*`) could not run in this fresh worktree because `packages/cli` dependencies (`node_modules/esbuild`) are not installed (`ERR_MODULE_NOT_FOUND: esbuild`); they are unrelated to these Go changes and expect `npm install` in the worktree.

## Remaining risks / follow-ups outside ownership

- **CLI parity**: `packages/cli/src/hmr-state.mjs` still mirrors the old broad state-cell scanner. It should be updated to the same strict top-level declaration boundary (outside this worker's ownership; a parallel owner should mirror `compiler/hmr_state.go`) so CLI `build --hmr` / `dev --hmr` does not alias loop/conditional signals.
- **Adapter `RegisterStyles`**: `adapter/mygo/adapter.go` `registerStylesOp` still loops and writes `rawStyles[id]` while checking duplicates, so a later duplicate error can leave earlier entries from the same op registered in the adapter (outside this worker's ownership). The reconciler style-handle table is now atomic; adapter-side preflight should be fixed by the adapter owner.
- Fatal HMR timeouts/OOM and ctx cancellation leave the Session failed (recovery requires `Reload`), by design; after the fix the error state/card/diagnostics are consistently visible.
- Source-map registry memory now scales with live module scripts rather than a fixed 8-script window; scripts are removed as soon as their last owned module moves/is removed, so bounded by live modules in practice.
