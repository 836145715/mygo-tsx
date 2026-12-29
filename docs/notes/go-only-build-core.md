# Go-only core bundling + moejs unit tests (workstream 1)

## Scope

Removes Node from `@mygo-tsx/core` runtime bundle generation and from
`packages/core` / `packages/mygoui-tsx` unit-test execution. Existing
`.test.mjs` test files were not changed; they remain the test definitions.

## Added

- `cmd/build-core`: pure-Go esbuild command that bundles
  `packages/core/src/index.ts` and `packages/core/src/jsx-runtime.ts` as ESM
  (`platform: neutral`, `target: es2022`, `__mygo_bridge` external) and writes
  `runtime/core_virtual.js` and `runtime/jsx_runtime_virtual.js`.
  - `-check` regenerates in memory, compares bytes with the committed files,
    prints a compact diff summary per stale file and exits non-zero.
- `internal/corebuild`: shared build/check/bundle/run helpers.
  - `BuildCore` / `WriteRuntimeFiles` / `CheckCore` / `DiffSummary`.
  - `BundleTest` bundles a test entry as an IIFE/classic script with plugins
    mapping `__mygo_bridge` to `packages/core/test/bridge-stub.mjs`,
    `node:assert/strict` to `packages/core/test/assert-shim.mjs`, and (for
    mygoui-tsx) `@mygo-tsx/core` to `packages/core/src/index.ts`.
  - `RunScript` executes the bundle in a fresh pure-Go moejs runtime and
    installs Go-backed `console.log/warn/error/info` shims.
- `packages/core/test/assert-shim.mjs`: minimal strict assert shim covering
  `ok`, `equal`, `strictEqual`, `deepEqual`, `match`, `doesNotThrow`, with
  explicit expected/actual failure messages.
- Real Go test packages:
  - `packages/core/test` (`doc.go`, `core_test.go`) runs `core.test.mjs`
    (including imported `hmr*.test.mjs` and `p0-regressions.test.mjs`).
  - `packages/mygoui-tsx/test` (`doc.go`, `mygoui_test.go`) runs
    `theme.test.mjs` and `components.test.mjs`.
- `internal/corebuild` unit tests for build parity, stale detection/diff
  summary, and moejs failure stack reporting.
- Updated the regeneration comment in `runtime/compiler.go`.

## Verification

```sh
go run ./cmd/build-core
go run ./cmd/build-core -check
CGO_ENABLED=0 go test ./packages/core/test ./packages/mygoui-tsx/test -count=1
go test ./internal/corebuild -count=1
go vet ./cmd/build-core ./internal/corebuild ./packages/core/test ./packages/mygoui-tsx/test
gofmt -l cmd/build-core internal/corebuild packages/core/test packages/mygoui-tsx/test
```

`go run ./cmd/build-core -check` produced byte-identical output to the
committed `runtime/*_virtual.js` files. Both Go test packages pass with
`CGO_ENABLED=0`, and the suite logs (`core tests passed`,
`mygoui-tsx theme tests passed`, `mygoui-tsx component tests passed`) are
forwarded through the Go logger when tests run with `-v`.

## Remaining risks / follow-ups

- `scripts/build-core.mjs`, `scripts/test-core.mjs` and
  `scripts/test-mygoui.mjs` are intentionally untouched (owned by another
  workstream); `package.json` still invokes them until scripts are replaced.
- `cmd/build-core` writes the committed runtime virtual modules only; it does
  not regenerate `packages/core/dist` (that directory remains a local build
  artifact produced by other packaging flows).
- Assertion failures report bundled-script line positions (esbuild IIFE output),
  not original `.mjs` source lines; failure messages themselves include
  expected/actual values and the test's message.
