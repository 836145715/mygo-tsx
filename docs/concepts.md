# 核心概念

本文解释 mygo-tsx 的运行时对象、生命周期、响应式模型、渲染适配与扩展点。API 细节与实现细节见 [02-architecture.md](./02-architecture.md)，扩展用法见 [extensions.md](./extensions.md)。

## 1. 角色与对象

| 概念 | 所属 | 说明 |
| --- | --- | --- |
| **Host Application（宿主）** | Go 应用 | 创建 `Engine`、注册扩展、加载 `Instance`，把界面嵌入 MyGo 窗口或容器，负责业务状态与持久化 |
| **Engine** | Go 运行时 | 承载配置（内存上限、超时、DevMode 等）、编译缓存与扩展注册表；不同 Engine 的 Widget/Module/Service/Stream 相互隔离 |
| **Instance** | Go 运行时 | 一次模块加载得到的挂载实例；拥有独立 Session、根视图与错误/统计状态；一个 Engine 可同时加载多个 Instance |
| **Session** | 协调层 | Instance 内部的隔离与回收单元：Handle 表、事件表、JS 事件循环、op 缓冲与原生资源清理 |
| **模块（Module/Service）** | 宿主能力 | 通过裸说明符 import 的虚拟 JS 模块：`RegisterModule` 导出普通宿主函数，`RegisterService` 反射导出 Go struct 方法；TSX 中的 `@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`mygoui-tsx` 同样是虚拟模块 / tsconfig `paths` 说明符，不是 npm 包 |
| **Widget** | 原生控件 | 宿主通过 `RegisterWidget` 注册的自定义原生控件；TSX 用 `widget("Name")` 声明标签，控件由 Go 构建并返回 MyGo 元素 |
| **Stream** | 数据面 | Engine 持有的高频数据通道；TSX 只接收整数 `streamId`/`sourceId`，Go 直接推送给控件，不经过 JS 引擎 |
| **Artifact / 模块源码** | 工具链 | Go CLI（`cmd/mygotsx`）或 `compiler/` 生成的单文件 ESM（通常 `dist/ui.js`），或 `.mygopkg` 签名归档，或内存字节 |

### 一次加载的链路

```text
Engine.Load(ctx, src, MountOptions)
  → 静态协议元信息校验 / 归档校验
  → runtime 编译/链接（moejs；虚拟模块 Resolver 解析 core、bridge、宿主模块）
  → 创建 Session（独立 JS eventloop、Handle 表、内存上限、超时）
  → 执行模块顶层与根组件挂载（__mygo_mount(props)）
  → 初始 op 批次经 UI 调度器入队
  → Instance.Content() / Render() 在 UI 线程构建 MyGo 节点树
```

同一份编译产物可被多个 `Instance` 并发加载：模块代码与编译结果可共享（不可变），但每个 Instance 的 Session、JS 状态、Handle 表和原生资源彼此独立。

## 2. 生命周期：Load / Reload / Close

### 正常加载

1. 宿主准备 `ModuleSource`：`FromFile`、`FromBytes`/`FromBytesNamed`、`FromPackageFile`/`FromArchiveBytes`，或使用 `ModuleSource{Archive, TrustedKeys}`。
2. `engine.Load(ctx, src, MountOptions{ID, Props})`：`Props` 是 JSON 可序列化对象，传给 `App(props)` / `__mygo_mount(props)`。
3. 宿主在 UI 线程使用 `Instance.Content()`（整窗）或 `Instance.Render()`（容器内）呈现界面，并调用 `Close()` 释放。

### 错误态

- **Load 失败**：返回结构化错误（`CompileError` / `ProtocolError` / `RuntimeError` / `TimeoutError` / `MemoryLimitError` 等），不产生可用的 Instance。
- **运行期错误**：JS 回调异常、超时、内存超限、渲染错误等使实例进入 Error 态；界面区域显示原生错误卡片（错误摘要 + 诊断细节 + “重新加载”按钮），其他实例不受影响。错误可通过 `Instance.Err()` / `Diagnostics()` 获取。
- “重新加载”按钮会重载最近一次成功加载的源码；注意 `Reload` 不会改变首次 `Load` 时的 `MountOptions.Props`（`ID` 与 `Props` 会沿用）。

### Reload

`inst.Reload(ctx, newSrc)` 当前采用**整 Session 重建**：

1. 读取并校验新源码（协议元信息、归档签名、模块/服务构建、编译）并在启用时导出显式开发状态；此阶段失败返回 `*protocol.ReloadError`，**旧 Session 与界面保持不变**。
2. 在缓冲调度器上暂存新 Session（可选注入显式状态）并 Mount；失败丢弃暂存 Session、清理临时资源并保留旧 Session/UI。
3. 关闭旧 Session：逻辑 Handle 立即失效、丢弃后续事件/op、终止旧 JS 事件循环；旧 UI 清理任务入队，旧宿主清理运行。
4. 切换 generation 并提交暂存的新初始批次（在旧清理之后入队）；替换根节点并重新推送窗口尺寸。
5. 旧 JS 状态（signal、模块变量、事件监听）默认全部重置；启用 `EnableDevState` 时仅恢复 `defineDevState`/`DevStateHooks` 显式声明部分；宿主侧 Go 状态不受影响（`RegisterService`/模块工厂为新 Session 重新创建实例并先运行旧清理）。
6. 提交后新 Session 的运行期错误切回实例 live error handler，进入 Error 态并显示错误卡片，可用“重新加载”或新的 `Reload` 恢复。

完整契约、失败矩阵、Dev Bridge、开发状态快照与 Phase 5 边界见 [hot-reload.md](./hot-reload.md) 与 [state-and-persistence.md](./state-and-persistence.md)。

### Close

`inst.Close()` 的语义是**逻辑立即失效 + UI 清理异步完成**：

- 立即标记关闭并失效 Handle 表，之后的事件与 op 被丢弃（计数统计）；
- 终止 JS 事件循环并等待 JS goroutine 结束；
- 通过 UI 调度器投递清理任务：逆序执行 disposer、执行 `ui.OnCleanup`、卸载节点、释放事件监听/Widget/流订阅/Canvas 等，清空 UI 侧表；
- `Instance.Done()` 在 UI 清理排空后关闭；`Instance.Wait(ctx)` 可带超时等待；
- `Close()` 返回时 UI 清理可能尚未完成（尤其真实窗口需等到下一帧），宿主需要“节点已移除”语义时应等待 `Done()`/`Wait()`；
- 禁止在 JS 回调中调用 `Close()` 或 `Reload()`（返回结构化 `BridgeError` 或拒绝，避免与事件循环互等死锁）。

## 3. 响应式模型

`@mygo-tsx/core` 采用 Solid 风格细粒度响应式，不使用 Virtual DOM：

- `signal(initial, opts?)`：`get()` 读取并订阅、`peek()` 读取不订阅、`set(v)`、`update(fn)`；可选 `equals`。
- `memo(fn)`：返回只读 getter，按依赖缓存派生值。
- `effect(fn)`：注册副作用，自动追踪其读取的 signal；所属 owner 销毁时自动清理；可配合 `onCleanup(fn)` 注册清理。
- `batch(fn)`：合并同步更新为一次提交 / flush。
- 组件函数只在挂载时执行一次；组件内创建的 effect/监听绑定到组件 owner，随节点卸载清理。

### 属性 getter 与自动订阅

- 传递给组件属性/样式/子节点的函数（非 `on*` 回调）被视为响应式 getter。例如 `Text` 的 `{() => count.get()}`、`Input` 的 `value={() => name.get()}`、`style={{ h: () => open() ? 40 : 20 }}`、`disabled={() => !ready()}`。
- getter 首次求值建立依赖；依赖变化时只发送对应属性的 `setProp`，不会重新执行组件函数。
- `Signal` 对象可直接传入属性或文本 children，自动转为 getter。
- 动态 getter 返回 `undefined` 时恢复组件默认状态（如 `disabled` 回 `false`、动态样式清除为默认）。
- 静态属性与样式在挂载时求值一次，适配器对静态节点不建立不必要的响应式绑定（通过 `Op.Dynamic` 清单裁剪）。

### 控制流

- `Show`：`when` 为 getter/条件，切换时按需挂载/移除子树，可提供 `fallback`。
- `For`：`each` 为列表值，`key` 为稳定 key 函数；按 key 复用/移动行；item 引用变化时重建该行；JSX `<For key={fn}>` 与函数式 `For({ each, key, children })` 等价。
- `Dynamic`：按组件类型变化替换子树（最小实现）。
- 当前控制流在 JS 侧管理子节点列表并通过锚点插入/移动指令同步到 NodeRecord 渲染器；原生 `ui.Show`/`ui.For`/`ui.DynamicOn` 特化属可选优化，未实施（基准收益未证明前不切换）。

### 受控值与事件

- 受控组件遵循 `value`/`checked`/`selected`/`open`/`size` + `onChange` 等约定：原生交互触发 `change` 事件；JS 更新 signal 后属性回流原生；只传初始值也可以。
- 原生 change 事件携带单调 revision，JS 写回携带所回答的 revision，避免快速输入/拒绝写回时旧值覆盖新输入。
- `on*` 回调由 JS 侧维护 `cbId → fn`，Go 侧只保存整数 Handle，不长期持有闭包引用。
- 输入框与多行文本的文本值由原生控件托管，打字与中文 IME 组合不经过 JS 往返，仅变更事件异步通知 JS。

## 4. 渲染与原生绑定

### NodeRecord 描述符

JS 侧不直接操作 MyGo 对象，只发送协议指令：

- `createNode(type, props, dynamic?)` / `createText(initial, dynamic?)` 在 UI 线程创建 `NodeRecord`；
- `setProp(id, key, value, rev?)` 写入对应属性/Signal 或样式；
- `insertChild` / `removeChild` 更新父记录的子节点列表 Signal；
- `addEvent` / `removeEvent` 更新事件表；
- `batchCommit(ops?)` 把一批指令交给 UI 线程按序应用。

适配器为每类控件维护声明式映射表（builder + 属性映射 + 事件映射），由一个通用递归 `buildNode` 在 MyGo view 上下文中构建原生元素；`ui.For` 按 `NodeID` 作为 key 复用/移动/销毁子节点；`s.Of`/`s.Dynamic` 映射样式，`ui.OnCleanup`/disposer 负责清理。

### 线程边界

- **UI 线程**：唯一可访问 MyGo 节点、`ui.Signal`、NodeRecord 与渲染侧 Handle 表的线程；批次通过 `UIDispatcher.Post` 异步投递到这里。
- **每 Session 的 JS goroutine**：拥有 moejs Runtime 与 JS 状态；桥接函数只做校验与缓冲，不直接触碰 MyGo。
- **单向流动**：JS → Session → UI 只入队不等待；UI 事件 → JS 只入队不等待。因此不要假设 `UI Dispatcher.Post` 同步执行，也不要在 UI 回调中阻塞等待 JS。

### 数据面与高频路径

- hover/pressed/focus 等交互态、滚动、IME 组合与受控文本托管留在原生层/原生控件；
- 高频数据（终端输出、分页流、实时状态）使用 `Engine.NewStream()` 直推 Widget，TSX 只传整数句柄；
- 动画由声明式 props 触发原生 MyGo 过渡，无 JS 逐帧循环。

## 5. 扩展点概览

| 扩展点 | 注册 API | TSX / 使用方 | 适合场景 |
| --- | --- | --- | --- |
| 自定义原生控件 | `Engine.RegisterWidget(name, factory)` | `widget("Name")` 标签 | 需要 MyGo 原生绘制/输入或高频流的控件 |
| 宿主能力模块 | `Engine.RegisterModule(specifier, factory)` | `import { fn } from "host:xxx"` | 暴露受控宿主函数、异步业务调用 |
| Typed Go Service | `Engine.RegisterService(specifier, factory)` | `import { Method } from "host:xxx"` | 普通 Go struct 方法直接类型化调用（同步 JSON 形状；首参 `context.Context` 自动异步 Promise） |
| 高频数据面 | `Engine.NewStream()` | 控件接收 `streamId`/`sourceId` 整数 | 大流量、低延迟、不经过 moejs 的推送 |
| 可选编译器 | `mygotsx/compiler` | `TransformTSX` / `LoadTSX` | 运行期把 TSX 字符串编译并加载 |
| 签名归档 | `archive/` + `ModuleSource.Archive` | `FromPackageFile` 等 | 分发产物的完整性与来源基线 |
| 主题/组件层 | TSX 库 | `ThemeProvider`、组件库 | 独立演进的视觉体系与组件复用 |

详细用法、命名约定与安全边界见 [extensions.md](./extensions.md) 与 [typed-bindings.md](./typed-bindings.md)。

## 6. 状态与隔离速览

- **Instance 隔离**：每个 Instance 有独立 JS Runtime、Handle 表、回调表、NodeRecord 树；一个实例的错误/超时/关闭不影响其他实例。
- **Engine 共享**：同一 Engine 共享注册表、编译缓存与有界源码缓存；不同 Engine 的扩展互不可见。
- **默认不持久化**：运行时不会自动把界面/JS 状态写到磁盘；持久化与跨会话恢复由宿主负责。四层状态模型与规划见 [state-and-persistence.md](./state-and-persistence.md)。
- **默认安全边界**：JS 无文件系统/网络/进程全局，宿主能力必须显式注册；详见 [security.md](./security.md)。
