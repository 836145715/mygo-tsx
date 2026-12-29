# examples/counter

Phase 1 MVP example: Go host + TSX native UI.

- `src/ui.tsx` — TSX source (counter, `Show` conditional branch, `Input` value/event)
- `main.go` — quickstart host (`//go:embed src/*.tsx` + `quickstart.RunSource` + `Instance.Content()`)
- `counter_test.go` — headless `ui.NewTester` test building with `@mygo-tsx/cli`

## Build & run

From the repository root, the embedded TSX source is compiled at startup, so
no prior build or Node install is needed to launch the window:

```sh
CGO_ENABLED=0 go run ./examples/counter
# or precompile a binary:
CGO_ENABLED=0 go build -o bin/counter ./examples/counter
./bin/counter                # opens the MyGo native window
```

Set `MYGO_TSX_UI=/path/to/ui.js` to load another compiled artifact instead of
the embedded source (the example helper checks it first). `npm run build:example`
still generates `examples/counter/dist/ui.js` for precompiled/release use.

Incremental HMR development workflow (Phase 5 opt-in; keep `--hmr` artifacts
for development, ship default/`--release` builds):

```sh
node packages/cli/bin/mygo-tsx.mjs dev src/ui.tsx --hmr --outfile dist/ui.js --manifest dist/manifest.json
MYGO_TSX_UI=$PWD/dist/ui.js CGO_ENABLED=0 go run ./examples/counter   # point a Dev Bridge watcher host at dist/manifest.json
node packages/cli/bin/mygo-tsx.mjs build src/ui.tsx --outfile dist/ui.js --release
```

`dev --hmr` writes a schema v1 HMR manifest with incremental update payloads,
embedded HMR manifest and source-map notifications; hosts consuming it through
`devbridge.Host.Apply` prefer `Instance.HotUpdate` and fall back to
`Instance.Reload` on failure/unsupported artifacts. See
[`docs/hot-reload.md`](../../docs/hot-reload.md).

Headless verification (no display needed):

```sh
npm install
CGO_ENABLED=0 go test ./examples/counter -count=1 -v
```

The test re-runs `@mygo-tsx/cli build` into a temp file, loads it through
`mygotsx`, and drives click / `Show` toggle / input typing / `Close` via
`ui.NewTester`.

## Notes

- `dist/` is a build artifact and is gitignored; `npm run build:example`
  regenerates it from `src/ui.tsx`.
- The compiled `ui.js` imports only the virtual `__mygo_bridge` module; no
  `node_modules` is needed at runtime.
- `main.go` uses the high-level [`quickstart`](../../docs/quickstart.md) entry;
  the embedded TSX is compiled in-process by `mygotsx/compiler` at startup.
