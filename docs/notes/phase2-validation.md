# Phase 2 · 复杂工作台与扩展生态验证记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 环境 | Windows 11 amd64；Go 1.27.3；Node v23.11.1；npm 10.9.2；MyGo `v1.0.0-beta.17`；moejs `v0.1.1`；esbuild `0.28.2`（Go module `github.com/evanw/esbuild v0.28.2` + npm） |
| 测试边界 | 无显示器；MyGo 交互全部用 `ui.NewTester`；真实窗口/GPU/系统 IME 未在本机验证；终端运行期原生库 `libghostty-vt` 未在本机验证（可选测试默认跳过） |
| 关联文档 | `docs/01-requirements.md`、`docs/02-architecture.md`、`docs/03-roadmap.md`、`docs/AI_COMPONENT_SPEC.md`、`docs/notes/phase1-validation.md`、`README.md` |

## 1. 完成项（P2-1 ~ P2-11）

| 工作项 | 状态 | 交付位置 / 说明 |
| --- | --- | --- |
| P2-1 复杂与虚拟化组件 | 完成 | Go adapter：`adapter/mygo`（`Grid`、`Split`、`Tabs`、`Sidebar`、`List`、`Table`、`Tree`、`Select`、`Toggle`/`Checkbox`/`Switch`、`Icon`、`Image`、`Badge`、`Divider`、`Progress` 映射到真实 `ui` 原语）；core：`packages/core/src/index.ts`；类型：`packages/core/index.d.ts`；集成测试：`phase2_components_test.go`（`TestPhase2Components` 逐组件覆盖挂载、原生交互/受控值更新、更新与卸载清理） |
| P2-2 叠加与反馈 | 完成 | `Popover`/`PopoverBase`/`Dialog`/`DialogBase`（`ui.Popover*`/`ui.Dialog*`，`open` 受控 + 外部/Escape 关闭回写）、`Menu`（`ui.PopoverMenuButton` + `ui.Menu` 数据）、`Toast`（`Context.AddToast` + 卸载关闭）、`Shortcut`（`ui.Shortcut`，`keyName`/`hotkey` 避开 JSX `key`）；集成测试含打开/关闭/Escape/卸载清理 |
| P2-3 无样式原语与主题 | 完成 | `ButtonBase`、`TabsBase`、`ComboboxBase`、`PopoverBase`、`DialogBase`（真实 `ui.*Base`）；`ThemeProvider` 映射 `ui.Themed`、`ui.NewThemeKey`/`ThemeKey.With`（spacing 扩展 token）、`Theme.WithAccent`/`Spacing`；测试：`TestPhase2Components/{TabsBase,ButtonBase,ComboboxBase}`、`TestPopoverBaseAndDialogBase`、`TestThemeProviderLocalOverrideAndInheritFallback`（像素级对比 light/dark、嵌套 `inherit` 回退）、`adapter/mygo/adapter_test.go`（ThemeKey/Theme 派生） |
| P2-4 扩展机制 | 完成 | `RegisterWidget` 完整化：`WidgetContext`（`Prop`/`PropString`/`PropInt`/`PropSignal`/`OnProp`/`Emit`/`OnDispose`/`Stream`/`SubscribeStream`），响应式 props（`ui.Signal[any]`）、控件→JS `Emit` 事件、卸载/Close `OnDispose`、多 Engine 隔离（`TestWidgetsMultiEngineIsolation`）、TSX 以 `widget("Name")` 自定义标签使用；`RegisterModule` 按 Session 绑定 + `HostSession.OnCleanup`（`TestHostModuleSessionCleanupAndMultiEngineIsolation`）；线程/权限约定写入 README/AI spec |
| P2-5 数据面直通 | 完成 | `registry.Stream` + `Engine.NewStream()`（`Push`/`PushString`/`Subscribe`/`Close`，线程安全、payload 拷贝、panic 隔离、流按 Engine 隔离）；`WidgetContext.SubscribeStream(streamId/sourceId 整数, fn)` 经 UI dispatcher 投递，不经过 moejs；测试：`registry/streams_test.go`、`examples/custom-widget/customwidget_test.go`（真实 TSX + CLI 构建：`probe:0:` → Go Push `alpha`/`beta` → `probe:2:beta` → 动态 label `renamed:2:beta`） |
| P2-6 热重载 | 完成 | `Instance.Reload(ctx, src)` 完整实现：默认整棵重建（关闭旧 Session/失效 Handle → 旧 UI cleanup → 新 Session/视图移交；同 Adapter generation + epoch `DynamicOn` 安全替换根子树）；测试：`TestReloadRebuildsSessionReplaceViewAndInvalidatesOldHandles`（旧 `NodeCount/StyleCount/CallbackCount/PendingOps` 归零、旧事件被拒绝、旧 Script 关闭、新 UI 可交互、连续 Reload 无 goroutine 泄漏）、`TestReloadCompileErrorLeavesOldSessionIntact`；`mygo-tsx dev`：入口目录监听 + 去抖 + 内容轮询兜底、manifest `{generation,ok,outfile,...}`、失败保留上次成功产物、`--on-reload` 回调 + env `MYGO_TSX_RELOAD_*`；测试：`TestCLIDevWatchRebuildNotifyManifest`（真实 spawn node CLI、修改文件、manifest gen 1→2 与回调 marker） |
| P2-7 错误与诊断 | 完成 | 原生 ErrorBoundary 卡片：错误摘要 + “重新加载”按钮（点击异步重载最近成功源码；`TestErrorCardReloadButtonAndOtherInstanceUnaffected` 验证恢复与另一实例不受影响）；DevMode 严格校验：未知组件、未知/非法属性、非法样式 Token、非法值类型，`protocol.RenderError` 增加 `Path`（`Column > Button`）、`NodeType`/`NodeID`/`Prop`，Release 模式未知组件占位卡片/非法属性与 Token 忽略（`TestDevModeStrictErrorsAndReleaseDegradation` 逐项）；结构化错误全类型覆盖：`TestStructuredErrorCodesAllTypes` + 既有 Compile/Protocol/Runtime/Timeout/Memory + 新增 `TestBridgeErrorStructuredFromInvalidHandle` |
| P2-8 AI 契约 | 完成 | [`docs/AI_COMPONENT_SPEC.md`](../AI_COMPONENT_SPEC.md)（克制组件集、语义 Token、简洁示例、受控/事件/扩展约定、禁止事项）；完整 `.d.ts`：[`packages/core/index.d.ts`](../../packages/core/index.d.ts)（全部导出组件、props、样式/Token、宿主模块与自定义控件约定） |
| P2-9 可选编译器 | 完成 | `compiler/compiler.go`：`TransformTSX(filename, source) ([]byte, []Diagnostic, error)`（esbuild Go API `api.Build` 内存编译，虚拟 `@mygo-tsx/core` / `jsx-runtime`，保留 `__mygo_bridge` 与宿主模块说明符 external，静态协议头）与 `LoadTSX(ctx, engine, filename, source, opts)`；结构化 `*protocol.CompileError` + `[]Diagnostic`（File/Line/Column/Text）；测试：`compiler/compiler_test.go`（TSX 字符串→编译→加载→`ui.NewTester` 渲染/点击；错误诊断字段；`TestPhase2CompilerTransformLatency`） |
| P2-10 测试/性能/文档 | 完成 | 新组件/扩展/热重载/compiler/错误诊断测试补齐；Phase 1 测试与基准回归见第 4/5 节；README、AI 规范、架构/路线图偏差、本记录与示例 README 更新 |
| P2-11 控制流原生特化（可选） | 评估后留待 Phase 3 | 见第 6 节：当前 `Show/For/Dynamic` 统一走 JS 子节点列表 + `insertChild` 锚点/移动语义，Phase 1/2 实测往返延迟与帧成本远低于 NFR-P3；原生 `ui.Show/ui.For/ui.DynamicOn` 特化需要重做 NodeRecord 生命周期/事件表与 keyed 行复用边界，收益未被当前指标证明，未在本阶段实现 |

## 2. 关键行为与实现说明

1. **组件受控值**：adapter 为 `checked`/`open`/`index`/`selected`/`size`/`num` 保存 `last*` 镜像；JS `setProp` 先更新镜像再写 Signal，所以不触发 `change` 回环；原生交互改 Signal 后 `ui.Watch` 发现与镜像不同才 `dispatchEvent("change", {type,target,value})` 回 JS。核心 getter/Signal 自动转 getter，`onChange` 更新 signal 回流。
2. **列表/表格/树/Sidebar 数据**：JSON props 转 Go 结构并由 `ui.SignalFunc` 驱动；`List`/`Table`/`Tree` 使用真实 MyGo 虚拟化原语（仅构建可见行），选择键统一为字符串（数字键转字符串）；`Table.columns` 在挂载时确定，`items`/`selected` 实时更新；`Tree.expanded` 初始展开集合。`Sidebar` 支持扁平项或分组 sections、SVG icon、badge。
3. **组件清理**：`removeChild` 在 UI 线程递归 `disposeRecord`（逆序执行 `OnDispose`/流退订/清事件表），`Adapter.Cleanup`（Close/Reload 旧 Session）同样 dispose 所有记录；`ui.OnCleanup` 计数用于观测。控件可覆盖同名内置组件（保留 Phase 1 `RegisterWidget("Badge", ...)` 兼容）。
4. **点击事件**：`OnClick` 仅在节点注册了 `click` 事件时绑定到原生元素，避免非事件子节点（Text/Box）吸收点击导致父 `ButtonBase`/原生 Tab/List 行收不到点击。
5. **Reload 时序**：新源码先读取/校验/编译/构建宿主模块（失败不干扰旧 Session）；随后关闭旧 Session（立即失效逻辑 Handle、终止 loop、通过同一 Adapter 投递 `Cleanup`），再创建新 Session/Mount/SetRoot；旧 cleanup 与旧 Session 事件都先于新批次/新 generation，旧事件因 `rec.Gen` 不匹配被忽略；`DynamicOn(epoch)` 安全重建根子树。JS 状态策略为默认整棵重建（状态重置）。
6. **错误卡片**：adapter builder 实现（未改用 `ui.Errored`），按钮在 `SetOnReload` 设置后显示；Reload 成功清空 `Instance.Err()` 与 `errorText`。Session/Instance 在 closed 后忽略 teardown 阶段（如 Terminate 中断排队事件）产生的错误，避免 Close 竞态污染实例错误。
7. **数据面**：`Stream` 不经过 moejs，`SubscribeStream` 回调在 UI 线程执行，Unsubscribe 注册到节点 disposer；多 Engine 各自持有 Registry/Streams，ID 都从 1 开始但互不可见。
8. **编译器依赖隔离**：`compiler/` 与核心同属 `mygotsx` Go module（未拆独立子模块，简化本地示例/测试与单仓库开发）；仅 `compiler` 子包 import `github.com/evanw/esbuild v0.28.2`。`go list -deps . ./protocol ./runtime ./reconciler ./adapter/mygo ./registry` 输出不含 esbuild/compiler；不 import `compiler` 的宿主二进制不包含 esbuild。依赖影响：`go.mod`/`go.sum` 新增 esbuild Go module（不影响下载后的核心构建产物大小）。
9. **CLI/compiler bare specifier 策略**：`@mygo-tsx/core` 与 `jsx-runtime` 由 CLI/compiler 内置解析；其余裸说明符（如 `host:add`、`launcher:host`）保持 external，由 runtime Resolver 在 Load 时解析（未注册则在 Link 阶段返回 `CompileError`）；相对/绝对路径正常打包。
10. **主题**：`ThemeProvider` 的 `theme` 支持 `light`/`dark`/`inherit`（`inherit` 映射 `ui.Themed(nil)` 跟随外层），`accent` 用 `Theme.WithAccent`，`spacing` 同时写 `Theme.Spacing` 并附加 `ui.NewThemeKey[float32]()` / `ThemeKey.With` token（`adapter.LookupThemeSpacing` 可读取，用于测试/扩展）。

## 3. 测试命令与结果

以下命令均在仓库根目录 `D:\mygo-tsx` 实际执行（最终提交前复跑）：

### 全量 Go 测试（`CGO_ENABLED=0`）

```sh
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s
```

结果：全部通过（`mygotsx`、`adapter/mygo`、`compiler`、`examples/{counter,custom-widget,workbench}`、`experiments/*`、`protocol`、`reconciler`、`registry`、`runtime`）。

### `-race`（测试用途 `CGO_ENABLED=1`）

```sh
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s
```

结果：全部通过，无数据竞争报告（包含多实例并发、Reload/Close、stream 并发 Push、CLI dev 回调）。

### Go vet / gofmt

```sh
go vet ./...
gofmt -l .
```

结果：`go vet` 无问题；`gofmt -l .` 无输出。

### core 单测 / 类型检查 / 示例构建

```sh
npm run build:core        # 同步 runtime/core_virtual.js、runtime/jsx_runtime_virtual.js
npm run test:core         # 响应式/组件描述符单测（含 Phase 2 组件与 widget helper）
npm run typecheck:examples
npm run build:examples
```

结果：`core tests passed`；`tsc --noEmit` 无错误；CLI 构建成功：

```text
examples/counter/dist/ui.js        25338 bytes
examples/workbench/dist/ui.js      26371 bytes
examples/custom-widget/dist/ui.js  24563 bytes
```

### 核心不依赖 esbuild 验证

```sh
go list -deps . ./protocol ./runtime ./reconciler ./adapter/mygo ./registry | Select-String 'esbuild|mygotsx/compiler'
go list -deps ./compiler | Select-String 'esbuild'
```

结果：前者无匹配；后者匹配 `github.com/evanw/esbuild/internal/...`（仅 compiler 子包）。

### 逐项测试证据（Go 测试文件）

- `phase2_components_test.go`：`TestPhase2Components`（Grid/Split/Tabs/TabsBase/Sidebar/List/Table/Tree/Select/Toggle+Checkbox+Switch/Icon/Image/Badge+Divider+Progress/Popover/Dialog/Menu/Toast/Shortcut/ButtonBase/ComboboxBase 各子测试，覆盖挂载、原生交互或受控更新、更新、`Show` 卸载/重挂）、`TestPopoverBaseAndDialogBase`、`TestThemeProviderLocalOverrideAndInheritFallback`（像素级主题对比 + inherit 回退）、`TestWidgetReactivePropsEventsDisposeAndStreamIsolation`（PropSignal/OnProp/Emit/OnDispose/stream ID 隔离）、`TestHostModuleSessionCleanupAndMultiEngineIsolation`。
- `phase2_reload_errors_test.go`：`TestReloadRebuildsSessionReplaceViewAndInvalidatesOldHandles`、`TestReloadCompileErrorLeavesOldSessionIntact`、`TestErrorCardReloadButtonAndOtherInstanceUnaffected`、`TestDevModeStrictErrorsAndReleaseDegradation`（DevMode 未知组件/未知属性路径 `Column > Button`/非法 Token/非法值类型 + Release 降级）、`TestWidgetsMultiEngineIsolation`、`TestBridgeErrorStructuredFromInvalidHandle`、`TestStructuredErrorCodesAllTypes`、`TestCLIDevWatchRebuildNotifyManifest`、`TestPhase2ReloadMetrics`。
- `adapter/mygo/adapter_test.go`：`TestRecomputeThemeAccentSpacingKeyAndInherit`、`TestParseTrackListSupportsStringsNumbersArraysAndObjects`。
- `registry/streams_test.go`：`TestStreamSubscribePushUnsubscribeAndClose`、`TestStreamsArePerRegistryAndConcurrentPushSafe`。
- `compiler/compiler_test.go`：`TestTransformTSXHeaderAndLoadRender`（TSX 字符串→编译→LoadTSX→Tester 渲染/点击/Close）、`TestTransformTSXDiagnosticsStructured`、`TestPhase2CompilerTransformLatency`。
- `examples/workbench/workbench_test.go`：`TestWorkbenchHeadless`（真实工作台：Sidebar→受控值→自定义 StatusBadge；Tabs 面板切换；List 选择；Dialog 开关；Close）。
- `examples/custom-widget/customwidget_test.go`：`TestCustomWidgetStreamDataPlaneHeadless`（真实 TSX/CLI 构建 + stream 直通 + 动态 prop + Close）；`TestTerminalWidgetRuntimeOptional`（未设置 `MYGO_TSX_TEST_TERMINAL=1` 时 `t.Skip`，明确区分未验证的终端运行期）。
- `examples/counter/counter_test.go`：Phase 1 MVP 回归 + 双实例隔离 + `dist/ui.js` 可选加载。

## 4. 退出标准逐条核对（`docs/03-roadmap.md` Phase 2）

| 退出标准 | 证据 | 结论 |
| --- | --- | --- |
| 用 mygo-tsx 实现一个真实工作台界面（侧边栏、Tab、列表、弹窗、自定义控件 demo）并通过交互测试 | `examples/workbench`（`main.go` + `src/ui.tsx` + `workbench_test.go`）；`TestWorkbenchHeadless` 用 CLI 真实构建 TSX，`ui.NewTester` 点击 Sidebar/Tab/List/Dialog/Close 全部通过 | 满足 |
| 外部开发者可按文档编写并热重载自己的插件 TSX | `README.md`（CLI dev manifest/`--on-reload` 回调、`Instance.Reload` 说明）、`docs/AI_COMPONENT_SPEC.md`、`TestCLIDevWatchRebuildNotifyManifest`（Node CLI 真实监听重建通知）、`TestReloadRebuildsSessionReplaceViewAndInvalidatesOldHandles`（宿主重载/交互/泄漏） | 满足 |
| 自定义控件可接收 Go 侧数据流，JS 不参与高频路径 | `registry.Stream`/`Engine.NewStream`/`WidgetContext.SubscribeStream`；`examples/custom-widget` 无头测试 Go `PushString` → 控件 UI 线程状态 → 文本更新；`registry/streams_test.go` 并发 Push 与 Engine 隔离 | 满足 |
| `compiler/` 可把 TSX 字符串直接编译并挂载；核心包不引入 esbuild | `compiler.TransformTSX`/`LoadTSX` + `compiler/compiler_test.go`（TSX→编译→加载→渲染/点击）；`go list -deps` 验证核心不含 esbuild；二进制增量见第 5 节 | 满足 |

## 5. 性能与二进制体积基线（回归参考，非硬门槛）

### 5.1 Phase 1 指标在 Phase 2 代码上的回归（同一开发机）

命令：`CGO_ENABLED=0 go test . -run TestPhase1Metrics -count=1 -v -timeout 120s`

| 指标 | Phase 1 记录 | Phase 2 实测 | 说明 |
| --- | --- | --- | --- |
| 首次 Load（编译+链接+挂载） | ~4.0 ms | 约 `4.62 ms` | 冷编译缓存，fixture 模块 |
| 缓存编译后的 Load | ~71–80 µs | 平均约 `86 µs` | 同 Engine 编译器/链接缓存 |
| JS signal 更新 → 桥接 `Script.Call`（20-op chunks） | avg 3.5 µs / p95 ~50 µs | avg 约 `5.06 µs` / p95 约 `50 µs` | Windows 计时粒度影响 p95 |
| UI 帧应用+布局+绘制（`Tester.Frame`） | avg 5.5 µs / p95 ~50 µs | avg 约 `4.30 µs` / p95 约 `26 µs` | 同一 fixture 文本更新 |
| JS→UI 完整往返（`Call`+`Frame`） | ~9.0 µs/round | 约 `9.35 µs/round`（2000 轮） | 仍在 NFR-P3 p95 < 5 ms 之下 |
| 空闲已加载 Session Go heap | ~20 KB/instance | 约 `21.5 KB/instance`（16 实例，GC 后均值） | NodeRecord 新增组件 Signal 带来约 +1.5 KB；不含 MyGo UI 引擎 |

### 5.2 Phase 2 新增基线

| 指标 | 实测 | 命令/说明 |
| --- | --- | --- |
| `Instance.Reload` 平均耗时 | 约 `155 µs/次`（10 次缓存源码重建：关闭旧 loop + 新 runtime + mount + UI frame） | `CGO_ENABLED=0 go test . -run TestPhase2ReloadMetrics -count=1 -v` |
| `compiler.TransformTSX` 平均耗时 | 约 `2.61 ms/次`（20 次内存编译，含 bundle+core 虚拟模块；预热后） | `CGO_ENABLED=0 go test ./compiler -run TestPhase2CompilerTransformLatency -count=1 -v` |
| TSX→编译→加载→渲染测试 | 通过（功能验证，非计时） | `go test ./compiler -run TestTransformTSX -v` |

### 5.3 二进制体积增量

在同一 Windows 开发机、未 strip、`CGO_ENABLED=0` 构建两个仅用 `mygotsx` 的最小探针程序（空白程序仅 import `mygotsx`；compiler 探针额外 import `mygotsx/compiler` 并调用一次 `LoadTSX`）：

| 构建 | 大小（bytes） | 说明 |
| --- | --- | --- |
| 仅 `mygotsx` 探针 | `21,216,256` | 不包含 esbuild/compiler |
| 引入 `compiler` 探针 | `31,035,904` | 增量 `+9,819,648 bytes`（约 `+9.37 MiB` / `+9.82 MB`） |
| 参考：`examples/counter`（MyGo app + UI，不含 compiler） | `30,476,800` | 核心示例构建 |

结论：编译器/esbuild 约使二进制增加 ~9.8 MB（高于 Phase 0 的 5–8 MB 估计），因此继续作为可选子包隔离；不 import `compiler` 的宿主与核心 runtime/reconciler/adapter 构建不包含 esbuild。后续如需要可拆独立 Go 子模块（Phase 3 评估），当前同 module + 子包在仓库结构/示例/测试上更简单。

## 6. P2-11 原生控制流特化评估

- 现状：`Show`/`For`/`Dynamic` 在 JS 侧维护条目与 keyed 行，通过 `insertChild` 锚点/移动与 `removeChild` 映射到 NodeRecord 子列表 Signal + `ui.For` 渲染；实测更新往返约 9.35 µs、帧成本约 4.30 µs（远低于目标 p95 5 ms）。
- 原生特化（`ui.Show`/`ui.For`/`ui.DynamicOn`）需要把条件/列表状态与订阅迁到 Go 侧，或为每个控制流节点建立额外原生信号桥；同时必须重新验证 keyed 行复用、`OnCleanup`/事件表清理、锚点移动与 `Dynamic` 组件切换语义。当前没有实测收益证据，且有破坏现有 Phase 1 稳定行为的风险。
- 结论：**不在 Phase 2 实现**，留待 Phase 3 在真实工作台性能分析发现瓶颈后再评估（可选优化，非 Phase 2 退出条件）。`Dynamic` 仍为最小静态实现，已在 README/验证记录明确。

## 7. 未验证边界与妥协项

1. **真实窗口 / GPU / 系统 IME**：无显示器环境仅 `ui.NewTester`（CPU 光栅/内存布局），未验证 `mygo.App.Run()` 真实窗口主循环、GPU 渲染帧率、DPI、系统级中文 IME 组合；与 Phase 0/1 边界一致。**后续更新（2026-12-28）**：已在 Windows 10 amd64 桌面实机通过 `examples/smoke-window` + `plugins/automation` 验证真实窗口主循环、GPU 截图、真实输入、系统中文 IME 上屏、Reload/Close 与错误卡；详见 [`real-window-smoke.md`](./real-window-smoke.md)。macOS/Linux、高 DPI/深色主题与终端运行期仍未验证。
2. **终端运行期**：`examples/custom-widget/main.go` 已对接真实 `plugins/terminal` API（`terminal.New`/`terminal.View`/`Close`/`Feed`，编译通过），但 Ghostty `libghostty-vt` 原生库未在无头测试中加载/验证；`TestTerminalWidgetRuntimeOptional` 默认 `t.Skip`（需 `MYGO_TSX_TEST_TERMINAL=1` 且原生库可用）。**已验证的是 custom-widget + stream 直通**（`StreamProbe`），**未验证的是终端运行时**。
3. **`Image` 限制**：仅支持 `data:` URL（PNG/JPEG/GIF/SVG，由 `ui.DecodeImage`/`ParseSVG` 解码）或原始 SVG 标记；不读取本地文件路径/网络，不做大图缩放策略（文档/类型已标明）。
4. **`Icon` 限制**：`ui.Icon` 按真实 API 接收 `*ui.SVG`，因此 TSX 传 SVG 标记字符串并在 UI 线程解析；动画 pose（`s.Rotate` 等）属于 Phase 3 未暴露。
5. **`Table`/`Tree` props 范围**：`Table.columns` 挂载时确定（`items`/`selected` 实时）；未暴露列重排/排序回调、多选/单元格选择、行拖拽等高级 API（原生控件能力存在，属后续按需扩展）；`List` 未暴露 `SelectMany`/`RowHeight` 动态更新等（`rowHeight` 初始 props 生效）。
6. **`Sidebar` icon**：JSON props 中的 SVG 字符串每次构建解析，无缓存上限；生产宿主可按需在 Go 侧缓存。
7. **`Toast`**：消息 props 在挂载时读取，暂不支持同一 Toast 节点动态改文案（可卸载重挂或用 `id` 替换）；超时/关闭/清理已验证。
8. **`Popover`/`Menu` 锚点**：TSX 组件内置 anchor 按钮（`anchor`/`label` 文本），未暴露“任意 TSX 元素作为锚点”的引用机制（协议无 Element 句柄/宿主引用；原生 `ui.Popover` 需要已有 `Element`），属当前 TSX↔Native 描述符模型限制。
9. **主题**：`ThemeProvider` 的 `accent`/`spacing` 通过已支持的 Theme 字段/扩展 token 实现；不支持完整自定义 Theme JSON（字体/圆角等字段可后续扩展 props）。
10. **`Reload`**：默认重建会重置 JS 状态（架构约定默认策略）；不保留旧组件局部状态；Reload 不合并并发调用（由 `lifecycleMu` 串行化），且禁止在 JS 回调中调用（返回 `BridgeError`）。
11. **`Show/For/Dynamic` 原生特化**未做（见第 6 节）；`Dynamic` 最小静态实现。
12. **CLI `dev`**：监听入口目录（递归支持时含导入文件）+ 入口内容轮询兜底，采用整包重建（非 esbuild 增量 rebuild API）；若入口目录巨大可能带来额外通知开销，生产可按需缩小监听目录（当前机制无需额外配置即可工作）。`--on-reload` 命令通过系统 shell 执行，宿主需自行保证幂等/重试。
13. **错误路径**：节点已挂载/更新后的 `RenderError.Path` 含完整父链（如 `Column > Button`）；`createNode` 初始 props 阶段父节点尚未由 `insertChild` 建立，路径为组件类型本身（`NodeType`/`NodeID`/`Prop` 仍齐全）。
14. **编译器同模块依赖**：`go.mod` 引入 esbuild Go module；虽核心构建不链接，但 `go mod download` 会下载 esbuild；如宿主对依赖树极敏感可后续拆子模块。
15. **真实 `compiler` 与 CLI 的 JSX 包装契约差异**：compiler 用 `api.Build`（非 `api.Transform`）以复用 core 虚拟 bundle 与包装导出，函数名保持 `TransformTSX` 与架构草案一致；内部实现差异已记录。
16. **测试资源**：`TestCLIDevWatchRebuildNotifyManifest` 会 spawn Node CLI 进程，测试结束 kill/wait；若未来 CI 限制子进程需适配。

## 8. 提交记录

Phase 2 按 Conventional Commits 分段提交：

- `11e4b40` `feat(core,adapter): add Phase 2 components, overlays, bases and theme provider`
- `a780d31` `feat(compiler): add optional in-memory TSX compiler subpackage`
- `7cecb55` `feat(cli,examples): add dev watch mode and Phase 2 workbench/custom-widget examples`
- `b263eef` `test(phase2): cover components, streams, reload, diagnostics and CLI dev`
- `1277901` `docs: add Phase 2 AI component spec, validation notes and README`

（本记录随后的文档提交更新了本列表；最终状态以 `git log --oneline` 为准。）
