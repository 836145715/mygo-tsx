# 01 · 需求规格说明书（SRS）

| 项目 | 内容 |
| --- | --- |
| 产品 | mygo-tsx |
| 版本 | v0.3（实施至 Phase 3） |
| 日期 | 2026-12-28 |
| 状态 | 已实施并验证（Phase 3 记录见 notes/phase3-validation.md） |

## 1. 目的与范围

本文档定义 mygo-tsx 要解决的问题、目标用户、功能与非功能需求以及边界，作为架构设计、任务拆分和验收的依据。

mygo-tsx 不是业务应用，而是一个**库 + 工具链**：让 Go 桌面应用可以用 TSX 编写原生界面，并在运行时动态加载、热更新和销毁这些界面。

## 2. 背景与问题

现有桌面插件 / 扩展 UI 方案通常存在以下取舍：

| 方案 | 优点 | 痛点 |
| --- | --- | --- |
| WebView / Electron | 生态成熟、UI 灵活 | 包体大、内存高、白屏、与宿主视觉割裂、中文 IME 与焦点问题多 |
| 纯原生 Go UI（直接写 MyGo） | 启动快、体积小、内存低 | 界面变更需要重新编译；插件无法热更新；开发门槛高 |
| 解释执行的 JSON UI | 简单、可动态下发 | 难以表达复杂交互和自定义组件，动画与状态管理弱 |

目标是以 **MyGo 1.0（纯 Go GPU 自绘）+ moejs（纯 Go JS 沙箱）** 为基础，补上「用 TSX 写原生界面」这一层：

- 宿主保持纯 Go、零 CGO、无 WebView、小体积。
- UI 由 TSX 描述，经 esbuild 预编译或内存实时编译后，在 moejs 沙箱中执行。
- 运行时把声明式 UI 树细粒度地同步到 MyGo 原生节点，状态变化只更新受影响的属性或子树。
- 插件 / 界面可以按 Session 加载、重载、销毁，内存可回收。

## 3. 产品定位

**一句话**：Go 桌面应用的原生 TSX 动态 UI 运行时。

三个高价值落地场景：

1. **启动器 / 工作台的重型插件 UI**：主界面保持 MyGo 原生实现，复杂插件界面用 TSX 编写，按需加载、热更新。
2. **模块化插件宿主**：第三方界面以编译产物（`dist/ui.js`）分发，宿主统一沙箱与权限。
3. **AI 聊天软件的 Generative UI**：AI 生成 TSX，宿主在内存中转译为原生组件并挂载，失败时可把结构化错误回传给模型自愈。

## 4. 目标用户

| 角色 | 关注点 |
| --- | --- |
| 宿主应用开发者（Go） | 接入成本、API 简洁度、稳定性、包体与性能、跨平台 |
| 插件 / 界面开发者（TS/TSX） | 组件与样式是否够用、类型提示、热重载、调试报错是否清晰 |
| AI 应用开发者 | 运行时零依赖编译、沙箱安全、内存上限、错误可回传、单卡片可销毁重建 |

## 5. 功能需求

优先级定义：**M** = MVP 必须；**S** = 第二阶段必须；**C** = 后续可选。

### 5.1 运行时与生命周期（RT）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| RT-01 | 宿主可通过 Go API 创建 `Engine`，配置内存上限、单次执行超时、DevMode 等选项 | M |
| RT-02 | 支持从内存字节或文件加载预编译 ESM 模块（`dist/ui.js`），返回可嵌入 MyGo 窗口 / 容器的 `Instance` | M |
| RT-03 | `Instance` 提供 `View()`、`Reload()`、`Close()`；`Close()` 后 Handle 表归零、事件丢弃、Runtime 资源释放 | M |
| RT-04 | 同一编译产物可被多个 `Instance` 并发加载，各自拥有独立状态与 Handle 表 | M |
| RT-05 | 支持同一界面多实例并存，每个实例隔离内存与监听 | M |
| RT-06 | 协议版本校验：构建产物声明协议主版本与最低引擎版本，不兼容时加载失败并返回明确错误 | M |
| RT-07 | 支持热重载：重新加载模块重建 Session 并替换根视图（开发期默认保留状态策略为重建） | S |
| RT-08 | 支持实例级结构化错误查询（`GetError()` / 错误回调），供宿主日志与 AI 修复循环使用 | S |
| RT-09 | 支持从 TSX 源码字符串直接加载（内存编译），无需用户本机安装 Node.js | S |
| RT-10 | 支持在指定 `context.Context` 下加载与执行，可取消 | M |

### 5.2 TSX 工具链（TS）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| TS-01 | `@mygo-tsx/core` 提供 `jsx-runtime`（automatic runtime），支持 esbuild `jsxImportSource: "@mygo-tsx/core"` | M |
| TS-02 | 提供响应式原语 `signal` / `memo` / `effect`；组件函数仅执行一次，状态更新不重新执行组件函数 | M |
| TS-03 | 静态属性挂载时写入一次；函数 getter 属性（如 `{() => count.get()}`）自动建立依赖并只更新对应节点属性 | M |
| TS-04 | 提供控制流组件 `Show`、`For`、`Dynamic`，支持局部子树增删与移动 | M |
| TS-05 | 提供基础组件集合（见 5.4）及 TypeScript 类型声明 | M |
| TS-06 | `@mygo-tsx/cli` 提供 `build` 命令：esbuild 打包 TSX → 单文件 ESM，注入协议元信息 | M |
| TS-07 | `@mygo-tsx/cli` 提供 `dev` 命令：文件监听 + 重新构建 + 通知宿主热重载 | S |
| TS-08 | 构建时可将 `@mygo-tsx/core` 内联或作为虚拟模块解析，产物不依赖磁盘 `node_modules` | S |
| TS-09 | 可选的 Go 子包 `compiler/` 封装 esbuild Go API，提供内存 TSX 编译（`TransformTSX` / `LoadTSX`） | S |

### 5.3 桥接与协调（BR）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| BR-01 | 仅向 JS 注入一个薄内置模块 `__mygo_bridge`，所有节点 / 样式 / 回调通过整数 Handle 标识 | M |
| BR-02 | 提供最小指令集：注册样式、创建节点/文本、设置属性、插入/移除子节点、绑定/解绑事件、批量提交 | M |
| BR-03 | JS 侧的 UI 变更按微任务合并为一次 `batchCommit`，在 UI 线程原子应用 | M |
| BR-04 | 事件回调以整数 `callbackId` 注册到 Session，Go 侧不长期持有 JS 闭包引用 | M |
| BR-05 | 单个 Session 内所有 Handle 在 `Close()` 时一次性清理；重复释放、非法 Handle 返回错误而不是 panic | M |
| BR-06 | 未知组件、未知属性、非法 Token 在 DevMode 下 Fail-Fast，并给出组件路径 | S |
| BR-07 | 事件从原生 UI 到 JS 异步投递，不阻塞高频输入与渲染 | M |

### 5.4 组件与样式（UI）

MVP 第一批组件：

- 布局：`Box`、`Column`、`Row`、`ScrollView`
- 基础：`Text`、`Button`、`Input`、`Icon`、`Image`、`Badge`、`Divider`、`Progress`
- 动态：`Show`、`For`、`Dynamic`
- 样式：逻辑像素数值、语义色 Token、状态样式（hover / pressed / focused / disabled）

第二阶段组件：

- 复杂与虚拟化：`Grid`、`Split`、`Tabs`、`Sidebar`、`List`、`Table`、`Tree`
- 表单：`Select`、`Toggle`
- 叠加与反馈：`Popover`、`Dialog`、`Menu`、`Toast`、`Shortcut`
- 无样式原语：`ButtonBase`、`TabsBase`、`ComboboxBase`、`PopoverBase`、`DialogBase`
- 主题：`ThemeProvider`

第三阶段：

- 声明式动画：`enter` / `exit`、`animate`（spring / duration / easing）、`matchId` 共享元素过渡
- 图形逃生舱：`Svg`、`Canvas`、`ShaderBox`（白名单预设）

详细能力见 [02-architecture.md](./02-architecture.md)。

### 5.5 扩展机制（EX）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| EX-01 | `Engine.RegisterWidget(name, factory)` 注册自定义原生控件；TSX 中以同名标签使用 | S |
| EX-02 | `Engine.RegisterModule(specifier, exports)` 向 JS 注入受控宿主能力模块 | S |
| EX-03 | 自定义控件可接收直通数据流句柄（如终端 PTY 流），高频数据不经过 JS | S |
| EX-04 | 支持注册表按 Engine 隔离，多 Engine 之间互不污染 | S |

### 5.6 安全、容错与可观测性（SF）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| SF-01 | 默认不向 JS 暴露真实文件系统与网络；仅开放标准库与宿主显式注入的模块 | M |
| SF-02 | 单实例内存上限与单次同步回调超时中断；超限返回结构化错误 | M |
| SF-03 | JS 加载、事件回调、渲染异常均被捕获，不导致宿主 Go 进程 panic | M |
| SF-04 | 运行期错误在实例区域展示原生 ErrorBoundary 降级卡片（摘要 + 重新加载） | S |
| SF-05 | 禁用或限制 `eval` / `new Function` 动态代码（可配置） | S |
| SF-06 | 提供结构化错误类型（编译 / 协议 / 运行时 / 桥接 / 超时 / 内存 / 渲染） | S |
| SF-07 | 提供基础运行指标（实例数、加载耗时、提交次数、JS 堆估计、错误计数） | C |

### 5.7 开发体验与文档（DX）

| 编号 | 需求 | 优先级 |
| --- | --- | --- |
| DX-01 | 提供示例 `examples/counter`，可作为最小可运行参考 | M |
| DX-02 | 提供 `docs/AI_COMPONENT_SPEC.md` 精简契约与完整 `.d.ts` | S |
| DX-03 | 单元测试可使用 MyGo 的 `ui.NewTester` 做无头交互与节点断言 | M |
| DX-04 | 可选的插件归档包与 Ed25519 签名校验 | C |

## 6. 非功能需求

### 6.1 性能与资源

| 编号 | 指标 | 目标 |
| --- | --- | --- |
| NFR-P1 | 纯 Go 运行时（不含可选 compiler 子包）不引入 WebView / 浏览器内核；`CGO_ENABLED=0` 可编译 | 必须 |
| NFR-P2 | MVP 示例界面首次加载到可显示 | 开发机 < 100 ms（不含编译） |
| NFR-P3 | 单次 signal 更新的桥接提交到 UI 应用（不含 GPU 帧） | p95 < 5 ms |
| NFR-P4 | 单个空闲 JS Session 的额外内存 | 目标 < 2 MB，可配置上限（默认 16–32 MB） |
| NFR-P5 | 连续 `Close()` 后无 Go 侧 Handle / goroutine 泄漏 | 必须 |
| NFR-P6 | 高频行为（hover、IME 组合、滚动、PTY 流）不逐事件穿越 JS | 必须 |

> 注：P2/P3/P4 为首版验证目标，Phase 0/1 用基准测试校准并回填本文档。

> Phase 1 基线（2026-12-28，Windows 开发机，无头 fixture，见 [docs/notes/phase1-validation.md](./notes/phase1-validation.md)）：冷 Load（编译+链接+挂载）约 **4.0 ms**；缓存编译后 Load 约 **71–80 µs**；JS signal 更新 → `batchCommit` 投递约 **3.5 µs**（平均，20 次组均值 p95 约 50 µs）；UI 线程应用批次 + 无头 layout/paint 约 **5.5 µs**（平均），完整往返平均约 **9.0 µs/round**，满足 NFR-P3 p95 < 5 ms；空闲已加载 Session 的 Go heap 增量约 **20 KB/instance**（不含 MyGo 窗口/引擎；NFR-P4 完整 Session 含 UI 节点未作为 Phase 1 硬门槛）。

### 6.2 兼容性与平台

- 目标平台：Windows（首要）、macOS（首要）、Linux（尽力支持）；移动端不在首版范围。
- 依赖版本锁定：`go.mod` 固定具体 MyGo tag（当前最新 `v1.0.0-beta.17`，需在 Phase 0 实测确认）与 moejs 版本（当前 `v0.1.x`）；不随上游 `main` 漂移。
- Go 版本：跟随 MyGo 要求（当前为 Go 1.27.3）。
- 协议兼容：`protocolVersion` 主版本不兼容时明确拒绝加载；引擎不得静默接受不理解的指令。

### 6.3 安全与隐私

- 将插件 / AI 生成的 TSX 视为**不可信代码**：默认拒绝文件系统、网络、子进程、系统 API。
- 所有宿主能力通过显式 `RegisterModule` 注入，并在文档中标明权限边界。
- 资源限制：内存、执行时长、动态代码长度、事件队列长度、单次提交指令数均应有上限。
- 不记录用户输入 / 界面状态到日志，除非宿主显式开启调试模式。

### 6.4 可维护性与可测试性

- 分层依赖方向单一：`reconciler` / `runtime` 不依赖 MyGo；只有 `adapter/mygo` 与 `registry` 的控件工厂依赖 MyGo。
- 协议层与渲染适配层解耦，桥接指令可用假 adapter 做单元测试。
- 核心路径测试覆盖：协议序列化、Handle 生命周期、Session 关闭、错误隔离、并发调度。
- CI 至少覆盖 Windows + macOS（构建与 `ui.NewTester` 相关测试）。

## 7. 约束与假设

| 编号 | 约束 / 假设 | 影响 |
| --- | --- | --- |
| C-01 | MyGo 1.0 仍处 beta，UI API 可能调整 | adapter 层需最小化接触面并锁定版本；用契约测试抵御升级 |
| C-02 | moejs 仍处 alpha，API 可能变化 | runtime 层封装其细节，不向外暴露 moejs 类型 |
| C-03 | moejs 是单 goroutine 运行模型，只能中断不可并发调用 | 每个 Session 使用独立 JS goroutine / eventloop |
| C-04 | 引入 esbuild Go API 会增加约 5–8 MB 二进制 | 做成可选子包 `compiler/`，核心不依赖 |
| C-05 | 禁止 WebView 与 CGO | 所有渲染、文本、输入均依赖 MyGo 原生能力 |
| C-06 | 项目初期无远程仓库 / 模块路径 | `go.mod` 模块路径在首次发布前确定，文档内使用概念导入路径 `mygotsx` |

## 8. 明确不做（Out of Scope）

- 不实现启动器、AI 聊天软件、MCP、终端等具体业务功能。
- 不内置 Node.js 运行时；不提供 npm 依赖解析（TSX 构建时打包，运行时仅支持宿主注入或核心虚拟模块）。
- MVP 不支持 WebView 渲染路径，不提供浏览器 DOM / CSS 兼容层。
- 不支持 CSS class 语法、CSS 字符串样式或工具类写法；样式仅使用 mygo-tsx 原生语义 props + Token（映射 MyGo 样式属性），不提供任意 CSS 兼容层。
- 不提供插件商店 / 分发服务（仅预留签名归档格式）。
- 不负责 macOS 公证 / 签名流程本身。

## 9. 整体验收标准

mygo-tsx v0.1 达到「可用于真实宿主集成的最小闭环」需同时满足：

1. `examples/counter` 可在 Windows 上以纯 Go（`CGO_ENABLED=0`）构建运行，支持点击计数、条件显示与输入。
2. 通过 `ui.NewTester` 的自动化测试验证挂载、更新、事件、`Close()` 后 Handle 归零且无 goroutine 泄漏。
3. 非法 TSX 语法、协议版本错误、事件内抛错、死循环、内存超限均返回结构化错误且宿主进程不崩溃。
4. 同一份编译产物可同时运行两个独立实例，状态互不影响。
5. 仓库包含需求、架构、路线图文档与构建脚本；CI 可重复执行测试。

## 10. 术语表

| 术语 | 含义 |
| --- | --- |
| 宿主（Host） | 引入 mygo-tsx 的 Go 桌面应用 |
| Engine | 宿主创建的运行时引擎，承载配置与扩展注册表 |
| Instance | 一次模块加载产生的挂载实例，拥有独立 Session |
| Session | 一个 Instance 的 Handle 表、事件表与资源清理单元 |
| Widget | 注册到 Engine 的自定义原生控件 |
| 桥接（Bridge） | JS 与 Go 之间的整数 Handle 指令通道 `__mygo_bridge` |
| 编译产物 | `@mygo-tsx/cli` 生成的单文件 ESM（通常为 `dist/ui.js`） |
