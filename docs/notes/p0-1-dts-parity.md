# P0-1 — `.d.ts` 声明补齐与导出面 parity 检查

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 基线：`main` `da96d74`（未改动原有本地 `package.json` 的 `packageManager` 行）
- 范围：仅修改手写 `.d.ts`、`scripts/` 漂移检查与测试、`docs/notes/` 记录；**不修改运行时导出或行为**，未引入新依赖，未运行/等待 CI。

## 1. 手工声明修复清单

### `packages/mygoui-tsx/index.d.ts`（补齐 13 个 barrel 可达导出）

按源码实际签名补齐：

| 类别 | 导出 | 源码位置 |
| --- | --- | --- |
| 类型 | `SpacingTokens`、`IconSizeTokens`、`FocusRingTokens`、`Tones`、`ControlTokens`、`ShadowTokens`、`TypographyTokens` | `src/theme/tokens.ts` |
| 类型 | `RGBA` | `src/theme/color.ts`（经 `theme/index.ts`） |
| 类型 re-export | `ShadowSpec` | `src/exports.ts` 自 `@mygo-tsx/core` 显式 re-export |
| 值 | `parseColor`、`formatColor` | `src/theme/color.ts`（经 `theme/index.ts`） |
| 值 | `meterFraction(value: number, min: number, max: number): number` | `src/headless/display/meter.tsx`（经 `display/index.ts`） |
| 值 | `resolveMenuItemStyle(style: MenuItemStyle \| undefined, item: MenuItemDef): StyleSpec \| (() => StyleSpec) \| undefined` | `src/headless/overlays/context-menu.tsx`（经 `overlays/index.ts`） |

同时让现有声明与源码语义对齐：

- `Tokens` 的 `control`/`tones`/`shadows`/`spacing`/`icons`/`focusRing`/`typography` 改为引用上述具名 Token 接口（与 `tokens.ts` 的 `Tokens` 一致）；`Spacing`/`IconSizes`/`FocusRing` 常量类型改为对应接口。
- 反向（`.d.ts` 有而源码 barrel 不可达）修正：
  - `export type ValueModel<T>` 改为非导出的内部 `type ValueControlModel<T>`（供 `HeadlessFieldProps.control` 使用），与源码 `src/headless/hooks.ts` 的内部模型命名/形状对齐；该 hooks 模块不在 barrel 导出面内。
  - 删除本地 `export interface MenuItemDef`，改为 `import type { MenuItemDef } from "@mygo-tsx/core"`；源码只从 core 导入该类型，并未由 `mygoui-tsx` barrel 导出。

### `packages/core/index.d.ts`（补齐 2 个开发态 hook 导出）

- `export function __mygo_export_dev_state(): any;`
- `export function __mygo_restore_dev_state(state: any): void;`

与 `packages/core/src/index.ts` 的实际导出签名一致，供运行时/CLI 产物与开发态快照钩子使用。

## 2. 导出面 parity 检查实现

新增 `scripts/lib/export-parity.mjs`（仅用 Node 标准库）：

- 轻量 TS/TSX/JS 导出扫描：屏蔽注释与字符串内容，解析顶层声明导出（`function`/`const`/`class`/`interface`/`type`/`enum`/`namespace` 等）、`export * from`、`export { a as b } from`、`export type { ... }`；递归解析相对路径 re-export，按模式优先解析 `.ts/.tsx`（源码）或 `.d.ts`（声明），并映射 `@mygo-tsx/core` 外部说明符。
- 记录每个导出名的类别（`value` / `type` / `both`），比较源码 barrel 与 `.d.ts`：
  - 源码导出在 `.d.ts` 缺失 → 报 `missing in <declaration>: name (kind)`；
  - `.d.ts` 声明了源码不存在的导出 → 报 `extra in <declaration> ...`；
  - 同名但 value/type 类别不兼容 → 报 `export kind mismatch`。
- 例外规则：只允许通过每个包显式的 `allowedDeclarationOnly` 白名单放行 **type-only** 声明额外导出；值导出永不可被白名单放行。
  - `@mygo-tsx/core`：78 个仅在 `index.d.ts` 存在的 prop/style/descriptor 类型（例如 `BoxProps`、`StyleSpec`、`EventPayload`、`HostValue` 等）。原因：core 运行时组件实现使用无类型 `any` props，这些声明是 TypeScript 侧的公开 props/样式契约。

接入 `scripts/check-drift.mjs` 的 runner，新增 `export-parity` 步骤；当前覆盖：

| 目标 | source | `.d.ts` | 说明 |
| --- | --- | --- | --- |
| `@mygo-tsx/core` | `packages/core/src/index.ts` | `packages/core/index.d.ts` | 69/147，78 个声明专用类型在白名单 |
| `@mygo-tsx/core/jsx-runtime` | `packages/core/src/jsx-runtime.ts` | `packages/core/jsx-runtime.d.ts` | 4/5，仅白名单 `JSX` 环境命名空间（无运行时值） |
| `@mygo-tsx/core bridge` | `runtime/bridge.js` | `packages/core/src/bridge.d.ts` | 12/12 虚拟模块函数契约 |
| `mygoui-tsx` | `packages/mygoui-tsx/src/index.ts` | `packages/mygoui-tsx/index.d.ts` | 258/258，无白名单 |

## 3. 测试与验证结果

- `scripts/check-drift.test.mjs` 增加 4 个用例：导出扫描（`export *`/别名/`type` re-export/类别）、缺失/多余/类别不匹配与白名单边界、干净包通过+漂移包清晰报错、仓库当前配置零问题。
- 本地验证（均通过，未运行 CI）：

| 命令 | 结果 |
| --- | --- |
| `npm run test:drift` | 9/9 通过 |
| `npm run check:drift` | 6/6 steps 通过（含 `export-parity`） |
| `npm run typecheck:examples` | 通过 |
| `npm run typecheck:typed-bindings` | 通过 |
| `npm run verify`（fast） | 10/10 步骤通过 |

## 4. 遗留

- `Bridge` 函数表仍有三处手工实现（Go、`runtime/bridge.js`、`bridge.d.ts`）；本次已把 JS 导出与 `.d.ts` 声明纳入 parity，Go 侧桥接一致性仍依赖现有 Go 集成/单测。
- core 声明专用 props/样式类型继续保留在单个 `index.d.ts` 中；后续拆分声明文件时需保持同一 parity 检查通过。
