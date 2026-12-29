# 代码组织与规范独立审查

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 审查日期：2026-12-29
- 审查基线：worktree 分支 `836145715/code-audit`，起点提交 `a8772ce`（`docs(merge): align v0.4 docs and record dx/binding-verify merge`），与审查开始时 `main` 快照一致。
- 状态更新（2026-12-29）：**P1-1（M-1/M-2/M-3：`packages/mygoui-tsx` 共享 helpers/hooks 与 `uiarc/checkbox.tsx`/`toggle.tsx` 拆分）已完成**，变更摘要、公开导出面与验证记录见 [`p1-1-mygoui-normalization.md`](./p1-1-mygoui-normalization.md)。
- 状态更新（2026-12-29）：**P1-3（H-4：`mygotsx.go` 与 `reconciler/session.go` 按职责拆分）已完成**，文件职责、导出/测试一致性与验证记录见 [`p1-3-mygotsx-session-split.md`](./p1-3-mygotsx-session-split.md)。
- 并行状态（只记录、不跟随）：审查期间 `main` 被并行 worker 推进到 `167a0b5`（typed-bindings v2：`bindinggen/`、`registry/{registry,service}.go`、`runtime/script.go`、`examples/typed-bindings/` 等）；`836145715/quickstart-api` 与 `836145715/hmr-spike` 也在并行推进。本报告以 `a8772ce` 代码为准，冲突避让见 §5。
- 范围：仓库内全部受跟踪的 `.go` / `.ts` / `.tsx` / `.mjs` / `.js`（`.d.ts` 计入 `.ts`）源码、测试、脚本、构建/类型配置，以及 `docs/development.md`、`docs/02-architecture.md`、`docs/state-and-persistence.md`、`docs/notes/CURRENT.md`、`docs/notes/simplification-round3.md` 等开发约定。
- 方法：`git ls-files` + 行数统计；Go 用 `go/parser` AST 统计函数行跨度；TS/TSX 用临时 Node 脚本统计（脚本位于系统临时目录，未提交）；公共导出面用临时脚本沿 barrel/`export *` 求可达导出并与 `.d.ts` 比对；参考现有审查/简化记录的历史结论。**未运行/等待/触发 CI，未修改生产代码**；审查期间 `gofmt -l .`、`go vet ./...` 无输出。

---

## 1. 结论摘要

**总体判断：分层与目录骨架本身是清晰的（Go 五层 + Official Extensions + packages/examples 明确），但“单文件承载过多职责”是真实存在的结构债，且集中在 4 个位置，建议按优先级拆分；不是所有大文件都需要拆。**

- **必须优先改（High，4 项）**
  1. **`adapter/mygo` 渲染适配器**：`adapter.go` 2286 行、`renderer.go` 1548 行、`style.go` 1048 行、`data.go` 846 行、`graphics.go` 681 行；单文件内混合 NodeRecord、属性分发（`applyPropRev` 635 行、82 个 switch case）、控件构建（`buildNode` 657 行、40 个 case）、样式解析、主题、Canvas/Shader、数据解析；新增任一 prop/控件需要在多个巨型 switch 与文件里跳转，合并冲突概率高。
  2. **`packages/core/src/index.ts` 1846 行**：响应式、JSX runtime、bridge 协议缓冲、样式 interning、48 个内建 host 组件、HostNode/控制流挂载、dev state、入口 hook 全部在一个文件；应拆为 `reactive.ts` / `jsx.ts` / `bridge.ts` / `style.ts` / `components/*` / `host.ts` / `devstate.ts` / `entry.ts`，用 `index.ts` barrel 保持公开入口与 esbuild 产物行为不变。
  3. **手写 `.d.ts` 与实现漂移**：`packages/mygoui-tsx/index.d.ts`（1344 行，手工维护）缺少源 barrel 实际可达的 13 个导出；`packages/core/index.d.ts`（881 行，手工维护）缺少运行时导出 `__mygo_export_dev_state` / `__mygo_restore_dev_state`；没有导出面自动同步检查。
  4. **运行时核心生命周期文件混杂**：`mygotsx.go` 1371 行同时放 Engine、ModuleSource、Load、Reload 暂存器、诊断、DevState、Close/Wait；`reconciler/session.go` 1122 行同时放桥接 host 函数、op 校验、UI 镜像、事件派发、DevState、Close；建议按生命周期/桥接/校验/诊断拆分（需避让 HMR/typed-bindings 并行分支）。

- **应先补但可分批（Medium）**
  - `packages/mygoui-tsx` 工具模块重复/分层错位（`mergeStyle` 两份实现、`tokensOf`/`controlMotion` 放在 `headless/utils.ts`）；5 个 Headless 控件重复手写受控状态逻辑而未复用 `headless/hooks.ts`。
  - `packages/cli/src/cli.mjs`（473 行）与 `scripts/check-drift.mjs`（706 行）、`scripts/verify.mjs`（473 行）把参数解析 / 构建插件 / dev 监听 / manifest / 多个独立漂移检查堆在一个文件。
  - 测试按 Phase 归档导致功能混杂、单测试函数过长（`TestPhase2Components` 535 行、`TestComponentLabPages` 852 行、`TestGalleryHeadless` 792 行等），并残留重复 helper。
  - 9 个示例 `main.go` 各复制一份 `findUI`；`smoke-window/main.go`、`launcher/main.go` 把测试夹具、watchdog、host 业务逻辑与 `main` 混在一起（quickstart worker 正在收敛该区域，列为协同项）。
  - `registry/service.go` 878 行、`bindinggen/bindinggen.go` 774 行、`archive/archive.go`+`cli.go` 1037 行、`runtime/script.go` 589 行属于扩展层/工具层可拆但低优先级；其中前三个正被绑定 v2 改动，应等其合并。
  - 工具链缺口：无 ESLint/Prettier；`.mjs`（CLI/scripts）不在 `tsconfig` 类型检查范围内；生成物无 `DO NOT EDIT` 标识；没有公共导出面漂移检查。

- **合理的大文件，不要求拆**
  - `packages/mygoui-tsx/src/theme/tokens.ts`（638 行，Token 定义 + 配色数据 + 单一 `baseTokens` 构建器）、`uiarc/icons.tsx`（161 行，图标数据）、`examples/mygoui-tsx-gallery/src/catalog.ts`（478 行，导航数据）、`protocol/errors.go`（356 行，结构化错误类型簇）、`compiler/compiler.go`（275 行，内存编译）、`devbridge/`（已按 event/bus/host/io 拆分，各 ≤250 行）。
  - `examples/mygoui-tsx-gallery/src/pages/controls/` 39 个页面（最多 130 行/页）采用 `defineControlPage(meta, Preview)`，是简化轮次 3 的有意设计：每页只放自身元数据、代码样例与预览，未混入测试；属于合理组织，**不建议再拆**。
  - `packages/mygoui-tsx/src/index.ts` / `src/index.tsx` / `src/theme.ts` / `components/button.tsx` 是薄 barrel/兼容 re-export，合理；仅在注释中标明兼容与移除计划即可。

---

## 2. 量化盘点

### 2.1 总量与分类

- 受跟踪源码文件：**302 个，62,281 行**（仅 `.go/.ts/.tsx/.mjs/.js`，`.d.ts` 计入 `.ts`；不含 docs/json/yml）。
  - Go：105 文件 / 38,037 行；`.ts`：37 / 6,951；`.tsx`：145 / 12,365；`.mjs`：12 / 3,184；`.js`：3 / 1,744。
  - 手写生产（排除生成物）：**300 文件 / 60,592 行**。
  - 测试：61 文件 / 21,867 行（含示例测试；Go 根包测试 21 文件 / 5,941 行）。
  - 示例：100 文件 / 17,098 行；生成物：2 文件 / 1,689 行（`runtime/core_virtual.js` 1567 + `runtime/jsx_runtime_virtual.js` 122）；历史实验 `experiments/`：8 文件 / 2,134 行。

### 2.2 各包/目录文件数与行数

| 目录/包 | 文件数 | 总行数 | Go | TS(d.ts) | TSX | MJS | JS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `packages/mygoui-tsx` | 110 | 10,495 | 0 | 3,232 | 6,902 | 361 | 0 |
| `examples/mygoui-tsx-gallery` | 66 | 9,363 | 4,021 | 776 | 4,566 | 0 | 0 |
| 根目录（`mygotsx.go` + 测试） | 22 | 7,312 | 7,312 | 0 | 0 | 0 | 0 |
| `adapter`（`adapter/mygo`） | 7 | 7,003 | 7,003 | 0 | 0 | 0 | 0 |
| `packages/core` | 7 | 3,678 | 0 | 2,758 | 0 | 920 | 0 |
| `runtime` | 8 | 3,339 | 1,595 | 0 | 0 | 0 | 1,744 |
| `examples/smoke-window` | 7 | 2,527 | 2,337 | 0 | 190 | 0 | 0 |
| `registry` | 5 | 2,325 | 2,325 | 0 | 0 | 0 | 0 |
| `experiments` | 8 | 2,134 | 2,134 | 0 | 0 | 0 | 0 |
| `examples/launcher` | 6 | 2,126 | 1,955 | 22 | 149 | 0 | 0 |
| `bindinggen` | 5 | 1,534 | 1,446 | 88 | 0 | 0 | 0 |
| `archive` | 3 | 1,510 | 1,510 | 0 | 0 | 0 | 0 |
| `reconciler` | 3 | 1,468 | 1,468 | 0 | 0 | 0 | 0 |
| `scripts` | 6 | 1,421 | 0 | 0 | 0 | 1,421 | 0 |
| `examples/typed-bindings` | 5 | 949 | 673 | 75 | 201 | 0 | 0 |
| `protocol` | 5 | 934 | 934 | 0 | 0 | 0 | 0 |
| `examples/visuals` | 4 | 818 | 651 | 0 | 167 | 0 | 0 |
| `devbridge` | 5 | 771 | 771 | 0 | 0 | 0 | 0 |
| `compiler` | 2 | 492 | 492 | 0 | 0 | 0 | 0 |
| `packages/cli` | 2 | 482 | 0 | 0 | 0 | 482 | 0 |
| `examples/custom-widget` | 3 | 349 | 323 | 0 | 26 | 0 | 0 |
| `examples/counter` | 3 | 347 | 297 | 0 | 50 | 0 | 0 |
| `examples/dev-state` | 3 | 337 | 289 | 0 | 48 | 0 | 0 |
| `examples/workbench` | 3 | 282 | 216 | 0 | 66 | 0 | 0 |
| `cmd` | 3 | 208 | 208 | 0 | 0 | 0 | 0 |
| `internal` | 1 | 77 | 77 | 0 | 0 | 0 | 0 |

> 注：上表含各包测试与声明文件；`packages/mygoui-tsx` 110 文件包含约 50 个 `.tsx` 组件与两份测试；`root` 22 = `mygotsx.go` 1371 + 21 个 `*_test.go`。

### 2.3 最大文件 Top 30（按扩展名；标注生成物/测试/示例/声明/实验）

#### Go（30）

| 行数 | 文件 | 性质 |
| ---: | --- | --- |
| 2286 | `adapter/mygo/adapter.go` | 手写生产 |
| 1676 | `examples/smoke-window/smoke_test.go` | 测试 / 示例 |
| 1548 | `adapter/mygo/renderer.go` | 手写生产 |
| 1457 | `examples/mygoui-tsx-gallery/gallery_test.go` | 测试 / 示例 |
| 1371 | `mygotsx.go` | 手写生产 |
| 1122 | `reconciler/session.go` | 手写生产 |
| 1048 | `adapter/mygo/style.go` | 手写生产 |
| 944 | `examples/mygoui-tsx-gallery/lab_test.go` | 测试 / 示例 |
| 896 | `registry/service_test.go` | 测试 |
| 878 | `registry/service.go` | 手写生产 |
| 846 | `adapter/mygo/data.go` | 手写生产 |
| 790 | `phase2_components_test.go` | 测试 |
| 774 | `bindinggen/bindinggen.go` | 手写生产 |
| 747 | `phase2_reload_errors_test.go` | 测试 |
| 719 | `archive/archive.go` | 手写生产 |
| 681 | `adapter/mygo/graphics.go` | 手写生产 |
| 661 | `phase4_reload_contract_test.go` | 测试 |
| 636 | `examples/launcher/metrics_test.go` | 测试 / 示例 |
| 593 | `experiments/phase0/moejs/moejs_test.go` | 测试 / 实验 |
| 589 | `examples/mygoui-tsx-gallery/smoke_test.go` | 测试 / 示例 |
| 589 | `runtime/script.go` | 手写生产 |
| 547 | `examples/launcher/smoke_test.go` | 测试 / 示例 |
| 544 | `runtime/runtime_test.go` | 测试 |
| 480 | `examples/mygoui-tsx-gallery/metrics_test.go` | 测试 / 示例 |
| 473 | `archive/archive_test.go` | 测试 |
| 467 | `bindinggen/bindinggen_test.go` | 测试 |
| 459 | `experiments/phase1/renderer_spike_test.go` | 测试 / 实验 |
| 442 | `mygotsx_integration_test.go` | 测试 |
| 441 | `experiments/phase0/threading/threading_test.go` | 测试 / 实验 |
| 421 | `examples/visuals/smoke_test.go` | 测试 / 示例 |

#### TypeScript `.ts`（含 `.d.ts`，全部 30）

| 行数 | 文件 | 性质 |
| ---: | --- | --- |
| 1846 | `packages/core/src/index.ts` | 手写生产 |
| 1344 | `packages/mygoui-tsx/index.d.ts` | 声明 |
| 881 | `packages/core/index.d.ts` | 声明 |
| 638 | `packages/mygoui-tsx/src/theme/tokens.ts` | 手写生产 |
| 478 | `examples/mygoui-tsx-gallery/src/catalog.ts` | 示例 |
| 264 | `packages/mygoui-tsx/src/uiarc/styles.ts` | 手写生产 |
| 205 | `packages/mygoui-tsx/src/appearance.ts` | 手写生产 |
| 167 | `packages/mygoui-tsx/src/theme/color.ts` | 手写生产 |
| 145 | `packages/mygoui-tsx/src/headless/hooks.ts` | 手写生产 |
| 129 | `packages/mygoui-tsx/src/uiarc/index.ts` | 手写生产 |
| 117 | `examples/mygoui-tsx-gallery/src/responsive.ts` | 示例 |
| 103 | `packages/mygoui-tsx/src/headless/index.ts` | 手写生产 |
| 88 | `bindinggen/testdata/basic/want.d.ts` | 声明 / 夹具 |
| 86 | `packages/mygoui-tsx/src/headless/utils.ts` | 手写生产 |
| 84 | `examples/mygoui-tsx-gallery/src/pages/controls/index.ts` | 示例 |
| 75 | `examples/typed-bindings/src/host-bindings.d.ts` | 示例 / 声明（生成） |
| 65 | `packages/mygoui-tsx/src/utils.ts` | 手写生产 |
| 45 | `examples/mygoui-tsx-gallery/src/pages/controls/types.ts` | 示例 |
| 33 | `examples/mygoui-tsx-gallery/src/signals.ts` | 示例 |
| 22 | `examples/launcher/src/host-launcher.d.ts` | 示例 / 声明 |
| 19 | `examples/mygoui-tsx-gallery/src/pages/controls/preview-context.ts` | 示例 |
| 18 | `packages/core/src/bridge.d.ts` | 声明 |
| 14 | `packages/mygoui-tsx/src/types.ts` | 手写生产 |
| 11 | `packages/core/jsx-runtime.d.ts` | 声明 |
| 11 | `packages/mygoui-tsx/src/headless/types.ts` | 手写生产 |
| 10 | `packages/mygoui-tsx/src/headless/controls/index.ts` | 手写生产 |
| 10 | `packages/mygoui-tsx/src/headless/overlays/index.ts` | 手写生产 |
| 8 | `packages/mygoui-tsx/src/exports.ts` | 手写生产 |
| 7 | `packages/mygoui-tsx/src/headless/inputs/index.ts` | 手写生产 |
| 6 | `packages/mygoui-tsx/src/components/index.ts` | 手写生产 |

#### TSX（30）

| 行数 | 文件 | 性质 |
| ---: | --- | --- |
| 377 | `examples/mygoui-tsx-gallery/src/components/Sidebar.tsx` | 示例 |
| 337 | `examples/mygoui-tsx-gallery/src/components/TopBar.tsx` | 示例 |
| 251 | `examples/mygoui-tsx-gallery/src/pages/FoundationsPage.tsx` | 示例 |
| 245 | `packages/mygoui-tsx/src/uiarc/checkbox.tsx` | 手写生产 |
| 238 | `examples/mygoui-tsx-gallery/src/App.tsx` | 示例 |
| 223 | `examples/mygoui-tsx-gallery/src/pages/PlaceholderPage.tsx` | 示例 |
| 219 | `examples/mygoui-tsx-gallery/src/components/ControlsPage.tsx` | 示例 |
| 215 | `packages/mygoui-tsx/src/uiarc/button.tsx` | 手写生产 |
| 201 | `examples/typed-bindings/src/ui.tsx` | 示例 |
| 192 | `packages/mygoui-tsx/src/headless/controls/checkbox-group.tsx` | 手写生产 |
| 190 | `examples/smoke-window/src/ui.tsx` | 示例 |
| 176 | `examples/mygoui-tsx-gallery/src/components/ApiTable.tsx` | 示例 |
| 167 | `examples/visuals/src/ui.tsx` | 示例 |
| 161 | `packages/mygoui-tsx/src/components/badge.tsx` | 手写生产 |
| 161 | `packages/mygoui-tsx/src/uiarc/icons.tsx` | 手写生产（图标数据） |
| 157 | `examples/mygoui-tsx-gallery/src/components/PreviewTabs.tsx` | 示例 |
| 157 | `packages/mygoui-tsx/src/headless/disclosure/navigation-menu.tsx` | 手写生产 |
| 149 | `examples/launcher/src/ui.tsx` | 示例 |
| 149 | `examples/mygoui-tsx-gallery/src/components/CodeBlock.tsx` | 示例 |
| 147 | `packages/mygoui-tsx/src/headless/controls/toggle-group.tsx` | 手写生产 |
| 143 | `packages/mygoui-tsx/src/headless/overlays/context-menu.tsx` | 手写生产 |
| 139 | `packages/mygoui-tsx/src/uiarc/alert-dialog.tsx` | 手写生产 |
| 137 | `packages/mygoui-tsx/src/headless/overlays/menubar.tsx` | 手写生产 |
| 130 | `examples/mygoui-tsx-gallery/src/pages/controls/button.tsx` | 示例 |
| 126 | `packages/mygoui-tsx/src/headless/controls/slider.tsx` | 手写生产 |
| 118 | `packages/mygoui-tsx/src/headless/overlays/drawer.tsx` | 手写生产 |
| 114 | `packages/mygoui-tsx/src/headless/pickers/combobox.tsx` | 手写生产 |
| 114 | `packages/mygoui-tsx/src/uiarc/drawer.tsx` | 手写生产 |
| 113 | `packages/mygoui-tsx/src/uiarc/accordion.tsx` | 手写生产 |
| 112 | `packages/mygoui-tsx/src/headless/inputs/number-field.tsx` | 手写生产 |

#### MJS（全部 12）

| 行数 | 文件 | 性质 |
| ---: | --- | --- |
| 859 | `packages/core/test/core.test.mjs` | 测试 |
| 706 | `scripts/check-drift.mjs` | 手写生产 |
| 473 | `packages/cli/src/cli.mjs` | 手写生产 |
| 473 | `scripts/verify.mjs` | 手写生产 |
| 235 | `packages/mygoui-tsx/test/components.test.mjs` | 测试 |
| 126 | `packages/mygoui-tsx/test/theme.test.mjs` | 测试 |
| 109 | `scripts/check-drift.test.mjs` | 测试 |
| 61 | `packages/core/test/bridge-stub.mjs` | 手写生产（测试桩） |
| 55 | `scripts/test-mygoui.mjs` | 手写生产 |
| 43 | `scripts/test-core.mjs` | 手写生产 |
| 35 | `scripts/build-core.mjs` | 手写生产 |
| 9 | `packages/cli/bin/mygo-tsx.mjs` | 手写生产 |

#### JS（3，含生成物）

| 行数 | 文件 | 性质 |
| ---: | --- | --- |
| 1567 | `runtime/core_virtual.js` | **生成物**（`scripts/build-core.mjs` 从 `packages/core/src` 生成，勿手改） |
| 122 | `runtime/jsx_runtime_virtual.js` | **生成物**（同上） |
| 55 | `runtime/bridge.js` | 手写生产（`go:embed` 虚拟模块源码） |

### 2.4 单函数/单测试过长迹象

Go（AST 精确统计，总 1097 个函数；Top 20）：

| 行数 | 位置 | 函数 | 说明 |
| ---: | --- | --- | --- |
| 936 | `examples/smoke-window/smoke_test.go:32-967` | `TestRealWindowSmoke` | 真实窗口全链路单函数 |
| 852 | `examples/mygoui-tsx-gallery/lab_test.go:93-944` | `TestComponentLabPages` | 逐组件交互大脚本 |
| 792 | `examples/mygoui-tsx-gallery/gallery_test.go:28-819` | `TestGalleryHeadless` | 导航/搜索/全部页面检查 |
| 657 | `adapter/mygo/renderer.go:415-1071` | `(*Adapter).buildNode` | 40 个类型 case |
| 635 | `adapter/mygo/adapter.go:1310-1944` | `(*Adapter).applyPropRev` | 82 个 prop case |
| 535 | `phase2_components_test.go:29-563` | `TestPhase2Components` | 多组件表驱动 + 大量交互 |
| 352 | `adapter/mygo/style.go:371-722` | `compileStyleAttrs` | 样式/状态/动画解析 |
| 300 | `examples/launcher/launcher_test.go:61-360` | `TestLauncherHeadless...` | 场景脚本 |
| 264 | `phase4_reload_contract_test.go:67-330` | `TestReloadFailureMatrix...` | 10 个失败阶段场景 |
| 193 | `examples/smoke-window/main.go:141-333` | `main` | watchdog/菜单/Reload 自动化 |
| 188 | `mygotsx.go:1126-1313` | `(*Instance).Reload` | 预校验/暂存/提交/回滚 |
| 183 | `adapter/mygo/graphics.go:76-258` | `parseCanvasOpList` | 递归命令校验 |
| 171 | `compiler/compiler.go:61-231` | `TransformTSXContext` | 单入口较长但内聚 |
| 161 | `adapter/mygo/data.go:432-516` | `parseSidebar` | 数据解析 |
| 160 | `reconciler/session.go:365-524` | `(*Session).validateAndTrack` | op 校验 + 表维护 |
| 151 | `packages/mygoui-tsx/src/theme/tokens.ts:414-564` | `baseTokens`（TS 近似） | Token 构建器 |
| 146 | `registry/service.go:411-556` | `(*serviceBuilder).decodeValue` | JSON↔Go 解码 |
| 122 | `adapter/mygo/headless_helpers.go:53-174` | `parseAccessRole` | 50+ 角色映射 switch |
| 105 | `reconciler/session.go` / `mygotsx.go` | 见上 | 生命周期相关 |

TS/TSX/MJS 已核对的过长函数（按顶层/闭合行人工校核）：

| 行数 | 位置 | 说明 |
| ---: | --- | --- |
| 356 | `examples/mygoui-tsx-gallery/src/components/Sidebar.tsx:22-377` | 单组件内含搜索/展开/激活 signals、样式函数、全部 JSX |
| 312 | `examples/mygoui-tsx-gallery/src/components/TopBar.tsx:26-337` | 标签栏 + 品牌 + 搜索 + accent 菜单 + 暗色切换 + 返回按钮 |
| 254 | `packages/core/src/index.ts:1291-1544` | `mountHostEntry` |
| 216 | `examples/mygoui-tsx-gallery/src/App.tsx:23-238` | 全应用导航/响应式状态与布局 |
| 203 | `examples/mygoui-tsx-gallery/src/pages/PlaceholderPage.tsx:21-223` | 多 section 占位分支 |
| 196 | `examples/mygoui-tsx-gallery/src/pages/FoundationsPage.tsx:56-251` | 色板/按钮/输入示例 |
| 193 | `packages/cli/src/cli.mjs:251-443` | `runDev`（build/notify/manifest/watch/poll/signal） |
| 193 | `examples/mygoui-tsx-gallery/src/components/ControlsPage.tsx:27-219` | 页面壳 + 元数据 + 预览/代码 tab |
| 145 | `packages/mygoui-tsx/src/headless/controls/checkbox-group.tsx:48-192` | 受控/非受控 + 组状态 + 渲染 |
| 142 | `examples/mygoui-tsx-gallery/src/components/PreviewTabs.tsx:16-157` | tab 壳 + 代码块/预览分支 |
| 141 | `scripts/check-drift.mjs:415-560` | `checkGalleryCatalog` |
| 105 | `scripts/check-drift.mjs:69-173` | `scanMarkdownLinks` |
| 93 | `scripts/verify.mjs:374-466` | `main` 汇总运行器 |
| 81 | `packages/mygoui-tsx/src/uiarc/button.tsx:27-107` | `buttonFace` 四 variant 样式表 |

> 说明：`scripts/check-drift.mjs` 的 `maskMarkdownCode` 等短函数因正则中的 `{3,}` 被近似脚本误报，已按实际行号人工排除；上表均为核对后的真实跨度。

---

## 3. 问题清单（按严重度 / 主题）

### High

#### H-1 `adapter/mygo` 渲染适配器：多个巨型文件与巨型 switch 承担跨域职责

- 证据：
  - `adapter/mygo/adapter.go:47-136` 单个 `NodeRecord` 同时承载节点基础字段、样式/文本/表格/列表/树/菜单/Canvas/Shader 信号、children、events、props、disposers、受控值 last* 镜像等全部域字段；`:174-455` 60+ 个访问器。
  - `adapter/mygo/adapter.go:1009-1080` `allowedProps` 白名单表；`:1181-1300` `controlledProps`/`resetProp`；`:1310-1944` `applyPropRev` **635 行、82 个 case**；`:2047-2158` 主题调色/颜色解码混在同文件。
  - `adapter/mygo/renderer.go:20-112` widgetContext 与 stream 订阅；`:415-1071` `buildNode` **657 行、40 个类型 case**；`:1202-1393` scrollbar/placement/Shortcut/KeyName 解析器；`:1404-1548` 错误卡片与错误文本格式化；`:1141-1200` Sidebar/Toast 构建。
  - `adapter/mygo/style.go:18-359` 颜色/长度/枚举/阴影/光标解析；`:371-722` `compileStyleAttrs` **352 行**；`:731-1033` transition/spring/easing 动画编译；`:1034-1047` 缓存键。
  - `adapter/mygo/data.go:17-571` 列表/表格/树/侧栏/菜单解析与通用 any 拆包；`:573-846` 独立职责的 Grid TrackList 解析（254 行）。
  - `adapter/mygo/graphics.go:59-308` Canvas op 解析/绘制；`:309-368` 内嵌 5 段 Kage 着色器源码；`:370-681` Shader 编译/uniform/Canvas·ShaderBox 构建。
  - `adapter/mygo/headless_helpers.go:53-174` 超过 50 个 case 的 `parseAccessRole` switch。
- 风险：新增一个属性/控件往往要同时改 `allowedProps`、`resetProp`、`applyPropRev`（三个 switch 重复列举）、`renderer.buildNode`、`style.compileStyleAttrs` 与相应信号字段；职责边界不清导致 `adapter.go` 成为事实上的公共总线，代码审查和并行合入冲突成本最高；错误信息/类型校验易漂移。
- 建议：按 §4.1 拆分为 record/props/lifecycle/style/theme/renderer/parsers/errorcard/canvas/shader/data/track 等文件；`applyPropRev` 按 prop 域拆方法，`buildNode` 按控件域拆 builder 表/方法。**这是最优先、与现有并行任务冲突最小的拆分。**

#### H-2 `packages/core/src/index.ts` 单文件混合运行时全部核心层

- 证据（均在 `packages/core/src/index.ts`）：
  - `:1-40` meta/错误上报；`:41-124` Owner/cleanup；`:125-397` Signal/Effect/memo/batch/调度器；`:398-466` JS bridge op 缓冲/flush；`:466-527` 样式缓存/intern/stableStringify；`:529-552` reactive/text 值适配。
  - `:552-590` JSX runtime/jsx/jsxs/jsxDEV/widget；`:592-862` 48 个内建 host/control-flow 组件声明函数（约 260 行重复 wrapper，其中 Toggle/Checkbox/Switch 重复 checked↔value 映射、SVG/Canvas/ShaderBox/Text/Button 等各自删 children）；
  - `:862-1190` HostNode/CompositeEntry/ShowEntry/ForEntry/描述符挂载；`:1191-1251` 回调表/windowSize 信号；`:1252-1724` 动画合并、受控值 resync、Host/Text/For/Dynamic 挂载；`:1725-1786` DevState；`:1787-1846` `__mountComponent`/`__dispatchEvent`/`__flushForTests`。
- 风险：响应式调度、bridge 协议、JSX 描述符、DOM-like host 树、DevState 五层互相直接访问模块级变量；修改任何一层都触碰 1846 行单文件，且与 HMR/Phase 5 分支（`experiments/phase5/hmr_core_patch.js` 也以该文件为目标）冲突概率高；难以按层做单元测试。
- 建议：按 §4.2 拆分并保留 `src/index.ts` 作为完整 barrel；`src/jsx-runtime.ts` 保持兼容入口。

#### H-3 手写声明 `.d.ts` 与实现导出面漂移，缺少自动校验

- 证据：
  - `packages/mygoui-tsx/index.d.ts` 1344 行手工维护；`packages/mygoui-tsx/src/exports.ts:1-8` 通过 barrel 暴露的可达导出中，以下 **13 个在 `index.d.ts` 中没有对应的 `export` 声明**（仅 `ShadowSpec` 在文件顶部被 import type，但未 re-export）：
    `SpacingTokens`, `IconSizeTokens`, `FocusRingTokens`, `ControlTokens`, `ShadowTokens`, `TypographyTokens`, `Tones`（`src/theme/tokens.ts:33,47,56,168,178,190,196`）；`RGBA`, `parseColor`, `formatColor`（`src/theme/color.ts:24,39,60`，经 `src/theme/index.ts:1` 导出）；`meterFraction`（`src/headless/display/meter.tsx:22`，经 `display/index.ts`）；`resolveMenuItemStyle`（`src/headless/overlays/context-menu.tsx:11`，经 `overlays/index.ts`）；`ShadowSpec`（`src/exports.ts:8` 显式 re-export 自 core）。
  - 反向：`index.d.ts:649-653` 声明 `ValueModel<T>`（对应源内部未 barrel 导出的 `ValueControlModel`），`:1091-1098` 的 `MenuItemDef` 在 `src` 中只是从 `@mygo-tsx/core` import 而非 mygoui 导出；手工维护的形状与命名已开始分叉。
  - `packages/core/index.d.ts:878-881` 只声明 `__mountComponent`/`__dispatchEvent`/`__flushForTests`，但 `packages/core/src/index.ts:1763,1770` 导出 `__mygo_export_dev_state`/`__mygo_restore_dev_state`（CLI 产物 `__mygo_export_dev_state` 依赖它们），声明缺失。
  - `packages/core/src/bridge.d.ts:5-17` 是独立手写的虚拟模块声明；运行时函数表在 `runtime/bridge.js:4-55`，契约变更时需三处（Go、JS、d.ts）同步，目前无漂移检查。
- 风险：用户按源码/README 导入公开类型或 helper 时，TS 使用 `index.d.ts` 会报不存在；反过来 `.d.ts` 会允许源码并不存在的导出；`packages/mygoui-tsx` 的 `exports.ts` 与 `index.d.ts` 已成为事实上的两套 API。简化轮次 3 只手工补了 core 的 `__flushForTests`，说明靠人工同步不可持续。
- 建议：短期补齐 13 + 2 个缺失声明，并在 `scripts/check-drift.mjs` 增加“barrel 可达导出 ⊆ d.ts”只读检查（可复用本次临时脚本思路）；中期把 `index.d.ts` 按域拆为 `types/*.d.ts` 或由声明文件拆分 re-export，保持 `package.json#types` 指向 `index.d.ts`；`bridge.d.ts` 与 `runtime/bridge.js` 的导出列表纳入同一检查。

#### H-4 `mygotsx.go` 与 `reconciler/session.go` 把生命周期、桥接、校验、诊断、DevState 混在单文件

- 证据（`mygotsx.go`）：
  - `:25-184` EngineOptions/类型别名/Engine/注册/源码共享缓存；`:186-272` ModuleSource/From*；`:274-408` MountOptions/ctxLock/`stagedDispatcher`/`stagedErrorRecorder`（Reload 暂存器）；`:410-472` ReloadStatus/DevStateSnapshot/Hooks/Instance/hostSession；`:474-514` hostSession 清理；`:515-737` readAndValidateSource/newSession/Load/lastSource/recordError；`:738-915` Stats/Diagnostics/Reload 尝试统计；`:915-946` Content/Render；`:947-1064` DevState；`:1065-1125` reload 错误阶段辅助；`:1126-1315` Reload（188 行）；`:1316-1375` Err/Close/Done/Wait。
  - 证据（`reconciler/session.go`）：`:20-112` 接口/Options/Session 字段（同一 struct 混合 JS 侧句柄表、UI 侧镜像、错误、关闭状态）；`:113-243` 生命周期/错误；`:244-292` 计数；`:295-363` bridge host/window size；`:365-569` op 校验与子树收集；`:570-846` 十个 host* 桥接函数、postBatch；`:857-934` UI 镜像；`:935-972` DevState；`:973-1010` 事件派发；`:1011-1124` Close/Done/Wait/参数辅助。
- 风险：这两个文件是公开 API 与 Reload 契约的核心路径，当前同时有暂存调度、回滚、错误阶段、DevState、窗口尺寸和计数，改一处容易影响其他契约；`mygotsx.go` 还是并行 HMR/绑定工作最可能修改的文件，单文件冲突面大；缺少按关注点的阅读边界。
- 建议：按 §4.3/§4.4 拆分 `engine.go` / `source.go` / `instance.go`（Load+生命周期）/ `reload.go` / `diagnostics.go` / `devstate.go` / `staging.go`，以及 reconciler 的 `session.go` / `bridge.go` / `validate.go` / `ui_mirror.go` / `devstate.go`。同包内移动不改变导出 API。**建议在绑定 v2 与 HMR 分支稳定后做，或由单一 owner 集中完成。**

### Medium

#### M-1 `packages/mygoui-tsx` 工具模块重复且分层错位

- 证据：
  - `src/utils.ts:43-52` 与 `src/headless/utils.ts:34-43` 的 `mergeStyle` 实现逐字相同；两处同名模块并存，调用方随机选择：`uiarc/button.tsx:4,8` 同一文件分别从 `../headless/utils` 取 `boolOf`、从 `../utils` 取 `mergeStyle/normalizeSize/propText`；`uiarc/checkbox.tsx:16` 用 `../headless/utils`；`components/badge.tsx:5`、`components/button.tsx:3` 用 `../utils`。
  - `src/headless/utils.ts:73-86` 放 `tokensOf`（依赖 `../appearance`、`../theme`）和 `controlMotion`（返回带 spring 的 `StyleSpec` 动画），但唯一调用方是 `src/uiarc/styles.ts:5,16`（`tokensOf`）和 `src/components/button.tsx:3,22`（`controlMotion`）。Headless 层按 `docs/02-architecture.md` 与 README 应“不依赖固定皮肤/主题”，这里却成了 UIArc/Theme 的宿主，层级方向倒置。
- 风险：同一个 `mergeStyle` 修一处漏一处；未来主题/动画默认修改需跨层找定义；Headless 纯度被工具函数破坏，后续抽取公共包时边界不清。
- 建议：合并为 `src/shared/reactive.ts`（`isSignalLike/readReactive/boolOf/strOf/isDisabled/renderChildren/renderTriStateChildren`）与 `src/shared/style.ts`（`mergeStyle/normalizeSize/controlMotion`），`src/headless/utils.ts` 与 `src/utils.ts` 仅保留兼容 re-export（或删除内部旧入口）；`tokensOf` 移入 `src/uiarc/styles.ts`（已有 `uiarcTheme` 也可替代它）或 `src/appearance.ts`。

#### M-2 Headless 5 个控件重复手写受控/非受控状态模型

- 证据：`src/headless/hooks.ts:19-45`（`useBoolControl`）、`:64-90`（`useValueControl`）已封装 controlled/uncontrolled + `tick` + write/sync；但以下 5 个控件仍各自复制 `internal/controlled/source/tick/read/write`：
  - `headless/controls/checkbox-group.tsx:58-80`（`signal<string[]>` 组选择 + `tick`）
  - `headless/controls/radio-group.tsx:39-64`
  - `headless/controls/slider.tsx:36-55`
  - `headless/controls/toggle-group.tsx:51-72`
  - `headless/controls/tri-state-checkbox.tsx:22-45`（`state` 三态映射）
- 风险：受控 `onChange`/Signal 写回、`defaultValue` 与重渲染 `tick` 语义在 6 份实现间容易分叉（历史上已出现 reactive props 只读一次等修复）；新增 Headless 控件继续复制模板。
- 建议：将 `useValueControl` 扩展为可接收自定义 normalize/equality（或新增 `useArrayControl`/`useTriStateControl` 薄封装），让上述 5 个控件改用共享 hook；保留原 props 形状与行为，补 `mygoui-tsx/test/components.test.mjs` 受控/非受控断言。

#### M-3 `uiarc` 多组件/大组件文件

- 证据：`src/uiarc/checkbox.tsx:20-245` 同时定义并导出 `UIArcCheckbox`（`:130`）、`UIArcTriStateCheckbox`（`:160`）、`UIArcCheckboxGroup`（`:198`），并含 `markGlyph/checkMark/checkLabel` 三个内部 helper；`src/uiarc/toggle.tsx:13-88` 同时导出 `UIArcToggle` 与 `UIArcToggleGroup`；`headless/controls/checkbox-group.tsx:48-192` 单函数 145 行。
- 风险：文件超出单组件约定，样式/状态复用范围不清；未来改 TriState 会触碰整个 Checkbox 文件；`uiarc/checkbox.tsx` 与 `components/checkbox` 搜索定位易混。
- 建议：拆为 `uiarc/checkbox.tsx`（主组件 + `checkbox-parts.tsx` 内部 glyph/label/checkMark）、`uiarc/tri-state-checkbox.tsx`、`uiarc/checkbox-group.tsx`；`uiarc/toggle-group.tsx` 从 `toggle.tsx` 拆出；`uiarc/index.ts` 导出路径保持（仍 `export *` 同目录），公共 API 不变。`headless/controls/checkbox-group.tsx` 若采用 M-2 的共享 hook，可把状态推导抽到 hook，组件函数降到可读范围。

#### M-4 CLI 与 scripts 单文件堆叠多职责

- 证据：
  - `packages/cli/src/cli.mjs:19-473`：usage/parseArgs（`:19-102`）、esbuild 插件与包装 virtual entry（`:104-144`）、`buildOnce`（`:160-199`）、`runBuild`（`:201-219`）、manifest 原子写（`:221-236`）、`runReloadCommand`（`:238-249`）、`runDev`（`:251-443`，193 行，含 rebuild/notify/schedule/fs.watch/poll/信号处理）、`main`（`:445-473`）。
  - `scripts/check-drift.mjs:1-706`：Markdown 扫描/链接检查（`:46-267`）、版本一致性（`:269-406`）、Gallery catalog 解析/计数（`:408-560`）、core 虚拟模块/typed bindings 检查（`:562-627`）、运行器（`:629-706`）；一个模块同时导出 15+ 个供 `check-drift.test.mjs` 使用的函数与 CLI 运行器。
  - `scripts/verify.mjs:60-231` 是约 170 行内联步骤表，`:253-312` 参数/选择，`:327-466` 运行与汇总；`scripts/test-core.mjs`/`test-mygoui.mjs` 各自重复 esbuild+temp+spawn 运行模式（`:1-55`）。
- 风险：增加一个 CLI 选项或一条漂移检查都要改大文件；CLI dev 逻辑难以单测（目前主要靠 Go 集成测试启动子进程）；`check-drift` 单模块失败定位和扩展成本高；无 ESLint 且 `.mjs` 不在 tsc 检查。
- 建议：CLI 拆为 `cli.mjs`（入口/路由）、`args.mjs`（parseArgs/usage）、`build.mjs`（makePlugin/buildOnce/formatBuildError）、`dev.mjs`（runDev/rebuild/manifest/notify/watch）；scripts 拆为 `lib/markdown-links.mjs`、`lib/versions.mjs`、`lib/gallery-catalog.mjs`、`lib/core-virtual.mjs`、`check-drift.mjs`（runner + re-export），`verify-steps.mjs` 存放步骤表；`test-core`/`test-mygoui` 可共用 `scripts/lib/bundle-run-test.mjs`。保持 `npm run` 脚本名与 `check-drift.mjs` 的导出口不变（`check-drift.test.mjs` 直接 import 这些函数）。

#### M-5 测试文件按 Phase 聚合、单测试过长、helper 重复

- 证据：
  - 根包测试 21 文件 5,941 行；`phase2_reload_errors_test.go:49-740` 实际包含 Reload 基础（49-143）、错误卡片（144-267）、DevMode 严格/Release 降级（268-433）、Widget 多引擎隔离（434-498）、Bridge 错误（499-540）、全部结构化错误码（541-571）、Reload metrics（572-597）、**CLI dev watch/notify/manifest（598-740）**——文件名与内容明显不符；`phase2_components_test.go:29-563` `TestPhase2Components` 535 行单函数 + `:565-789` 其他组件测试。
  - `phase4_reload_contract_test.go:67-330` 失败矩阵 264 行、`:364-524` 错误覆盖层、`:526-638` 并发/Close；`phase3_graphics_test.go:35-300` 图形测试；`examples/mygoui-tsx-gallery/gallery_test.go:28-819` `TestGalleryHeadless` 792 行；`lab_test.go:93-944` 852 行；`examples/smoke-window/smoke_test.go:32-967` 936 行；`examples/mygoui-tsx-gallery/smoke_test.go:23-336` 场景 + `:337-589` 整套 automation socket 客户端/tree 辅助混在同一文件。
  - MJS 单测：`packages/core/test/core.test.mjs` 859 行，按注释分段包含 Reactive（`:67`）、WindowSize（`:168`）、Components（`:192`）、Show（`:271`）、For（`:320`）、Input（`:442`）、Phase2 descriptors（`:472`）、Phase3 descriptors（`:567`）、Controlled writeback（`:658`）、Dynamic defaults（`:710`）、Signal text（`:743`）、Style getters（`:772`）、Static/dynamic（`:798`）、DevState（`:834`）。
  - 重复 helper（逐字相同）：
    - `phase2_reload_errors_test.go:741-747` `readFileMaybe` ≡ `phase4_devbridge_test.go:322-328` `p4ReadFileMaybe`。
    - `phase3_archive_test.go:48-78` `rewriteArchiveEntry` ≡ `phase4_reload_contract_test.go:332-362` `rewriteZipEntry`。
  - `internal/testwait` 已存在，但根测试仍有手写轮询循环：`mygotsx_lifecycle_test.go:28-45` `waitText`、`mygotsx_integration_test.go:51-68` `waitFrameUntil`（后者与 `test_helpers_test.go:13-16` `waitCond` 语义/签名重复）；`phase3_graphics_test.go:302-336` `waitRenderError`/`waitFind` 也是同类轮询；`examples/*` 保留的 `waitFor` 是 `testwait.Wait` 薄包装，符合简化轮次 3 记录，可接受。
- 风险：失败定位差，巨型测试难以并行/局部运行；Phase 命名让新测试不断堆进 `phaseN_*` 文件；重复 helper 导致超时/错误文案再次漂移；CLI dev 测试放在 root 包使 Go 测试耦合 Node CLI 生命周期。
- 建议：先做低风险删除重复 helper（`readFileMaybe`/`rewriteZipEntry` 统一到 `test_helpers_test.go` 或 `internal/testwait` 旁新增 `internal/testutil`；`waitFrameUntil`→复用 `waitCond`；`waitText`/`waitRenderError` 改调 `testwait.Wait`）。再按域拆文件（P1/P2）：根包改为 `reload_test.go`、`reload_contract_test.go`、`error_card_test.go`、`devmode_test.go`、`widgets_isolation_test.go`、`cli_dev_test.go`、`components_basic_test.go` 等（保留历史 Phase 测试的内容，只重命名/迁移 subtest，不改断言）；`TestPhase2Components`/`gallery_test.go`/`lab_test.go` 把长场景拆成 `t.Run` 场景子测试或 helper；`gallery/smoke_test.go` 把 `galleryClient`/`galleryTree`/`galleryLogs`/`galleryEnv`（`:337-589`）移到 `automation_client_test.go`；`core.test.mjs` 拆为 reactive/jsx/control-flow/inputs/devstate 多个测试文件，更新 `scripts/test-core.mjs` 扫描列表。

#### M-6 示例 `main.go` 重复与职责混杂（含 quickstart 协同项）

- 证据：
  - `findUI` 在 9 个示例 `main.go` 中复制，结构相同仅示例目录名/提示文案不同：`examples/counter/main.go:24-47`（候选列表还重复出现两次 `examples/counter/dist/ui.js`，`:31` 与 `:33`）、`custom-widget/main.go:31-53`、`dev-state/main.go:31-53`、`launcher/main.go:262-284`、`mygoui-tsx-gallery/main.go:31-53`、`smoke-window/main.go:117-139`、`typed-bindings/main.go:70-92`、`visuals/main.go:29-51`、`workbench/main.go:29-51`。
  - `examples/smoke-window/main.go:33-42` 内嵌 broken TSX 字符串夹具；`:44-115` timing 结构、事件日志与 JSON 报告写盘；`:141-333` `main` 混合 watchdog 定时器、MyGo 菜单（Smoke Reload/Close）、automation 回调和加载/Reload 流程。
  - `examples/launcher/main.go:35-220` 混合 host 状态/Stream/清理计数、widget 注册、host module 注册；`:221-260` 插件夹具与加载；`:286-412` `main`。
  - `examples/typed-bindings/main.go:29-118` 清理追踪 service + `main` 仍可接受，但同样复制 `findUI`。
- 风险：查找 UI 产物的路径优先级/错误文案 9 份独立演化；`smoke-window/main.go` 中测试专用夹具与生产示例逻辑混放，示例入口难读；`launcher` 属于较重示例，main 过长。注：`quickstart` worker 正在另一个 worktree 收敛 examples API，**本项不要求在本轮修改**，应在 quickstart 合并后统一处理，避免与它在 `examples/*/main.go` 冲突。
- 建议：在 `examples/internal/exampleui`（Go `internal` 规则允许 `examples/*` 导入）提供 `FindUI(appDir, buildHint string) (string, error)` 或 quickstart 已引入的等价 helper；各示例删除本地 `findUI`（9 处）。`smoke-window` 拆 `fixtures.go`（broken TSX）、`report.go`（timing/写报告）、`menu.go`（Smoke 菜单）、`main.go`；`launcher` 拆 `host.go`（launcherHost/registerWidgets/registerHostModule）、`plugins.go`、`main.go`。验收：示例构建/无头测试通过，行为与报告 JSON 字段不变。

#### M-7 扩展/工具包中的大文件可拆但优先级次于 High

- 证据与拆分方向：
  - `registry/service.go:120-284` 反射绑定/方法包装；`:285-410` 类型与 struct 校验；`:411-557` `decodeValue`；`:558-880` 编码 + numeric parsing/范围校验 + 工具函数。878 行同时承担运行时绑定、类型校验、双向转换、数字边界解析；建议按 §4.5 拆 `service.go` / `service_validate.go` / `service_decode.go` / `service_encode.go`（`registry/service_test.go` 896 行也按同域拆测试）。**注意：`main` 的 typed-bindings v2 正在改 `registry/service.go`、`registry/registry.go`，等其稳定后再做。**
  - `registry/registry.go:85-99,258-312` 把虚拟 host module JS 源码生成与注册表混放；可拆 `hostmodules.go`。
  - `bindinggen/bindinggen.go:69-188` 生成入口/`go list`/导出数据加载；`:189-333` 服务发现/注释/导出 importer；`:334-544` Go→TS 类型映射；`:545-773` 声明发射/命名/JSDoc。774 行单一职责较多但四段清晰，拆为 `bindinggen.go` / `discover.go` / `typemap.go` / `emit.go` 可提升可读性；**注意：`main` 的 v2 正在改该文件。**
  - `archive/archive.go:45-166` 格式常量/类型；`:167-389` Create/Sign/Bytes/Write/WriteFile；`:389-519` Read；`:520-712` Verify/Open/manifest/path/atomic IO；`archive/cli.go:29-318` CLI 子命令与 PEM/raw 密钥解析混放。建议拆 `archive.go`（格式/创建/签名/写入）与 `verify.go`（读取/验证/校验）、`keys.go`（PEM/raw 密钥）、`cli.go`（仅 CLI）。
  - `runtime/script.go:23-97` 类型/构造；`:98-176` current/failure/InLoop/wrapHostFuncs；`:177-274` Start/setupGlobals/isFatal；`:275-374` `runOnLoopSync`；`:375-519` hook 解析/Call/PostCall；`:520-589` 错误/清理/Close。589 行内聚度尚可，但 HostFunc 包装、事件循环任务、导出调用可拆 `hostfuncs.go`/`call.go`；**正在被绑定 v2 修改，延后。**
  - `examples/launcher/main.go`/`smoke-window/main.go`/catalog 之外的示例已按小文件组织，无需大改。
- 风险：这些文件多为单一子系统，拆分收益低于 H-1/H-2/H-4；但 `service.go`/`bindinggen.go` 已接近 900 行，后续新增类型能力会继续膨胀。
- 建议：列为 P1/P2，按冲突避让顺序（先 archive 与 scripts，再等绑定 v2 合并后的 registry/bindinggen/runtime）。

#### M-8 工具链与生成物边界缺口

- 证据：
  - `package.json:33-36` 只有 esbuild/typescript devDependencies，无 ESLint/Prettier/格式检查；仓库无 `.eslintrc*`/`eslint.config.*`/`.prettierrc*`（`git ls-files` 未见）。
  - `tsconfig.json:19-27` `include` 只覆盖 `examples/**/*.tsx`、`examples/**/*.d.ts`、`core/*.d.ts`、`core/src/**/*.ts`、`mygoui-tsx/*.d.ts`、`mygoui-tsx/src/**/*.ts(x)`；**不包含** `packages/cli/src/cli.mjs`、`scripts/*.mjs`（`checkJs` 未开），CLI 与脚本无类型/lint 门禁；`tsconfig.typed-bindings.json:6-11` 也只覆盖 typed-bindings。
  - `scripts/build-core.mjs:15-35` 直接 `esbuild build` 后 `copyFileSync` 到 `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js`，生成文件首行只有 `// packages/core/src/index.ts`，无“自动生成，勿手改”提示；`packages/core/src/bridge.d.ts`、`runtime/bridge.js`、Go `reconciler/session.go` 的桥接函数表三处手工同步，无契约检查。
  - `runtime/core_virtual.js`、`jsx_runtime_virtual.js` 已正确视为生成物（drift 由 `check:drift` 校验），`examples/typed-bindings/src/host-bindings.d.ts` 是生成并提交的声明（有 `--check`），边界基本正确；但缺少 `DO NOT EDIT`/生成命令标示，容易被新成员手改。
  - 历史 `experiments/`（8 文件 2134 行，含 `*_test.go`）仍在默认 `go test ./...` 范围内；`docs/notes` 说明其是 Phase 0/1 spike 参考，若继续保留可接受，但应明确“仅历史记录，不随产品 API 演进”，或在文档/脚本中显式排除默认验证。
- 风险：没有统一风格/静态规则，TS 与 MJS 的导入排序、命名、未使用变量、any 使用靠人审；`.mjs` 改变量名/参数时无类型检查兜底；公共导出与生成物漂移仍靠人工发现。
- 建议：增加轻量 ESLint flat config（至少覆盖 `packages/**/*.{ts,tsx,mjs}`、`scripts/**/*.mjs`，规则先只开 `no-unused-vars`/`no-undef`/import 分组风格，避免一次性大改）或至少 `prettier --check`；在 `scripts/build-core.mjs` 的 esbuild `banner` 写入 `/* AUTO-GENERATED by scripts/build-core.mjs; DO NOT EDIT */` 并提交同步生成物；`check-drift` 增加 barrel 导出面比对（见 H-3）；在 `docs/development.md` 明确 `.mjs` 不写类型但保持可读与 Node 23 兼容，或为 `packages/cli`/`scripts` 增加 `// @ts-check` + JSDoc 逐步纳入检查。

### Low

#### L-1 导出 Go 符号的 doc comment 少量缺失

- 证据：脚本统计非测试生产 Go 导出顶层符号 198 个，189 个有紧邻 doc comment；缺失 9 个均为 `archive/archive.go:55-66` 的一组导出常量（`SignatureName`, `ResourcesPrefix`, `MaxArchiveBytes`, `MaxModuleBytes`, `MaxResourceBytes`, `MaxManifestBytes`, `MaxSignatureBytes`, `MaxResources`, `MaxPathLength`）。其余公开核心包（`mygotsx.go`、`protocol`、`reconciler`、`adapter/mygo`、`devbridge`）导出 API 注释覆盖率良好。
- 风险：`go doc`/godoc 展示不完整，常量的格式/上限依据需要读实现；属于小修。
- 建议：给常量组补组级 doc comment 或逐条短注释，说明单位/用途。

#### L-2 兼容 shim 与命名对称性 / 小魔法数字

- 证据：`packages/mygoui-tsx/src/index.tsx:1` 与 `src/index.ts:1-3` 是同一 barrel 的双入口；`src/theme.ts:1-2` 是 `theme/index.ts` 兼容入口；`src/components/button.tsx:1-5` 是 `UIArcButton` 的兼容重导出（注释已说明）。这些是有意的向后兼容，不是错误，但 `package.json`/README 中未标“deprecated/下个大版本移除”策略。`packages/mygoui-tsx/src/headless/controls/tri-state-checkbox.tsx` 与 `uiarc/checkbox.tsx` 内嵌 TriState 两种命名布局；`adapter/mygo/headless_helpers.go:53-174` 122 行 role switch 可用 map 表驱动；`examples/counter/main.go:31-35` 重复候选路径。
- 风险：兼容入口长期保留会让人误以为两套入口有不同实现；命名/布局不对称增加搜索成本；switch 表可断言性弱。
- 建议：在 shim 首行标 `// Backward-compatible re-export; remove after v0.x` 并在 `docs/development.md` 记录移除策略；`uiarc` 拆分后统一 `tri-state-checkbox.tsx`/`checkbox-group.tsx` 文件名与导出组件同名（`UIArcCheckboxGroup` 对应文件）；`parseAccessRole` 改为 `map[string]ui.AccessRole`（并在 `init` 或包级变量中一次构建，测试可遍历），同时修 `examples/counter/main.go` 重复路径（在 M-6 统一 helper 时自然消失）。

#### L-3 根测试残留轮询 helper（简化轮次 3 未清尾）

- 证据：`mygotsx_lifecycle_test.go:28-45` `waitText` 与 `mygotsx_integration_test.go:51-68` `waitFrameUntil` 手写 3s/5ms 轮询；`waitFrameUntil` 与 `test_helpers_test.go:13-16` `waitCond` 完全同义；`phase3_graphics_test.go:302-336` `waitRenderError/waitFind` 使用自定义循环。另 `mygotsx_service_test.go` 中也有个别 `time.Sleep` 等待（属测试时序，可保留但要说明）。
- 风险：`internal/testwait` 已统一的错误文案/超时策略在这几处再次分叉；`waitFrameUntil` 是可直接删除的重复函数。
- 建议：`waitFrameUntil` 删除并调用 `waitCond`；`waitText` 改为 `testwait.Wait` 内联/封装；`waitRenderError`/`waitFind` 若无法用 `Wait` 表达（需要返回结果）则在 `testwait` 增加泛型/返回值 helper 或保留但在 `test_helpers_test.go` 集中并注释原因。纳入 M-5 的测试整理一并做。

#### L-4 历史实验目录与 Phase 命名

- 证据：`experiments/phase0/{moejs,mygo,threading,spike}` 与 `experiments/phase1/renderer_spike_test.go` 共 8 文件 2134 行，是 Phase 0/1 的历史 spike（`docs/notes/phase0-validation.md:8,32`、`p1-5a-renderer-spike.md:7,13` 有记录）；根测试大量 `phase2_*`/`phase3_*`/`phase4_*` 命名。
- 风险：历史实验与当前产品测试一起进入 `go test ./...`，增加验证时长，也弱化当前架构的领域命名。
- 建议：保留实验作为历史证据可以接受，但在 `docs/development.md` 或脚本中标注其定位（历史 spike，不随新 API 更新；如需可用 build tag 排除默认 `go test ./...` 或保留但接受）；新测试改用领域命名（M-5）。

---

## 4. 拆分方案（高优先级文件）

> 原则：**同包/同模块内移动符号，保持导出名与行为不变**；每次拆分后跑对应包测试、类型检查与 drift 检查；生成物通过 `npm run build:core` 统一再生成，不手改 `runtime/*_virtual.js`；不为拆而拆，数据/常量表与小型兼容 shim 不强行拆。

### 4.1 `adapter/mygo`（最高优先，冲突最小）

目标文件结构（建议在 `adapter/mygo` 包内新增）：

| 目标文件 | 大致移动符号/行范围 | 职责 |
| --- | --- | --- |
| `adapter.go` | `Options`（34-45）、`Adapter` 结构/`NewAdapter`（472-545）、`ApplyBatch`/`ApplyOp`（738-962）、`BeginSession`/`SetOnEvent`/SetOnReload/counters（551-589）、`SetRoot`/`markRootReady`/`isBuiltin`（546,983-1007）、`maybeRebuildForBinding`（962-981）、`ApplyBatch` 入口 | 适配器公共面与 op 入口分发 |
| `record.go` | `NodeRecord` 结构（47-138）、`newRecord`（162-173）、`dynamicSet`（151）、各 `r.xxx()` 懒信号访问器（174-455）、`equalIDs`（139-150）、`children` 信号访问器（447-455） | UI 节点记录及懒信号 |
| `lifecycle.go` | `SetOnWindowSize`/`WindowSize`/`PushWindowSize`/`setWindowSize`/`bindWindowSize`/`Post`/`bindContext`/`SetReloadInfo`/`refreshErrorDetail`/`Render`（597-737）、`removeRecord`/`disposeRecord`/`Cleanup`/`dispatchEvent`/`safeCall`（2206-2286） | UI 线程生命周期、窗口尺寸、清理与事件派发 |
| `props.go` | `propRule`/`keySet`/`commonProps`/`appendKeys`/`allowedProps`（1009-1080）、`propAllowed`/`toHandle`/`propSignal`/`setPropValue`/`controlledProps`/`resetProp`/`applyProp`/`applyPropRev`（1080-1974） | 属性白名单、校验与写回；把 `applyPropRev` 进一步按域拆为 `applyPrimitiveProp`（text/label/placeholder/disabled/hidden/role/mixed/access*/focus*/数值/value/checked/open/selected/size）、`applyDataProp`（options/labels/items/sections/expanded/columns/rows）、`applyMediaProp`（svg/content/src/fit/commands/width/height）、`applyOverlayProp`（anchor/placement/align/offset/orientation/percent/keepScrollbars/scrollbar/rowHeight/key/keyName/hotkey/mods/message/title/description/type/id/timeout）、`applyThemeProp`（theme/accent/spacing/palette）、`applyShaderProp`（委托 graphics）；`resetProp` 同步复用这些分支的默认值 |
| `theme.go` | `applyAuxStyle`/`recomputeTheme`/`applyThemePalette`/`spacingThemeKey`/`LookupThemeSpacing`/`resolveThemeColor`（1946-2158）、`decodeImageProp`（2158-2205，如不想与 theme 放一起可放入 `renderer_media.go`） | 主题/局部覆盖/颜色解析 |
| `renderer.go` | `styleAttr`/`styleSignalAttr`/`gridAttr`/`common`/`widgetCommon`/`applyCommon`/`click`/`buildChildren`/`buildPane`（158-414）、`buildNode` 骨架（415-1071 改为按 type 调下列 builder）、`applyImageFit`（1073-1086） | 渲染主入口与通用属性 |
| `renderer_basic.go` | `buildNode` 中 Box/Column/Row/ScrollView/ButtonBase/Text/Button/Input/ErrorCard/Grid/Split 等基础布局 case（从 415-1071 拆出对应 case body） | 基础控件构建 |
| `renderer_controls.go` | Tabs/TabsBase/ComboboxBase/Select/Sidebar/List/Table/Tree/Toggle/Checkbox/Switch/CheckboxBase/SwitchBase/ToggleBase/RadioGroup/RadioBase/Slider/Icon/Image/Badge/Spinner/Divider/Progress/Shortcut/ThemeProvider 的构建；以及 `buildSidebar`（1141-1176） | 官方控件映射 |
| `renderer_overlays.go` | Popover/PopoverBase/Dialog/DialogBase/Menu/Toast 构建（含 `panelCommon`/`buildToast` 397-414,1177-1201）、`watchBoolChange`/`watchIndexChange`/`watchOpenChange` | 覆盖层构建与原生变更观察 |
| `widget.go` | `widgetContext`（20-112）、`buildWidget`（1088-1116）、stream 订阅/清理 | 自定义 Widget 适配 |
| `parsers.go` | `parseScrollbarStyle`（1202-1245）、`parsePlacement`（1246-1280）、`parseShortcut`（1281-1333）、`parseKeyName`（1338-1392）、`r2s`（1393-1403）、`protocolErrorString`（1334-1337） | 非样式值解析 |
| `errorcard.go` | `buildInlineError`（1404-1418）、`buildErrorCard`（1419-1451）、`formatErrorDetail`（1452-1531）、`trimStack`（1532-1548） | 错误卡片/诊断文本 |
| `style.go` | 保留 `compileStyleAttrs` 调度（371-722）+ `compileStyleSpec`/`styleCacheKey`（1034-1052）；把颜色/长度/枚举解析（18-369）移到 `style_values.go`，transition/spring/easing（731-1033）移到 `style_motion.go`（或 `motion.go`） | 样式编译入口 |
| `style_values.go` | `colorTokens`/`resolveColor`/`resolveBaseColor`/`isHexString`/`asFloat`/`asBool`/`asString`/`parseAlignment`/`alignmentAttr`/`asLength`/`asFontWeight`/`parseCursorShape`/`asOverflow`/`parseShadow`/`asShadowAttr` | 样式标量解析 |
| `style_motion.go` | `matchID`/`compileTransition`/`transitionDuration`/`compileSpring`/`compileEasing`（726-1033） | 动画/过渡编译 |
| `data.go` | 数据模型（17-66）、相等函数（68-112）、any 拆包/字符串数组/对象（114-227）、`parseListItems`/`parseTableItems`/`parseTableColumns`/`parseTreeItems`/`parseTreeNodes`/`parseSidebar`/`parseMenuItems`（228-572）、`styleAlign`（827-846） | 列表/表格/树/侧栏/菜单数据解析 |
| `track.go` | `parseTrackList`/`parseTrackObject`/`splitTrackTokens`/`parseTrackString`/`parseRepeatToken`/`parseSingleTrack`（573-826） | Grid TrackList 解析 |
| `graphics.go` | `const` 上限/`canvasOp`/equality/`parseCanvasCommands`/`parseCanvasOpList`/`canvasNum`/`canvasColor`/`drawCanvasOps`/`buildCanvas`（29-308,649-681） | Canvas 命令与构建 |
| `shader.go` | `presetShaderSources`（309-368）、uniform 白名单/校验/默认/映射/颜色/blur（401-595）、`applyShaderProp`（448-508）、`buildShaderBox`（596-648）、`compilePresetShaders`/`presetShader`（370-400） | Shader 预设与受控 ShaderBox |
| `headless_helpers.go` | `ancestorOf`/`floatProp`/`parseOrientation`/`parseAccessRole`（可改 map）/`modsList`/`pointerKindName`/`keyNameOf` | Headless 辅助；可保留单文件，或改名为 `helpers.go` |

按实际拆分可先做 3 个提交降低风险：① `record.go` + `style_values.go` + `style_motion.go` + `data.go`/`track.go` + `graphics.go`/`shader.go`（纯移动）；② `renderer.go` 拆 builder/parsers/errorcard；③ `adapter.go` 拆 lifecycle/theme/props 并把 `applyPropRev`/`resetProp` 方法化（行为不变，补 `adapter/mygo/adapter_test.go` 已有用例通过）。

- 兼容性影响：同包内移动，`adapter/mygo` 导出面 `Adapter`/`Options`/`NodeRecord`/`NewAdapter`/`View` 等全部保留名称与签名；`reconciler` 只依赖 `Applier` 接口与 `mygo.ReloadInfo`；无 Go import path 变化。仅新增文件的 `package mygo`。
- 验收标准：`go fmt`/`go vet ./adapter/mygo`; `CGO_ENABLED=0 go test ./adapter/mygo`; `CGO_ENABLED=0 go test ./...`；`go test -race ./adapter/mygo`（可选）；`npm run check:drift` 不受影响；不修改 `runtime/*_virtual.js` 与 TS 声明。

### 4.2 `packages/core/src/index.ts`

目标结构：

| 目标文件 | 移动内容（当前行范围） |
| --- | --- |
| `src/index.ts` | 只保留顶部模块注释 + meta 常量（15-18）+ `export * from ...` 各模块（并保留 `export { jsx, jsxs, jsxDEV, Fragment }` 等原有名字），确保 `@mygo-tsx/core` 公开导出名/顺序语义不变；`jsx-runtime.ts` 仍 `export { jsx, jsxs, jsxDEV, Fragment } from "./index"`（或改从 `./jsx` 导出但保持结果一致） |
| `src/reactive.ts` | 错误上报（25-39，依赖 bridge reportError）、Owner/cleanup（44-124）、Signal/Subscriber/Effect/memo/batch/scheduler（125-397）、值适配 `captureValue/normalizeText/captureText/resolveStyleGetter/captureStyle/isSignalLike/toTextProp`（203-255, 529-552） |
| `src/bridge.ts` | `__mygo_bridge` imports、op 缓冲 `opsPending/bufferedOps/nextNodeId/queueOp/op* /flushOps`（398-466）、callback id 表（1191-1192）与 windowSize 桥接/信号（1194-1251）或把 windowSize 留 `window.ts` |
| `src/style.ts` | `styleCache`/`stableStringify`/`hasStyleFieldGetters`/`resolveStyleSpec`/`internStyle`（466-527） |
| `src/jsx.ts` | `jsx`/`jsxs`/`jsxDEV`/`widget`/`host`（552-597） |
| `src/components/basic.ts` | 布局/文本/按钮/输入/基础控件函数（Box..Input 等 599-860 中基础部分） |
| `src/components/controls.ts` | Toggle/Checkbox/Switch/RadioGroup/RadioBase/Slider/Select/ComboboxBase/Tabs/TabsBase/Sidebar/List/Table/Tree 等（595-790 对应部分） |
| `src/components/overlays.ts` / `src/components/graphics.ts` / `src/components/theme.ts` / `src/components/controlflow.ts` | Popover/Dialog/Menu/Toast/Shortcut/ThemeProvider；Svg/Canvas/ShaderBox；Badge/Spinner/Divider/Progress/Icon/Image 等按域归类（或一个 `components/index.ts` 再按域拆，避免碎片过细） |
| `src/host.ts` | `Entry`/`HostNode`/`CompositeEntry`/`ShowEntry`/`ForEntry`、`syncNodeChildren`、`normalizeDescriptor`/`mountChildrenInto`/`mountDescriptor`、`mergeAnimStyle`/`resyncControlledProps`/`mountHostEntry`/`mountTextEntry`/`mountTextValue`/`mountShowEntry`/`mountForEntry`/`mountDynamicEntry`、回调表（862-1724） |
| `src/devstate.ts` | `DevStateProvider`/`defineDevState`/`__mygo_export_dev_state`/`__mygo_restore_dev_state`（1722-1785） |
| `src/entry.ts` | `__mountComponent`/`__dispatchEvent`/`__flushForTests`（1787-1846） |

模块依赖方向：`reactive`（无 host/bridge 依赖，错误上报只能注入/回调避免循环）→ `bridge`（依赖 reactive/style? bridge 的 reportError 可独立或从 `reactive` 注入）→ `style`（依赖 reactive 的 getter 捕获）→ `jsx`（依赖 reactive/style）→ `components` → `host`（依赖以上）→ `devstate`/`entry`。若 `reactive.ts` 需 `reportError`，建议把 `reportError` 放 `bridge.ts` 并由调用方传入，或保留 `errors.ts` 最小模块（注意避免循环 import）。实现细节：esbuild 打包后所有模块被内联为单文件，按现有 `build-core.mjs` 入口 `packages/core/src/index.ts` 自动产出 `runtime/core_virtual.js`；`jsx-runtime.ts` 入口同样从 barrel 导出。

- 兼容性影响：保持 `packages/core/src/index.ts` 存在且导出名完整（可用临时脚本比对拆分前后 `Object.keys`/导出列表与 `index.d.ts` 名称集合）；`packages/core/src/jsx-runtime.ts` 路径不变；`packages/cli/src/cli.mjs:10-13` 的解析路径不变；`packages/core/package.json` `main`/`exports` 不变。若将 `index.d.ts` 同步拆分（见 H-3），`package.json#types` 仍指向 `index.d.ts` barrel。
- 验收标准：`npm run typecheck:examples`；`npm run test:core`；`npm run build:core` 后检查 `git diff runtime/core_virtual.js runtime/jsx_runtime_virtual.js` 仅应为等价 bundle（若有注释/顺序差异，接受前需确认导出与测试一致；通常提交新生成物）；`npm run test:mygoui`；`npm run build:examples`（至少 gallery/typed-bindings）；Go `runtime` 测试（`go test ./runtime -count=1`）；`npm run check:drift`。不要手改 `runtime/*_virtual.js`。

### 4.3 `mygotsx.go`

| 目标文件 | 移动符号/职责 |
| --- | --- |
| `mygotsx.go` | 保留包文档/公开类型别名/`EngineOptions`/`DefaultMemoryLimit`/`DefaultExecTimeout` 或改为仅包文档 + re-export 注释；建议保留 `EngineOptions`/别名在 `mygotsx.go` 便于入口发现，把 Engine 实现移 `engine.go` |
| `engine.go` | `Engine`（84-98）、`maxSharedSources`/`maxSharedSourceBytes`、`sharedSource`（100-133）、`NewEngine`（135-147）、`RegisterWidget`/`RegisterModule`/`RegisterService`/`NewStream`（151-184） |
| `source.go` | `ModuleSource` 与 `FromArchiveBytes`/`FromPackageFile`/`FromBytes`/`FromBytesNamed`/`FromFile`（186-272） |
| `reload_staging.go` | `ctxLock`（283-314）、`stagedDispatcher`（316-379）、`stagedErrorRecorder`（380-405） |
| `types.go` | `ReloadStatus`（406-422）、`DevStateSnapshot`/`DevStateHooks`（423-447）、`Instance` 结构（449-472）、`hostSession`（474-489）、`InstanceStats`/`InstanceDiagnostics`（742-793） |
| `instance.go` | `hostSession` 方法/`runCleanupsLocked`（480-514）、`readAndValidateSource`/`newSession`（515-615）、`Load`（616-696）、`storeLastSource`/`lastSource`/`recordError`（697-737）、`ID`、`Content`/`Render`（738-741,915-946）、`Err`/`Close`/`Done`/`Wait`（1316-1375） |
| `reload.go` | `Instance.Reload`（1126-1315）、`reloadSourceStage`/`cancelReloadError`（1065-1125）、`nextReloadAttempt`/`finishReloadAttempt`/`syncReloadInfo`/`adapterReloadInfo`（800-850） |
| `diagnostics.go` | `ReloadStatus`/`Diagnostics`/`Stats`（794-914） |
| `devstate.go` | `EnableDevState`/`DisableDevState`/`devStateConfig`/`cloneHostState`/`wrapStateError`/`exportDevStateLocked`/`ExportDevState`/`RestoreDevState`（947-1064） |

- 兼容性影响：全部同包 `mygotsx`，公开类型/方法/函数名不变；测试文件（根包 `*_test.go`）无需改导入；`reconciler.NewSession` 参数不变。建议保留原 `mygotsx.go` 的包注释在 `mygotsx.go` 首行，避免 godoc 包说明丢失。
- 验收标准：`gofmt -l .`、`go vet ./...`；`CGO_ENABLED=0 go test . -count=1`；`CGO_ENABLED=0 go test ./... -count=1`；重点跑 `TestReload*`/`TestDevState*`/`TestPhase4*`；`npm run check:drift`（文档/版本检查）、不触碰 `runtime/*_virtual.js`。

### 4.4 `reconciler/session.go`

| 目标文件 | 移动内容 |
| --- | --- |
| `session.go` | `Dispatcher`/`Applier`/`Options`/`callbackRef`/`Session` 结构（20-112）、`NewSession`（113-158）、`Mount`/`RootID`/`Err`/`SetOnError`/`reportError`/`isStructured`（159-243）、计数器（244-293）、`DispatchEvent`（973-1010）、`Close`/`Done`/`Wait`（1011-1076） |
| `bridge.go` | `bridgeHost`（295-311）、`hostWindowSize`/`hostSubscribeWindowSize`/`DispatchWindowSize`/`hostReportError`（312-364）、全部 `hostRegisterStyles`/`hostCreateNode`/`hostCreateText`/`hostSetProp`/`hostInsertChild`/`hostRemoveChild`/`hostAddEvent`/`hostRemoveEvent`/`hostBatchCommit`（570-845）、`argString`/`toUint32`/`argUint32`（1078-1124） |
| `validate.go` | `validateAndTrack`/`collectSubtree`/`validateValueDepth`（365-569） |
| `batch.go` | `postBatch`/`applyBatchOnUI`/`updateUIMirror`（846-934） |
| `devstate.go` | `ExportDevState`/`RestoreDevState`（935-971） |

- 兼容性影响：`reconciler` 包内移动，接口/结构/导出方法不变；`adapter/mygo` 依赖 `Applier`/`Dispatcher` 不变。
- 验收标准：`go test ./reconciler -count=1`；`CGO_ENABLED=0 go test ./... -count=1`；`go vet`/gofmt；重点跑根包 `TestReload*`、`TestPhase4*`、`TestBridge*`。`reconciler` 与 `mygotsx` 拆分建议同一窗口完成以减少中间态（或先做 `reconciler` 再做 `mygotsx`）。

### 4.5 其他可执行拆分（Medium/P2）

- `registry/service.go`：`service.go` 保留类型/生命周期/`buildServiceExports`/`validateServiceValue`/`rejectValueWithPointerMethods`/`bindMethod`/`validateType`/`validateStruct`（19-410）；`service_decode.go` 移 `decodeValue`（411-557）与 `parseSigned`/`parseSignedFloat`/`checkSignedRange`/`parseUnsigned`/`parseUnsignedFloat`/`checkUnsignedRange`/`parseFloat`（681-878）；`service_encode.go` 移 `encodeValue`/`isEmptyValue`/`sortedKeys`/`describeValue`（558-680）。`registry/registry.go` 把 `fallbackGlobalSeq`/`randomGlobalName`/`BuildHostModules`（85-99,258-312）移到 `hostmodules.go`。验收 `go test ./registry ./cmd/...`；**等 main 绑定 v2 合并且无并行修改后**。
- `bindinggen/bindinggen.go`：`bindinggen.go`（Options/Generate/load* 30-188）、`discover.go`（189-333）、`typemap.go`（334-544）、`emit.go`（545-773）。验收 `go test ./bindinggen ./cmd/mygotsx-bindings` + `go run ./cmd/mygotsx-bindings --check`；需等 v2 合并。
- `archive/`：`archive.go`（格式/常量/types/Create/Sign/Bytes/Write/WriteFile 45-388）、`verify.go`（Read/ReadFile/Verify/Open/manifest/path/decode/atomic/read/pathDir 389-712）、`keys.go`（`loadPrivateKeyFile`/`loadPublicKeyFile`/`ParsePrivateKey`/`ParsePublicKey`/`decodeRawKey` 从 `cli.go` 224-318 移出）、`cli.go`（多值 flag/RunCLI/pack/verify/keygen 18-222）。验收 `go test ./archive ./cmd/mygopkg`，golden/篡改用例不变。
- `packages/mygoui-tsx` 工具/hook/组件（M-1/M-2/M-3）与 `.d.ts`（H-3）：
  - `src/shared/reactive.ts` + `src/shared/style.ts`；旧 `src/utils.ts`/`src/headless/utils.ts` 只 re-export（保留任何可能的外部 Deep import 兼容，虽然包未声明深导出）；`uiarc/styles.ts` 删除对 `../headless/utils` 的依赖，`tokensOf` 移回 uiarc 或 `appearance.ts`；`controlMotion` 移 `src/shared/style.ts`（`components/button.tsx` 改 import）。
  - `headless/hooks.ts` 增加/复用 array/tri-state 支持后替换 5 个手写控制块；验收 `npm run test:mygoui` + `npm run typecheck:examples`。
  - `uiarc/checkbox.tsx` → `checkbox-parts.tsx` + `checkbox.tsx`、`tri-state-checkbox.tsx`、`checkbox-group.tsx`；`uiarc/toggle.tsx` 拆 `toggle-group.tsx`；`uiarc/index.ts` 仅改/保持 `export *`。
  - `.d.ts`：补齐 13 个 mygoui 导出 + 2 个 core 内部 hook 声明，并在 `scripts/check-drift.mjs` 增加只读导出面比较（Core/myGOUI barrel 可达导出 vs d.ts 声明；排除仅类型声明）。验收 `npm run typecheck:typed-bindings`、`npm run typecheck:examples`、`npm run test:drift`、`npm run check:drift`。
- `packages/cli/src` 与 `scripts/`：按 M-4 拆模块；`scripts/check-drift.mjs` 保持当前导出函数与 CLI 输出，`check-drift.test.mjs` 路径/导入可随新 `scripts/lib/*` 调整（测试本身也在 scripts 内，改动可控）。验收 `node --test scripts/check-drift.test.mjs`、`npm run check:drift`、`node scripts/verify.mjs --list`、`npm run build:example`；不触发 CI。

### 4.6 建议执行顺序与验收总表

1. **先做无冲突/高收益**：`adapter/mygo` 拆分（P0） → `mygoui` 工具去重 + d.ts 补齐 + 漂移检查（P0/P1） → `cli.mjs` / `scripts` 拆分（P1） → 根测试 helper 去重与 `gallery/smoke_test.go` 客户端拆分（P1，低风险部分先做）。
2. **再做核心运行时**：`packages/core/src/index.ts`（P0，但与 HMR 设计/实验相邻，先与 HMR owner 协调或在其实现前完成并告知 rebase） → `reconciler/session.go` + `mygotsx.go`（P1，等绑定 v2 合并后）。
3. **并行分支稳定后**：`registry/service.go`、`registry/registry.go`、`bindinggen/bindinggen.go`、`runtime/script.go`（P2，避免与绑定 v2/后续 async 修改冲突）；`archive` 拆分可提前做（当前无并行改动）。
4. **示例区域与 quickstart 协同**：等 `quickstart` worktree 合并后统一 `findUI`/`main.go` 拆分，或在 quickstart 中直接引入 shared helper。

每个拆分的通用验收：不改变公开 API 名称/签名；`gofmt -l .`、`go vet ./...`、`CGO_ENABLED=0 go test ./... -count=1`；TS 侧 `npm run typecheck:examples`、`npm run test:core`、`npm run test:mygoui`、`npm run check:drift`、`npm run test:drift`；涉及 core 必须 `npm run build:core` 并提交同步后的 `runtime/*_virtual.js`（用 `git diff --exit-code` 确认重新生成无漂移）；涉及 build:examples 时跑 `npm run build:examples`（至少 gallery）；**不跑/不触发 CI**。

---

## 5. 与并行工作的冲突避让建议

- **typed-bindings v2（已进 `main` 到 `167a0b5`）**：改动集中在 `bindinggen/bindinggen.go`、`bindinggen/bindinggen_test.go`、`registry/registry.go`、`registry/service.go`、`registry/service_test.go`、`runtime/script.go`、`runtime/runtime_test.go`、`examples/typed-bindings/*`、`mygotsx_service_test.go` 与文档。**本任务报告基于 `a8772ce`；上述文件在报告中的行号/内容需要以合并后的 `main` 复核**。建议：`registry/service.go`、`bindinggen`、`runtime/script.go`、`mygotsx_service_test.go` 的拆分排到这些改动合入并稳定后，避免重复解冲突；若必须提前拆，先 rebase 到最新 `main` 并只做纯移动、不改 async Promise/context 新逻辑。
- **quickstart（worktree 分支 `836145715/quickstart-api`，当前在 `a8772ce` 未提交/未合入）**：预计会改 examples 的入口/示例结构（`examples/*/main.go`、README、可能新增 helper）。本报告中的 M-6（9 份 `findUI`、`smoke-window/main.go`、`launcher/main.go`）只列清单与方案，**不建议在 quickstart 合并前直接改 examples**；合并后由 quickstart 提供共享 helper 或统一迁移，避免在 `examples/*/main.go` 上冲突。`examples/mygoui-tsx-gallery` 若被 quickstart 涉及，也按同原则避让。
- **HMR spike / Phase 5（分支 `836145715/hmr-spike`，当前只加 `docs/notes/phase5-hmr-design.md`、`experiments/phase5/*`）**：其设计方向会涉及 `packages/core/src/index.ts` 的响应式/模块边界、`reconciler`、`runtime`、`mygotsx.go`，未来实现还会涉及 `devbridge`/CLI。**建议把 `packages/core/src/index.ts` 拆分与 HMR owner 对齐**：要么在 HMR 实现前先完成拆分并让 HMR 基于拆分后的模块路径开发，要么推迟到 HMR 分支合并后；`mygotsx.go`/`reconciler/session.go` 同理。`adapter/mygo`、`packages/mygoui-tsx`、`scripts/`、`packages/cli/src/cli.mjs` 当前与 HMR/绑定/quickstart 改动无直接重叠，可优先做。
- **`binding-verify` / `dx-foundation` 分支**：已在 `a8772ce` 前合并进 `main`；其 `verify.mjs`/`check-drift.mjs` 稳定，拆分 scripts 时保持当前导出函数与行为即可，不需额外避让。
- 本任务自身：只新增 `docs/notes/code-organization-audit.md`，不修改生产代码、工作区其他文件；临时统计脚本仅存在于系统临时目录（`C:\Users\admin\AppData\Local\Temp\opencode`），未纳入 git。

---

## 6. 建议后续任务清单（可直接交付 worker）

| 优先级 | 任务（范围） | 验收标准 | 风险 / 依赖 |
| --- | --- | --- | --- |
| **P0-1** | 补齐声明漂移 + 增加导出面检查：更新 `packages/mygoui-tsx/index.d.ts`（13 个导出）与 `packages/core/index.d.ts`（2 个 dev-state hook）；在 `scripts/check-drift.mjs`（或 `scripts/lib/`）加 barrel→d.ts 比对检查并加 `check-drift.test.mjs` 用例 | `npm run typecheck:examples`、`npm run typecheck:typed-bindings`、`npm run test:drift`、`npm run check:drift` 通过；不改变运行时导出 | 低；`index.d.ts` 1344 行手补需同步 `mygoui-tsx` README 提及的 helper；注意 `bindinggen` 正在改 main 文档但不冲突 |
| **P0-2** | 拆 `adapter/mygo`（`record.go`/`style_values.go`/`style_motion.go`/`data.go`+`track.go`/`graphics.go`+`shader.go`/`renderer_*.go`/`props.go`/`lifecycle.go`/`theme.go`/`parsers.go`/`errorcard.go`），以纯移动 + `applyPropRev`/`resetProp`/`buildNode` 方法化为主 | `gofmt -l .`、`go vet ./...`、`go test ./adapter/mygo -count=1`、`CGO_ENABLED=0 go test ./... -count=1` 全通过；导出 API 不变 | 中（机械移动、需仔细核对 case 顺序/默认分支）；当前无并行分支改 `adapter/mygo`，可先做 |
| **P0-3** | 拆 `packages/core/src/index.ts` 为 `reactive.ts`/`bridge.ts`/`style.ts`/`jsx.ts`/`components/*`/`host.ts`/`devstate.ts`/`entry.ts`，`index.ts` 保留 barrel；同步 `jsx-runtime.ts` 引用 | `npm run typecheck:examples`、`npm run test:core`、`npm run test:mygoui`、`npm run build:core` 后 `runtime/*_virtual.js` 已同步且 `check:drift` 通过；导出的运行时名字集合与拆分前一致；`npm run build:examples` 通过 | 中高；与 HMR 分支目标文件重叠，需与 HMR owner 协调；esbuild bundle 会产生新生成物，需提交同步 |
| **P1-1** | `packages/mygoui-tsx` 规范化：合并 `utils.ts`/`headless/utils.ts` 重复 `mergeStyle` 与共享 reactive helper，迁移 `tokensOf`/`controlMotion` 归属；5 个 Headless 控件改用共享 hooks；拆 `uiarc/checkbox.tsx`/`toggle.tsx` | `npm run test:mygoui`、`npm run typecheck:examples` 通过；新增/修改的组件行为测试覆盖受控/非受控；无新增 `../headless/utils` 依赖倒置 | 低中；纯 TS 包内移动/重构，需保持组件 props 与视觉输出不变 |
| **P1-2** | 拆 `packages/cli/src/cli.mjs` 与 `scripts/*.mjs` 为 args/build/dev、check-drift libs、verify steps；共用 test runner helper | `node --test scripts/check-drift.test.mjs`、`npm run check:drift`、`node scripts/verify.mjs --list`、`npm run build:example` 通过；CLI 行为/环境变量/manifest schema 不变 | 低；保持 `check-drift.mjs` 导出 API 与 CLI 命令兼容 |
| **P1-3** | 拆 `mygotsx.go` + `reconciler/session.go`（按 §4.3/§4.4）；等绑定 v2 合并后并与 HMR owner 协调 | `go test . -run 'TestReload|TestDevState|TestPhase4|TestDevBridge'`；`go test ./reconciler ./...`；`go vet`/gofmt；`npm run check:drift`；导出 API 不变 | 中；与 HMR/绑定修改同文件，需排期/单一 owner |
| **P1-4** | 测试整理第一批：去重 `readFileMaybe`/`p4ReadFileMaybe`、`rewriteArchiveEntry`/`rewriteZipEntry`、`waitFrameUntil`→`waitCond`、`waitText`→`testwait`；把 `phase2_reload_errors_test.go:598-740` CLI dev 测试移到 `cli_dev_test.go`；把 gallery `smoke_test.go:337-589` 客户端移出 | `go test ./... -count=1` 与 gallery 无头测试通过；测试数量/断言覆盖不变 | 低；只移动/重命名 helper 与测试文件，不改断言 |
| **P1-5** | 示例收敛（quickstart 合并后）：共享 `examples/internal/exampleui.FindUI` 替代 9 份 `findUI`；`smoke-window/main.go` 拆 fixtures/report/menu；`launcher/main.go` 拆 host/plugins/main | `npm run build:examples`、`go test ./examples/... -count=1`；smoke 报告字段/菜单行为不变 | 低中；依赖 quickstart 合并，避免与其并发改 examples |
| **P2-1** | 扩展包拆分：`registry/service.go`（+`registry/registry.go` hostmodules）、`bindinggen`、`archive`、`runtime/script.go`（先 archive；其余等绑定 v2 稳定） | 对应 `go test ./registry ./bindinggen ./cmd/... ./archive ./runtime`；`--check`；`go vet`/gofmt | 低中；`registry`/`bindinggen`/`runtime` 为并行热点，先做 `archive` |
| **P2-2** | 大测试拆域与命名：根包 Phase 测试按领域迁移并在 `TestPhase2Components`/gallery `TestGalleryHeadless`/`smoke_test.go`/`core.test.mjs` 中加 `t.Run`/拆分文件；`core.test.mjs` 拆多个并更新 `test-core.mjs` | 所有 Go/Node 测试通过，覆盖不变；无单个测试 >300 行（smoke/集成场景可保留但拆 helper/subtest） | 中；仅测试整理，注意 Windows/无头超时不变；`core.test.mjs` 拆分需同步脚本 |
| **P2-3** | 规范与工具：新增/更新 `docs/development.md`（§7 约定）、增加 ESLint/Prettier 或至少风格检查、`build-core.mjs` 生成 banner、`.mjs` 类型/检查策略、`experiments` 定位说明、go doc 常量注释、兼容 shim 废弃注释 | 文档审阅通过；新增 lint/format 命令纳入 `verify` 且首次全量通过；不改业务行为 | 低；一次性规则落地需控制历史噪声（可先加规则与文件白名单） |

---

## 7. 规范补充建议（供写入 `docs/development.md`，本次不直接改）

建议新增一节“文件规模、职责边界与测试组织约定”，采用软约束 + 可执行阈值，而非僵硬行数上限：

1. **文件规模/职责（软阈值）**
   - 生产 Go/TS/TSX 源文件建议 ≤400–500 行；超过 500 行需确保职责单一并在 PR/提交说明中说明原因；超过 800 行默认要求拆分或标记数据表/生成物例外。
   - 单函数/单组件函数建议 ≤100 行；超过 150–200 行需拆为 helper/子组件/按域方法（表格驱动测试除外）。
   - 一个文件只承担一个主域职责：如 `adapter/mygo` 分离 record/props/renderer/style/data/graphics/theme/errorcard；Go 文件按 `types.go`/`lifecycle.go`/`bridge.go`/`validate.go`/`diagnostics.go` 命名；TS 中共享 reactivity/style helper 不放在 headless 层，Headless 不 import 主题/外观。
   - 数据/常量表（`theme/tokens.ts`、`uiarc/icons.tsx`、`catalog.ts`、协议错误类型簇）可保持单文件，但新增逻辑应在同目录独立模块而非继续堆入数据文件。
2. **命名与导出**
   - 文件/导出组件名一一对应：`HeadlessXxx`、`UIArcXxx` 各一个文件（同一组件的内部 glyph/label/helper 放 `*-parts.tsx` 或 `parts/`），同一文件的多个独立导出组件应在同目录分文件；barrel `index.ts` 只做显式/`export *` 汇总，不写逻辑。
   - 兼容入口（`src/index.tsx`、`src/theme.ts`、`components/button.tsx`）保留时首行注明 `// Backward-compatible re-export; prefer <real path>` 与移除条件；不要新增第二套 barrel。
   - 公共导出必须有 doc comment（Go 所有导出函数/类型/常量组；TS 公共组件/hook/类型在 `.d.ts` 与源保持同义）；代码注释/标识符用英文，面向使用者的文档保持中文一致。
   - 导入分组：Go 保持标准库/第三方/本模块三组；TS 保持 node 内置/外部包/相对路径分组，禁止跨层反向 import（如 `headless/*` import `uiarc/*` 或 theme；共享工具下沉到 `src/shared/*`）。
3. **类型声明与生成物**
   - API 导出与 `.d.ts` 同提交：新增/删除/重命名任何 barrel 可达导出时必须同步 `packages/*/index.d.ts`；`check:drift` 应自动比对 barrel 可达导出与 `.d.ts` 声明集合（至少覆盖 `@mygo-tsx/core` 与 `mygoui-tsx`）。
   - 生成物（`runtime/core_virtual.js`、`runtime/jsx_runtime_virtual.js`、`examples/typed-bindings/src/host-bindings.d.ts`、`bindinggen/testdata/*/want.d.ts`）不得手改；由 `build-core.mjs`/`generate:typed-bindings` 生成并在文件头加生成标记；`npm run build:core` 后必须提交同步结果，`check:drift` 校验。
   - 测试夹具统一放 `testdata/`/`fixtures/`，临时产物、dist、日志、截图不提交（`.gitignore` 已覆盖 `dist/`、`*.exe` 等，保持）。
4. **测试文件组织**
   - 测试按领域命名（`reload_contract_test.go`、`devmode_test.go`、`cli_dev_test.go`、`reactive.test.mjs`），不再新增 `phaseN_*` 聚合文件；历史 Phase 测试可保留内容但新建子测试/文件按域命名。
   - 同一测试函数超过 ~250–300 行时拆为 `t.Run` 子测试或 helper；集成/真实窗口 smoke 可保留长场景，但 socket 客户端、报告、fixture 生成应放独立 `*_test.go` helper 文件。
   - 等待/轮询统一使用 `internal/testwait`（根包与示例通过薄包装保留调用点签名，如现有 `waitFor`）；新增等待 helper 前先检查 `internal/testwait`/`test_helpers_test.go`；禁止在新文件复制 `readFileMaybe`/`rewriteZipEntry`/`waitText` 类实现，公共测试工具放 `test_helpers_test.go` 或 `internal/testutil`。
   - 示例 `main.go` 只保留入口装配；`findUI`/路径搜索通过 quickstart 提供的 `examples/internal` helper 统一，示例夹具（broken TSX）与 watchdog/菜单/报告放独立文件。
5. **工具与验证**
   - 为 `packages/**/*.{ts,tsx,mjs}` 与 `scripts/**/*.mjs` 增加 ESLint flat config（先仅启用低噪声规则：`no-unused-vars`/`no-undef`/import 分组/命名约定），也可先加 Prettier 检查；Go 维持 `gofmt -l .` + `go vet ./...`，可选在 `verify` 中加入 `staticcheck`/`go vet` 已有项。
   - `tsconfig.json` 可考虑用独立 `tsconfig.scripts.json` + `allowJs/checkJs`（或 `// @ts-check` + JSDoc）覆盖 CLI 与 scripts 的导出模块，至少避免未类型检查的 `.mjs` 成为工具链盲区。
   - `verify`/`check:drift` 新增上述导出面检查、生成标记检查；`experiments/` 在文档中标注为历史 spike，若保留在 `go test ./...` 中需明确接受其维护成本。

---

## 8. 审查产物与验证记录

- 唯一仓库改动：新增 `docs/notes/code-organization-audit.md`（本文件）；生产代码、测试、配置、主工作区未修改。
- 临时统计脚本：`C:\Users\admin\AppData\Local\Temp\opencode\{inventory,jsfunclen,mk_tables,cats,reachexports,dtscheck}.cjs`、`gofunclen.go`、`godoccheck.go`（均未提交）。
- 只读检查：`gofmt -l .` 无输出；`go vet ./...` 无输出；`git status` 仅本报告文件待提交。
- 未执行项：按要求不运行/等待/触发 GitHub Actions CI，不运行 `workflow_dispatch`；未做全量 `go test` / 构建（本任务为只读审查，拆分验证由后续任务执行）。
