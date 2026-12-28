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
│    节点工厂 · s.Of 样式表 · 事件桥 · UI 线程调度 · 原生错误卡片          │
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
     ──▶ batchCommit ──▶ UI 线程应用 ──▶ adapter/mygo 构建 MyGo 节点树
     ──▶ Instance.View() 交给宿主

更新：
  signal.set() ──▶ 精细订阅 effect ──▶ 单个 setProp / 控制流指令
     ──▶ op 缓冲 ──▶ 微任务 flush ──▶ batchCommit ──▶ UI 线程刷新 ui.Signal

事件：
  用户点击 ──▶ MyGo 原生回调 ──▶ reconciler（callbackId）──Post──▶ JS 事件循环
     ──▶ JS 回调执行 ──▶ 更新 signal / 调用宿主模块 ──▶ 回到「更新」

销毁：
  Instance.Close() ──▶ 标记 closed ──▶ Terminate 事件循环 ──▶ 丢弃后续事件/op
     ──▶ 在 UI 线程逆序执行 disposer、卸载节点 ──▶ 清空 Handle 表 ──▶ 释放 Runtime
```

## 3. 运行形态

| 形态 | 说明 |
| --- | --- |
| 宿主嵌入（主要） | Go 应用导入 `mygotsx`，`Engine.Load` 返回 `Instance.View()`，嵌入 MyGo `Window` 或任意容器 |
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
| D1 | 渲染后端选 MyGo 1.0，且仅在 `adapter/mygo` 依赖 | 纯 Go、无 CGO、自带 GPU 自绘与 Launcher 能力 | MyGo beta API 可能变动，需要适配层薄封装与契约测试 |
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

- **模块编译缓存**：`moejs.Module` 不可变，可被任意多个 Runtime 同时加载。`runtime.Compiler` 按源码内容哈希（或模块 ID + 版本）缓存 `*moejs.Module`，同一 `dist/ui.js` 被多实例加载时只编译一次。核心 `@mygo-tsx/core` 运行时源码由宿主侧预编译为虚拟模块，通过 `moejs.Link` 的 Resolver 注入，JS 中的 `import "@mygo-tsx/core"` 无需磁盘文件。
- **每 Session 一个事件循环**：用 moejs `eventloop` 在专属 goroutine 上运行 Runtime（`Start` / `Stop` / `Interrupt`）。宿主函数（`__mygo_bridge`）仅在 JS goroutine 上同步执行，只读写 Session 内存状态与 op 缓冲，不直接触碰 MyGo。
- **资源限制**：
  - `MemoryLimit`：默认 e.g. 16 MB / 32 MB（可配），由 moejs 计量与打断；事件循环自带 rebase 机制限制长期驻留内存。
  - 执行超时：每次同步任务/回调外层用 `context.WithTimeout` + `Loop.Interrupt`（或 `RunContext` 包裹单次调用），超时后返回 `TimeoutError`；是否保留实例由错误策略决定（默认进入错误态，建议宿主 Recreate）。
  - 动态代码：可配置 `DisableDynamicCode` 或 `MaxDynamicSource`。
  - 事件队列与指令数上限：防止 UI 事件风暴打满内存。
- **权限模型**：moejs 默认只有标准库 + 宿主安装的全局。核心注入 `__mygo_bridge`；业务能力仅通过 `Engine.RegisterModule` 注册为虚拟模块，由 Resolver 按 specifier 解析；默认无文件系统、无网络、无定时器以外的系统访问。
- **错误映射**：把 moejs 的 `*SyntaxError` / `*Exception` / `*InterruptedError`（含 `MemoryLimitError`）/ `*InternalError` 映射为本项目结构化错误，保留 JS 栈。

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
- **op 缓冲与批次**：JS 桥接函数同步执行时做最小校验并把 `Op` 追加到 `pending`；JS 侧微任务触发 `batchCommit`（或 runtime 在任务结束时强制 flush）。Go 侧收到批次后在 UI 线程一次性应用，再触发一次 MyGo 刷新。顺序即语义：确保 `createNode → setProp → insertChild → addEvent` 按序生效。
- **树操作**：`insertChild(parent, child, anchor?)` 支持按锚点插入（`Show` / `For` 增删）；`removeChild` 递归卸载子树并释放关联原生资源（事件、Widget 流）。
- **事件**：`addEvent(node, event, cbID)` 在 adapter 上注册原生监听；触发时 UI 线程将 `(node, event, payload)` 投递到该 Session 的 JS 事件循环。事件负载为轻量值（点击坐标、文本值等）。高频事件不应通过此通道（见 6.6 / 10）。
- **错误隔离**：所有指令校验失败只产生结构化错误并让实例进入错误态，不发生 panic；关闭后的迟到 op 静默丢弃（记录计数）。

### 6.4 adapter/mygo/

职责：唯一依赖 MyGo 的部分，把抽象节点映射为 MyGo 1.0 原生组件与 `ui.Signal`。

- **节点工厂**：按 `type` 创建 MyGo 节点包装器；未知类型在 DevMode 报错，Release 模式显示占位错误卡。
- **样式编译**：`registerStyles` 收到的 `StyleSpec` 缓存为 `s.Of(...)` 结果（同时缓存 `s.Of` 的数值单位、`s.Palette` 语义色解析与 `s.Hover / s.Pressed / s.Focused / s.Disabled` 交互态）。动态样式 ID 按内容哈希去重，避免每次更新重建样式对象。
- **属性写入**：映射到节点包装器持有的 `ui.Signal`（文本、尺寸、可见性等）；写入必须发生在 UI 调度线程，由 reconciler 批次投递保证。
- **事件与 IME**：桥接原生控件事件。`Input` 的文本值由 MyGo 原生托管：打字与中文 IME 组合不经过 JS 往返；`onInput` 异步通知 JS；仅当 JS 显式执行受控重置指令时才覆写原生值。
- **错误降级**：实例出错时在该区域渲染原生 ErrorBoundary 卡片（错误摘要 + 重新加载按钮），不依赖 JS 仍可工作。
- **调度**：抽象 `UIDispatcher`（`Post(func())` / `CallSync` 仅测试用），由宿主或 MyGo 主循环提供；测试环境可由 `ui.NewTester` 驱动。

### 6.5 registry/

- `WidgetFactory`：注册自定义原生控件，返回 adapter 节点。控件可声明接受的 `streamId` 属性，用于数据面直通（例如终端 PTY 输出由 Go 侧直接推给控件，不经过 moejs）。
- `RegisterModule(specifier, ModuleFactory)`：按 Session 生成宿主能力模块导出（`map[string]any` 中为 `moejs.NativeFunc` 等），保证每个实例拿到绑定到自身 Session 的函数与生命周期清理。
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
- **协议元信息**：模块顶层导出 `__mygo_tsx_meta__ = { protocolVersion: 1, minEngineVersion: "0.1.0" }`。
- **主题 Token**：内置语义色（`bg`、`surface`、`surfaceHover`、`fg`、`muted`、`border`、`accent`、`accentHover`、`danger`、`success`），由 adapter 映射到 MyGo `s.Palette`；`ThemeProvider`（第二阶段）允许局部覆盖。

### 6.7 @mygo-tsx/cli

- `build [entry]`：esbuild 打包 TSX（`jsx: automatic`，`jsxImportSource: "@mygo-tsx/core"`），输出单文件 ESM 到 `dist/ui.js`，自动注入协议元信息（或由 core 导出）。
- `dev [entry]`：文件监听 + 增量构建 + 通过宿主约定的回调/通道通知重载。
- 可选：样式预提取（第二阶段以后）。

### 6.8 compiler/（可选 Go 子包）

- `TransformTSX(src, filename) ([]byte, []Diagnostic, error)`：封装 `esbuild/pkg/api.Transform`，纯 Go、内存中完成，通常 < 1 ms。
- 把 `@mygo-tsx/core` 以内置虚拟模块形式提供给 runtime，避免磁盘 `node_modules`。
- 宿主 API 形式：`compiler.LoadTSX(ctx, engine, src, opts)` 或 `engine.Load(ctx, FromTSX(src))`，具体由编译器子包提供适配器，保持核心不依赖 esbuild。
- 编译错误以结构化 `CompileError`（含行号/列号/文本）返回，便于 AI 自动重试修复。

## 7. JS ↔ Go 桥接协议 v1

### 7.1 版本校验

编译产物导出：

```js
export const __mygo_tsx_meta__ = {
  protocolVersion: 1,
  minEngineVersion: "0.1.0",
};
```

引擎加载时校验：`protocolVersion` 主版本必须等于引擎支持版本；`minEngineVersion` 不得高于当前引擎版本。不满足即返回 `ProtocolError`，不执行模块代码。

### 7.2 内置模块 `__mygo_bridge`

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

JS 侧运行时在 `jsx-runtime` 内维护 `id → 属性` 的轻量镜像，避免对同一属性重复提交；`batchCommit` 由 runtime 保证在每次同步任务结束的微任务中恰好调用一次（`batch` 内多次写合并）。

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
| MyGo UI 线程（或宿主 UI 调度器） | 1 | MyGo 节点树、`ui.Signal`、adapter 全部状态、Session 的渲染侧 Handle 表 |
| Session JS goroutine（moejs eventloop） | 每 Instance 1 | moejs Runtime、JS 状态、reconciler 的 JS 侧缓冲与回调表 |
| 宿主业务 goroutine | 若干 | 通过 `RegisterModule` 提供的线程安全接口与 Session 交互；数据面流直接对接 Widget |
| 宿主调用 goroutine | 若干 | 调用 `Engine.Load` / `Instance.Close` / `Reload` 等公开 API |

### 8.2 关键规则

1. **单向数据流**：JS 永不直接读写 MyGo 对象，只向 Session 追加 op；adapter 只在 UI 线程执行批次。
2. **UI → JS 只投递**：原生事件经 `eventloop.Post`（或等价任务队列）投递到 JS goroutine；UI 线程不等待 JS 执行结果。
3. **JS → UI 不同步**：桥接函数（包括 `batchCommit`）不阻塞等待 UI 线程完成；批次入队后即返回。这样避免 JS goroutine 与 UI 线程互相等待造成死锁。
4. **重入规则**：JS 回调中可同步调用宿主模块函数；宿主模块若需回到 UI，必须通过 UI 调度器异步投递。禁止在 JS goroutine 上调用 `Instance.Close()`（返回错误）。
5. **关闭顺序**：`Close()` 可由任意非 JS goroutine 调用：
   - 原子标记 `closed = true`（此后新事件丢弃、新 op 丢弃）。
   - 停止并终止事件循环（带超时；超时强制丢弃 Runtime）。
   - 排空已提交队列，向 UI 线程投递清理任务并等待完成（若调用方就是 UI 线程，则同步执行清理，不再投递）。
   - 逆序执行 disposer（解绑事件、关闭 Widget 流、停止定时器），清空节点与样式表。
   - 释放 moejs Runtime 与 Go 引用；返回后 Handle 表长度为 0。
6. **Load / Reload 串行化**：同一 Instance 同一时刻只允许一个 Load/Reload/Close 进行；使用实例级互斥保护。

### 8.3 一次更新的时序

```
signal.set()
  └─ effect 运行（JS goroutine）
       └─ __mygo_bridge.setProp(...)  → pending 追加
  └─ 微任务 flush → batchCommit(ops)
       └─ reconciler 校验并投递到 UI 调度队列
UI 线程：
  └─ 按序应用 ops → 更新 ui.Signal → MyGo 本帧重绘（多次变更合并到一帧）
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
| 单次任务内存 | moejs `MemoryLimit` + 事件循环 rebase（限制长期驻留） |
| 实例级 | `MaxMemoryBytes` 映射到 `moejs.Options.MemoryLimit`，并配合超时中断；超限后实例进入 Error 态 |
| 长对话 / 多卡片 | 宿主对不可见卡片调用 `Close()` 或序列化外部状态后销毁，滚回时重建 |
| Go 侧 | 删除节点、清空 map、置空 Runtime 引用；析构后通过 `runtime.GC()` 测试确认可回收 |

## 10. 渲染、样式、动画与图形边界

### 10.1 样式

- 所有尺寸 / 间距 / 圆角 / 字号使用逻辑像素数字（如 `p={12}`、`radius={8}`）或枚举（`"full"`、`"auto"`），不混用 CSS 字符串单位。
- 语义 Token 对齐 MyGo `s.Palette`（`bg`、`surface`、`surfaceHover`、`fg`、`muted`、`border`、`accent`、`danger`、`success`）。
- 交互态直接映射 `s.Hover / s.Pressed / s.Focused / s.Disabled`：hover 等状态切换不触发 JS 回调。
- 样式由 adapter 缓存编译结果；样式表变更粒度受控（静态样式批量注册，动态样式内容去重）。

### 10.2 动画

- 禁止向 moejs 暴露逐帧 `requestAnimationFrame` 驱动节点坐标。
- 声明式动画映射到 MyGo 原生能力：`enter` / `exit` → `s.Enter` / `s.Exit`；`animate` → `ui.Spring` / `ui.AnimateTo`；`matchId` → `Transition.Match` 共享元素过渡。
- JS 只负责声明目标状态，由 GPU 侧完成插值。

### 10.3 图形逃生舱（第三阶段）

- `Svg`：原生栅格化并缓存纹理。
- `Canvas`：接收紧凑绘图指令数组，支持离屏缓存（`ui.NewCanvas`），防止动态路径打爆 mask atlas。
- `ShaderBox`：默认仅开放白名单预设与安全 Uniforms；自定义 Kage Shader 仅对显式授权的受信任模式开放，避免死循环触发显卡 TDR。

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

- 加载失败或运行期异常时，adapter 在实例区域切换到原生 ErrorBoundary 卡片（错误摘要 + 重新加载按钮）；已挂载的其他实例不受影响。
- DevMode 开启时：未知组件 / 属性 / Token Fail-Fast，错误包含组件路径，便于开发者与 AI 定位。
- Release 模式：尽量降级（占位、跳过非法属性并记录错误），不显示敏感细节。

## 12. 组件体系与 MyGo 映射

| 分组 | 组件 | 对应 MyGo 能力 | 阶段 |
| --- | --- | --- | --- |
| 布局容器 | `Box`、`Column`、`Row`、`ScrollView` | `ui.Box`、`ui.Column`、`ui.Row`、`ui.ScrollView` | MVP |
| 布局容器 | `Grid`、`Split`、`Tabs`、`Sidebar` | `ui.Box`（Grid Tracks）、`ui.Split`、`ui.Tabs`、`ui.Sidebar` | Phase 2 |
| 动态控制 | `Show`、`For`、`Dynamic` | `ui.Show`、`ui.For`、`ui.DynamicOn` | MVP |
| 基础与表单 | `Text`、`Button`、`Input` | MyGo 内置控件 | MVP |
| 基础与表单 | `Icon`、`Image`、`Badge`、`Divider`、`Progress`、`Select`、`Toggle` | MyGo 内置控件（`Image` 仅接收文件路径 / 图标名 / 纹理句柄，禁止 Base64 大图） | Phase 2（基础项可提前） |
| 虚拟化大视图 | `List`、`Table`、`Tree` | 虚拟滚动列表、`ui.Table`、`ui.Tree` | Phase 2 |
| 无样式原语 | `ButtonBase`、`TabsBase`、`ComboboxBase`、`PopoverBase`、`DialogBase` | MyGo `*Base` 行为底座 | Phase 2 |
| 叠加与反馈 | `Popover`、`Dialog`、`Menu`、`Toast`、`Shortcut` | 浮层、模态、上下文菜单、视图级快捷键 | Phase 2 |
| 视觉逃生舱 | `Svg`、`Canvas`、`ShaderBox` | 原生 SVG 栅格化、`ui.Path` + `ui.NewCanvas`、Kage 预设 | Phase 3 |

> 具体 MyGo API 名称与签名以锁定的 MyGo tag 内部 `ui/doc.go` 与源码为准；本表为能力级映射，Phase 0 逐项核对。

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

func (ins *Instance) View() ui.View                 // 嵌入窗口或容器
func (ins *Instance) Reload(ctx context.Context, src ModuleSource) error
func (ins *Instance) Close() error
func (ins *Instance) Err() error                    // 最近一次结构化错误
```

补充说明：

- `ModuleSource` 支持 `FromBytes`、`FromFile`，以及由 `compiler` 子包提供的 `FromTSX`。
- `MountOptions` 可指定初始 props、主题覆盖、调试标识。
- 可选编译器 API（`compiler/` 子包）：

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

TSX 侧：`import { openPath } from "launcher:host"`。所有导出由宿主负责线程安全与权限校验；mygo-tsx 只负责模块解析与生命周期绑定。

### 13.3 自定义控件与数据面直通

```go
e.RegisterWidget("terminal", func(ctx mygotsx.WidgetContext) (ui.View, error) {
    term := terminal.New(ctx.Host())
    ctx.OnDispose(func() { term.Close() })
    return term.View, nil
})
```

TSX 侧重型控件只传 `streamId` / `sourceId` 等整数句柄，终端输出、表格分页流等由 Go 侧直接喂给控件，不经过 JS。

### 13.4 AI 聊天软件集成链路

```
模型输出 TSX（闭合代码块）
  └─ compiler.TransformTSX（内存 esbuild，虚拟 @mygo-tsx/core）
  └─ Engine.Load（沙箱、限额）
  └─ ins.View() 嵌入气泡 / 抽屉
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
| 中文 IME / 受控输入体验 | 中高 | 输入值托管原生；onInput 异步；双平台实测；不强制每次按键 JS 往返 |
| 高频更新导致批次过大或掉帧 | 中 | 微任务合并批次、同属性覆盖去重；限制单批上限；高频数据直通控件 |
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

- MyGo：`github.com/egoist/mygo`（当前锁定 `v1.0.0-beta.17`，以实际源码 / `ui/doc.go` 为准）
- moejs：`github.com/MoeForge/moejs`（`v0.1.x`，纯 Go JS 运行时）
- esbuild Go API：`github.com/evanw/esbuild/pkg/api`

### 17.2 待 Phase 0 验证的假设

1. MyGo 自定义容器承载外部 `ui.View` 的可行性与线程调度入口。
2. 通过 `ui.Signal` 细粒度更新节点属性 / 文本的最小变更粒度与性能。
3. `ui.NewTester` 对嵌入实例、输入、点击、Show/For 切换的测试覆盖能力。
4. moejs 事件循环 `Start/Stop/Interrupt` 与 `MemoryLimit` 在 Windows 上的实际行为及与 MyGo 主线程的交互。
5. moejs 虚拟模块（`moejs.Link` + Resolver）注入 `@mygo-tsx/core` 与 `__mygo_bridge` 的可行性。
6. `s.Of` 样式缓存复用的正确性与动态样式去重策略。
