# CURRENT — mygo-tsx 精简交接入口

> **内部开发记录**：本文件用于开发交接，**不是对外契约**。对外文档请从 [`docs/README.md`](../README.md) 开始；历史过程记录索引见 [`./README.md`](./README.md)。后续任务请先读本文件，再按需查阅链接中的详细文档。

## 1. 项目定位

**mygo-tsx**：面向 MyGo 的通用 TSX 动态 UI 运行时与工具链。基于 MyGo 1.0（纯 Go GPU 自绘 UI）与 moejs（纯 Go JS 沙箱），提供原生 TSX 开发、运行时加载与热加载。分层：Runtime Core / Official Extensions / Examples & Reference Libraries（见 [`docs/02-architecture.md`](../02-architecture.md)）。**工具链完全 Go-only**：无 `package.json`/`package-lock.json`/`node_modules`，无需 Node/npm/`tsc`；`@mygo-tsx/core`（含 `jsx-runtime`/`hmr`）与 `mygoui-tsx` 是虚拟模块 / tsconfig `paths` 说明符，不是 npm 包。

## 2. 锁定版本

| 依赖 | 版本 |
| --- | --- |
| Go | 1.27.3 |
| MyGo | `v1.0.0-beta.17` |
| moejs | `v0.1.1` |
| esbuild | Go module `0.28.2`（仅 `compiler/`/CLI） |
| TypeScript 类型检查 | `go tool tsgo`（通过 `go.mod` `tool` 指令锁定） |
| 协议 / 核心版本 | 协议 v1 / `v0.5.0`（`minEngineVersion` 默认 `0.5.0`；Phase 5 M1–M4 HMR 为 opt-in 开发期能力，见 `CHANGELOG.md` `[0.5.0]`） |

## 3. 目录结构与职责

```text
mygotsx.go / adapter/ / reconciler/ / protocol/ / runtime/ / registry/  Runtime Core：公开 API、适配器、Session、协议、沙箱运行时、注册表
compiler/                Official Extension：可选 esbuild 内存编译
archive/                 Official Extension：.mygopkg 归档与 Ed25519 校验
devbridge/               Official Extension：构建器无关 Dev Bridge（Event/Bus/FileWatcher/Host）
quickstart/              Official Extension：高层单窗口入口（Run*/Prepare*、Options、Dev manifest）
cmd/mygotsx/             Go CLI：build/dev（--hmr/--release、dev --hmr 增量监听）
cmd/build-core/          从 packages/core/src 生成 runtime/*_virtual.js（-check 校验）
cmd/verify/              统一本地验证：go run ./cmd/verify fast|full
cmd/check-drift/ + internal/drift/   只读契约/生成物/版本/解耦守卫/链接检查与自测
cmd/mygopkg/             .mygopkg pack|verify|keygen
cmd/bridgegen/ + internal/bridgegen/  schema/bridge.json → bridge .d.ts/stub/Go contract 生成
cmd/componentgen/ + internal/codegen/componentgen/  schema/components/*.json → barrels/声明壳/Gallery catalog 生成
cmd/stylegen/ + internal/stylegen/  schema/native/styles.json → adapter 样式分发表/测试与 TS StyleSpec 声明生成
cmd/nativegen/ + internal/nativegen/  schema/native/{props,events,aria}.json → adapter props/events/ARIA 表、测试与 TS 声明生成
cmd/iconcodegen/ + internal/iconcodegen/  Lucide 图标表与 UIArcIconName 生成
bindinggen/ + cmd/mygotsx-bindings/  typed Go service → ambient .d.ts 生成库/命令
schema/                  单一来源清单（索引 schema/README.md）：bridge.json、components/*.json、native/{styles,props,events,aria}.json
packages/core/           @mygo-tsx/core 源码/类型/测试（虚拟模块，非 npm 包）
packages/mygoui-tsx/     参考组件库（Theme/Appearance、Headless、UIArc、归属声明）
examples/                counter / workbench / custom-widget / custom-theme / smoke-window / launcher /
                         visuals / dev-state / mygoui-tsx-gallery / typed-bindings
docs/                    对外文档 + 指南 + notes（内部记录）
```

- 多文件约定：每个组件/控件独立 `.tsx`，共享 hooks/utils/types 归位，相对静态 import + barrel；`cmd/mygotsx` 自动打包为单文件 `ui.js`；`index.d.ts` 随导出同步。

## 4. 本地验证命令（不要运行/等待/触发 CI）

完整命令与参数见 [`docs/verification.md`](../verification.md) 与 [`docs/development.md`](../development.md)。常用：

```sh
go run ./cmd/verify fast            # 12 步：drift/check-drift、typecheck（含 typed-bindings 严格门禁）、JS 单测、drift 自测、--check、vet/gofmt、示例 TSX 构建、Go 核心包（含 internal/iconcodegen）；默认 --jobs=min(4, NumCPU) 并行独立步骤
go run ./cmd/verify full            # 9 步去重：check-drift（含 typed-bindings --check）、类型检查、示例构建、vet/gofmt、CLI 冒烟、go test ./...（含 core/mygoui/drift/Gallery/cmd/mygotsx TSX 构建一次）、全量 -race
go run ./cmd/verify full --skip=go-race  # 发布前快速预检：保留全部非 race 检查与全量无头测试，跳过最慢的 -race
go run ./cmd/build-core -check      # 校验 runtime/*_virtual.js 与 packages/core/src 同步
go run ./cmd/bridgegen -check       # 校验 schema/bridge.json 生成物与运行时/Go 方法集同步
go run ./cmd/componentgen -check    # 校验组件清单生成物（barrels/声明壳/catalog/文档计数）同步
go run ./cmd/stylegen -check        # 校验原生样式生成物（Go 分发表/测试与 TS 声明）同步
go run ./cmd/nativegen -check       # 校验原生 props/events/ARIA 生成物（Go 表/测试与 TS 声明）同步
go run ./cmd/iconcodegen -check     # 校验图标表与 types.d.ts union 同步
go run ./cmd/check-drift            # 11 项只读漂移检查
go test ./internal/drift/... -count=1
go test ./packages/core/test ./packages/mygoui-tsx/test -count=1
go tool tsgo -p tsconfig.json && go tool tsgo -p tsconfig.typed-bindings.json
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s
```

- **代码生成强制流程**：先改 schema/源 → 运行对应生成器 → 对应 `-check` + `go run ./cmd/check-drift`（11/11）→ schema/源与生成物同提交；生成物一律禁止手改，生成物冲突只合 schema/源后重新生成。完整清单/硬规则/recipes 见 [`docs/development.md` §4](../development.md)，schema 索引见 [`schema/README.md`](../../schema/README.md)。
- 修改 `packages/core/src` 后必须 `go run ./cmd/build-core` 重新生成 `runtime/*_virtual.js` 并提交；真实窗口/指标 opt-in（默认 skip）用 `MYGO_TSX_SMOKE_WINDOW=1`、`MYGO_TSX_HMR_WINDOW=1`、`MYGO_TSX_GALLERY_WINDOW=1`。
- **禁止主动触发/等待 GitHub Actions CI**（不 `workflow_dispatch`、不 `gh run watch`）；只做本地验证，按任务指示分阶段提交并推送。

## 5. 当前阶段与能力摘要

- **版本口径**：`v0.5.0` / 协议 v1；Phase 0–5 已交付，工具链完全 Go-only；Phase 5 M1–M4 同 Session 模块 HMR 已落地但为 **opt-in 开发期能力**，列于 `CHANGELOG.md` `[0.5.0]`。未实现能力不得在对外文档写成已支持。
- **核心能力**：运行时/渲染/响应式/组件/动画/图形/错误卡片/诊断统计/归档（Ed25519）/扩展（Widget/Module/Service/Stream）/typed Go service bindings（同步 JSON 方法 + 首参 `context.Context` 异步 Promise）均已支持；`Slider` 与 `RangeSlider` 均可在 TSX 中通过 `sliderAppearance` 配置原生轨道/手柄，原生侧负责拖拽、键盘和无障碍；`UIArcRangeSlider`、`UIArcStepper` 复用同一原生交互；`quickstart`（`RunSource`/`RunBytes`/`RunFile`/`RunFS`、`*E`/`Prepare*`、`Options.Dev`）；`Instance.Reload` 两阶段换装与失败回滚、`ReloadError` 结构化错误；`devbridge` Event schema v1 与 `Host.Apply`（互斥串行化、按单调世代过滤 `ErrStaleEvent`、`FormatResult` 非 nil 错误一律 `ok=false`）；错误叠加层、`Stats()`/`Diagnostics()`、`defineDevState` 状态快照；离散 pointer/click 事件（`schema/native/events.json` `frameSync`）以及文本编辑控件（`Input`/TextArea、`OneTimeCodeInput`、`ComboboxBase`）的 `change`（adapter 策略）经 `Session.DispatchEventSync` 同步投递并 drain microtask，使 click/pointer/文本编辑 `onChange`（含 `Tester.Type` 与筛选/popup 状态）更新与动画首帧 t=0 同帧提交（UI 仍走 op/`Dispatcher.Post`；非文本控件 `change` 与 `pointer` move、`pointermove`/scroll/drag 保持异步），测试见 `event_frame_sync_test.go`（含 ConfirmMorph arm-0/50/100 时序）；通用一次性下一帧提交钩子 `afterNextFrame(fn)`（`packages/core/src/frame.ts` → bridge `subscribeAfterFrame`/`unsubscribeAfterFrame` → adapter 永久 `ui.AfterFrame` 钩子 + `RequestAfterFrame` 重绘唤醒 → `Session.DispatchAfterFrame` 同步派发/drain microtask，ops 经 `Dispatcher.Post` 在下一帧 motion tick/layout 前提交；One-shot、取消、组件 owner 清理、Close/Reload/HMR 清理、DevMode/Release 行为一致），测试见 `after_frame_runtime_test.go`、`reconciler/after_frame_test.go`、`adapter/mygo/after_frame_test.go`、`packages/core/test/afterframe.test.mjs`；新增原生 OTP 单编辑器 `OneTimeCodeInput` host（adapter → `ui.OneTimeCodeInput`：单 `RoleTextField`、boxes/键盘/粘贴/IME/autofill、`length/groups/validation/accept/masked`、`change/complete/submit` 事件；`HeadlessOTPField`/`UIArcOTPField` 已切换消费原生节点，无 Digit-slot 伪造），测试见 `onetimecode_runtime_test.go`。
- **Phase 5 HMR（opt-in）**：M1 同 Runtime 模块热替换与 `--hmr` 产物；M2 组件/节点树复用、顶层 `signal()` state cell、Instance store/Provider、依赖传播与 `hot.accept/dispose/data/decline`；M3 内联静态样式快刷、DevMode source map 反查、opt-in DevTools JSON 快照；M4 `dev --hmr` 增量链路、DevBridge schema v1 + `Host.Apply` 优先 `HotUpdate`/回退 `Reload`、发布剥离 fail-closed 与真实窗口 HMR smoke。P1 加固：更新 manifest/脚本携带并校验 `baseGeneration`/`prevHashes` 基线、kernel/Instance/`ApplyHotUpdateForGeneration` 世代账本一致、`Host.Apply` 串行与过期过滤、`Show`/`For` effect 清理稳定、`RenderFailures` 覆盖普通/`Show`/`For`/proxy 渲染失败、bridge/hmr 导出面 parity。Go-only 审计修复：`TransformFSHMR` 支持工作区包 `PackageSource`（CLI `--hmr` 自动打包 `mygoui-tsx`）、CLI 显式项目根、watcher 仅排除生成产物、`--release` 剥离失败即报错、默认 Reload 回调设置 `MYGO_TSX_RELOAD_MODE=reload`、verify 示例 TSX 构建与 Catalog 求值漂移检查。契约与失败矩阵见 [`docs/hot-reload.md`](../hot-reload.md)；里程碑结果见 [`CHANGELOG.md`](../../CHANGELOG.md) 与 [`README.md`](./README.md)。
- **已明确边界**：HMR 循环依赖不支持；工作区包（如 `mygoui-tsx`）可经 `PackageSource` 打包进 HMR 产物，但 `dev` watcher 仅监听入口目录（不单独监看包源码目录）；state cell 仅顶层直接命名 `signal()`；样式仅内联静态 literal；source map 仅 HMR/DevMode；未实现：原生 DevTools 面板/overlay/时间线、变量/动态/跨模块样式提取与 Theme bundle、正式路由包、storage 包、通用 Context 框架、hook-slot 状态迁移。L5 Ubuntu 真机/CI 验证仍待手动 `workflow_dispatch`。
- **代码生成（#135 Phase 1/2/3a/3b）**：`schema/bridge.json` 单一来源经 `cmd/bridgegen` 生成 `packages/core/src/bridge.d.ts`、`bridge-stub.generated.mjs`、`reconciler/bridge_contract.generated.go` 及方法集测试（46 方法：40 同步/6 异步）；`schema/components/*.json` 经 `cmd/componentgen` 生成 `mygoui-tsx` barrels、`index.d.ts` 声明壳与 `types.d.ts` 拆分、Gallery catalog/页面注册表，并维护文档计数 token；`schema/native/styles.json` 经 `cmd/stylegen` 生成 `adapter/mygo/style_generated.go` 分发表/测试与 `packages/core/src/style.generated.d.ts` 声明；`schema/native/{props,events,aria}.json` 经 `cmd/nativegen` 生成 `adapter/mygo/{props,events,aria}_generated.go` 表/测试与 `packages/core/src/{props,events,aria}.generated.d.ts` 声明（`index.d.ts` 仅 re-export `CommonProps`/`EventPayload`）；`internal/iconcodegen/testdata/lucide-icons.json` 经 `cmd/iconcodegen` 生成 `packages/mygoui-tsx/src/uiarc/icons.generated.ts` 与 `types.d.ts` 的 `UIArcIconName` union（由 `iconcodegen -check` 与 `internal/iconcodegen` 测试校验）。生成域清单、硬规则与 recipes 见 [`docs/development.md` §4](../development.md)。`go run ./cmd/check-drift` 共 11 项（含 `componentgen`、`bridge`、`stylegen`、`nativegen` 四个生成器校验；`iconcodegen` 不在 11 项内，由 `verify fast` 的 `go-core-tests` 与 `full` 的 `go-test-all` 覆盖）。
- **参考组件库**（独立演进）：`packages/mygoui-tsx`（Theme/Appearance + Headless + UIArc，86/86 Headless 页、121/121 UIArc 预览页；Blocks 22/22、Screens 12/12）与 `examples/mygoui-tsx-gallery`（5 分区导航、`windowSize()` 响应式、滚动条、lab 65 组件）。性能基线见 [`docs/testing-and-performance.md`](../testing-and-performance.md)；缺口见 [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)。
- **能力补齐第一、二批（分支 `836145715/feat-capability-completion`，基线已同步 main `958fcb6`）**：第一批新增 `keyframes` 原生循环（`opacity/rotate/scale/x/y`、shorthand、`nonMotion`）、`radius` 逐角圆角、`bgGradient`/`borderGradient` 渐变、`focusRing`；第二批补齐颜色/渐变 keyframes、`contentTransition`（numeric/morph）、`measureText` 原生文本测量、输入选区/编辑 API（`NodeHandle.getSelection/setSelection/setCaret/selectAll/replaceText/insertText`）、`Portal` 模态焦点 scope、`Draggable` 与 `onKeyUp/onPress/onPressOutside/onPressInside/onLongPress/onPinch/onWheel` 事件、样式 `clipInset/fixedLineHeight/hitSlop/逻辑边/snapAlign/origin/translatePercent/size/attach/百分比长度/highlightText`、虚拟化辅助（`virtualRange/virtualGridRange/virtualScrollToIndex`）与 `projectVelocity/rubberBand/nearestPoint`；能力矩阵、API 用法、测试证据与不可行/待决策项（§5）见 [`platform-capability-gaps.md`](./platform-capability-gaps.md)。后续补充 TextArea 原生行增长能力：`Input multiline` 新增 `maxRows`（`rows` 为最小行数、`maxRows` 为增长上限，映射 `TextArea.Lines(min, max)`；仅 `rows` 保持固定行数），`HeadlessInput` 已转发该 prop，组件层可按 `rows + maxRows` 消费。节点级 OS 文件/数据拖入离开事件已接入通用层：`onFileDragOver`（`filedragover`，payload `value:boolean`，映射 MyGo `Element.OnFileDragHover` 被动 hover，不改变 drop 接受语义；`Tester.DragFiles/DragFilesOut` 可驱动 `file-dropzone` dragover 视觉状态）与 `onDataDragOver`（`datadragover`，payload `value:boolean, offer:{formats,operations,suggested,files}`，映射 MyGo `Element.OnDataDragOver` + 内置格式 `OnDataDrop` 目标）；`host.onFileDrop` 现有 sandbox 投递路径/能力门禁保持不变，`offer.files` 仅在启用 host actions 时返回；测试见 `file_drag_runtime_test.go`、`adapter/mygo/file_drag_test.go`。通用 reactive `aria-activedescendant` 绑定（item 189）：`activeDescendant` common ARIA prop（`Reactive<NodeReference | null>`，`schema/native/aria.json` + `nativegen`）与 `NodeHandle.setActiveDescendant(target?)`（bridge `setActiveDescendantNode` → `NodeActionHost.SetActiveDescendantNode` → MyGo `Element.ActiveDescendant`）；core 将读 ref 的 getter 延后到整树挂载后绑定并随高亮信号更新；adapter 支持目标未构建队列 flush、目标卸载清理与 reset；容器保持真实 focus、选项保持不可聚焦、高亮选项 `AccessInfo.Focused=true`；测试见 `aria_activedescendant_runtime_test.go`、`adapter/mygo/aria_activedescendant_test.go`、`reconciler/actions_test.go` 与 `packages/core/test/core.test.mjs`；能力矩阵与 API 用法见 [`platform-capability-gaps.md`](./platform-capability-gaps.md) §1.7/§2.6.2。原生文本编辑 `change` 帧同步（item 192/193）：仅文本编辑宿主节点（`Input`（TextInput/TextArea）、`OneTimeCodeInput`、`ComboboxBase`）的 `change` 按 adapter 策略经 `Session.DispatchEventSync` 受 `ExecTimeout` 约束同步投递并 drain microtask，使 `Tester.Type` 的 `onChange`/受控 value 回写/筛选与 popup 状态在 0ms capture 帧生效；Switch/Slider/Split/Select 等非文本控件 `change`、pointermove/scroll/drag 保持异步（switch thumb 与 floating-panel Escape 回归通过）；测试见 `native_change_frame_sync_test.go`、`reconciler/events_test.go`、`adapter/mygo/event_delivery_test.go`。通用样式零数值长度修复（item 201）：数值长度经 `asLength`（`s.Px`，0/负值 → 显式 `lengthZero`）与 `asOffsetLength`（insets `s.Offset`，保留负偏移）编码，避免 MyGo `lenConst` 将 `Length(0)` 当未设置丢弃；schema inset `adapterEncoder` 同步 `stylegen` 生成物，回归见 `adapter/mygo/style_length_zero_test.go`（属性生成 + `minW:0` flex 收缩/不重叠）。

### 5.1 组件完成验收协议（强制，分层）

组件（Headless / UIArc / Blocks / Screens）只有通过与 mygoui v0.6.0（tag `v0.6.0` / commit `6347157e61fe2103cf151b6b5c0e9bf6e54df377`）参考对比，才可标记“完成”；先核对对应 `uiarc/*.go`、`headless/*.go` 与 `internal/gallery` 参考页面的 API、默认 demo/状态、文案、Token、交互与动效语义。默认只跑 L1+L2；L3 仅对 L1 标记页、高风险或动效密集组件按需触发（不设 `MYGO_TSX_ACCEPT_DEEP` 时跳过），禁止对每个组件默认跑全套 28–36 态截图。

- **L1 全页批量（默认）**：一次全 Gallery 亮/暗页面对比，复用仓库外缓存参考基线（`ref/<theme>` PNG + `ref/meta`，不重拍参考），只重拍我方并输出 `metrics.json` + 精简 `report.md`；通过页只保留 metrics JSON（不写逐页 PNG/meta，不写并排图），仅失败页写 `failures/<theme>/*-compare.png`。阈值按家族校准见 `visualaccept.BatchThresholds()`，禁止为变绿放宽或删除失败页。
  ```sh
  MYGO_TSX_ACCEPT_BASELINE=<visual-audit-root> MYGO_TSX_ACCEPT_OUT=<out> \
    go test ./examples/mygoui-tsx-gallery -run '^TestVisualAcceptanceBatchL1$' -count=1 -v
  ```
  可用 `MYGO_TSX_ACCEPT_THEMES=light|dark`、`MYGO_TSX_ACCEPT_SECTION=headless|uiarc|blocks|screens` 缩小范围。
- **L2 结构断言（默认、无截图）**：按家族运行 role/geometry/ARIA/键盘路径断言（`TestVisualAcceptanceStructuralL2`，`examples/mygoui-tsx-gallery/visual_acceptance_structural_test.go`，覆盖 Controls/Inputs/Overlays/Disclosure/UIArc Slider 等代表页），不产图、不依赖参考图片基线；失败直接阻断。
- **L3 深度/动效（opt-in）**：每个被选组件抓亮/暗状态矩阵（默认、适用 `hover`/`pressed`/`focus-visible`/`disabled`/checked-or-selected/invalid/filled/empty/cleared/键盘路径，逐项断言）+ 动效采样帧（`0/50/100/200/300ms` + 结束帧 1200ms 且 `Animating()==false`；Switch `toggle`、Slider `hover-lift`/`value-jump` 立即吸附、Button `press`/`release`、Checkbox/Toggle `toggle`、RadioGroup `select`、输入家族 `focus` 及 Password `reveal`），合成单张联系表 `sheets/<component>-contact.png` + 同序 JSON；与深度参考基线对比，仅失败帧写并排图 `failures/deep/`，通过帧只留 metrics、不写逐帧文件。fixture 为 `examples/mygoui-tsx-gallery/src/accept.tsx`；输入家族页面 id 为 `text-input/search-input/password-input/text-area/number-input/decimal-input`（420x200 stage）；Pickers 家族页面 id 为 `select/multi-select/listbox/combobox/autocomplete/tag-input`（420x320/360/260/340/340/360 stage）；Dates & Color 家族页面 id 为 `calendar/range-calendar/date-picker/date-range-picker/time-picker/color-picker/color-well`（420x440/440/520/840/180/500/520 stage，fixture 固定 2026-05 日期避免 Today 点漂移）；Tables & Lists 家族页面 id 为 `tree-table/data-table/virtual-list/tree-view/reorderable-list/filter-toolbar/filterable-collection`（420x480/340/340/280/360/320/320 stage）；Overlays & Menus 家族页面 id 为 `dialog/alert-dialog/sheet/drawer/popover/popconfirm/hover-card/tooltip/menu/menubar/dropdown-menu/context-menu/split-button/command-palette`（420x420/360/420/420/360/320/300/220/300/360/380/320/340/480 stage）。共享深度参考基线在仓库外 `state-accept/ref`（参考侧 harness 同目录 `ref-harness/zz_accept_ref_test.go`）。
  ```sh
  MYGO_TSX_ACCEPT_DEEP=text-input,search-input,password-input,text-area,number-input,decimal-input \
    MYGO_TSX_ACCEPT_BASELINE=<state-accept-root> MYGO_TSX_ACCEPT_OUT=<out> \
    go test ./examples/mygoui-tsx-gallery -run '^TestVisualAcceptanceDeep$' -count=1 -v
  ```
  `MYGO_TSX_ACCEPT_DEEP=all` 展开为已支持组件列表（当前 `switch,slider,button,checkbox,radiogroup,toggle,text-input,search-input,password-input,text-area,number-input,decimal-input,copy-button,checkbox-group,radio-cards,segmented-control,toggle-group,chip-group,tabs,link,button-group,action-button,confirm-morph,scrub-input,rating,form-and-field,bound-form,file-dropzone,file-upload,inline-edit,otp-input,shortcut-recorder,select,multi-select,listbox,combobox,autocomplete,tag-input,calendar,range-calendar,date-picker,date-range-picker,time-picker,color-picker,color-well,tree-table,data-table,virtual-list,tree-view,reorderable-list,filter-toolbar,filterable-collection,dialog,alert-dialog,sheet,drawer,popover,popconfirm,hover-card,tooltip,menu,menubar,dropdown-menu,context-menu,split-button,command-palette,card-and-surface,badge,badge-anchor,tag,avatar,kbd,status-dot,alert,callout,banner,toast-stack,separator,progress-and-meter,progress-circle-and-spinner,skeleton-and-loading,empty-state-and-result,code-block-and-snippet,timeline,breadcrumb,pagination,navigation-menu,accordion,collapsible,steps,document-tabs,json-viewer,markdown-view,diff-viewer,log-viewer`）。需要全状态/逐帧取证时用 `internal/visualaccept` 的 `Capture/Compare/StateDistinctGate/MotionGate`，固定采样 `0/50/100/200/300ms/结束帧`，不得以 JS 帧循环替代。UIArc 121 页交互反馈覆盖矩阵（状态/动效已有与缺失、优先级、Wave 4/4E 验收结果）见仓库外 `C:\Users\admin\AppData\Local\Temp\opencode\wave4\uiarc-feedback-coverage.md`；Wave 4 已同步扩展 `accept.tsx`、`state-accept/ref-harness/zz_accept_ref_test.go` 与 `state-accept/ref` 基线，当前 11 组件深对比 41/300 通过。Wave 4E 扩展剩余 9 个 UIArc Inputs & Form 组件（scrub-input/rating/form-and-field/bound-form/file-dropzone/file-upload/inline-edit/otp-input/shortcut-recorder），参考默认/状态基线在 `state-accept/ref`、harness 同 `ref-harness/zz_accept_ref_test.go`；9 组件深对比 250 帧 0/250 通过、138 gates 仅 file-dropzone `dragover!=default` 失败，失败项按矩阵交组件线修复后复跑。Wave 4 Pickers 已同步扩展 `accept.tsx`、`ref-harness/zz_accept_ref_test.go` 与 `state-accept/ref` 基线到 6 个 UIArc Pickers（select/multi-select/listbox/combobox/autocomplete/tag-input），6 组件深对比 270 帧 0/270 通过、154/154 gates 通过，失败集中在 ARIA role/value/name/focus 语义、键盘/Field invalid 集成与部分动效/视觉差异；证据见 wave4 矩阵与 `C:\Users\admin\AppData\Local\Temp\opencode\wave4\pickers-deep-final2\report.md`。Wave 4 Dates & Color 已同步扩展 `accept.tsx`、`ref-harness/zz_accept_ref_test.go` 与 `state-accept/ref` 基线到 7 个 UIArc Dates & Color 组件（calendar/range-calendar/date-picker/date-range-picker/time-picker/color-picker/color-well），7 组件深对比 258 帧 0/258 通过、144 gates 132 通过/12 失败（time-picker 亮/暗共 10 个 focus/keyboard/motion gate、color-well 亮/暗 2 个 motion:close gate），失败集中在 day cell/color swatch ARIA 语义与选中态、触发/弹层文案与重复命名、Calendar 月导航、DateRangePicker Clear 无效、TimePicker 非 native RoleStepper 键盘/焦点能力、ColorWell 关闭动效缺失；证据见 wave4 矩阵与 `C:\Users\admin\AppData\Local\Temp\opencode\wave4\dates-deep-final\report.md`。Wave 4 Tables & Lists 已同步扩展 `accept.tsx`、`ref-harness/zz_accept_ref_test.go` 与 `state-accept/ref` 基线到 7 个 UIArc Tables & Lists 组件（tree-table/data-table/virtual-list/tree-view/reorderable-list/filter-toolbar/filterable-collection），7 组件深对比 270 帧 0/270 通过、136 gates 132 通过/4 失败（tree-table 亮/暗 motion:expand 与 filter-toolbar 亮/暗 motion:remove），失败集中在原生 List/Table/Tree 与 TSX headless 的 ARIA/focus/selected 语义、行/单元格命名与 wrapper、键盘选择/输入集成、滚动与布局尺寸差异；证据见 wave4 矩阵与 `C:\Users\admin\AppData\Local\Temp\opencode\wave4\tables-deep-final\report.md`。Wave 9 Overlays & Menus 已同步扩展 `accept.tsx`、`ref-harness/zz_accept_ref_test.go` 与 `state-accept/ref` 基线到 14 个 UIArc Overlays & Menus 组件（dialog/alert-dialog/sheet/drawer/popover/popconfirm/hover-card/tooltip/menu/menubar/dropdown-menu/context-menu/split-button/command-palette），14 组件深对比 558 帧 80/558 通过、250 gates 249 通过/1 失败（dropdown-menu 暗 `state:open-hover-item!=open`），失败集中在 modal 描述/居中/退出时序、触发几何与 ARIA 命名、菜单家族 MenuButton/Menu/MenuItem 角色与 focus 语义、split-button 箭头角色与 command-palette 输入 RoleComboBox/面板几何；`ArcMenuEntry.submenu` 在本方挂载触发 JS 运行时错误（`Cannot read properties of undefined (reading 'add')`），fixture 暂以普通 `Export as` 行取证并缺 submenu 面板，属组件能力缺口；证据见 wave4 矩阵与 `C:\Users\admin\AppData\Local\Temp\opencode\wave9\overlays-deep-final\report.md`。Wave 9A 修复 dialog/alert-dialog/sheet/drawer：模态面板 `description` ARIA、紧凑窗口（<600）内距/圆角/关闭/页脚几何、面板与遮罩分离开关动效、alert-dialog 默认按钮 AutoFocus 无 focus-visible 环与阻止遮罩外点关闭、`Overlay` 模态 `dismissOnOutside=false`（schema `props.json` + adapter）、checkbox row 拉伸；4 组件深对比 160/160 通过、72 gates 全绿（`wave9a/deep-final`），L1 482/482、L2 与完整 Gallery 单测通过。确认 ConfirmMorph 参考 pill 的 `overflow:clip` 会裁掉 MyGo 向外扩 3 DIP 的原生 focus ring（reference focus-visible 与 default 逐字节一致），因此该组件保留 focus-visible 基线帧与 ARIA/键盘 focus 断言，但不设 `default!=focus-visible` 视觉 distinctness gate。Wave 10 已同步扩展 `accept.tsx`、`state-accept/ref-harness/zz_accept_ref_test.go` 与 `state-accept/ref` 新参考基线到 18 个 UIArc Display & Feedback 组件（card-and-surface/badge/badge-anchor/tag/avatar/kbd/status-dot/alert/callout/banner/toast-stack/separator/progress-and-meter/progress-circle-and-spinner/skeleton-and-loading/empty-state-and-result/code-block-and-snippet/timeline），18 组件深对比 690 帧 224/690 通过（0 missing）；350 gates 324 通过/26 失败（StatusDot pulse/breathe 与 Skeleton 循环帧无变化、Progress sweep 无循环帧、Progress meter-warn-hover 无 tooltip、ToastStack exit 无退出过渡、Timeline pending/expandable 状态无变化与 expand/collapse 无动画）；失败集中在 Card/Surface/Empty/Result/Code 布局与 ARIA、Avatar role/组语义、ToastStack 键盘/关闭命名与层叠几何、ProgressCircle/Meter ARIA 与 tooltip、Timeline 缺少 Pending/Expandable 能力；仅新增组件参考基线、未覆盖既有 66 组件基线，证据见 `C:\Users\admin\AppData\Local\Temp\opencode\wave10\display-deep\report.md`；覆盖矩阵已更新 `C:\Users\admin\AppData\Local\Temp\opencode\wave4\uiarc-feedback-coverage.md`（95/121 有 L3）。Wave 10A 修复 card-and-surface/badge/badge-anchor/tag/kbd/status-dot：Card/Surface 去除强制填满宽度、标题行承载 label 并直接放置 footer 槽（`accept.tsx` 仅补齐与参考一致的 Card Heading/Footer 占位 spacer 并移除多余 `w:fill`）、`UIArcAvatar` 根改为 `role=image` 以满足 badge-anchor ARIA、StatusDot pulse/breathe 改为原生 keyframes 循环（2000ms easeOut / 1600ms 呼吸）并由 Tester 时钟驱动、ReduceMotion 下保持静态；深对比 198/198、106/106 gates，L1 482/482，L2 与 Gallery 全量单测通过，证据 `C:\Users\admin\AppData\Local\Temp\opencode\wave10\fix-wave10a\{deep-final,l1-final}`。Wave 11 已同步扩展 `accept.tsx`、`state-accept/ref-harness/zz_accept_ref_test.go` 与 `state-accept/ref` 新参考基线到 11 个 UIArc Navigation + Developer 组件（breadcrumb/pagination/navigation-menu/accordion/collapsible/steps/document-tabs/json-viewer/markdown-view/diff-viewer/log-viewer），11 组件深对比 382 帧 4/382 通过（0 missing）；218 gates 210 通过/8 失败（navigation-menu 亮暗 motion:close、accordion 亮 expand/collapse、collapsible 亮 expand/collapse、json-viewer 亮暗 motion:toggle 无中间过渡帧）；失败集中在 ARIA 角色语义（参考 RoleLink/RoleDisclosure/VirtualList vs TSX Button/ScrollView/treeitem）、导航 hover 延迟展开与 Escape 关闭、dirty 关闭确认与键盘左右切 tab、PropertyList/标记/代码/编辑器布局与文本差异；仅新增 11 组件参考基线、未覆盖既有基线，证据见 `C:\Users\admin\AppData\Local\Temp\opencode\wave11\deep\report.md`；覆盖矩阵已更新 `C:\Users\admin\AppData\Local\Temp\opencode\wave4\uiarc-feedback-coverage.md`（95/121 有 L3）。
- **ARIA/键盘与状态规则（L2/L3 覆盖）**：role、可访问 name、value/range（`min/max/now/step`）、`checked/mixed/expanded/selected/disabled/focused` 与参考一致；键盘路径至少 `Tab` 聚焦、`Enter`/`Space`、方向键/`Home`/`End`（按组件适用），以可访问状态变化为准。动效帧须真实经过动画并与参考时序/曲线一致；参考即时跳变而我方有额外动画同样判不通过。
- **证据与缺能力红线**：证据统一写仓库外目录（`MYGO_TSX_ACCEPT_OUT`），不提交大体积图片。任何所需平台能力（状态样式/原生控件/动效原语/ARIA/键盘）缺失时**立即停工**，不得用 hack、写死颜色/尺寸、JS 逐帧、降级外观或“近似实现”绕过；按最小复现（参考源码位置、期望行为、当前失败证据、所需平台能力）上报**能力补齐会话（item 155）**，补齐合并后再继续验收。

## 6. 开发约定与红线

- **Headless/UIArc 分层**：Headless 只做行为/状态/键盘/焦点/无障碍（保留 style/render 钩子）；UIArc 消费 Headless + Token/Appearance 提供默认视觉/变体/动效/图标；Headless 不硬编码颜色，UIArc 不重复键盘/a11y。
- **样式与交互**：只用原生语义 props + Token，不用 Tailwind/CSS class/CSS 字符串；滚动/拖动/滑块/键盘/焦点/无障碍下沉 MyGo 原生控件或 base，JS 只声明状态/style/animate 目标，不写逐帧 `requestAnimationFrame`。
- **测试**：组件示例用真实 Go CLI 产物 + `ui.NewTester`；runtime 改动加 Go 回归与 JS 单测；异步测试用条件等待，禁固定 sleep；真实窗口 smoke 仅 opt-in。
- **归属**：mygoui/UIArc 参考 `Cyenoch/mygoui` v0.6.0（MIT，保留 `packages/mygoui-tsx/{LICENSE,NOTICE}.md`）；不得大段照搬 Go 源码或引入 mygoui Go 依赖。
- **Typed service**：`RegisterService` 注册普通 struct（推荐指针）；首参 `context.Context` 自动异步 Promise，其他同步；声明由 `cmd/mygotsx-bindings` 生成并提交、`--check` 通过；仅支持 JSON 形状与协作式 ctx 取消。详见 [`docs/typed-bindings.md`](../typed-bindings.md)。
- **安全/性能红线**：不可信 TSX 默认无文件系统/网络/进程权限，宿主能力只经显式注册并校验权限；不削弱 `compiler` 的 `fs.FS` 限制、内存/超时、全局隔离、归档/签名校验；不引入 JS 高频/逐帧桥接；优化前先测量并给前后数据。
- **文档与提交**：对外文档已支持与规划严格区分，更新后核对链接/命令/版本/API；生成物禁止手改，必须从 schema/源重新生成并与源同提交（强制流程见 [`docs/development.md` §4](../development.md)）；小而聚焦的 Conventional Commits，修改 core 同步 `runtime/*_virtual.js`，依赖升级单独提交并记录原因。

## 7. Worker 工作约定

- 只做当前任务，不主动启动 helper（除非任务要求）；不触发/等待 CI、不 `workflow_dispatch`。
- 本地跑完相关验证（至少 `go run ./cmd/verify fast` + 相关 Go/JS 单测；涉及 runtime 加 `go test ./...` 与 `-race`），按任务指示分阶段提交并推送到指定分支（不擅自合并 `main`），回报提交哈希与结果。
- 新任务先读本文件与对外文档中心，再按需读模块 README / 缺口登记，不重复阅读历史长文。

## 8. 文档与历史入口

- 对外入口：[`docs/README.md`](../README.md) · [`02-architecture.md`](../02-architecture.md) · [`03-roadmap.md`](../03-roadmap.md) · [`development.md`](../development.md) · [`verification.md`](../verification.md) · [`hot-reload.md`](../hot-reload.md) · [`state-and-persistence.md`](../state-and-persistence.md) · [`testing-and-performance.md`](../testing-and-performance.md) · [`security.md`](../security.md)。
- 内部入口：历史 notes 索引 [`./README.md`](./README.md) · 缺口登记 [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md) · 版本历史 [`CHANGELOG.md`](../../CHANGELOG.md)。
