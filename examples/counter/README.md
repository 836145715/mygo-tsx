# examples/counter

Phase 1 MVP example: Go host + TSX native UI.

- `src/ui.tsx` — TSX source (counter, `Show` conditional branch, `Input` value/event)
- `main.go` — Go host using `mygotsx.NewEngine` + `Engine.Load` + `Instance.Content()`
- `counter_test.go` — headless `ui.NewTester` test building with `@mygo-tsx/cli`

## Build & run

From the repository root:

```sh
npm install
npm run build:example        # @mygo-tsx/cli -> examples/counter/dist/ui.js
CGO_ENABLED=0 go build -o bin/counter ./examples/counter
./bin/counter                # opens the MyGo native window
```

Or run directly after building `dist/ui.js`:

```sh
go run ./examples/counter
```

Set `MYGO_TSX_UI=/path/to/ui.js` to load another compiled artifact (or use
`dist/ui.js` inside `examples/counter` as the working directory).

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
