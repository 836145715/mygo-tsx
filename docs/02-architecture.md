# 02 · 架构设计说明书（SAD）

| 项目 | 内容 |
| --- | --- |
| 产品 | mygo-tsx |
| 版本 | v0.1（初稿） |
| 日期 | 2026-12-28 |
| 状态 | 待评审 |
| 关联文档 | [01-requirements.md](./01-requirements.md) · [03-roadmap.md](./03-roadmap.md) |

## 1. 架构目标与原则

mygo-tsx 在 MyGo 1.0 与 moejs 之上提供「TSX 写原生界面」的能力。架构遵循五条铁律：

1. **零浏览器内核、零 CGO**：桌面端全链路纯 Go。moejs 使用纯 Go 解释器（不启用 JIT），以兼容 `CGO_ENABLED=0`、macOS Hardened Runtime 与单运行时内存限制。
2. **细粒度响应式直驱**：借鉴 SolidJS 思路，无 Virtual DOM Diff。组件函数只在挂载时执行一次；状态变更通过 Signal 精准更新单个原生节点属性或控制流子树。
3. **控制面与数据面分离**：moejs 只负责布局编排、表单校验与低频业务意图；高频交互态（hover / focus / pressed）、文本 IME 组合、虚拟滚动、终端 PTY / 大表格分页流留在 Go 宿主侧处理或直通后端。
4. **Session 级隔离与回收**：不把 JS 闭包长期暴露给 Go 节点树；跨边界对象统一用整数 Handle 表示，由一个 Session 托管，销毁视图时批量释放。
5. **微内核 + 可插拔注册表**：核心不含启动器、MCP、AI 或具体业务逻辑；上层通过 `RegisterWidget`、`RegisterModule` 注入能力。

### 非目标

- 不做 WebView 渲染、不做 DOM/CSS 兼容层。
- 不做通用 JS 应用运行时（无 Node.js 内置模块、无 npm 运行时解析）。
- 不在核心库内置业务组件（终端、代码编辑器等由扩展或 MyGo 既有包提供）。

## 2. 架构总览

### 2.1 分层

```
┌──────────────────────────────────────────────────────────────────────┐
│                         宿主应用（Go）                                │
│   launcher / workbench / AI chat host                                │
│   Engine.RegisterWidget(...) / Engine.RegisterModule(...)           │
└───────────────┬──────────────────────────────────────────────────────┘
                │ mygotsx（Go 公开 API：Engine / Instance）
┌───────────────▼──────────────────────────────────────────────────────┐
│  扩展层 registry/                                                     │
│    WidgetFactory · ModuleSpec · 宿主能力注入                           │
├──────────────────────────────────────────────────────────────────────┤
│  渲染适配层 adapter/mygo/            （唯一依赖 MyGo 的层）             │
│    节点工厂 · style.Attr 样式表 · 事件桥 · Context.Post 调度 · 错误卡片  │
├──────────────────────────────────────────────────────────────────────┤
│  桥接协调层 reconciler/              （不依赖 MyGo）                    │
│    Session · Handle 表 · 指令集 · op 缓冲 · batchCommit · 事件派发      │
├──────────────────────────────────────────────────────────────────────┤
│  脚本沙箱层 runtime/                 （不依赖 MyGo）                    │
│    moejs Module 编译缓存 · Session 事件循环 · 资源限额 · 权限 · 错误映射  │
├──────────────────────────────────────────────────────────────────────┤
│  开发构建层 packages/@mygo-tsx/{core,cli}   可选 compiler/             │
│    TSX jsx-runtime · Signal · 类型契约 · esbuild 打包 · 内存转译         │
└──────────────────────────────────────────────────────────────────────┘
```

依赖方向严格自上而下：`reconciler`、`runtime`、`core` 协议层不得导入 MyGo 或 moejs（`runtime` 封装 moejs 类型，不向外泄漏）。

### 2.2 运行时数据流

```
挂载：
  宿主 ──Load(src)──▶ runtime ──moejs.Load──▶ JS 模块顶层执行
     ──▶ registerStyles / createNode / ... ──▶ reconciler op 缓冲
     ──▶ batchCommit ──▶ UIDispatcher.Post（Context.Post / Window.Update）
     ──▶ UI 线程应用 ──▶ adapter/mygo 构建/绑定 MyGo 节点树
     ──▶ Instance.Content()（整窗）或 Instance.Render()（容器构建期）交给宿主

更新：
  signal.set() ──▶ 精细订阅 effect ──▶ 单个 setProp / 控制流指令
     ──▶ op 缓冲 ──▶ JS 侧 flush 或任务结束 flush ──▶ batchCommit
     ──▶ UIDispatcher.Post ──▶ UI 线程批次 ──▶ 写 MyGo ui.Signal ──▶ 原生绑定刷新

事件：
  用户点击 ──▶ MyGo 原生回调（主线程）──▶ reconciler（callbackId）
     ──▶ Loop.RunOnLoop（只入队）──▶ JS 事件循环
     ──▶ JS 回调执行 ──▶ 更新 signal / 调用宿主模块 ──▶ 回到「更新」

销毁：
  Instance.Close() ──▶ 标记 closed，立即失效 Handle/丢弃后续事件/op
     ──▶ Loop.Terminate（中断并等待 JS goroutine 结束）──▶ 清空 JS 侧 Runtime 引用
     ──▶ UIDispatcher.Post（在 UI 线程逆序执行 disposer、卸载节点）
     ──▶ 清空 UI 侧 Handle/节点表（异步清理，不阻塞 UI 线程）
```

## 3. 运行形态

| 形态 | 说明 |
| --- | --- |
| 宿主嵌入（主要） | Go 应用导入 `mygotsx`：整窗嵌入用 `Instance.Content()`（`*ui.Content`，内部包装 `ui.View`）作为 `mygo.WindowOptions.Content`；容器嵌入在 MyGo view 构建上下文中调用 `Instance.Render()`（返回 `ui.Element` / 在当前父节点添加子树） |
| 预编译插件 | 开发者用 `@mygo-tsx/cli build` 生成单文件 ESM（`dist/ui.js`），宿主按文件或内嵌字节加载 |
| 运行时编译（AI 场景） | 宿主导入可选子包 `compiler/`，在 Go 内存里用 esbuild API 把 TSX 字符串转译为 ESM 后 `Load` |
| 开发期热重载 | `cli dev` 监听文件，重新构建后通知宿主调用 `Instance.Reload(src)`，重建 Session |

## 4. 仓库结构

```
mygo-tsx/
├── go.mod / go.sum               # 核心 Go 模块（不含 esbuild 依赖）
├── protocol/                     # 协议常量、版本、指令类型定义（Go）
├── runtime/                      # moejs 封装：编译缓存、事件循环、限额、权限
├── reconciler/                   # Session、Handle 表、指令执行、批次调度
├── adapter/mygo/                 # MyGo 1.0 渲染适配（唯一依赖 MyGo 的 Go 包）
├── registry/                     # Widget / Module 注册表
├── compiler/                     # 可选子包：esbuild Go API 内存编译
├── mygotsx.go                    # 公开 API：Engine / Instance / 选项
├── packages/
│   ├── core/                     # @mygo-tsx/core：jsx-runtime、signal、组件、类型
│   └── cli/                      # @mygo-tsx/cli：build / dev
├── examples/
│   ├── counter/                  # MVP 示例（Go 宿主 + TSX）
│   └── custom-widget/            # 第二阶段示例
├── docs/
│   ├── 01-requirements.md
│   ├── 02-architecture.md
│   ├── 03-roadmap.md
│   └── AI_COMPONENT_SPEC.md      # 第二阶段：给模型的精简组件契约
├── scripts/                      # 构建、测试、发布脚本
└── README.md
```

说明：

- `go.mod` 模块路径在首次发布前确定；文档与示例使用概念导入路径 `mygotsx` 指代本仓库根包。
- TypeScript 包建议使用 pnpm workspace（或 npm workspaces）管理；`@mygo-tsx/core` 构建产物同时提供 ESM 与 `.d.ts`。
- `compiler/` 单独成包（甚至可独立子模块），保证不引入 esbuild 的宿主二进制体积不膨胀。

## 5. 关键架构决策（ADR 摘要）

| 编号 | 决策 | 理由 | 代价 / 风险 |
| --- | --- | --- | --- |
| D1 | 渲染后端选 MyGo 1.0，且仅在 `adapter/mygo` 依赖 | 纯 Go、无 CGO、原生 UI 与 GPU 自绘；提供 `ui.View`/builder 嵌入、面板窗口（`WindowOptions.Panel`）等基础能力（Launcher 是基于面板/快捷键/已安装应用的示例模式，不是 API） | MyGo beta API 可能变动，需要适配层薄封装与契约测试 |
| D2 | JS 引擎选 moejs（纯 Go 解释器） | 纯 Go、无 CGO、Runtime 轻量、支持内存上限与中断、适合多实例 | 仍处 alpha，封装细节；JIT 不启用 |
| D3 | 选 TSX 而非 JSON UI / JS 直接调绘图 API | 组件化、类型友好、AI 生成准确率高、可复用生态心智 | 需要实现 jsx-runtime 与响应式层 |
| D4 | MVP 响应式采用「函数 getter 属性」而非编译期转换 | 仅用 esbuild 即可实现，零 Babel 依赖 | 手写 `() => x.get()` 略啰嗦；后续可选 Babel 优化 |
| D5 | JS↔Go 使用整数 Handle 桥接而非直接暴露 Go 对象 | 避免跨运行时引用泄漏、统一回收、协议可版本化 | 需要维护 Handle 表与生命周期 |
| D6 | 每个 Session 独占一个 JS goroutine（事件循环），JS→UI 只入队不直写 | moejs Runtime 单 goroutine 模型；避免跨线程竞争与死锁 | 需要批次调度与有序关闭流程 |
| D7 | 动画 / 交互态 / 高频流全部下沉原生侧 | JS 逐帧回调会卡顿且放大桥接压力 | 需要原生能力覆盖；JS 侧只声明意图 |
| D8 | 运行时 TSX 编译放在可选子包 `compiler/` | 保持核心二进制精简；AI 宿主可按需引入 | 引入 esbuild 约 +5–8 MB 体积 |

## 6. 模块设计

### 6.1 protocol/

职责：定义与平台无关的协议常量与类型。

- `ProtocolVersion = 1`
- 指令类型 `Op`（见第 7 节）
- 错误码与结构化错误类型
- 元信息结构 `Meta{ProtocolVersion, MinEngineVersion, ModuleID}`

不包含任何逻辑，仅常量与数据结构，供 Go 与 TS 两端对照维护。

### 6.2 runtime/

职责：封装 moejs，提供「可限额、可中断、可销毁」的脚本执行环境。

关键设计：

- **模块编译缓存**：`moejs.Compile(name, source)` / `moejs.CompileTS(name, source)`（v0.1.1 存在类型剥离）产生不可变 `*moejs.Module`，可被任意多个 Runtime 并发 `Load`。`runtime.Compiler` 按源码内容哈希（或模块 ID + 版本）缓存 `*moejs.Module`，同一 `dist/ui.js` 被多实例加载时只编译一次。`moejs.Link(entry, Resolver)` 的 `Resolver` 签名为 `func(referrer moejs.Referrer, specifier string) (*moejs.Module, error)`，只能解析 **JS 模块**：核心 `@mygo-tsx/core` 与薄 `__mygo_bridge` 源码由宿主侧编译为虚拟模块注入，JS 中的 `import "@mygo-tsx/core"` 无需磁盘文件。Go 宿主函数不能通过 Resolver 直接导出：宿主先 `rt.SetGlobal("__mygo_host", map[string]any{"...": moejs.NativeFunc(...)})`，再由 `__mygo_bridge` 虚拟模块包装访问（全局对象对同一 Runtime 内所有代码可见，宿主函数必须自行做参数校验与权限检查）。动态 `import()` / `import.meta` 需另配 `moejs.Options.Importer`。
- **每 Session 一个事件循环**：使用 `github.com/MoeForge/moejs/eventloop` 在专属 goroutine 上运行 Runtime。真实 API：`eventloop.New(rt, opts) (*Loop, error)`、`Loop.Run(fn)`（调用方 goroutine）、`Loop.Start() error`、`Loop.Stop() error`、`Loop.StopNoWait()`、`Loop.Terminate()`、`Loop.Interrupt(v any)`、`Loop.RunOnLoop(fn func(*moejs.Runtime)) bool`。`Start` 运行期间 Runtime 只能经 `RunOnLoop`（或 `eventloop.Post` 任务）使用，`Runtime.Call` 只在 loop goroutine 上执行。宿主函数（`__mygo_bridge`）仅在 JS goroutine 上同步执行，只读写 Session 内存状态与 op 缓冲，不直接触碰 MyGo。`Stop`/`Terminate` 不能从 loop 自身调用（会等待自身）；`Terminate` 中断运行、丢弃排队任务并等待结束。
- **资源限制**：
  - `moejs.Options.MemoryLimit`（字节，`0` 为不限；Engine 默认可配 16–32 MB）：超限时调用返回 `*moejs.InterruptedError`，其 `Value` 为 `*moejs.MemoryLimitError`（`errors.Is(err, moejs.ErrMemoryLimit)`）；JS 的 `try/catch` 无法吞掉。事件循环默认在任务间 `RebaseAllocation`（预算覆盖整个 run 的保留量 + 分配量，`eventloop.Options.ResetMemoryPerTask` 可恢复每任务重置）。超限后需 `ClearInterrupt`/`ReleaseCallData`，状态不可信时丢弃 Runtime；默认进入 Error 态并建议宿主 Recreate。
  - 执行超时：直接使用 Runtime 的单次调用用 `Context` + `Runtime.RunContext(ctx, fn)`（`ctx` 到期自动 `Interrupt`）；事件循环运行中（`Start`）用 `Loop.Interrupt(cause)` 唤醒并中断，`Stop()`/`Run` 返回 `*moejs.InterruptedError`，之后必须 `ClearInterrupt`。`Runtime.Interrupt` 在 loop 睡眠时不会唤醒 loop。超时后是否保留实例由错误策略决定（默认 Error 态，建议 Recreate）。
  - 动态代码：`moejs.Options.DisableDynamicCode` 与 `MaxDynamicSource`（默认 1 MiB，负值表示不限）可用。
  - 事件队列与指令数上限：防止 UI 事件风暴打满内存。
- **权限模型**：moejs 默认只有 JS 标准库 + 宿主安装的全局；`webapi` / `node` 包不安装，没有默认文件系统/网络/进程访问。核心经 `SetGlobal` 注入 `__mygo_host` 并由 `__mygo_bridge` 虚拟模块封装；业务能力通过 `Engine.RegisterModule` 为每个 Session 生成独立全局能力对象 + 虚拟 JS 模块包装，由 Resolver 按 specifier 解析；Resolver 只返回 JS 模块，不暴露 Go 对象给 JS（`NativeFunc` 走全局对象，JS 拿到的仍是函数句柄）。
- **错误映射**：把 moejs 的 `*moejs.SyntaxError`、`*moejs.ResolveError`、`*moejs.Exception`、`*moejs.InterruptedError`（含 `*moejs.MemoryLimitError`）、`*moejs.InternalError` 映射为本项目结构化错误；`Runtime.StackTrace(exc *moejs.Exception)` 保留 JS 栈。

### 6.3 reconciler/

职责：把 JS 侧的声明式指令变成有序、可验证、可回收的 Session 变更。

核心对象：

```go
type Session struct {
    id        string
    closed    atomic.Bool
    // 以下仅在 JS goroutine 上访问（无锁）
    nextID    uint32
    pending   []protocol.Op
    callbacks map[uint32]callbackRef // 由 JS 侧注册的回调标识

    // 以下归 UI 线程所有
    nodes     map[NodeID]adapter.Node
    styles    map[StyleID]CompiledStyle
    disposer  []func()
}
```

- **Handle 空间**：NodeID / StyleID / CallbackID 均为 uint32，单调递增不复用；Session 关闭后全部失效。
- **op 缓冲与批次**：JS 桥接函数同步执行时做最小校验并把 `Op` 追加到 `pending`；JS 侧调用 `batchCommit` flush，或 runtime 在每次 `RunOnLoop` 任务/调用结束时强制 flush（moejs 会在同步调用返回前清空 promise jobs/微任务，但 Go 没有独立 JS 微任务回调钩子）。Go 侧收到批次后经 `UIDispatcher.Post` 交给 UI 线程一次性按序应用，再触发一次 MyGo 帧刷新；批次投递不阻塞 JS goroutine。顺序即语义：确保 `createNode → setProp → insertChild → addEvent` 按序生效。
- **树操作**：`insertChild(parent, child, anchor?)` 支持按锚点插入（`Show` / `For` 增删）；`removeChild` 递归卸载子树并释放关联原生资源（事件、Widget 流）。
- **事件**：`addEvent(node, event, cbID)` 在 adapter 上注册原生监听；触发时 UI 线程将 `(node, event, payload)` 经 `Loop.RunOnLoop` 入队到该 Session 的 JS 事件循环（只入队，不等待）。事件负载为轻量值（点击坐标、文本值等）。高频事件不应通过此通道（见 6.6 / 10）。JS 回调异常被 runtime 捕获，不阻塞后续事件。
- **错误隔离**：所有指令校验失败只产生结构化错误并让实例进入错误态，不发生 panic；关闭后的迟到 op 静默丢弃（记录计数）。

### 6.4 adapter/mygo/

职责：唯一依赖 MyGo 的部分，把抽象节点映射为 MyGo 1.0 原生组件与 `ui.Signal`。

- **节点工厂**：按 `type` 创建 MyGo 节点包装器；未知类型在 DevMode 报错，Release 模式显示占位错误卡。MyGo 元素必须在 view 构建上下文（`ui.Current()` 有效的当前父元素）中创建，禁止在异步回调或普通 goroutine 中直接构造。
- **样式编译**：样式包为 `github.com/egoist/mygo/style`（惯例导入为 `s`）。`s.Of(attrs ...s.Attr) s.Attr` 返回 bundle，常量部分解码一次、可缓存共享；动态部分（函数/信号/memo、`s.When`、`s.Dynamic`）逐元素绑定。`s.Palette` 是 `var Palette Colors`，真实字段为 `Background, Surface, SurfaceHover, SurfacePressed, Border, Text, TextMuted, Accent, AccentHover, AccentPressed, AccentText, Danger, Warning, Success, Selection, Focus, Scrollbar, BorderStrong, Inverse, InverseText, MenuHighlight, MenuHighlightText`（没有 `bg/fg/muted` 字段）。交互态 `s.Hover / s.Pressed / s.Focused / s.FocusVisible / s.Disabled / s.Checked / s.Enter / s.Exit` 均为 `func(...Attr) Attr` 且内部只接受常量属性；hover/pressed 状态由引擎解析，不触发 Go 回调。动态样式 ID 按内容哈希去重；整组切换优先用共享 bundle + `s.Dynamic`/`s.When`。
- **属性写入**：节点包装器在构造期把 `ui.Signal`（或 `func() T`）绑定到该控件支持的属性（文本 `ui.Text[V StringValue]`、`Style` 的数值/长度/颜色泛型、`Element.Disabled/Hidden/Checked/Label/Value/Placeholder`、`TextInput(*Signal[string])` 等）。**不存在通用任意属性写入器**；批次只在 UI 调度线程对这些信号执行 `Set/Update`，由 MyGo 响应式绑定刷新对应属性。对于构造期无法动态绑定的属性，adapter 需按控件类型选择合适方法或进入 DevMode 错误/Release 占位。
- **事件与 IME**：桥接原生控件事件。MyGo 控件为 `ui.TextInput(*Signal[string])` / `ui.TextArea`（不是 `Input`），文本值由原生控件托管：打字与中文 IME 组合不经过 JS 往返；用户改动通过 `Element.OnChange(func())` 触发（`Signal` 被代码设置时不触发），adapter 将其作为轻量事件异步投递 JS；仅当 JS 显式执行受控重置指令时才写入绑定的值信号。
- **错误降级**：MyGo 提供 `ui.Errored(fallback func(err error, reset func()), content func())`，没有名为 `ErrorBoundary` 的控件；adapter 在实例区域用 `ui.Errored` 或自定义 builder 渲染原生错误卡片（错误摘要 + 重新加载按钮），不依赖 JS 仍可工作。
- **调度**：抽象 `UIDispatcher` 只保留异步 `Post(func())`：真实窗口包装 `ui.Context.Post`（安全从任意 goroutine 调用）或 `mygo.Window.Update`；无头测试用 `ui.NewTester` 捕获 `ui.Current()`，由 `Tester.Frame()` drain `testHost.post` 队列。不要假设 `Post` 同步执行，也不要在主线程回调内阻塞等待 `Post` 回调（会死锁）。

### 6.5 registry/

- `WidgetFactory`：注册自定义原生控件。MyGo 自定义控件的真实形态是普通 Go 函数/组件，在当前 view 构建上下文（`ui.Current()` 有效，充当当前父元素）中创建并返回 `ui.Element`（例如 `terminal.View(term) ui.Element`），不是实现某个 `ui.View` 接口；因此 `WidgetFactory` 应产出 builder（`func() ui.Element` 或 `func()`），且只能在 MyGo view 构建期被调用。控件可声明接受的 `streamId` 属性，用于数据面直通（例如终端 PTY 输出由 Go 侧直接推给控件，不经过 moejs）。
- `RegisterModule(specifier, ModuleFactory)`：为每个 Session 生成宿主能力全局对象（`map[string]any`，值为 `moejs.NativeFunc` 等）并 `rt.SetGlobal("__mygo_host", ...)`（或 per-Session 命名的对象）；同时按 `specifier` 提供可被 `moejs.Link` Resolver 解析的虚拟 JS 模块源码，该模块从全局对象导出受控函数。保证每个实例拿到绑定到自身 Session 的函数与生命周期清理；注意同一 Runtime 内其它 JS 也能看到全局对象，权限边界由宿主函数自行校验（或按 Session 随机化/封装访问名）。
- 注册表归属 `Engine`，不同 Engine 相互隔离；`Instance` 只引用所属 Engine 的注册表。

### 6.6 @mygo-tsx/core（TypeScript）

- **jsx-runtime**：实现 `jsx(type, props, key)` 与 `jsxs`、`Fragment`。约定：
  - `type` 为字符串 → 原生节点指令；为函数 → 组件函数只执行一次，返回节点描述。
  - 属性值为函数且非 `on*` 回调 → 识别为响应式 getter，创建 effect 订阅；依赖变化时只发对应 `setProp`。
  - `on*` 回调 → 包装为稳定 callback 引用并在挂载节点时 `addEvent`；卸载时 `removeEvent`。
  - 静态样式属性（`w`、`h`、`gap`、`bg` 等）在构建/挂载时经样式注册表去重并转为 `styleId`。
- **响应式原语**：`signal`（get/set/update）、`memo`、`effect`、`batch`（合并为一次 flush）、`onCleanup`。依赖追踪采用运行时收集；嵌套 effect 由所属 owner 自动清理。
- **控制流**：
  - `Show when={...}`：条件为 getter；切换时使用锚点挂载 / 移除子树。
  - `For each={...}`：按 key 复用节点，最小化 insert/remove。
  - `Dynamic component={...}`：组件类型变化时替换子树。
- **组件库**：按第 12 节清单实现，统一导出 `.d.ts` 类型与 `.d.ts` 中的样式 / Token 取值约束。
- **协议元信息**：CLI 产物在源码头部注入可静态扫描的元信息（例如 `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */` 或 sidecar/`ModuleSource.Meta`）；模块仍可导出 `__mygo_tsx_meta__ = {...}` 作诊断，但**不作为执行前校验依据**（moejs 的 `Module.Exports()` 只能提前拿到导出名，读取导出值要在模块顶层执行之后）。
- **主题 Token**：JS 侧内置语义名（`bg`、`surface`、`surfaceHover`、`fg`、`muted`、`border`、`accent`、`accentHover`、`accentPressed`、`accentText`、`danger`、`warning`、`success` 等），由 adapter 映射到 `style.Palette` 的真实字段（`Background`、`Surface`、`SurfaceHover`、`SurfacePressed`、`Border`、`Text`、`TextMuted`、`Accent`、`AccentHover`、`AccentPressed`、`AccentText`、`Danger`、`Warning`、`Success`、`Selection`、`Focus`、`Scrollbar`、`BorderStrong`、`Inverse`、`InverseText`、`MenuHighlight`、`MenuHighlightText`）；`ThemeProvider`（第二阶段）映射到 `ui.Themed[V ThemeValue]` / `ui.NewThemeKey[T]()` 局部主题覆盖。

### 6.7 @mygo-tsx/cli

- `build [entry]`：esbuild（Phase 0 锁定草案 `0.28.2`）打包 TSX（`jsx: automatic`，`jsxImportSource: "@mygo-tsx/core"`），输出单文件 ESM 到 `dist/ui.js`，注入可静态扫描的协议元信息（magic comment 或 sidecar，供执行前版本校验）并可保留 `__mygo_tsx_meta__` 导出。
- `dev [entry]`：文件监听 + 增量构建 + 通过宿主约定的回调/通道通知重载。
- 可选：样式预提取（第二阶段以后）。

### 6.8 compiler/（可选 Go 子包）

- `TransformTSX(src, filename) ([]byte, []Diagnostic, error)`：封装 `esbuild/pkg/api.Transform`（esbuild `0.28.2`），纯 Go、内存中完成，通常 < 1 ms（Phase 0 未实测）。
- 把 `@mygo-tsx/core` 以内置虚拟 JS 模块形式提供给 runtime，避免磁盘 `node_modules`；`moejs.CompileTS` 只做 TypeScript 类型剥离，不处理 JSX，因此 TSX 仍需 esbuild（或由 CLI 预编译）。
- 宿主 API 形式：`compiler.LoadTSX(ctx, engine, src, opts)` 或 `engine.Load(ctx, FromTSX(src))`，具体由编译器子包提供适配器，保持核心不依赖 esbuild。
- 编译错误以结构化 `CompileError`（含行号/列号/文本）返回，便于 AI 自动重试修复；协议元信息校验须在 `Compile/Link/Load` 前根据静态元信息完成。

## 7. JS ↔ Go 桥接协议 v1

### 7.1 版本校验

编译产物在源码头部携带可静态扫描的元信息（例如 `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */`，或由 `ModuleSource`/sidecar 附带）：

```text
/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */
export const __mygo_tsx_meta__ = { protocolVersion: 1, minEngineVersion: "0.1.0" }; // 仅诊断
```

引擎在执行前校验：`protocolVersion` 主版本必须等于引擎支持版本；`minEngineVersion` 不得高于当前引擎版本。不满足即返回 `ProtocolError`，不执行模块代码。不能依赖从 JS 导出对象读取元信息来做执行前校验：moejs `Module.Exports()` 在 `Load` 前只返回导出名列表，读取导出值必须在顶层代码执行之后（Phase 0 `TestMetaNeedsEvaluation` 验证）。因此 CLI 必须把协议元信息放入可在 `Compile/Link/Load` 前扫描的 header/sidecar；导出对象 `__mygo_tsx_meta__` 仅用于运行时诊断。

### 7.2 内置模块 `__mygo_bridge`

`__mygo_bridge` 是宿主编译并缓存的一个虚拟 **JS** 模块，由 `moejs.Link` 的 Resolver 按 specifier `"__mygo_bridge"` 返回；其源码只做薄封装，调用宿主经 `Runtime.SetGlobal("__mygo_host", map[string]any{...})` 安装的 `moejs.NativeFunc` 集合（例如 `const host = globalThis.__mygo_host; export function createNode(...args) { return host.createNode(...args); }`）。Resolver 不能直接返回 Go 函数或 Go 实现的模块；宿主函数均经全局对象注入并按 Session 绑定。

所有实体用 uint32 Handle 标识；JS 只调用以下函数：

| 函数 | 签名（概念） | 职责 |
| --- | --- | --- |
| `registerStyles` | `(styles: Record<number, StyleSpec>) => void` | 注册静态样式表（模块初始化时批量调用） |
| `createNode` | `(type: string, props?: Record<string, any>) => NodeID` | 创建基础节点或已注册 Widget，返回整数句柄 |
| `createText` | `(initial: string) => NodeID` | 创建文本节点 |
| `setProp` | `(id: NodeID, key: string, value: any) => void` | 更新单个属性 / 样式 ID / 文本 / streamId |
| `insertChild` | `(parent: NodeID, child: NodeID, anchor?: NodeID) => void` | 挂载子节点到锚点前 |
| `removeChild` | `(parent: NodeID, child: NodeID) => void` | 卸载子树并递归清理 |
| `addEvent` | `(id: NodeID, event: string, cbId: CallbackID) => void` | 绑定事件（JS 侧维护 cbId → fn） |
| `removeEvent` | `(id: NodeID, event: string, cbId: CallbackID) => void` | 解绑事件 |
| `batchCommit` | `(ops: Op[]) => void` | 将本轮缓冲的操作一次性提交到 UI 线程 |

JS 侧运行时在 `jsx-runtime` 内维护 `id → 属性` 的轻量镜像，避免对同一属性重复提交；`batchCommit` 在 `batch` 结束时由 JS 侧合并调用，或由 runtime 在每次 `RunOnLoop` 任务/`Call` 返回时强制 flush（moejs 在同步调用返回前自动清空 promise jobs/微任务，但 Go 无独立 JS 微任务钩子；以“每次任务结束恰好一次”或“操作去重后按序提交”为语义，不依赖宿主拦截微任务）。`__mygo_bridge` 虚拟模块通过 `globalThis.__mygo_host` 调用 Go 函数，因此宿主应在创建 Session 时安装该对象并确保不同 Session 的全局对象隔离。

### 7.3 指令格式

`Op` 为紧凑数组或对象；MVP 采用对象便于调试，后续可切换紧凑编码而不改语义：

```ts
type Op =
  | { op: "createNode"; id: number; type: string; props?: Record<string, unknown> }
  | { op: "createText"; id: number; text: string }
  | { op: "setProp"; id: number; key: string; value: unknown }
  | { op: "insertChild"; parent: number; child: number; anchor?: number }
  | { op: "removeChild"; parent: number; child: number }
  | { op: "addEvent"; id: number; event: string; cbId: number }
  | { op: "removeEvent"; id: number; event: string; cbId: number };
```

约束：

- 单个 `Op` 与单批次的体积/数量设上限（默认例如 10,000 条 / 批次，超过拆分）。
- `value` 仅支持 JSON 基础类型、数组、普通对象、`streamId` 整数句柄；禁止传递函数（回调一律走 `addEvent`）。
- 非法 Handle、未知指令、超出上限：记录结构化错误；DevMode 下立即中断当前任务并进入错误态。

### 7.4 事件负载

UI → JS 的事件对象为只读普通对象：`{ type, target, value?, x?, y?, key?, modifiers? }`，由 adapter 归一化；JS 侧回调异常被捕获，不影响后续事件。

## 8. 并发与线程模型

### 8.1 线程 / goroutine 角色

| 角色 | 数量 | 拥有 / 可访问 |
| --- | --- | --- |
| MyGo UI 线程（或宿主 UI 调度器） | 1 | MyGo 节点树、`ui.Signal`、adapter 全部状态、Session 的渲染侧 Handle 表。MyGo 包初始化时 `runtime.LockOSThread()` 锁主 goroutine，`App.Run` 必须从主 goroutine 调用；所有 `ui` 操作在主线程。Tester 中“UI 线程”是运行测试的 goroutine，`Tester.Frame()` drain `Context.Post`。 |
| Session JS goroutine（moejs eventloop） | 每 Instance 1 | moejs Runtime、JS 状态、reconciler 的 JS 侧缓冲与回调表。`Runtime` 必须同一时刻只被一个 goroutine 使用（`Start` 后只能经 `Loop.RunOnLoop` 任务使用 `rt.Call`）；仅 `Interrupt`/`ClearInterrupt` 等文档允许的并发方法可从其他 goroutine 调用。 |
| 宿主业务 goroutine | 若干 | 通过 `RegisterModule` 提供的线程安全接口与 Session 交互；数据面流直接对接 Widget。 |
| 宿主调用 goroutine | 若干 | 调用 `Engine.Load` / `Instance.Close` / `Reload` 等公开 API；不得在 JS 回调所在 goroutine 调用会等待 loop 自身的方法（`Loop.Stop`/`Terminate`/`Close`）。 |

### 8.2 关键规则

1. **单向数据流**：JS 永不直接读写 MyGo 对象，只向 Session 追加 op；adapter 只在 UI 线程执行批次。批次通过 `UIDispatcher.Post(func())` 入队：真实窗口实现为 `ui.Context.Post` 或 `mygo.Window.Update`，测试实现为 `ui.NewTester` 捕获的 `Context.Post` + `Tester.Frame()`。
2. **UI → JS 只投递**：原生事件经 `Loop.RunOnLoop(func(*moejs.Runtime){ rt.Call(...) })`（或 `eventloop.Post` 任务队列）投递到 JS goroutine；UI 线程不等待 JS 执行结果。
3. **JS → UI 不同步**：桥接函数（包括 `batchCommit`）只把批次交给 `UIDispatcher.Post` 后返回，不阻塞等待 UI 线程完成。这样避免 JS goroutine 与 UI 线程互相等待造成死锁；UI 线程在下一帧/空闲时应用批次。
4. **重入规则**：JS 回调中可同步调用宿主模块函数；宿主模块若需回到 UI，必须通过 UI 调度器异步投递。禁止在 JS goroutine / JS 回调中调用 `Instance.Close()`（会触发 `Stop`/`Terminate` 等待当前 loop 自身导致死锁；返回结构化错误或拒绝）。
5. **关闭顺序**：`Close()` 可由任意非 JS goroutine 调用，采用“逻辑失效 + 异步 UI 清理”：
   - 原子/互斥标记 `closed = true`，立即失效 Session Handle 表（此后新事件丢弃、新 op 丢弃）。
   - 停止并终止事件循环（`Loop.Terminate()`，带超时策略；`Terminate` 会中断正在运行的 JS、丢弃排队任务并等待 loop 结束，`Stop`/`Terminate` 不可在 loop 上调用）；必要时 `ClearInterrupt`。
   - 向 UI 线程 `UIDispatcher.Post` 清理任务（不在 `Context.Post` 后同步等待；MyGo 没有公开同步主线程调度 API）。若宿主需要“清理完成”信号，由 adapter 提供 `Done()`/`Wait(ctx)`，且不得在 UI 线程回调内阻塞等待。
   - UI 线程上逆序执行 disposer（解绑事件、关闭 Widget 流、停止定时器），清空节点与样式表；Session 逻辑 Handle 表在 `Close()` 返回时已归零，UI 侧资源在后续帧清理完成。
   - 释放 moejs Runtime 与 Go 引用；超时或异常时可放弃旧 Runtime。
6. **Load / Reload 串行化**：同一 Instance 同一时刻只允许一个 Load/Reload/Close 进行；使用实例级互斥保护；`Content()`/`Render()` 必须在 MyGo view 构建上下文（主线程、`ui.Current()` 有效）调用。

### 8.3 一次更新的时序

```
signal.set()
  └─ effect 运行（JS goroutine）
       └─ __mygo_bridge.setProp(...)  → pending 追加
  └─ JS 侧 flush 或 RunOnLoop 任务结束 flush → batchCommit(ops)
       └─ reconciler 校验 → UIDispatcher.Post（Context.Post / Window.Update）
UI 线程（下一帧/Frame）：
  └─ 按序应用 ops → 写 MyGo ui.Signal（文本/属性绑定）→ MyGo 本帧重排/重绘
```

## 9. 内存与生命周期模型

### 9.1 Handle 与所有权

- Handle 由 Session 分配，只在该 Session 有效；跨 Session 使用返回 `InvalidHandle`。
- JS 不持有 Go 对象，Go 不持有 JS 闭包：回调由整数 `cbId` 映射，表在 JS 侧；Session 销毁时整表丢弃。
- 原生资源（事件监听、Widget、计时器、流）统一登记 disposer，随节点卸载或 Session 关闭清理。

### 9.2 Instance 状态机

```
Created ──Load OK──▶ Active ──Reload──▶ Loading ──▶ Active
                       │                  │
                       ├── 运行期错误 ──▶ Error ──Reload──▶ Active
                       │                  │
                       └──── Close ◀──────┴── Load 失败 ──▶ Failed ──▶ Closed
                                                          任何状态 ──Close──▶ Closed
```

- `Error` 状态下实例保留挂载区域并显示原生错误卡；宿主可 `Reload` 或 `Close`。
- `Closed` 后调用任何方法返回 `ErrClosed`。

### 9.3 内存上限与回收

| 层级 | 机制 |
| --- | --- |
| 单次任务内存 | moejs `MemoryLimit` + 事件循环 `RebaseAllocation`（默认覆盖整个 run 的保留量 + 分配量，限制长期驻留；`ResetMemoryPerTask` 可切回每任务重置） |
| 实例级 | `MaxMemoryBytes` 映射到 `moejs.Options.MemoryLimit`（`0` 为不限，`EngineOptions` 设 16–32 MB 默认），并配合超时中断；超限错误为 `*moejs.InterruptedError` 内含 `*moejs.MemoryLimitError`，JS 不可 catch；超限后实例进入 Error 态，需 `ClearInterrupt`/`ReleaseCallData`，建议丢弃旧 Runtime 重建 |
| 长对话 / 多卡片 | 宿主对不可见卡片调用 `Close()` 或序列化外部状态后销毁，滚回时重建 |
| Go 侧 | 删除节点、清空 map、置空 Runtime 引用；析构后通过 `runtime.GC()` 测试确认可回收 |

## 10. 渲染、样式、动画与图形边界

### 10.1 样式

- 所有尺寸 / 间距 / 圆角 / 字号使用逻辑像素数字（如 `p={12}`、`radius={8}`）或枚举（`"full"`、`"auto"`），不混用 CSS 字符串单位。
- 语义 Token 对齐 MyGo `style.Palette`（包 `github.com/egoist/mygo/style`，惯例导入 `s`；`s.Palette` 是 `var Palette Colors`，真实字段见 `docs/notes/mygo-api-check.md`）。JS 语义名 `bg/surface/surfaceHover/fg/muted/border/accent/...` 由 adapter 映射到 `Background/Surface/SurfaceHover/Text/TextMuted/Border/Accent/...`；`Palette` 值跟随窗口 `ui.Theme`，局部主题用 `ui.Themed` / `ui.NewThemeKey`。
- 交互态直接映射 `s.Hover / s.Pressed / s.Focused / s.FocusVisible / s.Disabled`（`s.Enter` / `s.Exit` 用于进出场）：签名均为 `func(attrs ...s.Attr) s.Attr`，其内部属性必须为常量（不能嵌套动态值/状态）；hover 等状态由引擎解析，切换不触发 JS 回调。
- 样式由 adapter 缓存编译结果：`s.Of(attrs...)` 返回 `s.Attr`，常量 bundle 解码一次可共享；动态属性用 `s.When` / `s.Dynamic` 或属性函数/信号逐元素绑定；动态样式按内容哈希去重，避免每次更新重建 bundle。

### 10.2 动画

- 禁止向 moejs 暴露逐帧 `requestAnimationFrame` 驱动节点坐标。
- 声明式动画映射到 MyGo 原生能力：
  - `enter` / `exit` → `s.Enter` / `s.Exit` 配合 `ui.Transition` + `ui.Animate(&ui.Transition{...})`（Style attr）；
  - 数值动画 → `ui.Spring(target func() float32, options ...ui.SpringOptions) *ui.Animated`、`ui.AnimateTo(target func() float32, a ui.Animation) *ui.Animated`、`ui.NewAnimated` / `ui.Keyframes` / `ui.Loop`；`ui.Animation{Duration, Ease, Spring, Delay, NonMotion, Oklab}`，预设 `ui.Smooth` / `ui.Snappy` / `ui.Bouncy`；
  - `matchId` → `ui.Transition.Match any`（字段，共享元素身份；建议用自定义类型，配 `Fly` / `ScaleContent` / `Position` / `Size` 等）做共享元素过渡。
- 以上 `ui.Animated`/`ui.Spring`/`ui.AnimateTo` 必须在 MyGo 窗口 Context 内创建，在 main thread 运行；JS 只负责声明目标状态（signal），由 GPU/引擎完成插值。

### 10.3 图形逃生舱（第三阶段）

- `Svg`：映射到 `ui.ParseSVG(data) (*ui.SVG, error)` + `ui.Image` / `ui.Icon`（或 `ui.SVG` 原生栅格化并缓存纹理）。
- `Canvas`：映射到 `ui.NewCanvas(w, h int) *ui.Canvas` + `Canvas.Draw(p *ui.Painter, fn func(cp *ui.Painter))` / `Canvas.Bitmap()`，在 `Element.Draw` 中绘制并显示；用于接收紧凑绘图指令数组、离屏缓存，防止动态路径打爆 mask atlas。路径用 `ui.Path` / `ui.ParsePath`。
- `ShaderBox`：MyGo **没有** `ui.ShaderBox` 控件；实际能力是 `github.com/egoist/mygo/ui/shader` 的 Kage 风格 shader（`shader.Compile` / `shader.MustCompile`，`(*shader.Shader).Draw(p *ui.Painter, r ui.Rect, o shader.Options)`）。产品层 `ShaderBox` 应作为 adapter 包装：默认仅开放白名单预设与安全 Uniforms/Images，自定义 Kage Shader 仅对显式授权的受信任模式开放，避免死循环触发显卡 TDR。

## 11. 安全模型与容错

### 11.1 威胁模型

不可信输入包括：第三方插件编译产物、AI 生成的 TSX 源码、被篡改的 `dist/ui.js`。假设宿主 Go 代码可信。

| 威胁 | 缓解 |
| --- | --- |
| 死循环 / 重计算 | 单次执行超时 + 中断；超时后实例进入 Error 态 |
| 内存炸弹 | `MemoryLimit` + 事件循环 rebase；超限中断且脚本无法 catch |
| 越权访问文件 / 网络 / 进程 | 默认无此类全局；仅通过 `RegisterModule` 显式授权，宿主函数自行做参数校验与路径限制 |
| 动态代码逃逸限制 | 可配置禁用 `eval` / `new Function` 或限制源码长度 |
| 事件风暴 / 指令洪水 | 批次与队列上限；超出则限流或进入 Error 态 |
| 跨实例污染 | 每实例独立 Runtime、Handle 表、回调表；模块 `Module` 不可变仅共享代码 |
| 错误导致宿主崩溃 | reconciler 捕获所有 JS 异常与内部 panic；桥接函数不 panic |

### 11.2 错误分类

| 类型 | 来源 | 宿主可见信息 |
| --- | --- | --- |
| `CompileError` | CLI / compiler 转译或模块加载语法错误 | 文件名、行列、消息、源码片段 |
| `ProtocolError` | 版本不匹配、元信息缺失、非法指令 | 期望 / 实际版本、指令位置 |
| `RuntimeError` | JS 异常 | 错误名、消息、JS 栈、Session/组件上下文 |
| `TimeoutError` | 执行超时 | 阶段（加载 / 回调）、耗时 |
| `MemoryLimitError` | 内存超限 | 限额、已用、JS 栈 |
| `BridgeError` | 非法 Handle、参数不合法 | 指令、Handle、原因 |
| `RenderError` | adapter / 原生控件失败 | 节点类型、属性、底层错误 |

### 11.3 错误边界

- 加载失败或运行期异常时，adapter 在实例区域切换到原生错误卡片（错误摘要 + 重新加载按钮；可用 MyGo `ui.Errored(fallback func(err error, reset func()), content func())` 或自定义 builder 实现）；已挂载的其他实例不受影响。
- DevMode 开启时：未知组件 / 属性 / Token Fail-Fast，错误包含组件路径，便于开发者与 AI 定位。
- Release 模式：尽量降级（占位、跳过非法属性并记录错误），不显示敏感细节。

## 12. 组件体系与 MyGo 映射

| 分组 | 组件 | 对应 MyGo 能力（Phase 0 已核对真实名称） | 阶段 |
| --- | --- | --- | --- |
| 布局容器 | `Box`、`Column`、`Row`、`ScrollView` | `ui.Box`、`ui.Column`、`ui.Row`、`ui.ScrollView`（均 `func() ui.Element`） | MVP |
| 布局容器 | `Grid`、`Split`、`Tabs`、`Sidebar` | `ui.Box` + style Grid Tracks（`s.Columns`/`s.Rows` 等，另有虚拟 `ui.GridView`）；`ui.Split(size *Signal[float32], first, second func())`、`ui.Tabs(selected *Signal[int], labels ...string)`、`ui.Sidebar(selected *Signal[string], fn func())` | Phase 2 |
| 动态控制 | `Show`、`For`、`Dynamic` | `ui.Show[V BoolValue](cond V, then func(), otherwise ...func())`、`ui.For[T any, K comparable, V ListValue[T]](items V, key func(T) K, row func(item T))`、`ui.Dynamic(fn func())` / `ui.DynamicOn[K comparable](key func() K, fn func(K))` | MVP |
| 基础与表单 | `Text`、`Button`、`Input` | `ui.Text[V StringValue]`、`ui.Textf`、`ui.Button[V StringValue]`/`ui.PrimaryButton`、`ui.TextInput(value *Signal[string])`/`ui.TextArea`（**没有 `ui.Input` 类型**） | MVP |
| 基础与表单 | `Icon`、`Image`、`Badge`、`Divider`、`Progress`、`Select`、`Toggle` | `ui.Icon[V SVGValue]`、`ui.Image[V ImageValue]`（`ImageSource` 为 `*ui.Bitmap`/`*ui.SVG`/native texture，非路径字符串；文件路径/Base64 大图限制需 adapter 策略实现）、`ui.Badge[V StringValue]`、`ui.Divider()`、`ui.ProgressBar[V FloatValue]`（**不是 `ui.Progress`**）、`ui.Select[V ListValue[string]]`/`ui.Combobox`、`ui.Toggle(on *Signal[bool], label)`/`ui.Switch`/`ui.Checkbox` | Phase 2（基础项可提前） |
| 虚拟化大视图 | `List`、`Table`、`Tree` | `ui.List[T any, K comparable, V ListValue[T]](items V, key func(T) K, row func(item T, r ListRow))`、`ui.Table[...]`、`ui.Tree[...]`、`ui.GridView`、`ui.OutlineTable` | Phase 2 |
| 无样式原语 | `ButtonBase`、`TabsBase`、`ComboboxBase`、`PopoverBase`、`DialogBase` | `ui.ButtonBase()`、`ui.TabsBase(selected *Signal[int])`、`ui.ComboboxBase(text *Signal[string])`、`ui.PopoverBase(...)`、`ui.DialogBase(open *Signal[bool], fn func(backdrop, panel Element))`；另有 `ui.SelectBase` / `MenuBase` / `ContextMenuBase` / `CheckboxBase` / `SwitchBase` 等 | Phase 2 |
| 叠加与反馈 | `Popover`、`Dialog`、`Menu`、`Toast`、`Shortcut` | `ui.Popover`、`ui.Dialog`、`ui.MenuButton` / `ui.PopoverMenuButton` / `Element.ContextMenu(build)`（没有单独 `ui.Menu` 组件构造器；`ui.Menu` 是菜单数据/原生菜单类型）、`Context.Toast` / `ui.ToastViewport`、`ui.Shortcut(mods, key, fn)` / `Element.OnShortcut` / `Element.OverlayShortcut` | Phase 2 |
| 视觉逃生舱 | `Svg`、`Canvas`、`ShaderBox` | `ui.ParseSVG` + `ui.SVG` + `ui.Image`/`Icon`（无 `ui.Svg` 控件）；`ui.NewCanvas(w,h)` + `Canvas.Draw`/`Bitmap` + `ui.Path`/`ParsePath`；`ui/shader` 包 `Compile`/`MustCompile`/`Shader.Draw`（无内置 `ui.ShaderBox` 控件，作为 adapter 包装） | Phase 3 |

> 本表已按 Phase 0 对 `v1.0.0-beta.17` 的源码核对；`docs/notes/mygo-api-check.md` 记录了真实签名、文件位置与边界。MyGo 自定义控件没有 `ui.View` 接口，统一为在当前 view 构建上下文创建 `ui.Element` 的函数/组件；`Image` 路径/Base64 限制属于 adapter 策略，不是 MyGo API 强制。

## 13. 扩展与集成

### 13.1 Go 公开 API（草案）

```go
package mygotsx

type EngineOptions struct {
    MaxMemoryBytes  int64         // 单实例 JS 内存上限（默认 32MB）
    ExecTimeout     time.Duration // 单次同步任务 / 回调超时（默认 2s）
    DevMode         bool          // 未知属性 / 组件 Fail-Fast + 详细堆栈
    DisableEval     bool          // 禁用 eval / new Function
    MaxDynamicSource int          // 动态代码源码长度上限
}

type Engine struct{ /* ... */ }

func NewEngine(opts EngineOptions) *Engine

// 注册自定义原生控件
func (e *Engine) RegisterWidget(name string, factory WidgetFactory) error

// 注册宿主业务 JS 模块（按 Session 绑定）
func (e *Engine) RegisterModule(specifier string, factory ModuleFactory) error

// 加载已编译的 ESM 模块
func (e *Engine) Load(ctx context.Context, src ModuleSource, opts MountOptions) (*Instance, error)

type Instance struct{ /* ... */ }

// MyGo 整窗嵌入：返回 *ui.Content，直接赋给 mygo.WindowOptions.Content。
// 实现上包装 ui.View(func(){ ins.Render() })。
func (ins *Instance) Content() *ui.Content
// MyGo 容器嵌入：必须在 MyGo view 构建上下文（主线程、ui.Current() 有效）调用，
// 在当前父元素下创建并返回根元素；宿主可在 Children(func(){ ins.Render() }) 中调用，
// 或自行封装为 ui.View(func(){ ins.Render() })。
func (ins *Instance) Render() ui.Element
func (ins *Instance) Reload(ctx context.Context, src ModuleSource) error
func (ins *Instance) Close() error
func (ins *Instance) Err() error                    // 最近一次结构化错误
```

补充说明：

- `ModuleSource` 支持 `FromBytes`、`FromFile`，以及由 `compiler` 子包提供的 `FromTSX`。**执行前**协议元信息来自 `ModuleSource`/静态 header/sidecar；不能依赖 JS 导出值（`moejs.Module.Exports()` 仅列名字，见 §7.1）。
- `MountOptions` 可指定初始 props、主题覆盖、调试标识。
- `Content()`/`Render()` 在主线程/view 构建期调用；`Close()` 采用逻辑 Handle 立即失效 + JS loop 终止 + UI cleanup 异步投递（见 §8.2），不保证在返回前节点已从 MyGo 窗口移除；如需要等待可提供 `Done()`/`Wait(ctx)` 扩展，禁止在 UI 线程回调内阻塞等待 `Context.Post`。
- `WidgetFactory` 的真实形态是返回 builder（`func() ui.Element` 或 `func()`），在 view 构建期调用；不存在 `ui.View` 接口返回值。
- 可选编译器 API（`compiler/` 子包，esbuild `0.28.2`）：

```go
func TransformTSX(filename, source string) ([]byte, []Diagnostic, error)
func LoadTSX(ctx context.Context, e *mygotsx.Engine, filename, source string, opts mygotsx.MountOptions) (*mygotsx.Instance, error)
```

### 13.2 宿主模块注入

```go
e.RegisterModule("launcher:host", func(sess mygotsx.HostSession) map[string]any {
    return map[string]any{
        "openPath": func(p string) error { return sess.Host().OpenPath(p) },
        "sendMessage": func(text string) { /* ... */ },
    }
})
```

实现说明：moejs 没有“Go 导出模块”API；`RegisterModule` 在 Session 初始化时把上述 map 转成 `moejs.NativeFunc` 并通过 `Runtime.SetGlobal("__mygo_host", ...)`（按 Session 隔离的全局对象）安装，同时让 Resolver 为 specifier 返回虚拟 JS 模块源码从该对象导出这些函数（见 §6.2/§6.5/§7.2）。

TSX 侧：`import { openPath } from "launcher:host"`。示意中的 Go 函数由适配层包装为 `moejs.NativeFunc`（moejs 的 `FromGo` 只接受 `NativeFunc` 或精确签名的宿主函数，不能直接接受任意 Go 函数）；所有导出由宿主负责线程安全、参数校验与权限限制；mygo-tsx 只负责模块解析、全局对象绑定与生命周期隔离。

### 13.3 自定义控件与数据面直通

```go
e.RegisterWidget("terminal", func(ctx mygotsx.WidgetContext) (func() ui.Element, error) {
    term, err := terminal.New(terminal.Options{})
    if err != nil {
        return nil, err
    }
    ctx.OnDispose(func() { _ = term.Close() })
    return func() ui.Element { return terminal.View(term) }, nil
})
```

说明：MyGo 自定义控件实际是普通 Go 函数，在 view 构建上下文（`ui.Current()` 有效）中创建元素；`terminal.View(term)` 返回 `ui.Element`（不是 `term.View` 字段），`terminal.New(terminal.Options{})` 返回 `(*Terminal, error)`；清理用 `ui.OnCleanup`/`ctx.OnDispose`。`plugins/terminal` 运行期加载 Ghostty libghostty-vt（无 CGO）。

TSX 侧重型控件只传 `streamId` / `sourceId` 等整数句柄，终端输出、表格分页流等由 Go 侧直接喂给控件，不经过 JS。

### 13.4 AI 聊天软件集成链路

```
模型输出 TSX（闭合代码块）
  └─ compiler.TransformTSX（内存 esbuild，虚拟 @mygo-tsx/core）
  └─ Engine.Load（沙箱、限额）
  └─ ins.Content()（整窗）或 ins.Render()（在宿主容器 view 内）嵌入气泡 / 抽屉
  失败 → 结构化 CompileError / RuntimeError / BridgeError
       → 宿主可静默回传模型重试 1–2 次
  交互 → RegisterModule("chat:host", sendMessage / submitForm / ...)
```

长对话中，宿主对远离视口的卡片保存快照后 `Close()`，滚回时重建 Runtime。

## 14. 测试策略与质量门禁

| 层级 | 内容 | 工具 |
| --- | --- | --- |
| 单元测试 | protocol 编解码与校验、Handle 表生命周期、signal/effect 依赖追踪、样式哈希去重 | `go test`、TS 测试（vitest 或 node:test） |
| 协议测试 | Go ↔ TS 指令一致性；同一组 fixture 双向断言 | Go + TS 共享 fixture JSON |
| 集成测试 | 真实编译 `examples/counter` 产物并在 `ui.NewTester` 中加载、点击、输入、切换 `Show`/`For` | `go test`（不依赖显示器） |
| 生命周期测试 | 反复 Load/Close 后 Handle 表归零、无 goroutine 泄漏；`runtime.GC()` 后可回收 | `go test` + `goleak` 类检查 |
| 容错测试 | 语法错误、版本错误、事件抛错、死循环超时、内存超限、非法 Handle | Go 测试 |
| 并发测试 | 多实例并发加载更新；关闭与事件竞态；`-race` | `go test -race` |
| 跨平台 CI | Windows + macOS 构建与核心测试；Linux 构建 | GitHub Actions（或宿主 CI） |
| 性能基准 | 加载耗时、提交延迟、实例内存、桥接吞吐 | `go test -bench` |

质量门禁：

- 合并前：格式检查、`go vet`、核心单测与集成测试通过。
- 协议变更必须更新 `protocol/`、TS 类型与兼容性说明，并提升 `protocolVersion` 主版本（破坏性）或保持向后兼容（新增指令需谨慎，MVP 内同一主版本只做兼容新增）。
- 升级 MyGo tag 必须单独提交并跑完整 adapter 集成测试。

## 15. 风险与缓解

| 风险 | 等级 | 缓解 |
| --- | --- | --- |
| MyGo beta API 变动导致 adapter 频繁修改 | 高 | 锁定 tag；adapter 内集中封装；ui.NewTester 契约测试；升级单独 PR |
| moejs alpha API 变动 / bug | 中高 | runtime 内隔离；固定版本；事件循环与中断行为做专项测试；保留替换引擎的接口边界 |
| 线程模型复杂或批次乱序 | 高 | 明确所有权规则（8.2）；JS 侧单写、UI 侧单写、单向投递；`-race` 与竞态测试 |
| 中文 IME / 受控输入体验 | 中高 | 输入值托管原生（`ui.TextInput(value *Signal[string])` / `TextArea`）；`OnChange` 异步通知 JS；双平台实测；不强制每次按键 JS 往返 |
| 高频更新导致批次过大或掉帧 | 中 | JS 侧 batch 合并、同属性覆盖去重；限制单批上限；高频数据直通控件 |
| 对 MyGo API 理解偏差（文档与实现不一致） | 中 | Phase 0 以本地模块源码与 `ui/doc.go` 为准逐项验证，产出验证记录 |
| esbuild 子包增大二进制 | 低 | 独立可选子包；核心与 CLI 构建不依赖 |
| 样式表达力不足 / 想兼容 CSS | 中 | 明确逻辑像素 + Token 边界；样式逃生舱与原生动画；后续再评估 Tailwind 子集 |
| 过早抽象 / 脱离真实场景 | 中 | 以 `examples/counter` 和启动器真实需求驱动；Phase 2 才做重型组件与扩展 |

## 16. 版本与兼容策略

- **协议版本**：`protocolVersion` 主版本号与引擎绑定；破坏性变更（指令语义、参数含义）必须升主版本。`minEngineVersion` 用于阻止旧引擎加载新产物。新增可选指令时旧引擎可拒绝未知指令并返回 `ProtocolError`。
- **引擎版本**：语义化版本 `v0.x.y`；v0.x 阶段允许破坏性变更，但必须在 CHANGELOG 与迁移说明中标注。
- **依赖锁定**：`go.mod` 固定 MyGo tag 与 moejs 版本；TS 包锁定 esbuild 版本；升级需通过契约测试。
- **发布物**：
  - Go 模块（核心、adapter、registry、可选 compiler）
  - npm 包 `@mygo-tsx/core`、`@mygo-tsx/cli`
  - 文档与示例版本保持一致

## 17. 附录

### 17.1 参考

- MyGo：`github.com/egoist/mygo`，锁定 `v1.0.0-beta.17`（要求 Go 1.27.3）；API 以源码与 `ui/doc.go` 为准；核对记录见 `docs/notes/mygo-api-check.md`。
- moejs：`github.com/MoeForge/moejs`，锁定 `v0.1.1`（纯 Go JS 运行时，要求 Go 1.25；依赖 `github.com/MoeForge/moego v0.1.0-alpha.3`）；eventloop 在子包 `github.com/MoeForge/moejs/eventloop`。
- esbuild Go API / CLI：`github.com/evanw/esbuild/pkg/api`，锁定草案 `v0.28.2`（npm `esbuild` 同为 `0.28.2`）。
- TypeScript 草案：`7.1.2`（仅 `package.json` 草案，Phase 0 未安装）。
- 依赖说明与核对命令：`docs/notes/dependencies.md`；Phase 0 实验证据：`docs/notes/phase0-validation.md`。

### 17.2 Phase 0 假设验证结果（已回填）

1. ~~MyGo 自定义容器承载外部 `ui.View` 的可行性与线程调度入口~~ → **已修正**：MyGo 没有外部可实现的 `ui.View` 接口；外部组件以 builder `func() ui.Element` 在当前 view 上下文嵌入，整窗用 `ui.View(func()) *ui.Content` 赋给 `mygo.WindowOptions.Content`；跨 goroutine 调度入口为 `ui.Context.Post` / `mygo.Window.Update`；Tester 由 `Frame()` drain。
2. ~~通过 `ui.Signal` 细粒度更新节点属性 / 文本~~ → **验证通过**：`ui.Signal` 绑定文本/样式/布尔/数值/控件值等属性；无通用属性写入器，需在构造期绑定。
3. ~~`ui.NewTester` 对嵌入实例、输入、点击、Show/For 切换的测试覆盖能力~~ → **验证通过（有边界）**：`ui.NewTester(view func(), w, h)` 可覆盖；不验证真实窗口/GPU/OS 输入法/主线程循环。
4. ~~moejs 事件循环 `Start/Stop/Interrupt` 与 `MemoryLimit` 在 Windows 上的行为~~ → **验证通过并修正 API**：真实 API 含 `Run/Start/Stop/StopNoWait/Terminate/Interrupt/RunOnLoop/Hold/NewPromise`；超限返回 `*InterruptedError` 内含 `*MemoryLimitError` 且 JS 不可 catch；中断后 `ClearInterrupt`。
5. ~~moejs 虚拟模块（`moejs.Link` + Resolver）注入 `@mygo-tsx/core` 与 `__mygo_bridge`~~ → **验证通过并修正注入方式**：Resolver 只返回 JS `*Module`；`__mygo_bridge` 作为 JS 虚拟模块包装经 `Runtime.SetGlobal("__mygo_host", ...)` 注入的 `NativeFunc` 全局对象。
6. ~~`s.Of` 样式缓存复用正确性与动态样式去重策略~~ → **验证通过（部分）**：常量 bundle 在 `Of` 时一次解码可共享；动态属性用 `s.Dynamic`/`s.When`/属性函数；真实 Palette 字段为 `Background/Text/TextMuted/...`（非 `bg/fg/muted`）；状态属性仅常量；动态哈希去重待 Phase 1 实现验证。
7. 新增发现：协议 `__mygo_tsx_meta__` 导出值不能在 `Load` 前读取 → **需修正构建契约**（源码 header/sidecar 静态元信息，见 §7.1）。
8. 新增发现：`Close()` 的 UI 清理经异步 `Context.Post` 投递，不能在 UI 线程回调内同步等待 → **已修正关闭语义**（见 §8.2）。
