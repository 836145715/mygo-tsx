# examples/dev-state

Optional coarse-grained development state snapshot/injection example for
`Instance.Reload` (not fine-grained module HMR).

- `src/ui.tsx` declares explicit JS state with `defineDevState({ snapshot, restore })`
  (count + note).
- `main.go` enables `Instance.EnableDevState` with explicit host state hooks
  (`ExportHost` / `ImportHost`) and adds menu actions to Reload with or without
  restoring declared state.
- `devstate_test.go` runs a headless `ui.NewTester` test with the real CLI
  build: state is kept across Reload with `EnableDevState` and reset after
  `DisableDevState`.

## Build & run

```sh
node packages/cli/bin/mygo-tsx.mjs build examples/dev-state/src/ui.tsx --outfile examples/dev-state/dist/ui.js
go run ./examples/dev-state
```

Headless verification:

```sh
CGO_ENABLED=0 go test ./examples/dev-state -count=1 -v
```

## Boundary

This contract preserves only values you explicitly export/restore. Module
variables, undeclared signals, native focus/scroll/IME state, and bindings are
not preserved; production persistence still belongs to host storage. For
fine-grained HMR see Phase 5 in `docs/03-roadmap.md`.
