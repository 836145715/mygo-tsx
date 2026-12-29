# 01 · 需求规格说明书（SRS）

| 项目 | 内容 |
| --- | --- |
| 产品 | mygo-tsx |
| 版本 | v0.4（Phase 0–4 已实施；Phase 5 M1/M2/M3/M4 已实施） |
| 日期 | 2026-12-29 |
| 状态 | 当前能力已实现并验证；后续阶段见 [03-roadmap.md](./03-roadmap.md) |
| 定位文档 | [README.md](./README.md) · [02-architecture.md](./02-architecture.md) |

## 1. 目的与范围

本文档定义 mygo-tsx 的平台定位、问题、目标用户、能力需求与非功能需求，作为架构设计、任务拆分和验收的依据。

**mygo-tsx 是面向 MyGo 的通用 TSX 动态 UI 运行时与工具链**：为 MyGo 应用提供原生 TSX 界面开发能力、高开发效率、运行时 UI 加载与热加载。

它由三层组成：

- **Runtime Core**：最小运行时、协议、渲染适配、扩展接口与 `@mygo-tsx/core` TSX 运行时；
- **Official Extensions**：可选的独立工具/扩展能力，如 TSX 编译器、类型绑定生成器、签名归档校验与 CLI 构建工具；
- **Examples & Reference Libraries**：参考示例与参考组件库，独立演进，用于验证与展示平台能力。

mygo-tsx 不是业务应用，也不绑定某一种应用形态；它关注的是任何 MyGo 应用在需要“用 TSX 描述原生界面、运行时加载、开发期热重载”时的通用基础设施。

## 2. 背景与问题

MyGo 1.0 提供纯 Go GPU 自绘的原生 UI 能力，适合构建零 CGO、无浏览器内核的桌面应用。但在 MyGo 上直接用 Go 编写界面时，以下问题限制了开发效率与界面可塑性：

- 界面变更需要重新编译 Go 程序，缺少运行期加载与开发期热更新手段；
- 第三方界面/扩展难以以受控方式嵌入，缺少沙箱、资源限额与生命周期回收；
- 复杂交互的界面代码与宿主业务代码耦合，复用成本高；
- 需要通过脚本化/声明式方式生成界面的场景（例如工具面板、AI 辅助生成界面）缺少类型友好且安全的描述方式。

现有可选方案通常存在取舍：

| 方案 | 优点 | 局限 |
| --- | --- | --- |
| WebView / Electron | 前端生态成熟、样式灵活 | 包体大、内存高、引入浏览器内核；与原生视觉和输入法体验割裂；需要 CGO 或额外运行时 |
| 纯原生 Go UI | 启动快、体积小、原生性能 | 界面变更需重新编译；难以动态加载与热更新；描述复杂 UI 成本较高 |
| 解释执行的 JSON UI | 可动态下发 | 难以表达复杂交互与组合逻辑；类型、动画、状态管理能力弱 |

mygo-tsx 以 **MyGo 1.0（纯 Go GPU 自绘）+ moejs（纯 Go JS 引擎）** 为基础，提供“用 TSX 编写原生界面”这一层：

- 宿主保持纯 Go、`CGO_ENABLED=0`、无 WebView、小体积；
- UI 由 TSX 描述，经 Go CLI（`go run ./cmd/mygotsx build`）预编译为单文件 ESM，或由可选 `compiler/` 在内存中编译；`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`mygoui-tsx` 是虚拟模块 / tsconfig `paths` 说明符而非 npm 包；
- 运行时把声明式 UI 树以细粒度响应式方式同步到 MyGo 原生节点，状态变化只更新受影响属性或子树；
- 每个界面以 Session 为单元加载、重载与销毁，Handle 与原生资源可回收；
- 扩展通过统一的注册表与数据面接口接入，能力边界由宿主显式授予。

## 3. 产品定位与典型场景

**一句话定位**：面向 MyGo 的通用 TSX 动态 UI 运行时与工具链。

它解决的是 MyGo 应用的三类通用问题：

1. **原生界面的 TSX 开发效率**：用组件、响应式信号与 TypeScript 类型编写 MyGo 原生界面，同时保留原生渲染与原生输入体验。
2. **运行时 UI 加载**：预编译产物、内存编译源码、签名归档包都经同一加载链路进入沙箱，可按需挂载与销毁。
3. **开发期热加载与迭代**：文件监听重建后由宿主调用 `Instance.Reload`，以整 Session 重建提供稳定的开发闭环；Phase 5 M1–M4 另提供 opt-in 同 Session HMR（`--hmr` + `Instance.HotUpdate` + `dev --hmr`、组件树复用、state cell、Instance store/Provider、依赖传播、静态样式快刷、DevMode source map 反查、opt-in DevTools 快照、DevBridge HotUpdate/Reload fallback 与发布剥离）。

典型应用场景（仅作为通用例子，不构成产品定义）：

- 桌面工具的模块化面板与可扩展界面；
- 可扩展应用/宿主中的第三方界面与受控扩展；
- IDE/工作台风格的多面板与高频交互界面；
- AI 辅助生成的 TSX 界面片段，在隔离实例中挂载、校验与重建。

## 4. 目标用户

| 角色 | 关注点 |
| --- | --- |
| MyGo 应用开发者（Go） | 接入成本、公开 API 简洁度、稳定性、包体与性能、跨平台、生命周期与权限控制 |
| TSX 界面开发者 | 组件与样式能力、TypeScript 类型提示、构建工具链、热重载、错误诊断是否清晰 |
| 工具/平台集成者 | 运行时编译、沙箱资源上限、结构化错误回传、归档校验、多实例隔离 |

## 5. 平台能力需求

优先级说明：**已支持** 表示当前 v0.4 已实现并有验证；**规划** 表示已列入路线图但当前未实现。

### 5.1 运行时、渲染与响应式（RT）

| 编号 | 需求 | 状态 |
| --- | --- | --- |
| RT-01 | 宿主通过 `NewEngine(EngineOptions)` 创建 `Engine`，配置单实例内存上限、单次同步任务超时、DevMode、动态代码限制、是否允许自定义 shader 等选项 | 已支持 |
| RT-02 | 支持从内存字节、文件或签名归档加载预编译 ESM 产物，返回可嵌入 MyGo 整窗或容器的 `Instance` | 已支持 |
| RT-03 | `Instance` 提供 `Content()`、`Render()`、`Reload()`、`Close()`、`Done()`、`Wait()`、`Err()`、`Stats()`、`Diagnostics()`；`Close()` 后逻辑 Handle 立即失效、事件丢弃、UI 清理异步完成 | 已支持 |
| RT-04 | 同一编译产物可被多个 `Instance` 并发加载，各自拥有独立 Session、Handle 表、事件循环与状态 | 已支持 |
| RT-05 | 协议元信息校验：构建产物声明 `protocolVersion` 与 `minEngineVersion`，不兼容时在执行前拒绝并返回结构化错误 | 已支持 |
| RT-06 | 支持在指定 `context.Context` 下加载与执行，可取消 | 已支持 |
| RT-07 | 响应式原语：`signal` / `memo` / `effect` / `batch` / `onCleanup`；组件函数只在挂载时执行一次 | 已支持 |
| RT-08 | 属性/样式 getter 自动建立依赖并只更新对应节点属性；受控属性经原生交互与 JS 写回保持一致 | 已支持 |
| RT-09 | 控制流组件 `Show`、`For`（按 key 复用）、`Dynamic` | 已支持 |
| RT-10 | 原生节点通过 NodeRecord 描述符渲染器映射到 MyGo 组件；高频交互、IME、滚动等留在原生侧 | 已支持 |
| RT-11 | 实例级结构化错误查询、状态/统计快照与原生错误卡片，供宿主日志与修复循环使用 | 已支持 |

### 5.2 TSX 工具链（TS）

| 编号 | 需求 | 状态 |
| --- | --- | --- |
| TS-01 | `@mygo-tsx/core` 提供 `jsx-runtime`（automatic runtime）与完整 TypeScript 类型声明 | 已支持 |
| TS-02 | 提供布局、基础、表单、数据列表、叠加、反馈、无样式原语、主题与图形组件集合（见 5.6） | 已支持 |
| TS-03 | Go CLI `cmd/mygotsx` 提供 `build`：esbuild Go API 打包 TSX → 单文件 ESM，内联 core 虚拟模块，注入静态协议元信息 | 已支持 |
| TS-04 | Go CLI `cmd/mygotsx` 提供 `dev`：文件监听、去抖重建、manifest 与 `--on-reload` 回调通知 | 已支持 |
| TS-05 | 产物不依赖运行期 `node_modules`；裸说明符（如 `host:add`）保留给运行时 Resolver；`@mygo-tsx/core`/`mygoui-tsx` 是虚拟模块/路径别名而非 npm 包 | 已支持 |
| TS-06 | 可选 Go 子包 `compiler/` 封装 esbuild Go API，提供内存 TSX 编译（`TransformTSX` / `TransformTSXContext` / `LoadTSX`） | 已支持 |
| TS-07 | 多文件 TSX 组织：相对静态 import 由 CLI 打包为单文件产物，类型检查覆盖源码与生成声明 | 已支持 |

### 5.3 扩展机制（EX）

| 编号 | 需求 | 状态 |
| --- | --- | --- |
| EX-01 | `Engine.RegisterWidget(name, factory)` 注册自定义原生控件；TSX 侧 `widget("Name")` 作为标签使用，支持响应式 props、事件上报、卸载清理 | 已支持 |
| EX-02 | `Engine.RegisterModule(specifier, factory)` 按 Session 绑定宿主能力模块；TSX 以裸说明符 import；`HostSession.OnCleanup` 注册清理 | 已支持 |
| EX-03 | `Engine.RegisterService(specifier, factory)` 将普通 Go struct 的导出方法反射绑定为 `host:*` 虚拟模块导出；支持 JSON 形状参数/返回值、Go `error` 转 JS 异常（异步方法 reject Promise）、首参 `context.Context` 自动异步 Promise 与生命周期取消、以及生命周期钩子 | 已支持 |
| EX-04 | `cmd/mygotsx-bindings` 从 Go 源码生成对应 ambient `.d.ts`，支持 `--bind` 映射与 `--check` 门禁 | 已支持 |
| EX-05 | `Engine.NewStream()` 提供高频数据面通道：整数 `streamId`/`sourceId` 句柄，Go 直推控件，不经过 moejs | 已支持 |
| EX-06 | 注册表与流归属 `Engine`，不同 Engine 相互隔离；Module 与 Service 共用 specifier 命名空间并拒绝冲突 | 已支持 |

### 5.4 热加载与开发工作流（HR）

| 编号 | 需求 | 状态 |
| --- | --- | --- |
| HR-01 | `Instance.Reload(ctx, src)` 替换运行中的源码：当前实现整 Session 重建（旧 Handle 立即失效、旧 UI 清理先于新初始批次入队、JS 状态默认重置）；提交前失败回滚保留旧 Session/UI，串行化并支持 `ctx` 取消 | 已支持（v0.4） |
| HR-02 | 静态元信息/归档/模块/编译/状态/暂存 Session/Mount 失败时保留旧 Session 与当前 UI；提交换装后的运行期失败进入错误态并显示原生错误卡片且可重新加载恢复 | 已支持（v0.4） |
| HR-03 | Go CLI `mygotsx dev`（`go run ./cmd/mygotsx dev`）监听入口目录、去抖重建、失败时保留上次成功产物并写 `schema:1` manifest；成功/失败构通知支持 `--on-build`，成功后触发 `--on-reload` 命令与 `MYGO_TSX_RELOAD_*` 环境变量 | 已支持（v0.4） |
| HR-04 | 通用 Dev Bridge 契约（`mygotsx/devbridge`：Event 单一 schema v1、Bus、FileWatcher、Host.Apply），与具体构建器解耦，支持 CLI 与自定义脚本接入；`Host.Apply` 优先 HotUpdate、失败/不支持回退 Reload | 已支持（v0.4 + Phase 5 M4） |
| HR-05 | 开发错误叠加层增强（错误类别/组件路径/编译位置/Reload 世代与尝试，DevMode/Release 分级）、显式粗粒度状态快照/注入（`EnableDevState`/`defineDevState`）、Reload 指标与混合长稳/真实窗口回归测试 | 已支持（v0.4） |
| HR-06 | 状态保持 HMR：同 Session 模块热替换、组件树复用、顶层 state cell、Instance store/Provider 与路由状态、依赖传播 accept/dispose/data | 已支持（Phase 5 M1/M2，opt-in） |
| HR-07 | 样式快刷（静态内联 literal）、HMR source map（DevMode 反查 TSX/错误卡片/`RuntimeError.Location`，Release 不泄露）、opt-in DevTools JSON 快照（DevMode/显式 `EnableDevTools`） | 已支持（Phase 5 M3，opt-in HMR；边界见 hot-reload.md） |
| HR-08 | CLI `dev --hmr` 全链路（manifest/update payload/source map 通知）、DevBridge schema v1 + Host HotUpdate/Reload fallback、manifest 断开重建/多 Instance 隔离、构建模式与发布剥离、真实窗口 HMR smoke/长稳（opt-in） | 已支持（Phase 5 M4，opt-in HMR） |

> 当前已提供 opt-in 同 Session HMR（M1–M4：组件树复用、state cell、Instance store/Provider、依赖传播、静态样式快刷、DevMode source map 与 DevTools 快照、CLI `dev --hmr`/DevBridge HotUpdate 适配/发布剥离/真实窗口 smoke）与 store 承载的可序列化路由状态；仍不提供正式路由包、storage 包、通用 Context 框架、原生 DevTools 面板/overlay 与 hook-slot 状态迁移（后续 Phase 6/Backlog）；详见 [hot-reload.md](./hot-reload.md) 与 [03-roadmap.md](./03-roadmap.md)。

### 5.5 状态与生命周期（ST）

| 编号 | 需求 | 状态 |
| --- | --- | --- |
| ST-01 | 每个 `Instance` 拥有独立 Session：Handle 空间（NodeID / StyleID / CallbackID）单调递增、Session 内有效、关闭后全部失效 | 已支持 |
| ST-02 | 节点/控件/模块/服务的清理统一登记，随节点卸载、Session 关闭或 Reload 触发；支持 `OnDispose`、`OnCleanup`、`Close`/`Dispose` 生命周期钩子 | 已支持 |
| ST-03 | 明确四层状态模型（原生 UI 状态、Session JS 状态、宿主状态、持久化状态）与 Reload/Close 下的行为；运行时默认不持久化应用状态 | 已支持（规则见 [state-and-persistence.md](./state-and-persistence.md)） |
| ST-04 | 持久化由宿主负责；开发期显式粗粒度状态快照/注入（`EnableDevState`/`defineDevState`）与 Instance store/Provider（`createStore`/`Instance.Store()`，跨同 Instance HMR/Reload 保留、Close 清空）已提供；通用 storage 包仍规划 | 部分支持（v0.4 显式开发期契约 + Phase 5 M2 Instance store）/规划（storage 包） |

### 5.6 组件、样式、动画与图形（UI）

当前已支持：

- 布局容器：`Box`、`Column`、`Row`、`ScrollView`、`Grid`、`Split`、`Tabs`、`TabsBase`、`Sidebar`；
- 基础/表单：`Text`、`Button`、`ButtonBase`、`Input`、`Select`、`ComboboxBase`、`Toggle`、`Checkbox`、`Switch`、`CheckboxBase`、`SwitchBase`、`ToggleBase`、`RadioGroup`、`RadioBase`、`Slider`；
- 数据控件：`List`、`Table`、`Tree`；
- 视觉/反馈：`Icon`、`Image`、`Svg`、`Canvas`、`ShaderBox`、`Badge`、`Spinner`、`Divider`、`Progress`、`Toast`、`Shortcut`；
- 叠加与菜单：`Popover`、`PopoverBase`、`Dialog`、`DialogBase`、`Menu`；
- 主题：`ThemeProvider`（`theme` / `accent` / `spacing` / `palette` 覆盖）；
- 声明式动画：`enter` / `exit`、`animate`（曲线或 spring）、`matchId` 共享元素过渡；JS 不运行逐帧回调；
- 图形：`Svg`（标记字符串）、`Canvas`（有界命令数组 + 离屏缓存）、`ShaderBox`（白名单预设 + 安全 Uniforms；自定义 Kage 源码需宿主显式 `TrustCustomShaders`）；
- 样式模型：原生语义 props + 逻辑像素 + 语义 Token/hex + 交互态；不支持 CSS 字符串、class 或工具类语法；
- 响应式窗口尺寸：`windowSize()` 原生信号。

详细组件与 props 契约见 [AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md) 与 `packages/core/index.d.ts`。

### 5.7 分发与归档（PK）

| 编号 | 需求 | 状态 |
| --- | --- | --- |
| PK-01 | 可选 `.mygopkg` 归档格式（ZIP：`manifest.json` + `ui.js` + 可选 `resources/` + `signature.json`） | 已支持 |
| PK-02 | Ed25519 签名/校验：宿主显式提供信任公钥集合；篡改、缺签名、不受信任公钥、非法路径等在 JS 执行前拒绝 | 已支持 |
| PK-03 | `archive` 包提供 `Create` / `Sign` / `Write` / `Read` / `Verify` / `Open`；`mygopkg` CLI 提供 `pack` / `verify` / `keygen` | 已支持 |
| PK-04 | 公钥信任库、证书链、吊销、依赖图/多入口归档等分发服务能力不在当前范围 | 规划/Backlog |

### 5.8 安全、资源与容错（SF）

| 编号 | 需求 | 状态 |
| --- | --- | --- |
| SF-01 | 沙箱默认不向 JS 暴露文件系统、网络、子进程与系统 API；仅开放 JS 标准库与宿主显式注入的模块/服务 | 已支持 |
| SF-02 | 单实例内存上限、单次同步任务超时中断、动态代码禁用/长度限制；超限返回结构化错误 | 已支持 |
| SF-03 | JS 加载、事件回调、渲染与原生扩展异常均被捕获，不导致宿主进程 panic | 已支持 |
| SF-04 | 运行期错误在实例区域展示原生错误卡片（摘要 + 诊断上下文 + 重新加载），其他实例不受影响 | 已支持 |
| SF-05 | 提供结构化错误类型（`CompileError` / `ProtocolError` / `RuntimeError` / `TimeoutError` / `MemoryLimitError` / `BridgeError` / `RenderError` / `archive` 错误码） | 已支持 |
| SF-06 | compiler 不读取本地文件系统；相对/绝对路径与 `file:`/URL scheme import 被拒绝；源码大小有上限并支持 `ctx` 取消 | 已支持 |
| SF-07 | `Canvas`/`Svg`/`ShaderBox` 具备命令、尺寸、深度、文本与信任边界；自定义 shader 仅显式受信任模式开放 | 已支持 |
| SF-08 | 完整威胁模型与边界见 [security.md](./security.md) | 已支持 |

### 5.9 开发体验与文档（DX）

| 编号 | 需求 | 状态 |
| --- | --- | --- |
| DX-01 | 提供可运行的最小参考示例与多种场景示例，均可通过真实 CLI 构建与无头测试验证 | 已支持 |
| DX-02 | 提供精简组件契约（[AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md)）与完整 `.d.ts` 类型 | 已支持 |
| DX-03 | 单元/集成测试使用 MyGo `ui.NewTester` 做无头交互、断言与性能测量；真实窗口 smoke 采用显式 opt-in | 已支持 |
| DX-04 | 对外文档中心（Getting Started / Concepts / Guides / Architecture / Reference / Development / Design Notes）覆盖接入、热加载、扩展、状态、开发、测试、安全与设计问答 | 已支持 |
| DX-05 | `docs/notes/` 作为内部开发记录，保留历史验证、缺口与阶段记录，不构成对外契约 | 已支持 |

## 6. 非功能需求

### 6.1 性能与资源

| 编号 | 指标 | 目标 | 当前状态 |
| --- | --- | --- | --- |
| NFR-P1 | 纯 Go 运行时（不含可选 compiler 子包）不引入 WebView / 浏览器内核；`CGO_ENABLED=0` 可编译 | 必须 | 满足 |
| NFR-P2 | 首次加载到可显示 | 开发机 < 100 ms（不含编译） | 无头 fixture 冷 Load 实测约 4–6 ms；真实窗口 `Instance.Load` 约 9–12 ms（不含窗口创建与 GPU 首帧） |
| NFR-P3 | 单次 signal 更新从桥接到 UI 应用（不含 GPU 帧） | p95 < 5 ms | 无头实测满足：早阶段桥接往返约 10 µs 级；较大参考界面主题/页面切换 p95 约 1.5–3.8 ms；高频数据面/输入 p95 约 0.5 ms（口径见 [testing-and-performance.md](./testing-and-performance.md) 与 notes） |
| NFR-P4 | 单个空闲 JS Session 的额外内存 | 目标 < 2 MB，可配置上限（默认 32 MB） | 常规界面实测约 0.36 MiB；大型参考界面（数百节点）边际内存约 3.26 MiB，未达到 2 MB 目标（已记录归因/预算） |
| NFR-P5 | 连续 `Close()` / `Reload` 后无 Go 侧 Handle / goroutine / 监听泄漏 | 必须 | 100 次 Reload 与 50 次 Load/Close 回归通过，无 goroutine/Handle 泄漏 |
| NFR-P6 | 高频行为（hover、IME 组合、滚动、数据流）不逐事件穿越 JS | 必须 | 满足：输入值/IME 由原生控件托管，流经 Go 数据面直推控件 |
| NFR-P7 | 跨平台真实窗口验证 | Windows/macOS 首要，Linux 尽力 | Windows 真实窗口 smoke 通过；macOS/Linux 真实窗口未在本地验证，仅无头回归 |

> 测量口径、原始数据与已知波动见 [testing-and-performance.md](./testing-and-performance.md) 及 `docs/notes/` 中的阶段验证、性能轮次与真实窗口记录。性能指标按无头 `ui.NewTester` 渲染器或指定 opt-in 基准口径记录，不将局部结果外推为所有界面的保证。

### 6.2 兼容性与平台

- 目标平台：Windows（首要）、macOS（首要）、Linux（尽力支持）；移动端不在当前范围。
- 依赖锁定：`go.mod` 固定 MyGo `v1.0.0-beta.17`、moejs `v0.1.1`、esbuild Go module `0.28.2`、Go 1.27.3 与 `tool`（含 `tsgo`）；仓库为 Go-only 工具链，不需要 Node/npm/`node_modules`/`tsc`，没有 `package.json`/`package-lock.json`。
- 协议兼容：`protocolVersion` 主版本不兼容时明确拒绝；`minEngineVersion` 阻止旧引擎加载新产物；当前协议 v1、引擎版本 `0.4.0`。
- 版本策略：引擎遵循语义化版本 `v0.x.y`；v0.x 阶段允许破坏性变更，但必须在 `CHANGELOG.md` 与迁移说明中标注。

### 6.3 安全与隐私

- 将第三方编译产物、AI 生成或动态下发的 TSX 视为不可信代码；默认拒绝文件系统、网络、子进程与系统 API。
- 宿主能力只通过显式 `RegisterModule` / `RegisterService` / `RegisterWidget` 注入，并在文档中标注权限边界；最终权限校验由宿主函数/服务方法承担。
- 资源限制：内存、执行时长、动态代码长度、批次/队列规模、Canvas/图形参数、归档解压规模均有上限。
- 默认不记录用户输入或界面状态到日志；错误诊断仅保留必要的错误摘要、位置与截断栈信息。
- 详见 [security.md](./security.md)。

### 6.4 可维护性与可测试性

- 依赖方向清晰：`protocol` / `runtime` / `reconciler` 不依赖 MyGo；仅 `adapter/mygo` 与控件注册表工厂接口依赖 MyGo；`compiler/`、`bindinggen/`、`archive/` 作为可选扩展包不反向进入 Runtime Core。
- 协议层与渲染适配层解耦，桥接指令可用假 adapter 做单元测试。
- 核心路径测试覆盖：协议校验、Handle 生命周期、Session 关闭、错误隔离、并发调度、Reload/Close 清理、数据面流、归档校验、typed service 绑定。
- 本地测试为主：无头 `ui.NewTester` 测试、`go test` 与 Go+moejs 执行的 JS 单测（`go test ./packages/core/test ./packages/mygoui-tsx/test -count=1`）可重复运行；真实窗口 smoke 仅在显式环境变量开启时运行。
- CI 工作流仅手动触发（`workflow_dispatch`），不随 push/PR 自动运行，也不作为日常验证前提。

## 7. 约束与假设

| 编号 | 约束 / 假设 | 影响 |
| --- | --- | --- |
| C-01 | MyGo 1.0 仍处 beta，UI API 可能调整 | `adapter/mygo` 最小化接触面并锁定版本；升级需完整契约测试 |
| C-02 | moejs 仍处 alpha，API 可能变化 | `runtime/` 封装其细节，不向外暴露 moejs 类型 |
| C-03 | moejs 为单 goroutine 运行模型，只能中断不可并发调用 | 每个 Session 使用独立 JS goroutine / eventloop |
| C-04 | 引入 esbuild Go API 会增加约 5–8 MB 二进制 | 做成可选子包 `compiler/`，Runtime Core 不导入 |
| C-05 | 禁止 WebView 与 CGO | 渲染、文本、输入均依赖 MyGo 原生能力 |
| C-06 | 模块导入路径当前为概念路径 `mygotsx` | 公开 API 与示例按仓库模块路径使用 |
| C-07 | Reload 为整 Session 重建；M1–M4 opt-in HMR 支持模块级状态保持/组件树复用/state cell/Instance store/Provider/可序列化路由状态/静态样式快刷/DevMode source map/opt-in DevTools 快照/CLI `dev --hmr`/DevBridge HotUpdate/发布剥离；仍无正式路由包/通用 Context/storage/原生 DevTools 面板/参考包打包进 HMR | 对外文档明确区分已支持与规划，不夸大当前能力 |

## 8. 明确不做（当前范围外）

- 不实现具体业务应用功能（业务界面由宿主或参考示例实现）。
- 不内置 Node.js 运行时，不提供运行期 npm 解析（TSX 在构建期打包，运行期仅支持核心虚拟模块与宿主注入模块/服务；仓库也不以 npm 包形式分发或安装）。
- 不提供 WebView 渲染路径、DOM/CSS 兼容层或 CSS 字符串/工具类样式语法。
- 不提供分发服务/商店；归档格式与签名校验是可选的分发基线，公钥信任库、吊销与证书链不在当前范围。
- 不负责 macOS 公证/签名流程本身。
- 当前已提供 opt-in 同 Session HMR（M1–M4）与 Instance store/Provider（含可序列化路由状态）；仍不提供正式路由包、通用 Context、storage 包、原生 DevTools 面板/overlay；这些属于 Phase 6/Backlog 规划。

## 9. 整体验收标准

当前平台基线（v0.4）满足以下条件：

1. 最小参考示例可在 Windows 上以纯 Go（`CGO_ENABLED=0`）构建运行，支持点击计数、条件显示与输入；对应无头测试通过。
2. 通过 `ui.NewTester` 的自动化测试验证挂载、响应式更新、受控输入、控制流切换、`Close()` 后 Handle 归零且无 goroutine 泄漏。
3. 非法 TSX 语法、协议版本错误、回调抛错、死循环超时、内存超限均返回结构化错误且宿主进程不崩溃；运行期错误在实例区域显示可重新加载的错误卡片。
4. 同一份编译产物可同时运行多个独立实例，状态互不影响；同一 Engine 内的 Widget/Module/Service/Stream 按 Engine 隔离。
5. 源产物、内存编译、签名归档均可进入统一加载链路；归档在 JS 执行前校验并拒绝篡改。
6. 仓库包含需求、架构、路线图、开发者文档与文档索引；本地无头测试命令可重复执行。
7. 当前未实现能力在文档中明确标注为规划，不写成已支持。

## 10. 术语表

| 术语 | 含义 |
| --- | --- |
| 宿主（Host Application） | 引入 mygo-tsx 的 Go 桌面应用 |
| Engine | 宿主创建的运行时引擎，承载配置、编译缓存与扩展注册表 |
| Instance | 一次模块加载产生的挂载实例，拥有独立 Session 与根视图 |
| Session | 一个 Instance 的 Handle 表、事件表、事件循环与资源清理单元 |
| Widget | 注册到 Engine 的自定义原生控件 |
| Bridge | JS 与 Go 之间的整数 Handle 指令通道 `__mygo_bridge` |
| 编译产物 | Go CLI `cmd/mygotsx` 或 `compiler/` 生成的单文件 ESM（通常为 `dist/ui.js`） |
| Typed Service | 通过 `Engine.RegisterService` 反射绑定的 Go struct 方法模块 |
| Stream | Engine 持有的高频数据面通道，以整数句柄传入控件 |
| Dev Bridge | 通用开发期构建/通知/重载契约（`mygotsx/devbridge`，v0.4 schema v1；Phase 5 M4 schema v1 支持 HMR HotUpdate/Reload fallback） |
| HMR | opt-in 同 Session 细粒度热更新（M1–M4 已支持静态样式快刷/DevMode source map/DevTools 快照/CLI `dev --hmr`/DevBridge HotUpdate/发布剥离/真实窗口 smoke） |
| 归档 | 可选 `.mygopkg` 签名分发包格式 |
| 参考组件库（Reference Component Library） | 独立演进的组件库与示例，依赖运行时但不进入 Runtime Core |
