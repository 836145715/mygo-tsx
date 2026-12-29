# 简化轮次 3（低冲突清理与去重）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29，分支 `main`，基线 `c2e572a`（性能轮次 2 文档提交）。合并后状态：`typed-bindings` 合并入 `main` 时已同步 README/CURRENT、清理 `newSession(dev bool)` 死参数并全量复验，见 [`merge-typed-bindings.md`](./merge-typed-bindings.md)。
- 代码提交：
  - `1948ea2` `chore(types): include core sources in typecheck and remove dead code`
  - `446c6b5` `refactor(mygoui): share UIArc theme and style variant builders`
  - `d2ce105` `refactor(gallery): define control pages via factory and dedupe shell`
  - `7fd0814` `test: centralize headless test wait and gallery helpers`
- 本记录与文档提交随后推送；**未运行/未等待/未触发 GitHub Actions CI**，仅本地验证后 `git push origin main`。
- 工作区原有未提交的 `package.json` `packageManager` 改动未纳入任何提交。

## 1. 并行冲突规避

- 未修改 `README.md`、`docs/notes/CURRENT.md`、`package.json`、`registry/`、`mygotsx.go`、`cmd/`、`examples/typed-bindings` 及 `runtime/` 下 Go 源文件。
- `runtime/core_virtual.js` 因 `packages/core/src/index.ts` 中 3 个未使用参数改名为 `_parentHost`、经 `npm run build:core` 同步重新生成而有 4 行参数名变化（无行为变化，不属于 typed-bindings 预计改动的 Go 运行时文件）。其余 runtime 文件未动。
- 新增说明只写入本文件，未改动历史记录/README/CURRENT。
- `newSession(dev bool)`（位于 `mygotsx.go`）是审查 Low 项，因属于并行冲突文件而**有意留待 typed-bindings 合并后处理**，不在本轮修改。

## 2. 死代码/未使用符号清理 + core 源码类型检查

### 2.1 core 源码纳入 tsc

- `tsconfig.json`：`include` 增加 `packages/core/src/**/*.ts`，并永久启用 `noUnusedLocals` / `noUnusedParameters`（`npm run typecheck:examples` 同时检查 core 源、mygoui-tsx 源、Gallery 与其它 example）。
- 新增 `packages/core/src/bridge.d.ts`：为虚拟模块 `__mygo_bridge` 提供准确的环境声明（`batchCommit(ops?)`、`setProp(..., rev?)`、`windowSize()` 等），避免 core 源码检查依赖 `.d.ts` 或跳过模块。
- 清理 core 源未使用参数：`mountHostEntry`/`mountTextEntry`/`mountTextValue` 的 `parentHost` 改为 `_parentHost`（保留泛化调用形状，不删除参数以免扩大运行时改动）。
- 类型/声明漂移修复：`packages/core/src/index.ts` 导出的测试辅助 `__flushForTests` 未在 `packages/core/index.d.ts` 声明，已在 `.d.ts` 补齐；其余导出经脚本比对无缺失。
- 重新运行 `npm run build:core` 同步 `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js`。

### 2.2 死代码/未用符号清理

| 文件 | 清理内容 |
| --- | --- |
| `packages/mygoui-tsx/src/headless/controls/radio-group.tsx`、`toggle-group.tsx` | 移除未使用 `const { t } = tokensOf()` 与 `tokensOf` import |
| `packages/mygoui-tsx/src/headless/disclosure/{accordion,navigation-menu,tabs}.tsx`、`headless/inputs/number-field.tsx`、`headless/overlays/menubar.tsx` | 移除未使用 `strOf` import；`number-field` 移除从未使用的 `atMin`/`atMax`（边界禁用属 M-4，仍保留在 backlog） |
| `packages/mygoui-tsx/src/headless/overlays/preview-card.tsx` | 移除未使用 `label` 局部函数（可访问标签仍由 JSX 内 `props.label ?? triggerLabel` 提供） |
| `packages/mygoui-tsx/src/theme/color.ts` | 移除未使用 type import |
| `packages/mygoui-tsx/src/uiarc/checkbox.tsx`、`switch.tsx`、`select.tsx`、`form.tsx`、`preview-card.tsx`、`toast.tsx` | 移除未用 `t`/`StyleSpec`/`UIARC_ICONS`/`reduce`/`uiarcMotion` 等导入/变量；`markGlyph` 去掉未用 `t` 参数，`UIArcForm` 改回只解构实际使用的 `t` |
| `packages/mygoui-tsx/src/uiarc/styles.ts`、`packages/mygoui-tsx/index.d.ts` | 删除无调用方的导出 `uiarcMarkStyle`、`uiarcFocusVisible` |
| `packages/mygoui-tsx/src/utils.ts` | 移除未使用 `EventPayload` type import |
| `examples/counter/src/ui.tsx`、`examples/mygoui-tsx-gallery/src/App.tsx`、`pages/PlaceholderPage.tsx`、`pages/controls/dialog.tsx` | 移除未用 `Box`/`ScrollView`/`UIArcIcon`/`SectionId`/`Row` |
| `adapter/mygo/adapter.go` | 删除死字段 `tableVersionSig`、`tableVersion()` 访问器及两处只写不读的 `Set`（L-2） |
| `packages/core/src/index.ts` | `HostNode.callbackIds` 已在性能轮 2（`4a506c2`）移除，本轮复核无残留 |

验证：`npx tsc -p tsconfig.json --noEmit --noUnusedLocals --noUnusedParameters` 无输出；`npm run typecheck:examples` 通过。

## 3. Gallery 数据驱动页面工厂

- `examples/mygoui-tsx-gallery/src/pages/controls/types.ts` 新增 `ControlPageModule` 与 `defineControlPage(meta, Preview)`；每个页面只声明自身差异（`summary`/`code`/`api`/`keyboard`/`accessibility`/`related` + 预览实现），文件统一为：
  `export default defineControlPage({ ...meta }, (props: ControlPreviewProps): unknown => { ... });`
- 39 个 `pages/controls/*.tsx` 全部迁移；`pages/controls/index.ts` 改为默认导入各页面模块并按 id 注册 `CONTROL_PAGES`（移除 `xxxMeta`/`XxxPreview` 命名配对导出与手写对象重复）。
- `ControlsPage.tsx`：抽取页内 `metaSection(title, children)` 与 `crumb(text, strong)` 辅助，去掉 4 个元数据区块与面包屑的重复样式/结构；DOM 结构、文本、可访问标签与查询方式不变。
- `PreviewTabs.tsx`：抽取 `renderTab(id, label, icon)` 与 `tabContent` 内共享 `fg()`，消除 Preview/Code 两个 tab 的重复 JSX；保留 `role=tab`、`label`、`accessSelect`、顺序与持久壳/For 逻辑。
- `pages/controls/preview-context.ts`：`t()` 从 `Palette(app.dark.get(), app.accent.get())` 改为 `themedTokens(app)`，与性能轮 2 的全 Gallery 主题 Token 策略一致，减少预览样式在主题/accent 切换时的 JS 重算。

证据（相对基线 `c2e572a`）：

- `pages/controls` 共 42 个 TS/TSX 文件：总行数 **2,527 → 2,461（−66 行）**；39 个页面各自减少重复 export 包装。
- Gallery CLI 产物：**406,656 B → 401,578 B（−5,078 B，−1.25%）**。
- Gallery 无头测试、`TestGalleryMetrics*` 全部通过（见 §6）。

## 4. UIArc 共享样式 / Variant 构建器

- `packages/mygoui-tsx/src/uiarc/styles.ts`：
  - 新增 `uiarcTheme()`（统一返回 `app`/`t`/`reduce`，封装 `tokensOf()` + `app.reduceMotion.get()`）。
  - 新增私有 `withOverrides(base, overrides)`；既有 builder `uiarcOptionRow`/`uiarcInputFace`/`uiarcPanelFace`/`uiarcRowFace`/`uiarcIconButton`/`uiarcTrayStyle`/`uiarcTrayItemStyle` 增加可选第三参数 `overrides?: StyleSpec`，保持原默认输出不变且不修改共享 base。
  - 新增共享 face：`uiarcFieldLabelStyle(t, overrides?)`、`uiarcTriggerStyle(overrides?)`、`uiarcAnchorFace(t, reduceMotion?, overrides?)`。
  - `packages/mygoui-tsx/index.d.ts` 同步新增导出与可选参数声明。
- 35 个 UIArc 组件文件移除重复 `const { app, t } = tokensOf(); const reduce = () => app.reduceMotion.get();`，改用 `uiarcTheme()`（`UIArcButton` 也改走 `uiarcTheme()`，保持 `activeAppearance`/`tokenStyle` 行为一致）。
- 13 个 panel 组件（dialog/alert-dialog/drawer/popover/preview-card/menubar/context-menu/listbox/combobox/autocomplete/select/navigation-menu/tooltip）改用 `uiarcPanelFace(t(), reduce(), { ...overrides })`，消除 `...uiarcPanelFace(...)` 展开后再覆盖字段的重复。
- 复用共享 face：dialog/drawer/alert-dialog/preview-card 使用 `uiarcTriggerStyle`；popover/menu 使用 `uiarcAnchorFace`；field/otp-field/password-field 使用 `uiarcFieldLabelStyle`；UIArcInput 使用 `uiarcInputFace` overrides；select/listbox/combobox/navigation-menu 使用 `uiarcRowFace` overrides；checkbox-group/toolbar/toggle-group/password-field 使用对应 builder overrides。
- 回归测试：`packages/mygoui-tsx/test/components.test.mjs` 新增共享 builder 断言（默认值、overrides 合并、reduceMotion、base 不被覆盖）。
- 行数：`packages/mygoui-tsx/src` 107 个 TS/TSX 文件总行数 **9,004 → 8,897（−107 行）**。

## 5. 测试辅助去重

- 新增 `internal/testwait/wait.go`：`RunningInstance` 结构接口（仅要求 `Err()`/`Done()`，避免导入根包导致 internal 测试循环）+ `Wait`（带调用方 timeout）、`ClickAndWait`、`WaitFrames`（帧预算延迟测量路径）、`WaitClose`（2s）。统一失败文案、`tt.Frame()` 轮询、5ms sleep 策略，超时预算由调用点保持原值。
- Gallery 新增 `examples/mygoui-tsx-gallery/test_helpers_test.go`：集中 `repoRoot`、`buildExampleUI`（统一 `buildGalleryUI`/`buildLabUI` 的 esbuild CLI 构建逻辑）、`waitGallery`（4s）、`waitGalleryFrames`（10,000 帧）、`waitGalleryClose`、`saveGalleryPng`、`galleryPixel`/`luminanceOf`、`openPage`/`clickAccess`；相应函数从 `gallery_test.go`/`lab_test.go`/`metrics_test.go` 移除，`waitGalleryLatency` 改为 `waitGalleryFrames`。
- 根 Go 测试新增 `test_helpers_test.go`（`mygotsx_test`：`waitCond`/`clickAndWait`/`closeAndDone`）与 `test_helpers_internal_test.go`（`mygotsx`：`waitCondInternal`/`clickWaitInternal`），均委托 `internal/testwait` 并保留原 3s 预算/错误语义；相应定义从 `phase2_components_test.go`/`phase2_reload_errors_test.go` 移除。
- `examples/{counter,custom-widget,workbench,visuals}` 的 `waitFor` 由 18 行复制循环改为调用 `testwait.Wait` 的薄包装（保留原 3s/4s 超时差异）；`visuals` 的 `waitForCloseDone` 委托 `testwait.WaitClose`。
- 说明：各 example 为独立 `package main`，保留同签名薄包装以维持测试调用点不变；共享等待实现集中到 `internal/testwait`，避免跨包超时策略漂移。Gallery 测试文件总行数 58 文件（含 src）**5,486 → 5,400**。

## 6. 本地验证证据

| 命令 | 结果 |
| --- | --- |
| `npx tsc -p tsconfig.json --noEmit --noUnusedLocals --noUnusedParameters` | 无输出（含 core 源码） |
| `npm run test:core` | `core tests passed` |
| `npm run test:mygoui` | theme + component tests passed（含新增 builder 断言） |
| `npm run typecheck:examples` | 通过（无输出） |
| `npm run build:examples` | 7 个示例全部构建成功；gallery `401578 bytes`（基线 406,656 B） |
| `npm run build:core` | 同步 `runtime/core_virtual.js`（40.2 KB）、`jsx_runtime_virtual.js`（2.9 KB） |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部包 PASS（含 `internal/testwait`） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 全部包 PASS，无 race 报告 |
| `go vet ./...` / `gofmt -l .` | 均无输出 |
| `CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1` | 全部 Gallery 无头/响应式/滚动/新组件/清理测试 PASS |
| `MYGO_TSX_GALLERY_METRICS=1 ... go test ... -run TestGalleryMetrics -count=1 -v` | 全 PASS；见下基线对比 |
| GitHub Actions CI | **未运行/未触发/未等待** |

Opt-in metrics 对比（同一 Windows 本地无头口径，供参考，存在机器/GC 波动）：

| 指标 | 本轮结果 | 性能轮 2 记录 | 判定 |
| --- | ---: | ---: | --- |
| 完整 Gallery Session 边际内存 | **3.23 MiB**（3,388,195 B；breakdown full 3.23 MiB） | 3.26 MiB | 未回退，略降 |
| 主题切换 p95 | **1.999 ms** | 1.5–2.0 ms | PASS（<5 ms） |
| accent 切换 p95 | **1.001 ms** | 0.57–1.0 ms | PASS（<5 ms） |
| Button↔Input 页面切换 p95 | **4.000 ms**（avg 2.45 ms） | 3.1–3.75 ms | PASS（<5 ms，波动范围内） |
| 单页成本（lab） | Button 156.7 KiB / Switch 127.4 KiB / Scroll Area 774.4 KiB | 184 / 167 / 862 KiB | 约 −15%～−24% |
| 节点/样式/回调（latency 初始） | 319 / 99 / 67（AppliedOps 803） | 319 / 101 / 67 | 节点/回调持平，样式略降 |

## 7. 遗留与未做项

- **typed-bindings 冲突规避而未做（合并时已处理）**：`mygotsx.go` 的 `newSession(dev bool)` 死参数清理；`README.md`/`docs/notes/CURRENT.md` 的进度与文档同步（在 typed-bindings 合并任务中统一更新，见 [`merge-typed-bindings.md`](./merge-typed-bindings.md)）。
- `examples/mygoui-tsx-gallery/README.md` 仍描述旧的 `xxxMeta`/`XxxPreview` 命名与每页导出结构（本轮按“不改 README”约束未动，可在下一次文档整理时同步为 `defineControlPage` 默认导出）。
- `packages/mygoui-tsx` 历史文档 `mygoui-tsx-uiarc-controls-alignment.md` 仍提到已删除的 `uiarcMarkStyle`/`uiarcFocusVisible`（本轮按“不改历史文档”保留其历史记录性质）。
- 其它审查遗留 Medium/Low（M-3～M-11、L-1～L-12 中未触及项、2 MiB 内存目标等）保持原状，未在本轮扩大范围；`uiarcInputFace` 与 `UIArcSelect` 触发面的细微差异（placeholder/focused 字段）保留为独立 face，不强行合并以免视觉变化。
- 工作区原有 `package.json` 的 `packageManager` 修改继续保留在本地未提交状态。
