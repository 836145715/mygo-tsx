# 状态与持久化

本文定义 mygo-tsx 的四层状态模型、`Instance` 隔离与跨实例/宿主共享规则、`Reload`/`Close` 下的状态行为、开发期显式粗粒度状态快照/注入契约，以及当前已支持与规划中的持久化能力。线程模型与生命周期实现细节见 [02-architecture.md](./02-architecture.md) 与 [concepts.md](./concepts.md)。

## 1. 四层状态模型

| 层 | 内容 | 归属 | 当前生命周期 |
| --- | --- | --- | --- |
| **1. 原生 UI 状态** | MyGo 原生控件内部状态：焦点、滚动位置、输入法组合、文本编辑态、原生展开/选择、动画中间态等 | UI 线程 / 原生控件 | 运行期就地更新；节点卸载或 `Reload` 重建时重置 |
| **2. Session JS 状态** | signal / memo / effect 依赖、组件局部状态、模块顶层变量、闭包、JS 事件监听 | 每个 Instance 的独立 Session / JS 事件循环 | `Reload` 整 Session 重建时重置；可选启用 `EnableDevState` 后仅恢复 `defineDevState` 显式声明的快照；`Close` 时丢弃 |
| **3. 宿主应用状态** | Go 宿主结构体与业务数据、Engine 级注册表/缓存/Stream、宿主模块与 service 实例 | 宿主 Go 进程（Engine 级或宿主级） | 由宿主决定；`Reload` 时宿主状态保留，service/module 重新创建；`Close` 不自动清空宿主数据 |
| **4. 持久化状态** | 磁盘文件、数据库、配置/偏好、外部服务数据 | 宿主负责的外部存储 | 由宿主读写；运行时默认不读写任何持久化存储 |

关键原则：**JS 状态属于 Session，默认不跨 `Reload` 保留；需要跨会话/重载保留的数据应放在宿主状态或持久化层，并通过初始 `Props`、宿主模块/service 或 v0.4 的可选显式状态快照/注入契约（仅恢复声明过的字段）提供给新界面。**

## 2. Instance 隔离与跨 Instance / 宿主共享

### 2.1 默认隔离

- 每个 `Instance` 拥有独立 Session：独立 JS 事件循环、Handle 表（NodeID/StyleID/CallbackID）、回调表、NodeRecord 树与资源清理栈。
- 同一份编译产物被多个 Instance 加载时，仅共享不可变的模块代码/编译结果与 Engine 有界源码缓存；JS 运行时实例、signal 状态、节点树互不共享。
- 一个 Instance 的错误、超时、关闭或 Reload 不影响其他 Instance 的界面与状态。
- 每个 Engine 的 Widget / Module / Service / Stream 注册表相互隔离；不同 Engine 的 Node/Handle 与流 ID 不互通。

### 2.2 可显式共享的层

| 共享对象 | 范围 | 注意 |
| --- | --- | --- |
| Go 宿主数据（业务状态） | 宿主进程 | 多 goroutine/多 Instance 访问时由宿主加锁或使用线程安全结构 |
| 宿主模块/服务绑定的闭包数据 | 同一 Engine 的各 Session | 默认 factory 每 Session 调用一次并新建实例；若 factory 返回共享对象，宿主必须自行同步并明确隔离语义，不推荐 |
| Engine 级注册表 | 同一 Engine | `RegisterWidget/Module/Service` 在该 Engine 的所有 Instance 可见 |
| Engine 级 Stream | 同一 Engine | `NewStream()` 返回的通道由 Engine 持有；多个 Instance/控件可订阅同一流，生命周期由宿主显式管理（`Close` Instance 不会自动关闭 Engine 级 Stream） |
| 编译缓存与源码共享缓存 | 同一 Engine | 仅存不可变代码/字节；不包含任何 JS/Session 状态 |
| 外部持久化存储 | 宿主进程外 | 由宿主读写，需自行处理并发、版本与冲突 |

### 2.3 典型共享方式

- **宿主状态通过模块/service 暴露**：Go 宿主维护业务状态，通过 `RegisterModule` 或 `RegisterService` 的导出方法让 TSX 读取/更新；重载后新 Session 重新绑定到同一宿主数据。
- **通过初始 `Props` 注入**：`Load` 时用 `MountOptions.Props` 传入 JSON 初始值；当前 `Reload` 复用首次 `Load` 的 `Props`，如需最新数据由宿主模块/service 提供。
- **Event/Stream 跨实例通知**：一个 Instance 更新宿主状态后，可经由 Engine 级 Stream 或宿主调度让其他控件/界面刷新；宿主需处理线程安全与 UI 线程投递。

## 3. `Reload` 与 `Close` 下的状态行为

### 3.1 `Reload` 状态矩阵

| 层 | 成功 Reload 后 | 预校验/编译/模块/暂存 Session/Mount/状态失败 | 换装提交后运行期失败 |
| --- | --- | --- | --- |
| 原生 UI 状态 | 随新根视图重建重置 | **保留旧 UI**（旧 Session 未关闭；暂存 Session 被丢弃） | 旧 Session 已关闭，界面进入错误态；不自动回滚旧视图 |
| Session JS 状态 | 新 Session 从初始状态开始；启用 `EnableDevState` 时仅恢复 `defineDevState` 声明快照 | **保留旧 Session 状态** | 新 Session 失败；错误卡片显示 |
| 宿主应用状态 | 保留（Go 宿主数据、Engine 缓存/流保留）；启用 `EnableDevState` 时经 `ExportHost`/`ImportHost` 显式导出/注入 | 保留（自定义导入失败时尽力恢复导出状态） | 保留；错误后可由宿主再次 Reload 恢复 |
| Module / Service 实例 | 新 Session 预构建先调用新 factory，随后旧 Session 清理运行 | 不触发旧清理；新工厂若已构建则清理临时实例 | 旧已清理；新创建失败的新实例在错误前清理 |
| 持久化状态 | 不自动变更；宿主可在重载前后读写 | 不变 | 不变 |

补充：

- 旧 Handle 在换装提交前即失效，旧事件与迟到 op 被丢弃计数；换装失败回滚时旧 Handle 保持有效，暂存 Session 的 Handle 从未暴露到 UI。
- `Reload` 完成后，适配器会重新推送当前窗口尺寸（若窗口已存在），`windowSize()` 订阅获得最新值。
- 错误卡片上的“重新加载”按钮会重载最近一次成功加载的源码（不改变 `MountOptions`）。
- Reload 失败返回 `*protocol.ReloadError`，`Stage` 区分 `source`/`archive`/`meta`/`module`/`compile`/`cancel`/`state`/`session`/`mount`/`swap`；旧 Session 在提交前失败时保持不变。

### 3.2 `Close` 状态矩阵

- 逻辑 Handle 立即失效，后续事件/op 丢弃；
- 终止并等待 JS 事件循环，Session JS 状态与回调表释放；
- UI 清理任务异步投递：逆序运行 disposer/`ui.OnCleanup`、Widget `OnDispose`、流订阅清理、卸载节点；`Done()`/`Wait(ctx)` 等待排空；
- HostSession `OnCleanup`、Service `Close`/`Dispose` 运行；
- 宿主 Go 数据与 Engine 级 Stream/注册表不受 `Instance.Close()` 影响；需要释放的资源由宿主显式关闭（例如 `stream.Close()`、关闭 Engine 持有的外部连接）。

### 3.3 开发态建议

1. **明确每份数据的归属**：临时输入/选中/展开等 UI 状态放 JS signal；需要跨重载或跨实例共享的业务状态放宿主 Go；长期保留的数据放宿主存储。
2. **重载恢复靠宿主**：新 Session 挂载时通过模块/service 读取宿主状态，或由 v0.4 的显式状态快照/注入机制（`EnableDevState` + `defineDevState`）恢复声明过的部分状态。
3. **清理放在生命周期钩子**：Session 级资源放 `HostSession.OnCleanup` / service `Close` / `Dispose` / Widget `OnDispose`；Engine 级资源由宿主统一管理。
4. **不要把关键持久化依赖放在 JS 临时状态**：`Reload` 默认重置 JS 状态，且当前没有内置持久化 API。

## 4. 持久化：当前与规划

### 4.1 当前已支持

- **宿主完全负责持久化**：宿主可使用任意 Go 存储方式（文件、数据库、系统配置等）保存业务数据。
- **通过宿主能力暴露给 TSX**：宿主用 `RegisterModule`（普通函数，可异步由宿主调度）或 `RegisterService`（JSON 形状方法；首参 `context.Context` 自动异步 Promise 并在 Reload/Close 取消）读写持久化数据并返回给界面。
- **初始数据注入**：`MountOptions.Props` 传入 JSON 初始值；`Load` 前宿主自行读取存储。
- **开发期显式状态快照/注入（v0.4，可选）**：`EnableDevState` + `DevStateHooks` + `defineDevState`，以及手动 `ExportDevState`/`RestoreDevState` 与 `DevStateSnapshot`；仅用于开发重载后恢复显式声明的粗粒度状态，不是生产持久化或完整 HMR。
- **错误与诊断不自动落盘**：运行时不会自动记录用户输入或界面状态到日志/磁盘；宿主按需记录错误摘要。
- **归档资源**：`.mygopkg` 可携带只读 `resources/` 资源（例如 SVG/图标数据），由宿主决定如何读取并传入界面（不是界面持久化状态）。

### 4.2 当前未提供（规划）

- 运行时内置的 storage / 偏好设置包；
- 自动/隐式状态快照、序列化与跨会话恢复（v0.4 仅提供上述**显式声明的粗粒度**开发期契约）；
- 细粒度状态保持 HMR（无需重建 Session 的模块级状态保留）；
- 路由/页面栈状态持久化；
- 跨实例共享的 JS store / Instance store。

### 4.3 规划方向

| 阶段 | 规划能力 | 边界 |
| --- | --- | --- |
| **Phase 4（v0.4）** | 开发期粗粒度状态快照/注入契约（**已支持**） | 显式声明哪些状态可导出/注入；用于开发重载后恢复部分状态，不等同于模块级 HMR；生产持久化仍由宿主负责 |
| **Phase 5（v0.5）** | 细粒度状态保持 HMR | 需先有 Instance store/Provider、模块依赖图与 accept/dispose、路由/状态承载等前置能力；明确保留/重置/迁移规则与 opt-out |
| **Phase 6 / Backlog** | 可选持久化/storage 包 | 作为独立扩展提供声明式设置/偏好/快照存储；不改变 Runtime Core 默认不持久化的原则 |

除非显式启用并声明 `EnableDevState`/`defineDevState` 快照，对外契约始终是：**`Reload` 默认重置 Session JS 状态；持久化由宿主负责**。详见 [hot-reload.md](./hot-reload.md) 与 [03-roadmap.md](./03-roadmap.md)。

## 5. 状态相关诊断

- `Instance.Diagnostics()`：返回 `{ID, State, ErrCode, Error, Stats, Reload}` 快照；`State` 可为 `active` / `error` / `closed` / `idle`；`Reload` 含 Generation、Attempts、Successes、Failures、Rollbacks、最近成功/失败尝试与阶段。
- `Instance.ReloadStatus()`：单独返回 Reload 历史快照（Close 后仍可读取）。
- `Instance.Stats()`：当前 Session 的 `Nodes` / `Styles` / `Callbacks` / `PendingOps` / `DroppedOps` / `Batches` / `AppliedOps` / `Builds` / `Cleanups` / `Reloads` / `CanvasDraws` / `LiveCanvases` / `LiveShaders`，以及打开期间的 `Generation` / `ReloadAttempts` / `ReloadSuccesses` / `ReloadFailures` / `ReloadRollbacks`；Close 后全零。
- 生命周期测试重点：Reload/Close 后 Handle 归零、goroutine 与 disposer 清理、service/widget 清理次数、Stream 订阅不泄漏；混合成功/失败/取消 Reload 长稳命令与指标见 [hot-reload.md](./hot-reload.md) 与 [testing-and-performance.md](./testing-and-performance.md)。
