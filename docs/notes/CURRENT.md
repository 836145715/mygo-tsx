# CURRENT — mygo-tsx 精简交接入口

> 后续任务请**先读本文件**，再按需查阅下方链接里的详细文档；无需重读全部长验证记录。

## 1. 项目定位

**mygo-tsx**：基于 MyGo 1.0（纯 Go GPU 自绘 UI）与 moejs（纯 Go JS 沙箱）的跨平台原生 TSX 动态 UI 运行时与工具链（Go 宿主 + `@mygo-tsx/core` + CLI + `mygoui-tsx` 组件包 + Gallery 示例）。

## 2. 锁定版本

| 依赖 | 版本 |
| --- | --- |
| Go | 1.27.3 |
| Node / npm | Node 23 / npm 10.9.2 |
| MyGo | `v1.0.0-beta.17` |
| moejs | `v0.1.1` |
| esbuild | `0.28.2` |
| TypeScript | `7.1.2` |
| 协议 | v1，核心版本 `v0.3.0`（见 `CHANGELOG.md`） |

## 3. 目录结构与各包职责

```text
mygotsx.go / adapter/ / reconciler/ / protocol/ / runtime/ / registry/ / compiler/ / archive/
  Go 运行时、MyGo 适配器（样式/组件/事件/无障碍映射）、响应式协调器、协议、沙箱运行时、注册表、可选 esbuild 编译器、.mygopkg 归档
cmd/mygopkg/             .mygopkg pack|verify|keygen 工具
cmd/mygotsx-bindings/    typed Go service → .d.ts 生成器（--pkg/--out/--check/--bind）
bindinggen/              typed service TS 声明生成库（标准库 go list + parser/types/importer，无新依赖）
packages/core/           @mygo-tsx/core：TSX 运行时、响应式、core host 组件（含 Headless 原语 CheckboxBase/SwitchBase/ToggleBase/RadioGroup/RadioBase/Slider）、类型
packages/mygoui-tsx/     mygoui-tsx（非官方 MIT 重写）：theme/ Token（含 Spacing/IconSizes/FocusRing）、appearance.ts、components/<name>.tsx（Badge/Button 别名/Kbd/Separator/Spinner/ThemeProvider）、headless/{controls,inputs,pickers,disclosure,overlays,display}/<name>.tsx（10 既有 Controls + 30 新增 Headless 纯行为组件 + hooks/utils/types）、uiarc/<name>.tsx + icons/styles/index（11 既有 + 30 新增 UIArc 组件 + UIArc 命名空间 + 30 个内联 SVG 图标）、index.ts/exports.ts barrel（index.tsx/theme.ts 兼容）、index.d.ts
packages/cli/            @mygo-tsx/cli：build/dev，esbuild 打包 TSX（相对 import 静态内联；解析 mygoui-tsx → src/index.ts）
examples/                counter / workbench / custom-widget / smoke-window / launcher / visuals / mygoui-tsx-gallery / typed-bindings
scripts/                 build-core（同步 runtime/core_virtual.js）、test-core、test-mygoui
docs/                    规格/架构/路线图/组件规范/notes 验证与交接文档
```

Gallery（`examples/mygoui-tsx-gallery/src/`）按前端式多文件组织：`ui.tsx` 仅挂载 `<App />`；`App.tsx` 负责 Appearance/布局/页签与分区导航（根 Column 高度用 `windowSize()` 约束，主区/抽屉侧栏独立滚动）；`catalog.ts` 纯导航数据（5 个分区：Headless 13 组/86 页、UIArc 12 组/121 页、Blocks 5 组/22 页、Screens 7 组/12 页、Icons 占位 1 组/1 页；`UIARC_MODULE_MAP` 映射 UIArc 页到共享组件页）；`signals.ts` 示例信号；`responsive.ts` 断点/页面布局指标（`windowSize()` 原生信号）；`components/` 放 TopBar/Sidebar/ControlsPage/PreviewTabs/CodeBlock/ApiTable/KeyboardTable/SectionTitle（Sidebar/主区/CodeBlock 使用 `ScrollView keepScrollbars` + 可见滚动条样式）；`pages/controls/<id>.tsx` 每示例一页（39 个 Headless 页 + UIArc 35 页映射，UIArc 预览、代码片段与 API/键盘/无障碍/Related 元数据）；`lab.tsx` 为 30 新组件 lab 测试入口（CLI 构建 + `MountOptions.Props{page}`）；`pages/FoundationsPage.tsx`、`pages/PlaceholderPage.tsx` 独立成页。

## 4. 本地验证命令（不要跑 CI）

```sh
npm install
npm run build:core                 # 修改 core src 后必须同步 runtime/*_virtual.js
npm run test:core
npm run test:mygoui
npm run typecheck:examples
npm run build:examples             # 含 build:gallery 与 build:typed-bindings
go vet ./... && gofmt -l .         # 期望无输出

# Typed Go service bindings 生成器/示例（不触发 CI）
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check
CGO_ENABLED=0 go test ./bindinggen ./cmd/mygotsx-bindings ./examples/typed-bindings -count=1

# PowerShell: $env:CGO_ENABLED='0' / $env:CGO_ENABLED='1'
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v

# 真实窗口 opt-in smoke（有桌面环境时）
MYGO_TSX_GALLERY_WINDOW=1 CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s
```

**禁止主动触发/等待 GitHub Actions CI**（不要 `workflow_dispatch`、不要 `gh run watch`）；只做本地测试、分阶段提交并 `git push origin main`。

## 5. 当前进度快照

- **Phase 0 / 1 / 2 / 3** 完成；当前核心版本 `v0.3.0`（协议 v1；详见 `CHANGELOG.md`）。
- **Typed Go Service Bindings（Wails 风格，已合并入 `main`）**：`Engine.RegisterService` 将普通 Go struct 导出方法反射绑定为 `host:<name>` 虚拟模块函数（导出名原样；JSON 形状参数/返回值严格校验；Go `error` → JS 可捕获异常；不支持签名在 Load/Reload 报 service/method/原因），每 Session 一次 factory（实例隔离），`Close()/Dispose()` 生命周期钩子不导出并自动清理（也可 `HostSession.OnCleanup`），同 specifier 与 Module/Service 冲突报错。`cmd/mygotsx-bindings`（`--pkg/--out/--check/--bind`，源码标记 `// mygotsx:service host:<name>`）用标准库 `go list`+`go/parser`+`go/types`+`go/importer` 生成 ambient `.d.ts`（递归/去重 interface、json tag/omitempty/pointer/time.Time 映射、JSDoc/@throws，不支持类型明确报错）。`examples/typed-bindings` 含示例服务、生成声明与无头测试（成功/error/非法参数/多实例/Reload/Close）；`npm run build:typed-bindings` 纳入 `build:examples`，`npm run generate:typed-bindings` 重新生成。规则/映射/同步限制见 [`typed-bindings.md`](../typed-bindings.md)，证据与后续见 [`typed-bindings-validation.md`](./typed-bindings-validation.md)，合并与冲突解决见 [`merge-typed-bindings.md`](./merge-typed-bindings.md)。
- **代码质量审查修复轮次 1**：High H-1~H-5、M-1/M-2 与文档/CI 漂移已修复并加回归测试；逐项说明、验证证据、遗留未修 Medium/Low 见 [`code-quality-fixes-round1.md`](./code-quality-fixes-round1.md) 与 [`code-quality-review.md`](./code-quality-review.md)。
- **性能优化轮次 2（2026-12-29）**：Gallery 完整 Session 边际内存 7.33 → **3.26 MiB**（−55.5%，仍超 2 MiB，拆解/预算见记录），主题 p95 6.0 → **1.5–2.0 ms**、accent p95 5.0 → **0.57–1.0 ms**、页面 p95 10.5 → **3.1–3.75 ms**（三项延迟均 <5 ms）；Launcher 边际 544.5 → **356.2 KiB**、stress UI 1.76 → **0.69 MiB**，launcher 延迟/重载稳定。改动：adapter 节点信号懒分配、mygoui 原生主题 Token/`ld:` 颜色对与 token 感知颜色数学、@mygo-tsx/core 单批 bridgeCommit + 本地 node ID + Dynamic 清单静态绑定裁剪 + 核心对象精简、Gallery 持久 ControlsPage 壳/响应式 For 预览与表格/Sidebar 可见行 For + 每项 active signal、Engine 共享 reload 源码缓存。可重复 opt-in 基准：`TestGalleryMetrics*`（memory/breakdown/latency/page cost），详细基线/优化/归因/验证/提交见 [`code-quality-performance-round2.md`](./code-quality-performance-round2.md)。
- **简化轮次 3（2026-12-29）**：core 源纳入 `tsconfig.json` tsc 并启用 `noUnusedLocals`/`noUnusedParameters`（新增 `packages/core/src/bridge.d.ts`，清理 Go/TS 死代码与未使用字段）；UIArc 共享 `uiarcTheme()`/`withOverrides()` 与样式 builder（35 组件去重、`index.d.ts` 同步）；Gallery 改用 `defineControlPage(meta, Preview)` 工厂（39 页迁移、`ControlsPage`/`PreviewTabs` 去重、预览统一 `themedTokens`）；无头测试集中 `internal/testwait` 与 Gallery `test_helpers_test.go`；`newSession(dev bool)` 死参数在 typed-bindings 合并时清理。证据与遗留见 [`simplification-round3.md`](./simplification-round3.md)。
- **类型化绑定合并后本地验证**：见 [`merge-typed-bindings.md`](./merge-typed-bindings.md)（合并冲突、脚本/文档对齐与全量本地测试证据）。
- **mygoui-tsx 与 Gallery 当前状态**：主题底座（Appearance/ThemeProvider/Token/Oklch）+ `Badge`/`Separator`/`Kbd`/`Spinner`/`Button` + Headless 10 既有 Controls + 30 新增 Headless 纯行为组件 + UIArc 双层（11 既有 + 30 新增组件、`UIArc` 命名空间、30 内联 SVG 图标；`Button` 为 `UIArcButton` 别名，含 MIT LICENSE/NOTICE）；5 个 section tabs（`Headless` 13 组/86 页已实现 39/86、`UIArc` 12 组/121 页已接入 35/121 + `Foundations`、`Blocks` 5 组/22、`Screens` 7 组/12、`Icons` 占位）；`windowSize()` 响应式（`<640`/`<780`/`<=900`/`<1000`/`>=1100`，窗口最小 360×480）与主区/侧栏/抽屉/代码块独立 `ScrollView keepScrollbars`（G29）；运行时补 G26–G31（排版/字体/光标/占位色、Slider 6px 轨道、`windowSize()`/定位样式、滚动条、Input 多模式、anchor/backdrop/role/onClick/aux style）。对照/截图差异/测试证据见 [`mygoui-tsx-slice-validation.md`](./mygoui-tsx-slice-validation.md)、[`mygoui-tsx-controls-parity.md`](./mygoui-tsx-controls-parity.md)、[`mygoui-tsx-uiarc-controls-alignment.md`](./mygoui-tsx-uiarc-controls-alignment.md)、[`mygoui-tsx-gallery-nav-responsive.md`](./mygoui-tsx-gallery-nav-responsive.md)、[`mygoui-tsx-components-expansion.md`](./mygoui-tsx-components-expansion.md)。

## 6. 开发约定

- **文件组织（前端式多文件）**：每个展示组件/Headless 控件/UIArc 控件独立 `components/<name>.tsx` / `headless/controls/<name>.tsx` / `uiarc/<name>.tsx`；共享状态模型放 `headless/hooks.ts`，工具 `utils.ts`，类型 `types.ts`，UIArc 公共样式在 `uiarc/styles.ts`；Gallery 每示例 `pages/controls/<id>.tsx`，通用 UI 在 `components/`，入口 `ui.tsx` 只挂载。内部全部使用**相对静态 import** + 目录 barrel（esbuild CLI 自动打包为单文件 `ui.js`），公共入口统一 `index.ts`/`exports.ts`，`index.d.ts` 同步类型。
- **Headless/UIArc 分层**：Headless 只做行为/状态/键盘/焦点/无障碍（无固定皮肤，保留 style/render 钩子）；UIArc 消费 Headless + Token/Appearance 提供默认视觉/变体/状态/动效/内联图标；禁止在 Headless 内硬编码颜色，禁止在 UIArc 内重复实现键盘/a11y。
- **样式**：只用**原生语义 props + Token**（`StyleSpec`、Theme/Palette、语义 Token/hex8），**禁止 Tailwind / CSS class / CSS 字符串语法**。
- **高频交互下沉原生**：滚动/拖动/滑块/键盘/焦点/无障碍等由 MyGo 原生控件或 base 承担；JS 只声明状态/style/animate 目标，禁止 JS 逐帧 `requestAnimationFrame`。
- **测试**：组件示例用真实 `@mygo-tsx/cli build` 产物 + `ui.NewTester`（无头、可重复、不依赖显示器）验证挂载/点击/键盘/无障碍/像素/主题切换/清理；运行时改动加 Go/Node 回归测试；真实窗口 smoke 仅 opt-in。
- **归属**：mygoui/UIArc 设计 Token 与 Headless 行为参考 `Cyenoch/mygoui` v0.6.0（MIT，Copyright (c) 2026 JGBingZi；Arc tokens Elia Kuratli MIT）；不得大段照搬 Go 源码、不引入 mygoui Go 运行时依赖，保留 `packages/mygoui-tsx/{LICENSE,NOTICE}.md`。
- **Typed service 绑定约定**：Go 侧用 `Engine.RegisterService` 注册普通 struct 方法（导出名原样，推荐返回指针）；TS 声明由 `cmd/mygotsx-bindings` 生成并提交（`// mygotsx:service host:<name>` 标记或 `--bind`），修改绑定源码后运行 `npm run generate:typed-bindings` 并保持 `--check` 通过；参数/返回值只用 JSON 形状类型，不支持类型明确报错，不静默降级。同步限制与类型映射见 `docs/typed-bindings.md`。

## 7. 关键文档链接

- 项目总览：[`README.md`](../../README.md)、[`CHANGELOG.md`](../../CHANGELOG.md)
- 需求/架构/路线图/组件规范：[`docs/01-requirements.md`](../01-requirements.md)、[`docs/02-architecture.md`](../02-architecture.md)、[`docs/03-roadmap.md`](../03-roadmap.md)、[`docs/AI_COMPONENT_SPEC.md`](../AI_COMPONENT_SPEC.md)
- Typed Go service bindings：[`docs/typed-bindings.md`](../typed-bindings.md)、[`docs/notes/typed-bindings-validation.md`](./typed-bindings-validation.md)
- 类型入口：[`packages/core/index.d.ts`](../../packages/core/index.d.ts)、[`packages/mygoui-tsx/index.d.ts`](../../packages/mygoui-tsx/index.d.ts)
- mygoui-tsx 组件/约定：[`packages/mygoui-tsx/README.md`](../../packages/mygoui-tsx/README.md)、Gallery：[`examples/mygoui-tsx-gallery/README.md`](../../examples/mygoui-tsx-gallery/README.md)
- 滚动条 + 30 新组件对照/测试证据：[`mygoui-tsx-components-expansion.md`](./mygoui-tsx-components-expansion.md)
- 代码质量审查报告、修复轮次 1、性能轮次 2、简化轮次 3 与合并记录：[`code-quality-review.md`](./code-quality-review.md)、[`code-quality-fixes-round1.md`](./code-quality-fixes-round1.md)、[`code-quality-performance-round2.md`](./code-quality-performance-round2.md)、[`simplification-round3.md`](./simplification-round3.md)、[`merge-typed-bindings.md`](./merge-typed-bindings.md)
- Controls 对照/差异/证据：[`mygoui-tsx-controls-parity.md`](./mygoui-tsx-controls-parity.md)
- UIArc 双层 + Gallery 外壳/Controls 视觉对齐：[`mygoui-tsx-uiarc-controls-alignment.md`](./mygoui-tsx-uiarc-controls-alignment.md)
- Gallery 顶部 Tab 联动导航 + 响应式：[`mygoui-tsx-gallery-nav-responsive.md`](./mygoui-tsx-gallery-nav-responsive.md)
- Gap Register：[`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)
- 历史验证记录：[`mygoui-tsx-slice-validation.md`](./mygoui-tsx-slice-validation.md)、[`phase0-validation.md`](./phase0-validation.md)、[`phase1-validation.md`](./phase1-validation.md)、[`phase2-validation.md`](./phase2-validation.md)、[`phase3-validation.md`](./phase3-validation.md)

## 8. 延后缺口索引（详见 Gap Register）

| 编号 | 摘要 |
| --- | --- |
| G12 | `margin` 等未用到的布局/文字简写子集（`lineHeight`/`letterSpacing`/`fontFeatures`/`fontFamily`/`maxLines`/`wrap`/`cursor`/`placeholderColor` 已由 G26 修复） |
| G13 | JS `Appearance.reduceMotion` 未接入 MyGo 原生 MotionSystem；通用循环动画 API 未暴露 |
| G14 | 嵌套 ThemeScope / JSX Context/Provider 栈未实现 |
| G15 | 任意元素的 `LabelledBy`/`DescribedBy`/`Range`/`Value`/`Step` 绑定未暴露；`Separator` 默认无 separator role；Button loading spinner 合并 leaf |
| G16 | `compiler.LoadTSX` 尚未内嵌 workspace `mygoui-tsx` TSX 模块 |
| G22 | ToggleGroup/Toolbar `NoLoop`（目前忽略，FocusGroup 环形）；Toolbar 溢出菜单/分组未实现 |
| G23 | Slider 可组合部件（Track/Indicator/Thumb）、OnCommit/dragging、Shift+Arrow LargeStep 未透出 |
| G24 | `IndicatorMotion`/`PositionMotion`/`ContentTransition`（图标 morph 等）以 enter/exit/animate 近似 |
| G25 | `onKeyDown` 为观察型不可消费；无 Ref/命令式 `Focus()`/`SetChanged()` |
| G28 | 已修：`windowSize()` 原生 `ui.Context.Size()` 响应式信号 + `position`/`top`/`right`/`bottom`/`left`/`zIndex` 样式（详见 Gap Register §1） |
| G29 | 已修：`ScrollView keepScrollbars` + `ScrollbarStyleSpec` + `nativePalette.scrollbar`；Gallery 根高度绑定窗口、主区/侧栏/代码/抽屉独立滚动并显示原生滚动条 |
| G30 | 已修：`Input password/multiline/search/maxLength/readOnly/rows` 映射 MyGo TextInput/TextArea（Password Field/多行输入） |
| G31 | 已修：`anchorStyle`/`backdropStyle`/panel role 覆盖/`CommonProps.onClick`/aux style 编译（Popover/Drawer/AlertDialog/ContextMenu） |
| Q1 | 代码质量审查（2026-12-28）中**未纳入本轮**的 Medium/Low 项（M-3~M-11、多数 Low/性能/冗余项）保留在 [`code-quality-review.md`](./code-quality-review.md) 与 [`code-quality-fixes-round1.md`](./code-quality-fixes-round1.md) 遗留清单 |

## 9. Worker 工作约定

- 只做当前任务，不主动启动其他 helper（除非任务要求）；不触发 GitHub Actions CI，不等待 CI，不 `workflow_dispatch`。
- 本地跑完相关验证（至少 typecheck/build + Go/Node 单测；涉及 runtime 加 `go test ./...` 与 race），分阶段 Conventional Commits，`git push origin main`，回报提交哈希与验证结果。
- 新任务优先阅读本文件，再按需读对应模块 README / parity / gaps 文档，避免重复阅读全部历史验证长文。
