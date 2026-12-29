# examples/counter

Phase 1 MVP example: Go host + TSX native UI.

- `src/ui.tsx` — TSX source (counter, `Show` conditional branch, `Input` value/event)
- `main.go` — quickstart host (`//go:embed src/*.tsx` + `quickstart.RunSource` + `Instance.Content()`)
- `counter_test.go` — headless `ui.NewTester` test building with the Go CLI `cmd/mygotsx`

## Build & run

From the repository root, the embedded TSX source is compiled at startup, so
no prior build or Node/npm install is needed to launch the window (the repo
uses a Go-only toolchain; `@mygo-tsx/core` is a virtual module specifier, not
an npm package):

```sh
CGO_ENABLED=0 go run ./examples/counter
# or precompile a binary:
CGO_ENABLED=0 go build -o bin/counter ./examples/counter
./bin/counter                # opens the MyGo native window
```

Set `MYGO_TSX_UI=/path/to/ui.js` to load another compiled artifact instead of
the embedded source (the example helper checks it first). The Go CLI build
command generates `examples/counter/dist/ui.js` for precompiled/release use:

```sh
go run ./cmd/mygotsx build examples/counter/src/ui.tsx --outfile examples/counter/dist/ui.js
```

Incremental HMR development workflow (Phase 5 opt-in; keep `--hmr` artifacts
for development, ship default/`--release` builds):

```sh
go run ./cmd/mygotsx dev examples/counter/src/ui.tsx --hmr \
  --outfile examples/counter/dist/ui.js --manifest examples/counter/dist/manifest.json
MYGO_TSX_UI=$PWD/examples/counter/dist/ui.js CGO_ENABLED=0 go run ./examples/counter   # point a Dev Bridge watcher host at dist/manifest.json
go run ./cmd/mygotsx build examples/counter/src/ui.tsx --outfile examples/counter/dist/ui.js --release
```

`dev --hmr` writes a schema v1 HMR manifest with incremental update payloads,
embedded HMR manifest and source-map notifications; hosts consuming it through
`devbridge.Host.Apply` prefer `Instance.HotUpdate` and fall back to
`Instance.Reload` on failure/unsupported artifacts. See
[`docs/hot-reload.md`](../../docs/hot-reload.md).

Headless verification (no display needed; no npm install needed):

```sh
CGO_ENABLED=0 go test ./examples/counter -count=1 -v
```

The test re-runs the Go CLI (`cmd/mygotsx`) build into a temp file, loads it through
`mygotsx`, and drives click / `Show` toggle / input typing / `Close` via
`ui.NewTester`.

## Notes

- `dist/` is a build artifact and is gitignored; regenerate it with
  `go run ./cmd/mygotsx build examples/counter/src/ui.tsx --outfile examples/counter/dist/ui.js`.
- The compiled `ui.js` imports only the virtual `__mygo_bridge` module; no
  `node_modules` or Node runtime is needed at build or run time.
- `main.go` uses the high-level [`quickstart`](../../docs/getting-started.md) entry;
  the embedded TSX is compiled in-process by `mygotsx/compiler` at startup.
