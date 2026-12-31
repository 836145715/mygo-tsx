# Changelog

All notable changes to mygo-tsx are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
semantic versioning; the bridge protocol remains v1 across this phase.

## [Unreleased]

- `Slider.sliderAppearance` 支持从 TSX 定制单滑块的原生轨道、滑块、刻度和动效。`HeadlessSlider` 与 `UIArcSlider` 共用原生输入；新增原生 `RangeSlider`，`UIArcRangeSlider` 复用其双手柄拖拽、独立按键焦点和区间写回。Gallery 的 Headless 与 UIArc 滑块预览分别采用参考实现的布局和外观。
- 滑块和区间滑块用 `motion` 弹簧同时驱动轨道/滑块跟随与悬停/按压抬升；Range 在整条轨道上取最近手柄做悬停反馈，降低动效偏好时立即到位。
- `UIArcStepper` 对齐参考的 `stepper` 无障碍角色、范围/值文本与方向键/Home/End；`UIArcPopover` 不再给内容施加默认最小/最大宽度；`Spinner` 同时响应应用减弱动效和宿主系统偏好。
- 受控事件拒绝写回不再依赖另一次 JS 信号更新：事件回调返回前会提交本轮排队的主机属性更新。

## [0.5.0] - 2026-12-30

Go-only 工具链迁移、Phase 5 M1–M4 opt-in HMR、P1/审计加固与文档梳理（协议仍为 v1，`minEngineVersion` 默认 `0.5.0`；HMR 为开发期 opt-in 能力）。

### Removed — Go-only toolchain

- **Node.js / npm toolchain removed**：删除 Node CLI `packages/cli`（`@mygo-tsx/cli`）、根 `package.json`、`package-lock.json`、`packages/core/package.json` 与 `packages/mygoui-tsx/package.json`（含 Node CLI 的 `packages/cli/package.json`）；仓库不再需要 `npm install`、`node_modules`、`npx` 或 `tsc`，也不再提供 Node 脚本入口。历史 notes 中的 Node 时代命令仅作记录，已被 Go-only 工具链取代。
- **虚拟模块 / 路径别名说明符**：`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`@mygo-tsx/core/hmr` 与 `mygoui-tsx` 是虚拟模块 / tsconfig `paths` 类型别名说明符，不是 npm 包；Go 编译器（`cmd/mygotsx` / `compiler/`）解析为内嵌虚拟模块（`runtime/*_virtual.js`）或工作区包源码，TypeScript/IDE 通过根 `tsconfig.json` 的 `paths` 映射到 `.d.ts`。

### Changed — Go-only commands and docs

- **Go CLI**：统一使用 `go run ./cmd/mygotsx build <entry> --outfile <out>`（支持 `--release`、`--hmr`、`--module-id`）与 `go run ./cmd/mygotsx dev <entry> --outfile <out>`（支持 `--hmr`、`--manifest`、`--on-build`、`--on-reload`）；`go run ./cmd/mygotsx --help/--version`；可 `go build -o bin/mygotsx ./cmd/mygotsx` 生成独立二进制。
- **Go 工具链命令**：虚拟模块同步 `go run ./cmd/build-core` / 校验 `go run ./cmd/build-core -check`；JS 单测通过 Go+moejs 执行 `go test ./packages/core/test ./packages/mygoui-tsx/test -count=1`；类型检查 `go tool tsgo -p tsconfig.json` 与 `go tool tsgo -p tsconfig.typed-bindings.json`；统一验证 `go run ./cmd/verify fast`（11 步）/ `go run ./cmd/verify full`（15 步，含 `go-build-examples-tsx` 全部示例 TSX 构建）；漂移检查 `go run ./cmd/check-drift`（11 项，含 `@mygo-tsx/core/hmr` 3/3 与 bridge 37/37 export parity、bridge 契约生成物同步、组件清单生成物/Gallery catalog 同步、原生样式生成物同步、原生 props/events/ARIA 生成物同步、catalog 求值漂移、核心/`mygoui-tsx` 解耦守卫）与自测 `go test ./internal/drift/...`；typed bindings 生成器保持 `go run ./cmd/mygotsx-bindings ...`；组件/桥接/样式/原生属性生成器 `go run ./cmd/componentgen`、`go run ./cmd/bridgegen`、`go run ./cmd/stylegen`、`go run ./cmd/nativegen`（均支持 `-check`）；示例可 `go build ./examples/...` 编译。
- **文档**：`README.md`、`docs/**`、`examples/**/README.md` 与 `docs/notes/CURRENT.md` 改写为 Go-only 布局与命令；历史记录摘要见 `docs/notes/README.md`。
- **文档梳理（docs consolidation）**：活文档合并精简为 `docs/` 下 19 篇（16 篇对外文档 + `docs/notes/{README,CURRENT,mygoui-tsx-gaps}.md`）——`getting-started.md` 合并原 quickstart/快速入门，Cookbook 配方并入对应指南，FAQ 并入 `design-rationale.md`，并修正版本/状态矛盾；公共文档不再链接历史内部 notes。48 篇历史过程记录移出工作区（摘要与找回方式见 `docs/notes/README.md`，原文保留在 git 历史），代码分支新增的 `phase5-p1-hardening.md` 与 `go-only-audit-fixes.md` 摘要并入同一索引后移出（合计 50 篇历史记录）。
- **Go-only 构建与验证基础设施**：`cmd/build-core`（`internal/corebuild`）以纯 Go esbuild 生成并校验 `runtime/*_virtual.js`；`packages/core/test` 与 `packages/mygoui-tsx/test` 改用 Go + moejs 测试运行器；`cmd/verify`、`cmd/check-drift` 与 `internal/drift` 取代已删除的 `scripts/**`；`go.mod` `tool` 指令锁定 `tsgo`；`.github/workflows/ci.yml` 改为 Go-only（无 `setup-node`/npm，仍仅 `workflow_dispatch`）；`internal/testcli` 与 Go CLI 行为测试取代 Node CLI 测试；`packages/cli` 与所有 npm 元数据已删除。

Phase 5（M1–M4）opt-in 同 Session HMR、增量开发工作流与发布收尾（协议仍为 v1，`minEngineVersion` 默认为 `0.5.0`；HMR 为开发期 opt-in 能力）。

### Added

- **Phase 5 M4：CLI `dev --hmr` 增量链路、DevBridge schema v1 与发布剥离**
  - `mygo-tsx dev --hmr`：初始写出 HMR bootstrap 与 schema v1 `mode:"hmr"` manifest（`entry` 为 HMR 入口模块 ID、`sourceMaps` 通知）；后续构建写出经典脚本更新负载 `<outfile>.update.<hmrGeneration>.js`、嵌入 `updateManifest`（`HMRManifest` JSON）、更新 bootstrap fallback、`sourceMaps`/侧车 `.map` 与 `--on-build`/`--on-reload` HMR 环境变量（`MYGO_TSX_RELOAD_MODE=hmr`、`_HMR_GENERATION`、`_UPDATE_FILE`、`_UPDATE_MANIFEST`、`_SOURCE_MAPS`）；编译失败保留上次成功产物并写 `ok:false`；默认 `dev` 也写同一 schema v1 manifest（`mode:"reload"`），Reload 流程与产物不变。
  - `mygotsx/devbridge` 统一为单一 schema v1（`SchemaVersion = 1`，不保留旧版本兼容）：`mode`（`reload` 默认 / `hmr`）选择工作流，HMR 字段 `hmrGeneration`/`updateFile`/`updateManifest`/`sourceMaps` 带一致性校验；`Host.Apply` 对 HMR 更新事件优先 `Instance.HotUpdate`，加载/执行失败或旧 ESM 产物 capability 不支持时回退 `Instance.Reload(outfile)`（`Result.HotUpdated`/`Reloaded`/`Fallback`/`HotUpdateErr`/`HotUpdateResult`）；`FileWatcher` 在 manifest 删除（连接断开）后继续监听并在重建时重新发出事件；多 Instance/多 Host 隔离与 `quickstart.Options.Dev` HMR 路径有回归测试。
  - 构建模式清晰化与发布剥离：默认 `build` 无 HMR bootstrap/source map；`build --release` 额外剥离 `__mygo_devtools_*` 等开发期 helper 导出；`build --hmr` 仅开发期使用并与 `--release` 互斥（同时指定报错）。
  - opt-in 真实窗口 HMR smoke：`examples/smoke-window` 新增 `TestRealWindowHMRSmoke`（`MYGO_TSX_HMR_WINDOW=1`，默认 skip），通过真实 `dev --hmr` 进程覆盖成功 HMR（state cell/节点复用、焦点/滚动/中文文本输入保持）、top-level factory 失败回滚保留旧 UI、修复后恢复与 Clean close；`MYGO_TSX_HMR_METRICS=1` 输出长稳/内存指标；无头 opt-in `TestHMRM4LongRunMetricsOptIn`（`MYGO_TSX_PHASE5_M4_METRICS=1`）运行 100 轮并检查节点/回调/goroutine/状态稳定。
  - 文档与验证：更新 `docs/hot-reload.md`、`docs/03-roadmap.md`、`docs/state-and-persistence.md`、`docs/development.md`、`docs/extensions.md`、`docs/security.md`、`docs/verification.md`、`examples/smoke-window/README.md`、`README.md` 与 `docs/notes/CURRENT.md`（历史阶段验证摘要见 `docs/notes/README.md`）。

### Changed

- **v0.5.0 版本与协议默认**：`protocol.EngineVersion` 与 CLI/compiler/`@mygo-tsx/core` 默认 `minEngineVersion` 升级为 `0.5.0`（桥接协议仍为 v1，`minEngineVersion <= 0.4.0` 的旧产物继续可加载）；`packages/mygoui-tsx` 维持独立版本。
- Phase 5 M1–M3 的 opt-in HMR（`--hmr` bootstrap/模块注册表、`Instance.HotUpdate`、组件树复用、state cell、Instance store/Provider、依赖传播、静态样式快刷、DevMode source map、opt-in DevTools 快照）保持兼容并纳入 M4 增量链路；Release 运行时（`DevMode:false`）仍不注册/不映射/不暴露 source map 与 DevTools。
- `mygo-tsx dev --hmr` 不再报 “not implemented”；默认 `dev` 与 `dev --hmr` 共用 schema v1 manifest（`mode` 区分 `reload`/`hmr`），默认 Reload 流程未改变。

### Fixed — Phase 5 P1 hardening 与 Go-only 审计修复

- **HMR 基线校验与世代账本**：`BuildHMRUpdate` 在 manifest/经典脚本写入 `baseGeneration` 与上一代 `prevHashes`；CLI `dev --hmr`、核心 kernel 与 `Instance.HotUpdate`/`ApplyHotUpdateForGeneration` 校验基线、相邻世代与 kernel 返回世代，缺失/不匹配/跳代在提交事务前失败并保留旧 UI，`Host.Apply` 回退完整 `Reload`。
- **DevBridge `Host.Apply` 串行化与过期过滤**：Apply 互斥串行化，成功事件按单调 `Generation` 跳过重复/乱序/重连重放（`ErrStaleEvent`），`LastGoodGeneration` 不回退；`FormatResult` 对所有非 nil 错误输出 `ok=false`。
- **`Show`/`For` effect 清理与渲染失败计数**：effect dispose 时摘除 owner cleanup/active 计数；`RenderFailures` 覆盖普通函数组件、`Show`/`For` 与 HMR proxy 渲染失败；`bridge.d.ts` 与 host parity 覆盖；`@mygo-tsx/core/hmr` 纳入导出面 parity（3/3）。
- **HMR 工作区包打包**：`TransformFSHMR` 接受与 `TransformFS` 同形的 `PackageSource`，工作区包（如 `mygoui-tsx`）编译为 `__mygo_pkg__/...` HMR 模块并重写 require；CLI `build --hmr`/`dev --hmr` 自动传入 `workspacePackages(cwd)`。
- **CLI 项目根、watcher 与发布剥离**：CLI 显式选择 import 根（最近 tsconfig/jsconfig 祖先 → 含入口 cwd → 入口目录），拒绝根之上 import；`dev` watcher 仅排除精确生成的产物与严格位于监听根下的 outDir；`--release` 剥离 fail-closed；默认 Reload 回调成功/失败均设置 `MYGO_TSX_RELOAD_MODE=reload`。
- **测试与漂移检查**：assert shim 支持 Map/Set/Error/symbol/typed array 等深比较并拒绝不支持方法/异步 `doesNotThrow`；Go 测试运行器捕获未处理/挂起 Promise；`verify fast/full` 增加 `go-build-examples-tsx`（Go CLI 构建全部示例 TSX 含 smoke-window）；gallery drift 通过 esbuild Go transform + moejs 实际求值 `catalog.ts` 校验 `TOTAL_*` 与映射。

## [0.4.0] - 2026-12-29

Phase 4 — UI 热重载开发闭环（v0.4；协议仍为 v1，`minEngineVersion` 默认 `0.4.0`）。

### Added

- **Reload 契约、失败回滚与取消（Phase 4）**
  - `Instance.Reload` 改为“编译/校验 → 暂存新 Session（缓冲调度器）→ 关闭旧 Session → 提交暂存批次”的两阶段换装：源码/归档/元信息/模块/编译/状态/新 Session 创建/Mount 失败均丢弃暂存 Session 并保留旧 Session、旧 Handle 与旧 UI；旧 UI cleanup 仍严格先于新初始批次入队。
  - Reload 与 Close/其他 Reload 串行化；等待锁与各阶段尊重 `ctx` 取消/超时，取消返回 `*protocol.ReloadError`（stage `cancel`）。
  - 新结构化错误 `*protocol.ReloadError`（`Stage`/`Attempt`/`Generation`/`Err`，透传 `Code()` 且可 `Unwrap`）；阶段常量覆盖 `precheck`/`source`/`archive`/`meta`/`module`/`compile`/`cancel`/`state`/`session`/`mount`/`swap`/`closed`；新增 `protocol.ReloadStageOf(err)`。
  - 提交后的新 Session 错误回调切回实例 live error handler，运行期错误进入可恢复错误态并正常显示错误卡片。
- **通用 Dev Bridge（`mygotsx/devbridge`）**
  - 与具体构建器解耦的 schema v1 构建事件：`schema`/`generation`/`ok`/`outfile`/`entry`/`moduleId`/`builtAt`/`error`；`Event.Validate`、`Decode`/`Encode`、`WriteManifest`。
  - `Bus` 回调（`OnBuild`）与缓冲通道（`Subscribe`）通知、`FileWatcher` manifest 轮询（忽略半写入/非法 JSON）、`Host.Apply` 将事件转换为 `Instance.Reload` 并区分成功/失败构建产物（失败事件不调用 Reload，返回结构化 `CompileError`）。
  - `mygo-tsx dev` 升级为首个接入方：manifest `schema:1` 成功/失败完整字段；新增 `--on-build` 双态回调与 `MYGO_TSX_RELOAD_SCHEMA`/`_OK`/`_ERROR`/`_BUILT_AT` 环境变量；`--on-reload` 保持成功后执行并补充新环境变量。
  - 自定义构建器/无 CLI 路径通过 `TestDevBridgeCustomBuilderWithoutCLI` 与 `devbridge` 包单测验证。
- **开发错误叠加层增强**
  - 原生错误卡片新增 Reload 世代/尝试统计（`重载: 世代 N · 尝试 A（成功/失败/回滚）`、最近成功/失败 Reload 阶段）并保留可访问名称；DevMode 显示完整诊断（类别、组件路径/属性、编译位置、阶段/栈、超时/内存、Reload 历史），Release 降级为类别与紧凑 Reload 摘要。
- **显式粗粒度状态快照/注入（可选开发期）**
  - Go API：`Instance.EnableDevState(DevStateHooks{ExportHost, ImportHost})`、`DisableDevState`、`ExportDevState`/`RestoreDevState`、`DevStateSnapshot{Host, JS, Generation}`；Reload 在换装前导出/注入显式状态，失败回滚并计入 stage `state`。
  - `@mygo-tsx/core` 新增 `defineDevState({ snapshot, restore })` 与内部导出/恢复 hook；CLI/compiler 产物导出 `__mygo_export_dev_state`/`__mygo_restore_dev_state`；新示例 `examples/dev-state`。
  - 明确不承诺模块级 HMR、自动依赖图或未声明状态保留；默认 Reload 仍重置 JS 状态。
- **指标与泄漏测试**
  - `InstanceStats` 增补 `Generation`/`ReloadAttempts`/`ReloadSuccesses`/`ReloadFailures`/`ReloadRollbacks`/`LiveShaders`；`InstanceDiagnostics` 增补 `Reload ReloadStatus`，新增 `Instance.ReloadStatus()`。
  - 新增 `TestPhase4MixedReloadStability`（默认成功/失败/取消混合 30 轮）与 opt-in `TestPhase4MetricsOptIn`（`MYGO_TSX_PHASE4_METRICS=1`）验证 Handle、goroutine、Stream 订阅、Widget disposer、Canvas/Shader 资源无持续增长。
- **真实窗口验证与文档**
  - `examples/smoke-window` 增加 `Reload Fail Mount` 回滚、连续重复 Reload、DevMode 错误叠加层上下文与可访问名称断言；Windows 实机 opt-in smoke 通过。
  - 新增阶段验证记录（现摘要于 `docs/notes/README.md`）；更新 `docs/hot-reload.md`、`docs/getting-started.md`、`docs/development.md`、`docs/state-and-persistence.md`、`docs/extensions.md`、`docs/02-architecture.md`、`docs/testing-and-performance.md`、`README.md` 与 `docs/notes/CURRENT.md`。
- **Gallery section tabs + responsive layout**
  - `examples/mygoui-tsx-gallery` top bar now mirrors mygoui v0.6.0 `internal/gallery/chrome.go`: 5 section tabs (`Headless`, `UIArc` for source Components, `Blocks`, `Screens`, `Icons`) with `role=tab`/`accessSelected`, stacked second-row tabs below 1000px, and per-section sidebar datasets: Headless 13 groups / 86 examples, UIArc 12 groups / 121 components (8 easy pages wired to real Controls previews + `Foundations`, rest TODO), Blocks 5 groups / 22, Screens 7 groups / 12, Icons placeholder. Switching tabs swaps sidebar data/counts/filter placeholder/highlight while preserving each section's selected page.
  - Responsive shell driven by native `windowSize()` (`ui.Context.Size()` + `ui.Watch` → `__dispatchEvent`, no JS polling/frame loop): phone `<640`, compact drawer + overlay `<780`, icon topbar actions `<=900`, stacked tabs `<1000`, wide sidebar `>=1100`; responsive page spacing/titles/preview cards/stacked API table (<840)/keyboard table/code block; window `MinWidth:360, MinHeight:480` and fill root layout.
  - Runtime G28: `@mygo-tsx/core` `windowSize()` signal, bridge host `windowSize`/`subscribeWindowSize`, `Session.DispatchWindowSize`, adapter `bindWindowSize`/`WindowSize`, plus `position`/`top`/`right`/`bottom`/`left`/`zIndex` style properties (`adapter/mygo/style.go`, `packages/core/index.d.ts`).
  - Tests/docs: `TestGalleryTabNavigationDatasets`, `TestGalleryResponsiveLayout` (1280×800/900×700/640×480/360×640 + `Tester.Resize`), real-window opt-in smoke resize via `SetContentSize(640×480 / 1040×720)` + drawer navigation, `TestRuntimeWindowSizeAndPosition`, core/adapter tests; 历史验证摘要见 `docs/notes/README.md`, gap register G28, `CURRENT.md`/README updates.
- **mygoui-tsx vertical slice**
  - New workspace package `packages/mygoui-tsx` (MIT, unofficial): mygoui/UIArc-inspired light/dark Appearance, Oklch neutral scale, 8 accents, semantic tokens/tones/shadows/motion presets, `ThemeProvider` with native `palette` overrides, and 5 base components (`Badge`, `Separator`, `Kbd`, `Spinner`, `Button`).
  - New gallery `examples/mygoui-tsx-gallery` with real CLI build, headless `ui.NewTester` pixel/interaction/theme/cleanup tests, temp-dir PNG evidence, and opt-in real-window automation smoke.
  - `@mygo-tsx/core` / adapter style gaps filled with regression tests: `shadow` BoxShadow (single/layers), `fontWeight`, length keywords (`fill`/`fit`/`auto`/`minContent`/`maxContent`), `alignSelf`, `overflow`, `noWrap`, `focusVisible` state, native continuous-rotation `Spinner` (`ui.Spinner`), and `ThemeProvider.palette` semantic color/focus-ring overrides.
  - `@mygo-tsx/cli` resolves the `mygoui-tsx` workspace TSX package; `npm run test:mygoui`, `npm run build:gallery`; CI runs the new package unit tests.
  - Gap register: `docs/notes/mygoui-tsx-gaps.md`; validation 摘要见 `docs/notes/README.md`.
- **mygoui Headless 对照 Gallery + Controls 组**
  - `examples/mygoui-tsx-gallery` mirrors the 13 Headless groups / 86 examples of mygoui v0.6.0 navigation; Controls 9/9 implemented (Button, Checkbox, Checkbox Group, Switch, Toggle, Toggle Group, Radio Group, Slider, Toolbar) with Preview/Code, API reference, Keyboard interactions, Accessibility and Related sections; the other 12 groups are TODO placeholders; UIArc foundations page keeps the 5 base components.
  - `packages/mygoui-tsx` adds `HeadlessButton`, `HeadlessCheckbox`, `HeadlessTriStateCheckbox`, `HeadlessCheckboxGroup`, `HeadlessSwitch`, `HeadlessToggle`, `HeadlessToggleGroup`, `HeadlessRadioGroup`, `HeadlessSlider`, `HeadlessToolbar` and `Headless` namespace with TS/TSX props types.
  - Runtime additions with tests: headless host primitives `CheckboxBase`/`SwitchBase`/`ToggleBase`/`RadioGroup`/`RadioBase`/`Slider`; `checked` state and `italic` style; generic `role`/`checked`/`mixed`/`accessSelected`/`accessExpanded`/`accessHidden`/`orientation`/`focusGroup`/`focusable`/`group` props; `onKeyDown`/`onPointer`/`onFocusChange` event payloads; controlled change mirror invalidation; `Tokens.surfacePressed`.
  - Docs: 每示例 parity 表/差异摘要见 `docs/notes/README.md`；`docs/notes/mygoui-tsx-gaps.md` G17–G25。
- **mygoui-tsx UIArc styled layer + Gallery shell/Controls visual alignment**
  - New `packages/mygoui-tsx/src/uiarc/` styled layer (`UIArcButton`, `UIArcCheckbox`, `UIArcTriStateCheckbox`, `UIArcCheckboxGroup`, `UIArcSwitch`, `UIArcToggle`, `UIArcToggleGroup`, `UIArcRadioGroup`, `UIArcSlider`, `UIArcToolbar`, `UIArcIcon`, `UIARC_ICONS` inline SVG icons, `UIArc` namespace + style helpers) consuming Headless controls + Appearance/Tokens; `Button` remains a backward-compatible `UIArcButton` alias; Headless CheckboxGroup/Slider no longer carry fixed themed skins.
  - Theme tokens: `Spacing`, `IconSizes`, `FocusRing` added and attached to `Palette`/`Tokens`; inline SVG icon attribution added to `NOTICE.md`.
  - Gallery shell aligned with mygoui v0.6.0 chrome: 52px top bar (brand SVG mark + `UIArc` badge, Headless/UIArc tabs, Search trigger, sidebar toggle, Sun/Moon theme icon + compact accent/motion buttons), 248px sidebar (real Input filter + count + `Clear filter` X button, collapsible groups/counts/active highlight/TODO/footer status), underline Preview/Code tabs, 22px preview card, line-number code block, mono-pill API reference table, Kbd keyboard table, bullet accessibility and Related badges; Controls 9/9 pages now render `UIArc*` components with reference visuals (Save/Check/RotateCcw inline SVG icons, segmented toggle/toolbar trays, ring/dot radio, 38×22 switch, 6px slider track, tri-state checkbox).
  - Runtime additions with tests (G26/G27): `lineHeight`, `letterSpacing`, `fontFeatures`, `fontFamily`, `maxLines`, `wrap`, `cursor`, `placeholderColor` style properties; native Slider track thickness 4→6px.
  - Docs: 范围/截图对照/差异/运行时修复/剩余摘要见 `docs/notes/README.md`；gap register G26/G27; `CURRENT.md`, package/gallery READMEs updated. Gallery headless tests add shell fold/filter/sidebar-toggle/highlight/icon/UIArc code block assertions and temp-dir screenshot evidence; real-window opt-in smoke passes on Windows desktop.

### Changed

- **v0.4.0 版本与协议默认**：`protocol.EngineVersion` 与 CLI/compiler 默认 `minEngineVersion` 升级为 `0.4.0`；`@mygo-tsx/core` / `@mygo-tsx/cli` / 根 `package.json` / `package-lock.json` 版本同步 `0.4.0`（桥接协议仍为 v1，`minEngineVersion <= 0.4.0` 的旧产物继续可加载）。`packages/mygoui-tsx` 维持独立版本 `0.1.0`。
- **`Instance.Reload` 语义更新**：换装提交前的新 Session 创建/Mount/状态失败不再让实例进入错误态，而是回滚保留旧 Session/UI；失败错误为 `*protocol.ReloadError`（旧测试中 `errors.As` 到原始结构化错误仍成立）。`InstanceStats`/`InstanceDiagnostics` 为增量字段（新增 `Reload`/`LiveShaders`/Reload 计数字段）。
- **错误叠加层 Dev/Release 分级**：DevMode 保留完整结构化诊断并新增 Reload 世代/尝试；Release 错误卡片简化为类别与紧凑 Reload 摘要（不再输出组件路径/属性/阶段/JS 栈/最近成功失败明细）。
- **`mygo-tsx dev` manifest/回调增量**：manifest 新增 `schema:1`（兼容旧 manifest 读取），失败 manifest 增加 `outfile`/`entry`/`moduleId`/`protocolVersion`/`builtAt`；`--on-reload` 成功回调新增 `MYGO_TSX_RELOAD_SCHEMA`/`_OK`/`_BUILT_AT` 环境变量并保持旧变量。
- **CLI dev 通知测试稳定性**：`TestCLIDevWatchRebuildNotifyManifest` 改为等待初始/第 2 代回调事件与条件轮询、放宽超时，避免固定 sleep 与慢速/race 时序抖动。
- **mygoui-tsx / Gallery 前端式多文件拆分**：`packages/mygoui-tsx/src` 拆为 `theme/`（color/tokens）、`appearance.ts`、`types.ts`/`utils.ts`、`components/<name>.tsx`、`headless/controls/<name>.tsx` + shared `hooks.ts`/`utils.ts`/`types.ts`、`uiarc/<name>.tsx` + `icons.tsx`/`styles.ts`/`index.ts`，`index.ts`/`exports.ts` 统一 barrel（`index.tsx`/`theme.ts` 保留兼容）；Gallery `src` 拆为 `ui.tsx`（仅挂载）、`App.tsx`、`catalog.ts`、`signals.ts`、`components/`（TopBar/Sidebar/ControlsPage/PreviewTabs/CodeBlock/ApiTable/KeyboardTable/SectionTitle）、`pages/controls/<id>.tsx`（每示例一文件）、`pages/FoundationsPage.tsx`、`pages/PlaceholderPage.tsx`；CLI/package 入口切到 `src/index.ts`，`tsconfig` include 增加 `src/**/*.ts`；行为保持不变。
- 新增精简交接入口 `docs/notes/CURRENT.md`（定位/版本/结构/本地验证命令/进度/开发约定/文档链接/延后缺口索引/worker 约定），README 添加入口链接并约定后续任务优先阅读该文件。

### Kept / Not upgraded (v0.4)

- MyGo remains locked to `v1.0.0-beta.17`; moejs remains `v0.1.1`; esbuild `0.28.2` and TypeScript `7.1.2` unchanged.
- Bridge protocol remains v1; `compiler/` remains optional and not imported by Runtime Core; `devbridge/` only uses the standard library and public Runtime Core API.
- Phase 4 does **not** implement fine-grained module HMR, dependency graph, accept/dispose, routing/Instance store, storage package, DevTools or source maps (Phase 5/6).

### Migration notes (v0.3.0 → v0.4.0)

- Artifacts built by the updated CLI/compiler declare `minEngineVersion: "0.4.0"` and require engine v0.4.0+; artifacts with `minEngineVersion <= 0.3.0` still load. Rebuild examples with `npm run build:examples`.
- `Instance.Reload` failures now return `*protocol.ReloadError` wrapping the original structured error. If you compare concrete error values/types directly, use `errors.As`/`protocol.CodeOf`/`protocol.ReloadStageOf`; `protocol.ErrClosed` is still returned unwrapped for a closed instance.
- New Session creation/mount/state failures preserve the old Session and UI (rollback) instead of transitioning the instance into an error state; runtime errors after a committed swap still show the recoverable error card.
- `InstanceStats`/`InstanceDiagnostics` only gained additive fields; `Instance.Diagnostics().Stats` remains zeroed after Close while `ReloadStatus()`/`Diagnostics().Reload` retain reload history.
- Release error cards now omit detailed component paths/props/stacks; enable `EngineOptions{DevMode: true}` for full diagnostics.
- `mygo-tsx dev` `--on-reload` still runs only after successful rebuilds; use `--on-build` to receive failure notifications with `MYGO_TSX_RELOAD_OK=0` and `MYGO_TSX_RELOAD_ERROR`.
- `Reload` old-session cleanup still precedes new initial batches; old Handle IDs remain invalid after swap, while failed pre-swap Reload keeps old Handle/session valid.

## [0.3.0] - 2026-12-28

Phase 3 — visual enhancements, developer experience and distribution.

### Added

- **Declarative animation (P3-1)**
  - `enter` / `exit` (mapped to MyGo `s.Enter` / `s.Exit`), `animate` with
    curve (`duration` ms + `easing`: `linear`, `easeIn`, `easeOut`, `easeInOut`,
    `bounce`, or `[x1,y1,x2,y2]`) or spring (`smooth` / `snappy` / `bouncy`
    presets or `SpringOptions`-style object), and `matchId` shared-element
    transitions (mapped to `ui.Transition.Match` with `position`, `size`, `fly`,
    `scaleContent`).
  - Accepted inside `style` and as top-level TSX props (merged into the style
    bundle). JS only declares target intents; interpolation runs in MyGo's
    native transition engine, never a JS `requestAnimationFrame` loop.
  - Repeated headless tests with `ui.NewTester` for `Animating`/`Advance`
    settling, enter/exit cleanup, spring style changes, reduced motion, and
    `matchId` mid-flight bounds; invalid configs return structured `RenderError`
    in DevMode.
- **Graphics escape hatches (P3-2)**
  - `Svg` component (`ui.ParseSVG` + `ui.Image`, `svg` / `content` / `src`,
    `fit`).
  - `Canvas` component with compact pixel drawing commands (`rect`/`fill`,
    `line`, `circle`, `stroke`, `fillPath`, `text`, nested `clip`), bounded
    command/depth/size/path/text limits, and an offscreen `ui.Canvas` cache
    redrawn only when commands or dimensions change; canvas resources are
    released on unmount/Close.
  - `ShaderBox` controlled shader surface with whitelisted presets (`shimmer`,
    `wave`, `meshGradient`, `blur`), validated uniforms (`speed`, `amplitude`,
    `frequency`, `blur`, `colorA/B/C`, `tint`, `highlight`), Go-injected `Time`
    and paced frames (`fps` capped at 60, reduced-motion aware); CPU fallback
    tint for the backdrop `blur` preset. Custom Kage source only compiles when
    the host explicitly sets `EngineOptions.TrustCustomShaders` (size-bounded).
  - Pixel/image and cache/cleanup tests; `Instance.Stats` now exposes
    `CanvasDraws` and `LiveCanvases`.
- **Signed archive distribution (P3-3)**
  - New `.mygopkg` ZIP format (`archive/` package) with `manifest.json`
    (`formatVersion`, `protocolVersion`, `minEngineVersion`, `moduleId`,
    `name`, `version`, `entry`, module/resource SHA-256 and sizes),
    `ui.js`, optional `resources/...`, and `signature.json`.
  - Ed25519 signing/verification with domain-separated manifest signatures;
    missing signature, tampered manifest/module/resource, unexpected entries,
    unsafe paths, and untrusted/empty public-key sets are rejected with a
    structured archive error (protocol code `archive`).
  - Go API: `Create`, `Package.Sign`, `Write`/`WriteFile`, `Read`/`ReadFile`,
    `Verify`, `Open`, `RunCLI`; `mygopkg` CLI (`pack`, `verify`, `keygen`, PEM
    or raw base64/hex keys; private keys are never stored in archives).
  - `mygotsx.ModuleSource` gains `Archive` + `TrustedKeys`, plus
    `FromArchiveBytes` / `FromPackageFile`; `Engine.Load` and `Instance.Reload`
    verify archives and validate manifest vs. module metadata before execution.
  - Security model documented in package docs and Phase 3 validation notes.
- **Developer experience (P3-4)**
  - Native error overlay now shows structured context (error category, node,
    component path, prop, compile location, timeout/memory details and a
    bounded JS stack excerpt) while keeping the existing title/message and
    accessible names.
  - `Instance.Diagnostics()` public snapshot (`ID`, `State`, `ErrCode`,
    `Error`, `Stats`).
  - `InstanceStats` gained `AppliedOps`, `Builds`, `Cleanups`, `Reloads`,
    `CanvasDraws`, `LiveCanvases`.
  - Complete TypeScript declarations (`.d.ts`) and updated
    `docs/AI_COMPONENT_SPEC.md` covering animation, graphics, limits and safety
    boundaries.
- **Example and validation (P3-5)**
  - New `examples/visuals` (animation + `Svg` + cached `Canvas` + `ShaderBox`
    presets) with headless `ui.NewTester` tests and an opt-in real-window
    automation smoke test (`MYGO_TSX_VISUALS_WINDOW=1`).
  - Phase 3 validation summary in `docs/notes/README.md`, updated `README.md`, `docs/03-roadmap.md`
    and dependency decision notes; re-evaluated P2-11 native `Show`/`For`
    specialization and kept it deferred.

### Changed

- `protocol.EngineVersion` and the CLI/compiler default `minEngineVersion` are
  now `0.3.0`; `@mygo-tsx/core` / `@mygo-tsx/cli` / root package version is
  `0.3.0`. Bridge protocol version is still `1`.
- `Instance.Stats()` returns the additional counter fields above (additive).
- Error card keeps `界面渲染错误` / error message text and `重新加载`, with extra
  detail lines shown below the message in muted 12px text.

### Kept / Not upgraded

- MyGo remains locked to `v1.0.0-beta.17` (latest available tag is still
  `v1.0.0-beta.17`; no newer beta/stable exists).
- moejs remains locked to `v0.1.1` (newer `v0.2.0-alpha.*` releases are alpha
  only and not adopted without a stable release).
- esbuild `0.28.2`, TypeScript `7.1.2` unchanged; core packages still do not
  import esbuild (`compiler/` remains an optional isolated subpackage).

### Migration notes (v0.1.0 → v0.3.0)

- Protocol v1 and existing source artifacts with `minEngineVersion` ≤ `0.3.0`
  (including earlier `0.1.0` fixtures) still load unchanged.
- Artifacts built by the updated CLI/compiler declare `minEngineVersion:
  "0.3.0"`, so they require engine v0.3.0+. Rebuild with `npm run build:examples`
  or `mygo-tsx build` if you used the new animation/graphics props on an older
  engine (older engines ignore/drop unknown style attributes).
- All new Go APIs are additive: `Instance.Diagnostics`, `ModuleSource.Archive` /
  `TrustedKeys`, `EngineOptions.TrustCustomShaders`, `archive` package and the
  `mygopkg` command. Existing `ModuleSource` usage keeps working.
- For signed distribution, host trust policy must be supplied explicitly
  (`TrustedKeys` / `mygopkg verify --key`); archives do not embed trusted keys
  and unsigned archives are rejected by `Verify` and `Engine.Load`.
- If you customize `InstanceStats` or parse error card text, note the extra
  muted detail text lines are additional children, not replacements for the
  existing summary/message.
