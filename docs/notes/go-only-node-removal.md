# Go-only migration workstream 2: Node CLI removal

## Summary

- Deleted `packages/cli/**` (Node CLI sources, bin `.mjs`, and package metadata).
  Root `package.json`/`package-lock.json` and `packages/core` / `packages/mygoui-tsx`
  are untouched; npm metadata/script cleanup belongs to the parallel npm worker.
- `cmd/mygotsx` is now the only CLI and the reference implementation. Comments
  describing Node/`packages/cli` as the reference were rewritten as standalone Go
  CLI contracts.
- Replaced `cmd/mygotsx/parity_test.go` (which invoked Node and `packages/cli`)
  with `cmd/mygotsx/cli_behavior_test.go`: Go CLI build-mode matrix (default,
  release, module-id, HMR, HMR+module-id), CLI-level error cases, initial
  dev/HMR compile-failure recovery, and dev `--hmr` incremental update output
  compared against direct `compiler` expectations. Existing integration tests
  remain unchanged and passing.
- Added `internal/testcli`, a shared Go test helper that builds `./cmd/mygotsx`
  once with `CGO_ENABLED=0` into a content-addressed temp cache (with Windows
  `.exe` handling), runs builds, and provides a Go callback-helper process for
  `--on-build`/`--on-reload` env assertions.
- Migrated every Go test/helper that invoked `node` or `packages/cli/bin/mygo-tsx.mjs`:
  root `cli_dev_test.go`, `phase4_devbridge_test.go`, `phase5_hmr_test.go`,
  `phase5_hmr_m2_test.go`, `phase5_hmr_m3_test.go`, `phase5_hmr_m4_test.go`,
  plus examples `counter`, `custom-widget`, `dev-state`, `launcher` (including
  metrics), `typed-bindings`, `smoke-window` (smoke + HMR smoke), `visuals`,
  `workbench`, and `mygoui-tsx-gallery` helpers. Tests no longer check for or
  skip on Node/esbuild availability.
- Updated example Go docs/strings to point at Go CLI commands instead of npm
  scripts: `examples/internal/demo` `FindUI`, launcher/smoke-window/gallery
  comments and `FindUI` calls, launcher catalog build item, typed-bindings
  binding generation command, and counter optional-dist skip message.

## Validation

- `CGO_ENABLED=0 go test ./cmd/mygotsx -count=1` — pass
- `CGO_ENABLED=0 go test . -run 'TestCLI|TestDevBridge|TestHMR|TestPhase4|TestPhase5' -count=1 -timeout 480s` — pass
- `CGO_ENABLED=0 go test ./examples/counter ./examples/custom-widget ./examples/dev-state ./examples/launcher ./examples/typed-bindings ./examples/smoke-window ./examples/mygoui-tsx-gallery ./examples/workbench ./examples/visuals -count=1 -timeout 480s` — pass
- `go build ./examples/...` — pass
- `go vet ./cmd/mygotsx ./examples/... ./internal/...` — pass
- `gofmt -l .` — clean

## Remaining Node references outside this workstream's ownership

- Root `package.json` / `package-lock.json` and `scripts/**` still reference the
  deleted Node CLI/npm workflows (handled by the npm metadata worker).
- `docs/**` (including `docs/notes/CURRENT.md`) still describes `packages/cli`;
  only this note was added.
- Non-owned Go comments/messages still mention npm/`@mygo-tsx/cli`:
  - `runtime/compiler.go` (`npm run build:core` regeneration comment)
  - `devbridge/event.go` (`@mygo-tsx/cli` comment)
  - `bindinggen/bindinggen_test.go` (stale-file message suggests
    `npm run generate:typed-bindings`; should point at
    `go run ./cmd/mygotsx-bindings ...`)
