# P0-2 `adapter/mygo` 拆分记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 分支：`836145715/adapter-split`（独立 worktree，基于 `main` 提交 `da96d74`）
- 依据：[`code-organization-audit.md`](./code-organization-audit.md) §3 H-1、§4.1、§4.6、§5
- 性质：包内纯重构（同包 `package mygo`，导出 API / 行为 / 生成物均不变）；不修改包外源码，不触发 CI。

## 1. 拆分前后概览

### 拆分前（`da96d74`，`adapter/mygo` 共 7 个文件 / 7,003 行）

| 文件 | 行数 | 主要混杂职责 |
| --- | ---: | --- |
| `adapter.go` | 2286 | `Options`/`Adapter`/`ApplyOp`、`NodeRecord` 与懒信号、属性白名单/`applyPropRev`/`resetProp`、主题、图片解码、生命周期/清理 |
| `renderer.go` | 1548 | `widgetContext`、渲染通用属性、`buildNode` 40 个 case、Sidebar/Toast、解析器、错误卡与格式化 |
| `style.go` | 1048 | 颜色/长度/枚举/阴影标量解析、`compileStyleAttrs`、动画/过渡/弹簧与缓动编译 |
| `data.go` | 846 | 列表/表格/树/侧栏/菜单数据解析 + Grid TrackList 解析 + 通用 any 拆包 |
| `graphics.go` | 681 | Canvas 命令解析/绘制 + Shader 预设/校验/编译/ShaderBox 构建 |
| `headless_helpers.go` | 268 | Headless 辅助（父子查找、浮点属性、无障碍角色/键盘/指针/修饰键） |
| `adapter_test.go` | 326 | 同包回归测试（未改动） |

生产代码 6,677 行（不含测试 326 行）。

### 拆分后（当前共 26 个文件 / 7,341 行；生产代码 7,015 行，测试仍 326 行）

新增行数 +338 主要来自各新文件的 `package`/`import` 头与 `applyStyleProp`/`applyPrimitiveProp` 等领域分派方法的签名包装；所有 case 实现体逐行保留。

| 文件 | 行数 | 职责 |
| --- | ---: | --- |
| `adapter.go` | 449 | 公共面：`Element`/`Content`/`View`、`Options`、`ReloadInfo`、`Adapter`/`NewAdapter`、会话/事件/counter、`ApplyBatch`/`ApplyOp`/样式注册与编译、`isBuiltin`/`markRootReady`/`maybeRebuildForBinding` |
| `record.go` | 418 | `NodeRecord` 结构、`newRecord`/`dynamicSet`/`equalIDs`、`dyn` 及各懒信号访问器 |
| `props.go` | 284 | 属性白名单（`allowedProps`/`controlledProps`）、`propAllowed`/`nodePath`/`renderErr`/`toHandle`/`propSignal`/`setPropValue`、`applyProp`/`applyPropRev` 入口与领域分派 |
| `props_style.go` | 42 | `style`/`anchorStyle`/`backdropStyle` 属性（`applyStyleProp`） |
| `props_primitive.go` | 232 | 文本/无障碍/控件值等标量与受控属性（`applyPrimitiveProp`） |
| `props_collection.go` | 133 | `options`/`labels`/`items`/`sections`/`expanded`/`columns`/`rows`（`applyCollectionProp`） |
| `props_media.go` | 112 | `svg`/`content`/`src`/`fit`/Canvas `commands`/`width`/`height`（`applyMediaProp`） |
| `props_overlay.go` | 107 | 浮层/Split/ScrollView/List/Shortcut/Toast 相关校验属性（`applyOverlayProp`） |
| `props_reset.go` | 119 | `resetProp` 默认值恢复（逐 case 原样保留） |
| `theme.go` | 271 | `applyAuxStyle`、`recomputeTheme`、`applyThemePalette`、`spacingThemeKey`/`LookupThemeSpacing`、`resolveThemeColor`、`decodeImageProp` |
| `lifecycle.go` | 233 | UI 线程调度/上下文绑定/窗口尺寸、`ShowError`/`SetReloadInfo`/`refreshErrorDetail`、`Render`、`removeRecord`/`disposeRecord`/`Cleanup`/`dispatchEvent`/`safeCall` |
| `renderer.go` | 438 | 渲染通用能力：style/grid 绑定、`common`/`applyCommon`/`click`、`buildChildren`/`buildPane`、`buildNode` 骨架与有序 switch、图片 fit、原生变更观察、`watchNative`/空图标缓存 |
| `renderer_basic.go` | 184 | 基础布局/输入/错误卡/Grid/Split 构建方法与 `buildSimpleContainer` 共享 helper |
| `renderer_controls.go` | 446 | Tabs/Combobox/Select/Sidebar/List/Table/Tree/开关/单选/Slider/Icon/Image/Svg/Badge/Spinner/Divider/Progress/Shortcut/ThemeProvider 及 `buildSidebar` |
| `renderer_overlays.go` | 172 | Popover/Dialog/Menu/Toast、`panelCommon`、`buildToast` |
| `widget.go` | 129 | `widgetContext` 与 `buildWidget`（自定义 Widget 适配、Stream 订阅/清理） |
| `parsers.go` | 211 | `parseScrollbarStyle`/`parsePlacement`/`parseShortcut`/`parseKeyName`/`protocolErrorString`/`r2s` |
| `errorcard.go` | 158 | `buildInlineError`/`buildErrorCard`/`formatErrorDetail`/`trimStack` |
| `style.go` | 394 | `styleMode`、`compileStyleAttrs`、`compileStyleSpec`、`styleCacheKey` |
| `style_values.go` | 351 | 颜色（含 `ld:` light/dark 对）、长度、对齐、枚举、阴影等标量解析 |
| `style_motion.go` | 320 | `matchID`/`compileTransition`/`transitionDuration`/`compileSpring`/`compileEasing` |
| `data.go` | 582 | 数据模型与相等函数、通用 any 拆包（`propStringAny`/`propBoolAny`/`propFloatAny`/`anySlice`/`to*/parse*Slice`）、列表/表格/树/侧栏/菜单解析、`styleAlign` |
| `track.go` | 272 | Grid TrackList 解析（`parseTrackList`/`parseTrackObject`/字符串与 repeat/minmax token） |
| `graphics.go` | 335 | Canvas 上限常量、`canvasOp`、命令解析/绘制、`buildCanvas` |
| `shader.go` | 355 | Shader 预设源码、预设编译缓存、uniform 白名单/校验/映射、`applyShaderProp`、`buildShaderBox` |
| `headless_helpers.go` | 268 | Headless 辅助（保持原文件与内容） |
| `adapter_test.go` | 326 | 同包回归测试（保持原文件与内容） |

## 2. 分阶段提交（重构与行为变更分离）

| 提交 | 说明 | 阶段性质 |
| --- | --- | --- |
| `bdb8ec1` | `refactor(adapter/mygo): split style, data, track, and graphics files` | 纯移动：`style_values.go`/`style_motion.go`、`track.go`、`shader.go` |
| `ebaf106` | `refactor(adapter/mygo): split renderer widget, parsers, and error card` | 纯移动：`widget.go`/`parsers.go`/`errorcard.go` |
| `97602a7` | `refactor(adapter/mygo): split adapter records, props, theme, lifecycle` | 纯移动：`record.go`/`props.go`/`theme.go`/`lifecycle.go` |
| `f6ff554` | `refactor(adapter/mygo): extract prop domain handlers` | 方法化：`applyPropRev` 按领域拆为 `props_style.go`/`props_primitive.go`/`props_collection.go`/`props_media.go`/`props_overlay.go`，`resetProp` 移入 `props_reset.go` |
| `53425a7` | `refactor(adapter/mygo): extract buildNode component builders` | 方法化：`buildNode` 拆为 `renderer_basic.go`/`renderer_controls.go`/`renderer_overlays.go` 的 builder 方法；共享 `buildSimpleContainer` 仅合并完全相同的 Box/Column/Row/ButtonBase 构建序列 |

每阶段提交后均执行 `go test ./adapter/mygo -count=1`，全部通过。

## 3. 行为保持说明

- **导出 API 不变**：所有文件仍为 `package mygo`，没有重命名/删除导出标识符；用 `go/parser` 对比基线 `da96d74` 与当前生产文件的顶层导出声明（函数/方法/类型/常量/变量），前后均为 42 个且缺失 0、新增 0。包外调用方（`reconciler`/`mygotsx`/示例）代码未修改。
- **`applyPropRev` 顺序与错误语义**：保留原前置判断顺序（stale controlled revision 丢弃 → `propAllowed` 失败 → `nil` 触发 `resetProp` → 自定义 Widget 分支 → 写入 `rec.props` 并构造 `fail`），领域分派仅按互斥 key 集合处理原始 case 体，最后保留 ShaderBox/ThemeProvider 分派与 DevMode 未知属性错误路径。所有错误文案、类型检查与 `fail` 降级行为保持不变。
- **`buildNode` 顺序与 fallback**：保留 `buildCount`/`built`/`ui.OnCleanup`/`children` 闭包 → 自定义 Widget 覆盖 → switch 的完整顺序与 `default: buildInlineError("unknown component "+rec.Type)`。每个 case 体仅搬入独立 builder 方法，无逻辑改写。
- **`resetProp`**：仅原样移入 `props_reset.go`，删除 `rec.props[key]` 与各信号默认值更新顺序不变。
- **全局/缓存/初始化**：`colorTokens`、`allowedProps`、`controlledProps`、`spacingThemeKey`、`presetOnce`/`presetShaders`、`emptyIconOnce`/`emptyImageOnce` 等包级变量定义与初始化时机保持等价；未引入循环依赖或新依赖。
- **共享 helper**：仅 `buildSimpleContainer` 合并 Box/Column/Row/ButtonBase 四段逐字相同的 `click(common(el)) → Children → return` 序列，求值与副作用顺序不变。
- **生成物/配置**：未修改 `runtime/*_virtual.js`、`*.d.ts`、`package.json`、脚本或任何包外代码。

## 4. 验证记录

环境：Windows，Go 1.27.3，Node v23.11.1 / npm 10.9.2。新 worktree 无 `node_modules`，先执行 `npm ci`（7 packages，0 vulnerabilities）。所有命令本地执行，未触发/等待 CI。

| 命令 | 结果 |
| --- | --- |
| `go test ./adapter/mygo -count=1`（每个重构提交后） | PASS |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | PASS（全部包，包含根、`protocol`/`runtime`/`reconciler`/`registry`、`examples/*`、Gallery、typed-bindings、`compiler`/`quickstart` 等） |
| `CGO_ENABLED=1 go test -race ./adapter/mygo -count=1 -timeout 300s` | PASS |
| `go vet ./...` / `gofmt -l .` | PASS（无输出） |
| `npm run check:drift` | PASS 5/5（core-virtual、typed-bindings、versions、gallery-catalog、markdown-links） |
| `npm run test:drift` | PASS 5/5 |
| `npm run verify`（fast） | PASS 10/10（typecheck、typed-bindings strict、core/mygoui 单测、drift、bindings `--check`、vet、gofmt、examples 构建、核心 Go 测试） |
| `npm run verify:full` | PASS 14/14（115.69s：drift 5/5、typecheck、typed-bindings strict、core/mygoui 单测、drift 自测、bindings `--check`、examples 构建、vet、gofmt、`CGO_ENABLED=0 go test ./...`、Gallery headless、`CGO_ENABLED=1 go test -race ./...` 85.33s） |
| `npm run check:drift`（新增 note 后复跑） | PASS 5/5（markdown-links 扫描 60 个文件，0 broken） |

**未运行/跳过（opt-in）**：真实窗口 smoke（`MYGO_TSX_SMOKE_WINDOW=1`）、Gallery 真实窗口、Phase 4/Launcher/Gallery metrics 等 opt-in 项按设计不在本地默认验证中执行；`verify:full` 末尾列出的 opt-in 项同样未运行。

## 5. 遗留 / 后续发现（不在本次重构中修改行为）

- `props_media.go` 的 Canvas `width`/`height` 分支存在冗余初始化：`other := rec.canvasHeight().Peek()` 后紧跟相同分支再次赋值（对 `width` 重复取同值，对 `height` 覆盖为 `canvasWidth()`），结果与原来完全一致，属于既有死赋值，可作为后续独立小整理。
- `renderer_controls.go` 的 Tabs builder 保留了原 `tabs := ui.Tabs(...); _ = tabs` 写法（既有占位行为，未改变）。
- `props.go` 的 `propRule` 类型为既有未使用声明，未删除以保持纯重构边界。
- 属性新增仍涉及 `props.go` 白名单、`props_reset.go` 默认值、对应 `props_*.go` 校验三处；本次已按领域聚合，后续若继续增长可考虑统一的属性元数据表（行为会变，需单独任务）。
- `headless_helpers.go` 的 `parseAccessRole` 仍为 122 行 switch（审查报告 L-2 建议表驱动），本次按报告保留单文件，未在重构中改写。
- 可选后续：`graphics.go` 顶部注释仍提及 ShaderBox（ShaderBox 实现已移入 `shader.go`），仅为注释位置说明，可在文档整理时同步。
