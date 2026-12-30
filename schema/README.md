# schema — 单一来源索引

`schema/` 只放生成器的输入（单一来源）。所有生成物**禁止手改**：必须先改 schema/源，再运行对应生成器并提交同步结果。完整流程、硬规则、recipes 与命令见 [docs/development.md §4](../docs/development.md)；组件清单字段说明见 [components/README.md](./components/README.md)。

| 文件 | 拥有生成器 | 生成物（DO NOT EDIT） | 校验 |
| --- | --- | --- | --- |
| `schema/bridge.json` | `cmd/bridgegen`（`internal/bridgegen`） | `packages/core/src/bridge.d.ts`、`packages/core/test/bridge-stub.generated.mjs`、`reconciler/bridge_contract.generated.go`、`reconciler/bridge_contract.generated_test.go` | `go run ./cmd/bridgegen -check`；`check-drift` 的 `bridge` |
| `schema/components/{headless,uiarc,blocks,screens,icons}.json` | `cmd/componentgen`（`internal/codegen/componentgen`） | `packages/mygoui-tsx/src/{uiarc,headless,blocks,screens}/index.ts`、`packages/mygoui-tsx/index.d.ts`、`examples/mygoui-tsx-gallery/src/catalog.ts`、`examples/mygoui-tsx-gallery/src/pages/{controls,uiarc,blocks,screens}/index.ts` | `go run ./cmd/componentgen -check`；`check-drift` 的 `componentgen`/`gallery-catalog` |
| `schema/native/styles.json` | `cmd/stylegen`（`internal/stylegen`） | `adapter/mygo/style_generated.go`、`adapter/mygo/style_generated_test.go`、`packages/core/src/style.generated.d.ts` | `go run ./cmd/stylegen -check`；`check-drift` 的 `stylegen` |
| `schema/native/props.json`、`events.json`、`aria.json` | `cmd/nativegen`（`internal/nativegen`） | `adapter/mygo/{props,events,aria}_generated.go`、`adapter/mygo/{props,events,aria}_generated_test.go`、`packages/core/src/{props,events,aria}.generated.d.ts` | `go run ./cmd/nativegen -check`；`check-drift` 的 `nativegen` |

不在 `schema/` 但同样由生成器维护的单一来源：

- 图标：`internal/iconcodegen/testdata/lucide-icons.json` + `LUCIDE-LICENSE` + `SourceVersion` → `cmd/iconcodegen` → `packages/mygoui-tsx/src/uiarc/icons.generated.ts` 与 `packages/mygoui-tsx/types.d.ts` 的 `UIArcIconName` union；校验 `go run ./cmd/iconcodegen -check` 与 `go test ./internal/iconcodegen -count=1`。
- Core 虚拟模块：`packages/core/src/**` → `cmd/build-core` → `runtime/*_virtual.js`；校验 `go run ./cmd/build-core -check`。
- Typed bindings：Go service 包（如 `examples/typed-bindings/bindings`）→ `cmd/mygotsx-bindings` → `examples/typed-bindings/src/host-bindings.d.ts`；校验 `--check`、`typed-bindings-typecheck`。

硬规则：不改生成物/不手工解决生成物冲突；改 schema/源后运行对应生成器（文档计数 token 用 `componentgen -update-docs`），保留生成物首行 `Code generated ... DO NOT EDIT.`，同提交 schema/源与重新生成的产物，并运行 `go run ./cmd/verify fast`（12 步，含 `drift`/`check-drift`）或至少对应生成器 `-check` + `go run ./cmd/check-drift`（11/11）。

```sh
go run ./cmd/bridgegen && go run ./cmd/componentgen && go run ./cmd/stylegen \
  && go run ./cmd/nativegen && go run ./cmd/iconcodegen && go run ./cmd/build-core
go run ./cmd/check-drift
```
