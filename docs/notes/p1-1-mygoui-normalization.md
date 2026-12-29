# P1-1 mygoui-tsx 规范化记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 范围：`packages/mygoui-tsx`（仅参考组件库内重构与测试，不涉及 core / runtime / CLI / scripts / examples）
- 依据：[`code-organization-audit.md`](./code-organization-audit.md) M-1 / M-2 / M-3 / P1-1
- 原则：纯重构，公开导出面、props、组件默认行为与视觉输出保持不变。

## 1. 变更摘要

### 1.1 共享 helpers 与分层归位（M-1）

- 新增 `src/shared/`：
  - `shared/reactive.ts`：`isSignalLike`、`readReactive`、`boolOf`、`strOf`、`isDisabled`、`toTextGetter`、`propText`、`labelProp`、`TextSource`。
  - `shared/render.ts`：`renderChildren`、`renderTriStateChildren`（依赖 `shared/types.ts` 的状态形状）。
  - `shared/style.ts`：`mergeStyle`、`normalizeSize`、`controlMotion`。
  - `shared/types.ts`：`HeadlessCheckState`、`HeadlessControlState`、`HeadlessTriStateControlState`。
- 删除两份逐字重复的 `mergeStyle` 与分散的 reactive helper 实现；所有内部引用改为指向 `shared/{reactive,render,style}`（`uiarc`、`components`、`headless` 各层只依赖共享纯工具，方向由外向内）。
- `src/utils.ts`、`src/headless/utils.ts`、`src/headless/types.ts` 保留为兼容 re-export（不再承载实现或主题依赖）。
- `tokensOf` 移除：逻辑内联到 `uiarc/styles.ts::uiarcTheme()`，直接读取 `currentAppearance()` + `themedTokens(app)`；Headless 层不再 import `appearance` / `theme`。
- `controlMotion` 归属 `shared/style.ts`，`headless/controls/button.tsx` 直接引用；`headless/utils.ts` 兼容 re-export 保留旧深导入。

### 1.2 Headless 共享 hooks（M-2）

- `headless/hooks.ts` 抽出内部 `createValueControl`，统一 `useBoolControl` 与 `useValueControl` 的受控/非受控读写、`tick`/`refresh` 重渲染触发；`ValueControlModel` 增加内部 `refresh()`。
- `useValueControl` 增加可选 `normalize`（读取值归一化）与 `onChangePolicy: "local" | "delegate"`（默认 `"local"` 保持既有输入/选择器行为；布尔控件与本次迁移的 5 个控件使用 `"delegate"` 保持原有“onChange 接管写回”语义）。
- 5 个 Headless 控件改用 `useValueControl`，不再各自复制 `signal/tick/read/write` 模板：
  - `headless/controls/checkbox-group.tsx`（受控/非受控字符串数组 + 归一化）
  - `headless/controls/radio-group.tsx`（字符串值归一化）
  - `headless/controls/slider.tsx`（数值归一化，非法值回退 `min`）
  - `headless/controls/toggle-group.tsx`（single/multiple 值归一化；未变化仍触发 `refresh()` 保持原有重渲染语义）
  - `headless/controls/tri-state-checkbox.tsx`（三态归一化）
- `disabled`/事件/可访问属性/`defaultValue`/`onChange`/Signal 写回语义保持不变。

### 1.3 UIArc 组件拆分（M-3）

- `uiarc/checkbox.tsx` 拆为：
  - `uiarc/checkbox.tsx`：`UIArcCheckbox` / `UIArcCheckboxProps`
  - `uiarc/checkbox-parts.tsx`：内部 `checkboxMark` / `checkboxLabel`（18px mark、check/minus glyph、label/description），不进入 barrel
  - `uiarc/tri-state-checkbox.tsx`：`UIArcTriStateCheckbox` / `UIArcTriStateCheckboxProps`
  - `uiarc/checkbox-group.tsx`：`UIArcCheckboxGroup` / `UIArcCheckboxGroupProps`
- `uiarc/toggle.tsx` 拆为：
  - `uiarc/toggle.tsx`：`UIArcToggle` / `UIArcToggleProps`
  - `uiarc/toggle-group.tsx`：`UIArcToggleGroup` / `UIArcToggleGroupProps`
- `uiarc/index.ts` 的 `export *` 与 `UIArc` 命名空间改为从新文件导出；所有组件名、props 类型、默认 props 与视觉样式保持一致。

### 1.4 测试

- `test/components.test.mjs` 新增回归覆盖：
  - 5 个 Headless 控件：受控 Signal 写回、非受控 `defaultValue`、`onChange` 接管语义（`delegate`）、`disabled` 信号/项、change 事件与渲染态更新；ToggleGroup single/`allowEmpty`/multiple、TriState `mixed`/`on`/`off`。
  - UIArc 拆分后的 `UIArcCheckbox`、`UIArcTriStateCheckbox`、`UIArcCheckboxGroup`、`UIArcToggle`、`UIArcToggleGroup`：标签/mark/默认值/受控信号/disabled/事件与 vertical 布局。
  - 回归用例在重构前提交并验证通过，重构后保持全部通过。

## 2. 公开导出面

- **无变化**：`mygoui-tsx` 源码 barrel 与 `packages/mygoui-tsx/index.d.ts` 仍为 **258/258** 导出对齐（`npm run check:drift` export-parity PASS）。
- 新增 `src/shared/*` 仅内部使用，未从 `exports.ts` / `uiarc/index.ts` 导出；`uiarc/checkbox-parts.tsx` 同样不进入 barrel。
- `packages/mygoui-tsx/index.d.ts` 无需修改（导出名/类型均未变化）。

## 3. 验证记录

环境：Windows / Node 23 / npm 10.9.2；只做本地验证，未运行/等待/触发 CI。

| 命令 | 结果 |
| --- | --- |
| `npm run typecheck:examples` | PASS |
| `npm run typecheck:typed-bindings` | PASS |
| `npm run test:mygoui` | PASS（theme + component tests） |
| `npm run test:core` | PASS |
| `npm run check:drift` | PASS 6/6（export-parity mygoui-tsx 258/258） |
| `npm run test:drift` | PASS 9/9 |
| `npm run build:examples` | PASS（9 个示例构建） |
| `npm run build:core` | PASS；`runtime/*_virtual.js` 无 diff |
| `npm run verify`（fast） | PASS 10/10（16.29s） |
| `npm run verify:full` | PASS 14/14（94.84s，含 go test ./...、Gallery 无头、`-race`） |

## 4. 提交

- `4c21066` `test(mygoui-tsx): cover headless control models and UIArc checkbox/toggle`
- `f1c26d0` `refactor(mygoui-tsx): consolidate shared reactive and style helpers`
- `4d3c529` `refactor(mygoui-tsx): reuse shared value control hook in headless controls`
- `b1d48c0` `refactor(mygoui-tsx): split uiarc checkbox and toggle components`
- 本文档与 README/audit/CURRENT 同步提交为 docs commit。

## 5. 遗留

- 本任务范围无功能遗留；`src/utils.ts`、`src/headless/utils.ts`、`src/headless/types.ts` 作为兼容 re-export 保留，待确认无深层导入需求后可在未来大版本移除。
- 其它审计项（`adapter/mygo`、core、scripts/CLI、`mygotsx.go`/`reconciler` 等）不在本任务范围，仍按 [`code-organization-audit.md`](./code-organization-audit.md) 后续任务清单推进。
