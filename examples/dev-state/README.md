# examples/dev-state

Optional coarse-grained development state snapshot/injection example for
`Instance.Reload` (not fine-grained module HMR).

- `src/ui.tsx` declares explicit JS state with `defineDevState({ snapshot, restore })`
  (count + note).
- `main.go` + `devmenu.go` — quickstart host (`//go:embed src/*.tsx` + `quickstart.RunSource`): `OnReady` enables `Instance.EnableDevState` with explicit host state hooks (`ExportHost` / `ImportHost`) and adds menu actions to Reload with or without restoring declared state; the menu reloads embedded source via `quickstart.ReloadSource` (or `MYGO_TSX_UI` when set).
- `devstate_test.go` runs a headless `ui.NewTester` test with the real Go CLI
  (`cmd/mygotsx`) build: state is kept across Reload with `EnableDevState` and
  reset after `DisableDevState`.

## Build & run

```sh
go run ./examples/dev-state
```

The embedded TSX source is compiled at startup; `MYGO_TSX_UI` can override it
with a Go CLI-built artifact (`go run ./cmd/mygotsx build examples/dev-state/src/ui.tsx --outfile examples/dev-state/dist/ui.js`).

Headless verification:

```sh
CGO_ENABLED=0 go test ./examples/dev-state -count=1 -v
```

## Boundary

This contract preserves only values you explicitly export/restore. Module
variables, undeclared signals, native focus/scroll/IME state, and bindings are
not preserved; production persistence still belongs to host storage. For
`defineDevState` 是 Phase 4 的显式粗粒度 Reload 快照/注入入口，不是模块级 HMR；Phase 5 M2 另提供 `createStore`/`Instance.Store()`（默认跨 HMR/Reload 保留、Close 清空）与 opt-in HMR 状态边界，详见 [hot-reload.md](../../docs/hot-reload.md)、[state-and-persistence.md](../../docs/state-and-persistence.md) 与 Phase 5 路线图 `docs/03-roadmap.md`。
