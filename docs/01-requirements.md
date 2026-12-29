# 01 · 需求规格说明书（SRS）

| 项目 | 内容 |
| --- | --- |
| 产品 | mygo-tsx |
| 版本 | v0.4.0（Phase 5 M1–M4 为 Unreleased 的 opt-in 能力） |
| 日期 | 2026-12-29 |
| 状态 | 需求基线；当前实现状态、阶段记录与验证证据见 [03-roadmap.md](./03-roadmap.md) 与 [CHANGELOG.md](../CHANGELOG.md) |
| 定位文档 | [README.md](./README.md) · [02-architecture.md](./02-architecture.md) |

## 1. 目的与范围

本文档定义 mygo-tsx 的定位、问题、目标用户、需求与验收标准，作为架构设计、任务拆分与验收依据。**mygo-tsx 是面向 MyGo 的通用 TSX 动态 UI 运行时与工具链**，由三层组成：**Runtime Core**（最小运行时、协议、渲染适配、扩展接口与 `@mygo-tsx/core`）、**Official Extensions**（可选编译器、类型生成器、签名归档校验与 CLI 工具）、**Examples & Reference Libraries**（参考示例与参考组件库，独立演进）。

## 2. 背景与问题

MyGo 1.0 提供纯 Go GPU 自绘原生 UI，适合零 CGO、无浏览器内核的桌面应用；直接用 Go 写界面的限制：变更需重编译、缺少运行期加载/热更新、扩展缺少沙箱与限额、界面与业务耦合、声明式生成缺少类型友好且安全的描述方式。现方案取舍：WebView/Electron 生态成熟但大而重且需内核/CGO；纯原生 Go UI 快而小但难动态更新；JSON UI 可下发但难表达复杂交互、类型/动画/状态弱。

mygo-tsx 以 **MyGo 1.0 + moejs** 提供“用 TSX 编写原生界面”：宿主纯 Go、`CGO_ENABLED=0`、无 WebView；TSX 经 Go CLI 预编译为单文件 ESM 或由可选 `compiler/` 内存编译；运行时以细粒度响应式同步到原生节点；每个界面以 Session 加载/重载/销毁；扩展经统一注册表与数据面接入，能力边界由宿主显式授予。

## 3. 产品定位与典型场景

**一句话定位**：面向 MyGo 的通用 TSX 动态 UI 运行时与工具链。解决三类问题：**TSX 开发效率**（组件、响应式信号与 TS 类型，保留原生渲染/输入）；**运行时 UI 加载**（预编译/内存编译/签名归档经同一沙箱链路按需挂载销毁）；**开发期热加载**（`Instance.Reload` 整 Session 重建；另提供 opt-in 同 Session HMR，边界见 [hot-reload.md](./hot-reload.md)）。

典型场景：桌面工具的模块化面板与可扩展界面；宿主中的第三方界面与受控扩展；IDE/工作台多面板与高频交互；AI 辅助生成的 TSX 片段在隔离实例中挂载、校验与重建。

## 4. 目标用户

| 角色 | 关注点 |
| --- | --- |
| MyGo 应用开发者（Go） | 接入成本、API 简洁度、稳定性、包体与性能、跨平台、生命周期与权限控制 |
| TSX 界面开发者 | 组件与样式能力、类型提示、构建工具链、热重载、错误诊断 |
| 工具/平台集成者 | 运行时编译、沙箱资源上限、结构化错误、归档校验、多实例隔离 |

## 5. 平台能力需求

以下为需求基线；实现状态与阶段交付以 [03-roadmap.md](./03-roadmap.md) 和 `CHANGELOG.md` 为准。

### 5.1 运行时、渲染与响应式（RT）

| 编号 | 需求 |
| --- | --- |
| RT-01 | `Engine` 配置：内存上限、任务超时、DevMode、动态代码限制、自定义 shader 许可 |
| RT-02/06 | 从内存/文件/签名归档加载 ESM 产物，支持 `context.Context` 取消，返回可嵌入整窗或容器的 `Instance` |
| RT-03 | `Instance` API（`Content`/`Render`/`Reload`/`Close`/`Done`/`Wait`/`Err`/`Stats`/`Diagnostics`）；`Close` 后 Handle 失效、事件丢弃、UI 异步清理 |
| RT-04/05 | 同一产物并发多实例（Session/Handle/事件循环/状态独立）；`protocolVersion`/`minEngineVersion` 不兼容执行前拒绝 |
| RT-07/08/09 | `signal`/`memo`/`effect`/`batch`/`onCleanup`，组件挂载只执行一次；getter 自动依赖精准更新、受控属性一致；`Show`/`For`/`Dynamic` |
| RT-10/11 | NodeRecord 描述符映射 MyGo 组件（高频交互/IME/滚动留原生）；实例级结构化错误、统计快照与原生错误卡片 |

### 5.2 TSX 工具链（TS）

| 编号 | 需求 |
| --- | --- |
| TS-01/02 | `@mygo-tsx/core` 提供 `jsx-runtime`/完整 TS 声明与全套组件集合（见 5.6） |
| TS-03 | CLI `build`：esbuild 打包 TSX → 单文件 ESM，内联 core，注入静态协议元信息 |
| TS-04 | CLI `dev`：监听/去抖、schema v1 manifest、`--on-build`/`--on-reload` 通知、`dev --hmr` 增量更新 |
| TS-05 | 运行期无 `node_modules`；裸说明符交 Resolver；core/mygoui 为虚拟模块/路径别名而非 npm 包 |
| TS-06 | 可选 `compiler/`：内存编译（`TransformTSX*`/`TransformFS`/`LoadTSX`）与 opt-in HMR 构建（`TransformFSHMR`/`BuildHMRUpdate`） |
| TS-07 | 多文件相对 import 打包为单文件；类型检查覆盖源码与生成声明 |

### 5.3 扩展机制（EX）

| 编号 | 需求 |
| --- | --- |
| EX-01/02 | `RegisterWidget` 自定义控件（`widget("Name")` 响应式 props/事件/清理）；`RegisterModule` 按 Session 绑定宿主模块 + `OnCleanup` |
| EX-03 | `RegisterService` 反射 Go struct 方法为 `host:*`：JSON 形状、`error`→JS 异常、首参 `context.Context` 异步 Promise 与取消 |
| EX-04 | `cmd/mygotsx-bindings` 生成 ambient `.d.ts`，支持 `--bind`/`--check` |
| EX-05/06 | `Engine.NewStream()` 高频通道（整数句柄、Go 直推控件、不过 moejs）；注册表/流按 `Engine` 隔离，Module/Service 拒绝 specifier 冲突 |

### 5.4 热加载与开发工作流（HR）

| 编号 | 需求 |
| --- | --- |
| HR-01/02 | `Instance.Reload` 默认整 Session 重建；各阶段失败保留旧 Session/UI；提交前串行可取消，提交后运行期失败进入错误态并显示可重载错误卡片 |
| HR-03 | `mygotsx dev` 监听/去抖、失败保留上次产物并写 `schema:1` manifest；`--on-build`/`--on-reload` 通知 |
| HR-04 | `devbridge` 单一 schema v1（Bus/FileWatcher/Host.Apply）与构建器解耦；HMR 优先 `HotUpdate`、失败/不支持回退 `Reload` |
| HR-05 | 开发错误叠加层（类别/组件路径/编译位置/Reload 世代，DevMode/Release 分级）、显式状态快照/注入、Reload 指标与长稳回归 |
| HR-06 | opt-in HMR（M1/M2）：模块热替换、组件树复用、state cell、Instance store/Provider、依赖传播 accept/dispose/data |
| HR-07 | opt-in HMR（M3）：静态内联样式快刷、DevMode source map 反查（Release 不泄露）、opt-in DevTools JSON 快照 |
| HR-08 | opt-in HMR（M4）：CLI `dev --hmr`、DevBridge schema v1 fallback、多实例隔离、发布剥离、真实窗口 smoke/长稳 |

> opt-in HMR 边界见 [hot-reload.md](./hot-reload.md) 与 [state-and-persistence.md](./state-and-persistence.md)；不提供正式路由/storage/通用 Context/原生 DevTools 面板/hook-slot 状态迁移（属 Phase 6/Backlog，见 [03-roadmap.md](./03-roadmap.md)）。

### 5.5 状态与生命周期（ST）

| 编号 | 需求 |
| --- | --- |
| ST-01/02 | 每 `Instance` 独立 Session，Handle 空间单调递增、关闭后失效；节点/控件/模块/服务清理统一登记，随卸载/关闭/Reload 触发（`OnDispose`/`OnCleanup`/`Close`/`Dispose`） |
| ST-03 | 四层状态模型（原生 UI、Session JS、宿主、持久化）与 Reload/Close 行为；默认不持久化应用状态 |
| ST-04 | 持久化由宿主负责；开发期粗粒度快照/注入（`EnableDevState`/`defineDevState`）与 Instance store（`createStore`/`Instance.Store()`，跨 HMR/Reload 保留、Close 清空）；storage 包属规划 |

### 5.6 组件、样式、动画与图形（UI）

UI 需覆盖布局/表单/数据/视觉反馈/叠加菜单/图形/主题组件集合，并提供声明式动画、样式与响应式窗口尺寸：

- **组件**：布局（`Box`/`Column`/`Row`/`ScrollView`/`Grid`/`Split`/`Tabs`/`TabsBase`/`Sidebar`）、基础表单（`Text`/`Button`/`ButtonBase`/`Input`/`Select`/`ComboboxBase`/`Toggle`/`Checkbox`/`Switch`/`RadioGroup`/`Slider` 及各 Base 原语）、数据（`List`/`Table`/`Tree`）、视觉反馈（`Icon`/`Image`/`Svg`/`Canvas`/`ShaderBox`/`Badge`/`Spinner`/`Divider`/`Progress`/`Toast`/`Shortcut`）、叠加（`Popover`/`Dialog`/`Menu` 及 Base）、主题（`ThemeProvider`：`theme`/`accent`/`spacing`/`palette`）。
- **动画/图形/样式**：`enter`/`exit`、`animate`（曲线/spring）、`matchId` 共享元素过渡（JS 不逐帧回调）；`Svg` 标记、`Canvas` 有界命令 + 离屏缓存、`ShaderBox` 白名单预设 + 安全 Uniforms（自定义 Kage 需 `TrustCustomShaders`）；原生语义 props + 逻辑像素 + Token/hex + 交互态，不支持 CSS 字符串/class/工具类；`windowSize()`。

详细契约见 [AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md) 与 `packages/core/index.d.ts`。

### 5.7 分发与归档（PK）

| 编号 | 需求 |
| --- | --- |
| PK-01 | 可选 `.mygopkg` 归档（ZIP：`manifest.json` + `ui.js` + 可选 `resources/` + `signature.json`） |
| PK-02 | Ed25519 签名/校验：宿主显式提供信任公钥集合；篡改、缺签名、不受信公钥、非法路径在执行前拒绝 |
| PK-03 | `archive` 提供 `Create`/`Sign`/`Write`/`Read`/`Verify`/`Open`；`mygopkg` 提供 `pack`/`verify`/`keygen` |
| PK-04 | 信任库、证书链、吊销、依赖图/多入口归档等分发能力不在当前范围 |

### 5.8 安全、资源与容错（SF）

| 编号 | 需求 |
| --- | --- |
| SF-01/02 | 默认不暴露文件系统/网络/子进程/系统 API，仅 JS 标准库与显式注入；内存上限、任务超时、动态代码禁用/限长，超限返回结构化错误 |
| SF-03/04 | JS/事件/渲染/扩展异常均被捕获（不 panic）；运行期错误显示原生错误卡片且不影响其他实例 |
| SF-05 | 结构化错误：`CompileError`/`ProtocolError`/`RuntimeError`/`TimeoutError`/`MemoryLimitError`/`BridgeError`/`RenderError`/`archive` |
| SF-06 | compiler 不读本地文件系统；拒绝路径/URL scheme import；源码限长并支持 `ctx` 取消 |
| SF-07 | `Canvas`/`Svg`/`ShaderBox` 具备命令/尺寸/深度/文本与信任边界；自定义 shader 仅受信任模式 |
| SF-08 | 威胁模型与边界见 [security.md](./security.md) |

### 5.9 开发体验与文档（DX）

| 编号 | 需求 |
| --- | --- |
| DX-01/02 | 可运行最小/多场景示例（CLI 构建 + 无头验证）；精简组件契约（[AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md)）与完整 `.d.ts` |
| DX-03 | 测试用 `ui.NewTester` 无头交互/断言/性能测量；真实窗口 smoke 显式 opt-in |
| DX-04/05 | 文档中心覆盖接入、概念、热加载、扩展、状态、安全、类型绑定、架构、路线图、开发与验证；`docs/notes/` 为内部记录与历史摘要索引，不构成对外契约 |

## 6. 非功能需求

### 6.1 性能与资源

| 编号 | 指标 | 目标 |
| --- | --- | --- |
| NFR-P1 | 纯 Go 运行时（不含 compiler）不引入 WebView/浏览器内核 | `CGO_ENABLED=0` 可编译 |
| NFR-P2 | 首次加载到可显示 | 开发机 < 100 ms（不含编译） |
| NFR-P3 | 单次 signal 更新桥接到 UI 应用（不含 GPU 帧） | p95 < 5 ms |
| NFR-P4 | 单个空闲 JS Session 额外内存 | 目标 < 2 MB，上限默认 32 MB |
| NFR-P5 | 连续 `Close`/`Reload` 后无 Handle/goroutine/监听泄漏 | 必须 |
| NFR-P6 | hover/IME/滚动/数据流不逐事件穿越 JS | 必须 |
| NFR-P7 | 跨平台真实窗口验证 | Windows/macOS 首要，Linux 尽力 |

规则：口径、数据与波动见 [testing-and-performance.md](./testing-and-performance.md)，局部结果不外推为保证。

### 6.2 兼容性与平台

Windows/macOS 首要，Linux 尽力，移动端不在范围。`go.mod` 固定 MyGo `v1.0.0-beta.17`、moejs `v0.1.1`、esbuild `0.28.2`、Go 1.27.3 与 `tool`（含 `tsgo`）；Go-only，不需要 Node/npm/`node_modules`/`tsc`，无 `package.json`。协议：`protocolVersion` 主版本不兼容时拒绝，`minEngineVersion` 阻止旧引擎加载新产物；当前协议 v1、引擎 `0.4.0`。版本：语义化 `v0.x.y`，破坏性变更须在 `CHANGELOG.md` 与迁移说明标注；Phase 5 M1–M4 的 opt-in HMR 记录于 `[Unreleased]`。

### 6.3 安全与隐私

第三方/AI/动态下发的 TSX 视为不可信代码，默认拒绝文件系统/网络/子进程/系统 API；宿主能力仅经显式注册注入；内存、执行时长、动态代码长度、批次/队列、图形参数与归档解压规模均有上限；默认不记录用户输入/界面状态，错误诊断仅保留必要摘要、位置与截断栈。详见 [security.md](./security.md)。

### 6.4 可维护性与可测试性

依赖方向清晰（`protocol`/`runtime`/`reconciler` 不依赖 MyGo，仅 `adapter/mygo` 与控件工厂接口依赖 MyGo）；协议层与渲染适配层解耦；核心路径覆盖协议校验、Handle 生命周期、Session 关闭、错误隔离、并发调度、Reload/Close 清理、数据面流、归档校验与 typed service；本地以无头 `ui.NewTester`、`go test` 与 JS 单测（`go test ./packages/core/test ./packages/mygoui-tsx/test -count=1`）为主，真实窗口 smoke 仅 opt-in；CI 仅手动触发（`workflow_dispatch`）。

## 7. 约束与假设

| 编号 | 约束 / 假设 | 影响 |
| --- | --- | --- |
| C-01 | MyGo 1.0 仍处 beta，UI API 可能调整 | `adapter/mygo` 最小化接触面并锁定版本；升级需契约测试 |
| C-02 | moejs 仍处 alpha，API 可能变化 | `runtime/` 封装细节，不向外暴露 moejs 类型 |
| C-03 | moejs 单 goroutine 模型，只能中断不可并发调用 | 每 Session 使用独立 JS goroutine/eventloop |
| C-04 | 引入 esbuild 增加约 5–8 MB 二进制 | 可选子包 `compiler/`，Runtime Core 不导入 |
| C-05 | 禁止 WebView 与 CGO | 渲染/文本/输入依赖 MyGo 原生能力 |
| C-06 | 模块导入路径当前为概念路径 `mygotsx` | 公开 API 与示例按仓库模块路径使用 |
| C-07 | 默认 Reload 整 Session 重建；opt-in HMR（M1–M4）支持状态保持/树复用/state cell/store/router state/样式快刷/source map/DevTools 快照/CLI `dev --hmr`/回退与发布剥离；仍无正式路由/storage/通用 Context/原生 DevTools 面板 | 文档区分已支持与规划，不夸大能力 |

## 8. 明确不做（当前范围外）

- 不实现具体业务应用功能（业务界面由宿主或参考示例实现）。
- 不内置 Node.js 运行时，不提供运行期 npm 解析（TSX 在构建期打包，运行期仅支持核心虚拟模块与宿主注入模块/服务；仓库不以 npm 包形式分发或安装）。
- 不提供 WebView 渲染路径、DOM/CSS 兼容层或 CSS 字符串/工具类样式语法。
- 不提供分发服务/商店；归档格式与签名校验是可选分发基线，公钥信任库、吊销与证书链不在当前范围。
- 不负责 macOS 公证/签名流程本身。
- 不提供正式路由包、通用 Context 框架、storage 包、原生 DevTools 面板/overlay 与 hook-slot 状态迁移（属 Phase 6/Backlog）。

## 9. 整体验收标准

平台基线（v0.4.0；Phase 5 M1–M4 opt-in 另行验证）满足：

1. 最小示例可在 Windows 以纯 Go（`CGO_ENABLED=0`）构建运行（计数、条件显示、输入），无头测试通过。
2. `ui.NewTester` 验证挂载、响应式更新、受控输入、控制流切换、`Close()` 后 Handle 归零且无 goroutine 泄漏。
3. 非法 TSX、协议版本错误、回调抛错、超时、内存超限返回结构化错误且宿主不崩溃；运行期错误显示可重载错误卡片。
4. 同一产物可并发多实例且状态隔离；Widget/Module/Service/Stream 按 Engine 隔离。
5. 源产物、内存编译、签名归档进入统一加载链路；归档在 JS 执行前校验并拒绝篡改。
6. 仓库包含需求、架构、路线图、开发者文档与索引；本地无头测试可重复执行。
7. 未实现能力在文档中标注为规划，不写成已支持。

## 10. 术语表

- **宿主 / Engine**：引入 mygo-tsx 的 Go 桌面应用 / 承载配置、编译缓存与扩展注册表的引擎。
- **Instance / Session**：一次模块加载产生的挂载实例 / 其 Handle 表、事件表、事件循环与清理单元。
- **Widget / Typed Service / Stream**：自定义原生控件 / 反射绑定的 Go struct 模块 / Engine 的高频数据面通道。
- **Bridge / 编译产物**：整数 Handle 指令通道 `__mygo_bridge` / CLI 或 `compiler/` 生成的单文件 ESM（`dist/ui.js`）。
- **Dev Bridge / HMR**：`devbridge` schema v1 构建/重载契约 / opt-in 同 Session 细粒度热更新（M1–M4，Unreleased）。
- **归档 / 参考组件库**：`.mygopkg` 签名分发包 / 独立演进、不进入 Runtime Core 的组件库与示例。
