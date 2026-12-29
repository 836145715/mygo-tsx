# 状态与持久化

本文定义 mygo-tsx 的四层状态模型、`Instance` 隔离与跨实例/宿主共享规则、`Reload`/`Close` 下的状态行为、开发期显式粗粒度状态快照/注入契约、Phase 5 M2 的 Instance store / Provider / 顶层 state cell 与 HMR 状态边界，以及当前已支持与规划中的持久化能力。线程模型与生命周期实现细节见 [02-architecture.md](./02-architecture.md) 与 [concepts.md](./concepts.md)。

## 1. 四层状态模型

| 层 | 内容 | 归属 | 当前生命周期 |
| --- | --- | --- | --- |
| **1. 原生 UI 状态** | MyGo 原生控件内部状态：焦点、滚动位置、输入法组合、文本编辑态、原生展开/选择、动画中间态等 | UI 线程 / 原生控件 | 运行期就地更新；节点卸载或 `Reload` 重建时重置；HMR 复用的节点保留，替换/重挂节点重置 |
| **2. Session JS 状态** | signal / memo / effect 依赖、组件局部状态、模块顶层变量、闭包、JS 事件监听 | 每个 Instance 的独立 Session / JS 事件循环 | `Reload` 整 Session 重建时默认重置；显式 `createStore` 写入 Go Instance store 后按规则跨 Reload 保留；`EnableDevState` 可恢复 `defineDevState` 声明快照；同 Session HMR 按 state cell/store/实例复用规则保留；`Close` 丢弃 |
| **3. 宿主应用状态** | Go 宿主结构体与业务数据、Engine 级注册表/缓存/Stream、宿主模块与 service 实例、Instance store 的 Go 侧快照 | 宿主 Go 进程（Engine 级或 Instance 级） | 由宿主决定；`Reload` 时宿主状态保留，service/module 重新创建；Instance store 跨同 Instance HMR/Reload 保留、`Close` 清空；`Close` 不自动清空其它宿主数据 |
| **4. 持久化状态** | 磁盘文件、数据库、配置/偏好、外部服务数据 | 宿主负责的外部存储 | 由宿主读写；运行时默认不读写任何持久化存储 |

关键原则：**JS 状态属于 Session，默认不跨 `Reload` 保留；需要跨会话/重载保留的数据应放在宿主状态或持久化层，并通过初始 `Props`、宿主模块/service、Instance store（`createStore`/`Instance.Store()`）或 v0.4 的可选显式状态快照/注入契约恢复。同 Session HMR 另按 M1/M2 状态边界保留未变模块/实例/state cell/store 状态（见 §3.4）。**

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
| Session JS 状态 | 新 Session 从初始状态开始；`createStore` 按 Instance store 规则水合/迁移/重置，`defineDevState` 恢复声明快照 | **保留旧 Session 状态** | 新 Session 失败；错误卡片显示 |
| Instance store（Go 侧） | 保留；新 Session `createStore` 读取 Go 快照，按 `version`/`migrate`/`resetOn` 决定保留、迁移或重置；新 Session 写入先进入暂存 overlay，提交后生效 | **保留旧 store**；暂存 overlay 丢弃，旧 Session 与旧 store 不变 | 保留已提交的 store；错误后由宿主/后续 Reload 处理 |
| 宿主应用状态 | 保留（Go 宿主数据、Engine 缓存/流保留）；启用 `EnableDevState` 时经 `ExportHost`/`ImportHost` 显式导出/注入 | 保留（自定义导入失败时尽力恢复导出状态） | 保留；错误后可由宿主再次 Reload 恢复 |
| Module / Service 实例 | 新 Session 预构建先调用新 factory，随后旧 Session 清理运行 | 不触发旧清理；新工厂若已构建则清理临时实例 | 旧已清理；新创建失败的新实例在错误前清理 |
| 持久化状态 | 不自动变更；宿主可在重载前后读写 | 不变 | 不变 |

补充：

- 旧 Handle 在换装提交前即失效，旧事件与迟到 op 被丢弃计数；换装失败回滚时旧 Handle 保持有效，暂存 Session 的 Handle 从未暴露到 UI。
- `Reload` 完成后，适配器会重新推送当前窗口尺寸（若窗口已存在），`windowSize()` 订阅获得最新值。
- 错误卡片上的“重新加载”按钮会重载最近一次成功加载的源码（不改变 `MountOptions`）。
- Reload 失败返回 `*protocol.ReloadError`，`Stage` 区分 `source`/`archive`/`meta`/`module`/`compile`/`cancel`/`state`/`session`/`mount`/`swap`；旧 Session 在提交前失败时保持不变。
- 每个 Instance 的 Instance store 相互隔离；同一份 artifact 加载到两个 Instance 时 store 不共享。

### 3.2 `Close` 状态矩阵

- 逻辑 Handle 立即失效，后续事件/op 丢弃；
- 终止并等待 JS 事件循环，Session JS 状态与回调表释放；
- UI 清理任务异步投递：逆序运行 disposer/`ui.OnCleanup`、Widget `OnDispose`、流订阅清理、卸载节点；`Done()`/`Wait(ctx)` 等待排空；
- HostSession `OnCleanup`、Service `Close`/`Dispose` 运行；该 Instance 的 Instance store（`Instance.Store()`）清空并标记关闭；
- 其它宿主 Go 数据与 Engine 级 Stream/注册表不受 `Instance.Close()` 影响；需要释放的资源由宿主显式关闭（例如 `stream.Close()`、关闭 Engine 持有的外部连接）。

### 3.3 开发态建议

1. **明确每份数据的归属**：临时输入/选中/展开等 UI 状态放 JS signal；需要跨重载保留的页面/应用级结构化状态放 `createStore`（Instance store）；需要跨重载或跨实例共享的业务状态放宿主 Go；长期保留的数据放宿主存储。
2. **重载恢复靠宿主或 Instance store**：新 Session 挂载时通过模块/service 读取宿主状态，或使用 `createStore`/`Instance.Store()`（默认跨 HMR/Reload 保留，按 `version`/`migrate`/`resetOn` 管理）或 v0.4 的显式状态快照/注入机制（`EnableDevState` + `defineDevState`）恢复声明过的部分。
3. **清理放在生命周期钩子**：Session 级资源放 `HostSession.OnCleanup` / service `Close` / `Dispose` / Widget `OnDispose` / HMR `hot.dispose` 或 `__hmr_dispose`；Engine 级资源由宿主统一管理。
4. **不要把关键持久化依赖放在 JS 临时状态**：默认 `Reload` 不保留未声明 JS 状态；Instance store 的值需 JSON 形状，`Close` 会清空 store，长期持久化仍由宿主负责。

### 3.4 Instance store / Provider（Phase 5 M2）

`createStore` 是跨 HMR/Reload 的显式键控状态容器，`defineDevState` 仍作为独立的粗粒度 Reload 快照入口兼容保留：

```tsx
import { createStore, StoreProvider, useStore } from "@mygo-tsx/core";

const counter = createStore("app/counter", () => 0, { version: 1 });
const route = createStore("app/route", () => ({ page: "home", stack: ["home"] }), { version: 1 });
const ephemeral = createStore("app/ephemeral", () => 0, { version: 1, resetOn: "reload" });

// 组件中：直接使用 handle，或通过 Provider 作用域按名称解析
const c = useStore<number>("counter") || counter;
```

```go
entry, ok := inst.Store().Get("app/counter") // {Version, Value}
_ = inst.Store().SetVersion("app/counter", 2, 10)
keys := inst.Store().Keys()
diag := inst.Store().Diagnostics() // VersionResets / MigrationErrors / LastKey / LastReason
```

| 规则 | 行为 |
| --- | --- |
| 默认保留 | `createStore` 注册在 Session 级注册表中，同 Session HMR 不重建 signal/订阅；跨 Reload 通过 Go InstanceStore 快照水合，默认保留（`resetOn:"never"`） |
| `resetOn` | `"hmr"`：成功 HMR 提交时重置；`"reload"`：新 Session 初始化时忽略持久值并重置；`"never"`（默认）：两种更新都保留 |
| 版本与迁移 | `version` 默认 1；存储版本不匹配时调用 `migrate(value, fromVersion, toVersion)`；无 `migrate` 或抛错则重置为 initial 并记录诊断（不静默使用旧形状） |
| 宿主注入/读取 | Go `Instance.Store()` 读取最新同步快照并写入/删除/清空；`Set/SetVersion/Delete/Reset` 通过事件循环异步通知活动 JS 已注册 store（best effort）；宿主读取不阻塞 |
| 失败/取消 | Reload 暂存新 Session 的 store 写入进入 overlay，失败/取消丢弃；HMR 失败事务回滚本次 store 注册表修改且提交前不向 Go 同步；成功提交后才同步 |
| 清理/重置入口 | TSX `resetStore(key)` / `resetAllStores()`；宿主 `Store().Delete/Reset/Clear`；`Instance.Close()` 清空 store |
| Provider 作用域 | `StoreProvider` 提供按名称的 store 映射，`useStore(key)` 沿父链查找并回退到 Session 注册表；HMR 重渲保留挂载时捕获的 scope；非通用 Context 框架 |
| `defineDevState` 关系 | Phase 4 显式粗粒度 Reload 快照/注入（需 `EnableDevState`）继续可用，与 Instance store 独立并存；默认 Reload 仍不会自动保留未声明 JS 状态 |
| 路由/导航 | 无正式路由包；将可序列化 `{page, stack}` 放入 `createStore` + `StoreProvider`，HMR/Reload 后保留（测试覆盖）；未来路由包可基于该机制 |
| 边界 | 跨 Reload/宿主访问的值需 JSON 形状；同 Session HMR 内部可短暂存任意 JS 值但若无法同步会在 Reload 丢失；跨实例不共享；不是生产持久化/存储包 |

### 3.5 同 Session HMR 状态边界（M1/M2）

- **保留**：未变模块（不重求值）；同 Session 变化模块里顶层直接命名 `signal()` 的 state cell（`initHash` 与传递依赖 hash 未变时，典型为只改组件函数体）；未变 HMR proxy 实例/子树（proxy 身份 + key + props 浅比较 + 签名未变，父组件重渲也复用）；`Show` 同分支与 `For` keyed 行内未变子组件；Instance store（默认）。节点 ID 与原生控件在复用路径保留。
- **重置**：组件自身代码/props/key 变化导致的重渲/重挂（本地 signal 重置，旧 effect/`onCleanup`/事件清理）；变化模块顶层初始化代码或依赖 hash 变化（state cell 重建并触发其组件重渲）；`Show` 条件切换、`For` 行新增/移除；`resetOn` 命中的 store；Reload 时未使用 `createStore` 的 JS 状态。
- **不保证**：hook-slot/类组件局部状态迁移；模块顶层非 signal 变量/副作用自动保留或撤销；组件挂载子项阶段抛错的原子回滚；变量/动态/跨模块样式提取与原生 DevTools 面板；`mygoui-tsx` 参考包打包进 HMR。（M3 已支持静态内联样式快刷、DevMode HMR source map 反查与 opt-in DevTools 快照；M4 已支持 CLI `dev --hmr`/DevBridge HotUpdate 适配/真实窗口 HMR smoke 与 opt-in 长稳；见 [`notes/phase5-m3-validation.md`](./notes/phase5-m3-validation.md) 与 [`notes/phase5-m4-validation.md`](./notes/phase5-m4-validation.md)。）
- 完整规则、API 与失败事务语义见 [hot-reload.md](./hot-reload.md) 与 [`notes/phase5-m2-validation.md`](./notes/phase5-m2-validation.md)。

## 4. 持久化：当前与规划

### 4.1 当前已支持

- **宿主完全负责持久化**：宿主可使用任意 Go 存储方式（文件、数据库、系统配置等）保存业务数据。
- **通过宿主能力暴露给 TSX**：宿主用 `RegisterModule`（普通函数，可异步由宿主调度）或 `RegisterService`（JSON 形状方法；首参 `context.Context` 自动异步 Promise 并在 Reload/Close 取消）读写持久化数据并返回给界面。
- **初始数据注入**：`MountOptions.Props` 传入 JSON 初始值；`Load` 前宿主自行读取存储。
- **开发期显式状态快照/注入（v0.4，可选）**：`EnableDevState` + `DevStateHooks` + `defineDevState`，以及手动 `ExportDevState`/`RestoreDevState` 与 `DevStateSnapshot`；仅用于开发重载后恢复显式声明的粗粒度状态，不是完整 HMR。
- **Instance store / Provider（Phase 5 M2，opt-in HMR 配套）**：TSX `createStore`/`StoreProvider`/`useStore` + Go `Instance.Store()`；键控、版本/迁移/`resetOn`、跨 HMR/Reload 保留、`Close` 清空、宿主读取/注入；用于显式页面/路由等状态（不是生产持久化，值需 JSON 形状，跨实例不共享）。
- **同 Session HMR 状态规则（Phase 5 M1–M4）**：`--hmr` 产物 + `Instance.HotUpdate`（或 `mygo-tsx dev --hmr` + DevBridge `Host.Apply` 优先 HotUpdate/回退 Reload）可按边界保留未变模块、顶层 state cell、未变组件实例/节点与 store；静态内联样式变更通过 style site 更新节点 style 且保留本地 signal；DevMode source map 与 opt-in DevTools 快照不影响状态契约；Failure 事务回滚；默认/`--release` 发布产物不携带 HMR bootstrap/source map；详见 [hot-reload.md](./hot-reload.md)、[`notes/phase5-m2-validation.md`](./notes/phase5-m2-validation.md)、[`notes/phase5-m3-validation.md`](./notes/phase5-m3-validation.md) 与 [`notes/phase5-m4-validation.md`](./notes/phase5-m4-validation.md)。
- **错误与诊断不自动落盘**：运行时不会自动记录用户输入或界面状态到日志/磁盘；宿主按需记录错误摘要。
- **归档资源**：`.mygopkg` 可携带只读 `resources/` 资源（例如 SVG/图标数据），由宿主决定如何读取并传入界面（不是界面持久化状态）。

### 4.2 当前未提供（规划）

- 运行时内置的 storage / 偏好设置包；
- 自动/隐式会话状态快照、序列化与跨重启恢复（Instance store 仅用于同 Instance 的 HMR/Reload，Close 清空，`defineDevState` 仅显式粗粒度开发期能力）；
- 正式路由/页面栈包与转场（当前用可序列化 store 承载导航状态）；
- 跨实例共享的 JS store / Instance store；
- 原生 DevTools 面板/overlay/时间线、正式路由/页面栈包与转场、通用 Context 框架、hook-slot 组件状态迁移（后续 Phase 6/Backlog）；当前用可序列化 store 承载导航状态。

### 4.3 规划方向

| 阶段 | 规划能力 | 边界 |
| --- | --- | --- |
| **Phase 4（v0.4）** | 开发期粗粒度状态快照/注入契约（**已支持**） | 显式声明哪些状态可导出/注入；用于开发重载后恢复部分状态，不等同于模块级 HMR；生产持久化仍由宿主负责 |
| **Phase 5（v0.5）M1–M4** | 同 Session HMR 模块内核/组件树复用/state cell/Instance store+Provider/依赖传播、静态样式快刷、DevMode source map、opt-in DevTools 快照、CLI `dev --hmr` 增量工作流、DevBridge schema v2 HotUpdate/Reload fallback、发布剥离与真实窗口 smoke（**已支持，opt-in**） | 明确保留/重置/迁移规则与 opt-out；Instance store 限同 Instance 与 JSON 形状，Close 清空；样式仅内联静态 literal；source map 仅 DevMode HMR；发布用默认/`--release`（无 HMR/map）；无正式路由/storage 包/原生 DevTools 面板 |
| **Phase 6 / Backlog** | 可选持久化/storage 包、独立路由包 | 作为独立扩展提供声明式设置/偏好/快照存储；不改变 Runtime Core 默认不持久化的原则 |

除非显式使用 `createStore`/`Instance.Store()`（同一 Instance 的 HMR/Reload 保留，Close 清空）或 `EnableDevState`/`defineDevState` 快照，对外契约仍是：**`Reload` 默认重置 Session JS 状态；持久化由宿主负责**。详见 [hot-reload.md](./hot-reload.md) 与 [03-roadmap.md](./03-roadmap.md)。

## 5. 状态相关诊断

- `Instance.Diagnostics()`：返回 `{ID, State, ErrCode, Error, Stats, Reload, HotUpdate}` 快照；`State` 可为 `active` / `error` / `closed` / `idle`；`Reload` 含 Generation、Attempts、Successes、Failures、Rollbacks、最近成功/失败尝试与阶段。
- `Instance.ReloadStatus()`：单独返回 Reload 历史快照（Close 后仍可读取）。
- `Instance.HotUpdateStatus()`：单独返回 HMR 历史快照（Close 后仍可读取）；`Instance.Store().Diagnostics()` 返回 Instance store 版本重置/迁移诊断；Kernel stats（`__mygo_hmr_stats()`）含 `reevaluated`/`accepted`/`stateCells`/`stores`/`acceptErrors`。
- `Instance.Stats()`：当前 Session 的 `Nodes` / `Styles` / `Callbacks` / `PendingOps` / `DroppedOps` / `Batches` / `AppliedOps` / `Builds` / `Cleanups` / `Reloads` / `CanvasDraws` / `LiveCanvases` / `LiveShaders`，以及打开期间的 `Generation` / `ReloadAttempts` / `ReloadSuccesses` / `ReloadFailures` / `ReloadRollbacks`；Close 后全零。
- 生命周期测试重点：Reload/Close 后 Handle 归零、goroutine 与 disposer 清理、service/widget 清理次数、Stream 订阅不泄漏；混合成功/失败/取消 Reload 与 HMR 组件树复用/实例 store 保留/回滚/多实例隔离测试见 [hot-reload.md](./hot-reload.md)、[testing-and-performance.md](./testing-and-performance.md) 与 [`notes/phase5-m2-validation.md`](./notes/phase5-m2-validation.md)。
