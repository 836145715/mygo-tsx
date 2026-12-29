# Go-only verification runner, drift checks, tsgo type gate, and CI

Workstream 3 of the Go-only migration: replace the Node verification
infrastructure with Go tooling and remove `scripts/**`.

## What changed

- Added `cmd/verify` (Go runner replacing `scripts/verify.mjs` and
  `scripts/lib/verify-*.mjs`) with modes `fast` (default) / `full` and options
  `--skip=`, `--only=`, `--fail-fast`, `--verbose`, `--list`, `--help`.
  - Type gates use the pinned Go TypeScript compiler:
    `go tool tsgo -p tsconfig.json` and
    `go tool tsgo -p tsconfig.typed-bindings.json` (strict, `skipLibCheck=false`).
  - `core-tests` / `mygoui-tests` run `go test ./packages/core/test -count=1`
    and `go test ./packages/mygoui-tsx/test -count=1` (Go + moejs runners from
    the parallel migration branch).
  - `drift-tests` runs `go test ./internal/drift/... -count=1`;
    `full` runs `go run ./cmd/check-drift` and shows its output.
  - `bindings-check` keeps the existing
    `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check`.
  - `go-vet` (`go vet ./...`), `gofmt` (`gofmt -l .` must be empty),
    `go-build-examples` (`CGO_ENABLED=0 go build ./examples/...`) and
    `go-core-tests` follow the previous fast list.
  - `full` adds `drift`, a cheap `go run ./cmd/mygotsx --version` smoke,
    `go test ./... -count=1 -timeout 300s`, Gallery headless, and `-race` with
    `CGO_ENABLED=1`. The Node/npm `build:examples` step is intentionally gone;
    Go CLI/examples tests cover TSX builds.
- Added `cmd/check-drift` and reusable `internal/drift` replacing
  `scripts/check-drift.mjs` and `scripts/lib/*.mjs` checks, adapted to the
  Node-free layout:
  - `core-virtual`: delegates to `go run ./cmd/build-core -check`.
  - `typed-bindings`: delegates to `cmd/mygotsx-bindings --check`.
  - `versions`: checks the remaining Go/protocol/TS surfaces:
    `protocol/protocol.go` (`EngineVersion` / `ProtocolVersion`),
    `packages/core/src/meta.ts` (`__mygo_tsx_meta__`),
    `cmd/mygotsx/workspace.go` (`minEngineVer` / `protocolVersion`),
    `cmd/mygotsx/run.go` (`--version` output) and the `__MYGO_TSX_META__`
    usage header in `cmd/mygotsx/args.go`. npm manifests and `packages/cli`
    checks were dropped.
  - `gallery-catalog`: Go-side parser for `catalog.ts` (no JS evaluation):
    counts sections/groups/pages, verifies `TOTAL_*` reduce exports and
    section array bindings, cross-checks implemented headless/UIArc pages
    against `pages/controls/*.tsx` and `UIARC_MODULE_MAP`, and checks the
    counts in `docs/notes/CURRENT.md`, `examples/mygoui-tsx-gallery/README.md`
    and `packages/mygoui-tsx/README.md`.
  - `export-parity`: ported TypeScript/JavaScript export scanner + `.d.ts`
    comparator with the same core/jsx-runtime/bridge/mygoui-tsx config.
  - `markdown-links`: ported code-masking link scanner, case-exact path check
    and relative link resolver for `README.md` + `docs/**/*.md`.
  - Each check prints `PASS`/`FAIL` + summary (and issue details on failure);
    `cmd/check-drift` exits non-zero on any failure. Self-tests ported from
    `scripts/check-drift.test.mjs` live in `internal/drift/*_test.go`.
- Removed the entire `scripts/` directory (`verify.mjs`, `check-drift.mjs`,
  `check-drift.test.mjs`, `build-core.mjs`, `test-core.mjs`,
  `test-mygoui.mjs`, `lib/*.mjs`).
- Rewrote `.github/workflows/ci.yml` Go-only: no setup-node/npm; matrix
  `[windows-latest, macos-latest, ubuntu-latest]`, `CGO_ENABLED=0`, setup-go
  from `go.mod`, pinned tsgo smoke (`go tool tsgo --version`), core virtual
  check (`go run ./cmd/build-core -check`), drift (`go run ./cmd/check-drift`),
  both tsgo typechecks, gofmt, `go vet ./...`, `go build ./examples/...`, and
  `go test ./... -count=1 -timeout 300s`. `workflow_dispatch` remains the only
  trigger; CI was not run.
- `go.mod` / `go.sum`: only the tsgo tool addition via
  `go get -tool github.com/microsoft/typescript-go/cmd/tsgo@v0.0.0-20260820064610-89d5d5b2849a`
  (pinned pseudo-version; `go tool tsgo --version` reports `Version 7.1.0-dev`
  and works with `CGO_ENABLED=0`), plus its transitive module checksums.

## Validation performed

On branch `836145715/go-verify` (based on `origin/main` `868dda8`):

- `go build ./cmd/verify ./cmd/check-drift` — pass.
- `go test ./cmd/verify ./internal/drift -count=1` — pass (unit tests include
  the ported drift self-tests and repository export parity).
- `go run ./cmd/verify --list`, `--list full`, `--help` — pass; full list has no
  npm/Node commands.
- `CGO_ENABLED=0 go tool tsgo --version` -> `Version 7.1.0-dev`;
  `go tool tsgo -p tsconfig.json` and
  `go tool tsgo -p tsconfig.typed-bindings.json` — exit 0.
- `gofmt -l .` — empty; `go vet ./...` — pass.
- `go run ./cmd/verify fast --skip=core-tests,mygoui-tests` — 7 passed, 1
  failed: `typecheck`, `typed-bindings-typecheck`, `drift-tests`,
  `bindings-check`, `go-vet`, `gofmt`, `go-build-examples` pass; `go-core-tests`
  fails only in root-package tests that still invoke the Node CLI
  (`packages/cli/src/build.mjs` / missing `esbuild`) — the parallel migration
  branch removes those Node CLI references. All other Go core packages pass.
- `go run ./cmd/check-drift` — locally 5/6 pass (`typed-bindings`, `versions`,
  `gallery-catalog`, `export-parity`, `markdown-links`); `core-virtual` fails
  only because `cmd/build-core` is delivered by the parallel `go-build-core`
  branch and is not in this branch yet.

## Merge-order assumptions

This branch is written against the post-merge Go-only layout:

1. `cmd/build-core` (with `-check`) from the build-core branch.
2. Go test runners at `packages/core/test` and `packages/mygoui-tsx/test` from
   the JS-suite branch.
3. Removal of `packages/cli`, npm metadata, and Node CLI references in root Go
   tests; docs Go-only updates (other branches).
4. Then integrate this branch (`cmd/verify`, `cmd/check-drift`, `internal/drift`,
   Go-only CI, tsgo tool pin, `scripts/` removal).

Full `go run ./cmd/verify fast/full` and `go run ./cmd/check-drift` are expected
to pass only after those branches merge (in particular the `core-tests`,
`mygoui-tests`, `core-virtual`, and root Go test steps). No GitHub Actions CI
was triggered or awaited.
