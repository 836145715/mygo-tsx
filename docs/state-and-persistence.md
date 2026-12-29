# 状态与持久化

本文定义 mygo-tsx 的四层状态模型、`Instance` 隔离与共享、`Reload`/`Close` 行为、显式状态快照、Instance store/Provider 与同 Session HMR 状态边界，以及持久化现状与规划。线程与生命周期见 [02-architecture.md](./02-architecture.md)，热重载契约见 [hot-reload.md](./hot-reload.md)。

## 1. 四层状态模型

| 层 | 内容 | 生命周期 |
| --- | --- | --- |
| **1. 原生 UI 状态** | 焦点/滚动/输入法/编辑/展开/选择/动画（UI 线程） | 就地更新；节点卸载或 `Reload` 重建重置；HMR 复用节点保留 |
| **2. Session JS 状态** | signal/effect、组件局部状态、模块变量、闭包、事件监听 | `Reload` 默认重置；`createStore` 跨 Reload 保留；`EnableDevState` 恢复声明快照；HMR 按 §3.6；`Close` 丢弃 |
| **3. 宿主应用状态** | Go 宿主数据、Engine 注册表/缓存/Stream、module/service、Instance store Go 快照 | 宿主决定；`Reload` 保留宿主数据并重建 service/module；Instance store 跨同 Instance HMR/Reload 保留、`Close` 清空 |
| **4. 持久化状态** | 磁盘/数据库/配置/外部服务 | 宿主读写；运行时默认不读写 |

关键原则：**JS 状态默认不跨 `Reload` 保留**；跨会话数据放宿主状态/持久化层，经 `Props`、宿主模块/service、Instance store 或显式快照恢复。

## 2. Instance 隔离与共享

### 2.1 默认隔离

每个 `Instance` 拥有独立 Session（JS 事件循环、Handle/回调表、NodeRecord 树与清理栈）。同一产物被多个 Instance 加载时仅共享不可变代码/编译结果与 Engine 有界源码缓存；JS 运行时、signal 与节点树互不共享。一个 Instance 的错误、超时、关闭或 Reload 不影响其他 Instance；Engine 间注册表隔离，Node/Handle 与流 ID 不互通。

### 2.2 可显式共享的层

Engine 级注册表（`RegisterWidget/Module/Service`）与 `NewStream()` 对该 Engine 所有 Instance 可见，Stream 生命周期由宿主管理（`Close` Instance 不关闭 Stream）。跨 Instance Go 数据须由宿主加锁；module/service factory 每 Session 调用并新建实例（返回共享对象需宿主同步，不推荐）。编译缓存仅不可变代码/字节；外部存储由宿主处理并发/冲突。

### 2.3 同一 Instance 内：模块级 store

TSX 模块顶层每个 Instance 执行一次；共享状态放独立模块，组件 import 同一 signal/store：

```ts
// src/store.ts
import { signal } from "@mygo-tsx/core";

export const count = signal(0);
export const actions = {
  inc: () => count.update((n) => n + 1),
  reset: () => count.set(0),
};
```

组件侧只需 `import { count, actions } from "./store"` 并绑定 `onClick={actions.inc}` / `{() => "count=" + count.get()}`。也可把多个 signal/方法封装为对象/class；关键在模块只执行一次且不放进组件函数。模块级 store 在同一 Session 内跨页面切换保留，但 `Reload` 后随整 Session 丢弃且不跨 Instance 共享；组件卸载（`Show`/`For` 移除、节点卸载）销毁 owner 并执行其 `effect`/`onCleanup`。

### 2.4 跨 Instance 共享与注入

跨 Instance 数据放 Go（加锁）并通过 `RegisterModule`/`RegisterService` 暴露 `get/set`（示例见 [extensions.md](./extensions.md)）；重载后新 Session 重新读取。`MountOptions.Props` 仅首次 `Load` 注入，`Reload` 复用首次 `Props`；最新数据由宿主模块/service 或 Instance store 提供。高频推送用 `Engine.NewStream()`（宿主负责线程安全与 UI 投递）。`examples/launcher` 用 `sess.ID()` 隔离两个 Instance 的数据；typed-bindings 示例的 `Store` 每 Session 实例，Reload 后重置。

## 3. `Reload` 与 `Close` 行为

### 3.1 `Reload` 状态矩阵

| 层 | 成功 Reload 后 | 提交前任一阶段失败 | 提交后运行期失败 |
| --- | --- | --- | --- |
| 原生 UI 状态 | 随新根视图重建重置 | **保留旧 UI**（暂存 Session 丢弃） | 进入错误态；不自动回滚 |
| Session JS 状态 | 从初始状态开始；`createStore` 水合/迁移/重置，`defineDevState` 恢复声明快照 | **保留旧 Session 状态** | 新 Session 失败；显示错误卡片 |
| Instance store | 保留；新 Session 读 Go 快照按 `version`/`migrate`/`resetOn` 决定；写入先进 overlay，提交后生效 | **保留旧 store**；overlay 丢弃 | 保留已提交 store |
| 宿主/Module/Service | 宿主数据与 Engine 缓存/流保留；新 Session 先调新 factory，再清理旧 Session | 不触发旧清理；清理已构建新工厂临时实例 | 旧已清理；清理新失败实例 |
| 持久化状态 | 不自动变更 | 不变 | 不变 |

补充：旧 Handle 提交前失效，旧事件被丢弃计数；换装失败回滚时旧 Handle 仍有效。Reload 后重推窗口尺寸；错误卡片“重新加载”重载最近成功源码（不改变 `MountOptions`）。失败返回 `*protocol.ReloadError`，`Stage` 为 `source`/`archive`/`meta`/`module`/`compile`/`cancel`/`state`/`session`/`mount`/`swap`。每个 Instance 的 Instance store 隔离。

### 3.2 `Close` 状态矩阵

逻辑 Handle 立即失效，后续事件/op 丢弃；终止等待 JS 事件循环，Session JS 状态与回调表释放；UI 清理异步投递（disposer/`ui.OnCleanup`、Widget `OnDispose`、流订阅清理、节点卸载；`Done()`/`Wait(ctx)` 等待排空）；HostSession `OnCleanup`、Service `Close`/`Dispose` 运行，该 Instance 的 Instance store 清空并标记关闭。其它宿主 Go 数据与 Engine 级 Stream/注册表不受 `Close` 影响，由宿主显式释放（如 `stream.Close()`）。

### 3.3 开发态建议

临时输入/选中/展开放 JS signal；跨重载的页面/路由状态放 `createStore`；跨重载/跨实例业务状态放宿主 Go；长期数据放宿主存储。重载恢复靠宿主模块/service、`createStore`/`Instance.Store()` 或显式快照；清理放 `HostSession.OnCleanup`/service `Close`/`Dispose`/Widget `OnDispose`/HMR `hot.dispose` 或 `__hmr_dispose`，Engine 级资源由宿主管理。不要依赖 JS 临时状态持久化：默认 `Reload` 重置未声明 JS 状态，Instance store 值需 JSON 形状、`Close` 清空。

### 3.4 显式状态快照/注入（v0.4，可选）

`EnableDevState(DevStateHooks{ExportHost, ImportHost})` + TSX `defineDevState({ snapshot, restore })` 提供开发期粗粒度、声明式恢复；也可手动 `ExportDevState`/`RestoreDevState`（`DevStateSnapshot{Host, JS, Generation}`），`DisableDevState` 恢复默认重置。只恢复显式声明字段，不承诺模块级 HMR/自动依赖图；失败返回 `ReloadError` stage `state` 并保留旧 Session。契约与示例见 [hot-reload.md](./hot-reload.md) §3.2。

### 3.5 Instance store / Provider（Phase 5 M2）

`createStore` 是跨 HMR/Reload 的显式键控状态容器，`defineDevState` 作为独立粗粒度 Reload 快照入口兼容保留：

```tsx
import { createStore, useStore } from "@mygo-tsx/core";
const counter = createStore("app/counter", () => 0, { version: 1 });
const route = createStore("app/route", () => ({ page: "home", stack: ["home"] }), { version: 1 });
const ephemeral = createStore("app/ephemeral", () => 0, { version: 1, resetOn: "reload" });
const c = useStore<number>("counter") || counter; // 或由 StoreProvider 按名称解析
```

`Store<T>` 提供 `get/peek/set/update/reset/subscribe`，注册在 Session 级注册表；跨 Reload 通过 Go `Instance.Store()` 水合（`Get/Set/SetVersion/Delete/Reset/Clear/Snapshot/Restore/Diagnostics`；写入经事件循环异步通知活动 JS，宿主读取不阻塞）。`resetOn:"hmr"|"reload"|"never"`（默认 `"never"`）；版本不匹配调用 `migrate(value, fromVersion, toVersion)`，无 `migrate` 或抛错则重置并记录诊断。Reload 暂存 Session 的 store 写入进入 overlay，失败/取消丢弃；HMR 失败事务回滚 store 注册表，提交前不向 Go 同步；`Close` 清空 store。TSX `resetStore`/`resetAllStores`，宿主 `Delete/Reset/Clear`。`StoreProvider` 按名称提供 store（`useStore` 沿父链回退 Session 注册表），HMR 重渲保留挂载 scope；非通用 Context。无正式路由包，`{page, stack}` 放可序列化 `createStore` + `StoreProvider` 跨 HMR/Reload 保留；值需 JSON 形状，跨实例不共享，不是生产持久化/存储包。

### 3.6 同 Session HMR 状态边界（M1–M4，Unreleased/opt-in）

保留：未变模块；顶层直接命名 `signal()` 的 state cell（`initHash` 与传递依赖 hash 未变时）；未变 HMR proxy 实例/子树（身份+key+props 浅比较+签名未变）；`Show` 同分支与 `For` keyed 行内未变子组件；Instance store；复用路径的节点 ID 与原生控件。重置：组件代码/props/key 变化导致重渲/重挂（本地 signal 重置，旧 effect/`onCleanup`/事件清理）；模块顶层初始化或依赖 hash 变化（state cell 重建并触发重渲）；`Show` 切换、`For` 行增删；`resetOn` 命中的 store；Reload 时未使用 `createStore` 的 JS 状态。不保证：hook-slot/类组件局部状态迁移、模块顶层非 signal 变量/副作用自动保留或撤销、组件挂载子项抛错的原子回滚、变量/动态/跨模块样式提取与原生 DevTools 面板、`dev` watcher 监听入口目录外的工作区包源码（`TransformFSHMR` 已支持通过 `PackageSource` 打包 `mygoui-tsx` 等工作区包）。完整规则见 [hot-reload.md](./hot-reload.md)。

## 4. 持久化：当前与规划

### 4.1 当前已支持

宿主负责持久化（任意 Go 存储；运行时默认不读写），通过 `RegisterModule`/`RegisterService`（`context.Context` 首参自动异步 Promise 并在 Reload/Close 取消）暴露；`MountOptions.Props` 初始化，`Reload` 复用首次 `Props`。开发期可选显式状态快照（`EnableDevState` + `DevStateHooks` + `defineDevState` 与手动导出/注入）；Instance store/Provider（M2）跨 HMR/Reload 保留、`Close` 清空；同 Session HMR（M1–M4，Unreleased/opt-in）按边界保留未变模块/state cell/未变实例与节点/store，样式变更只更新节点 style 并保留本地 signal，失败事务回滚；默认/`--release` 无 HMR bootstrap/source map。错误/诊断不自动落盘；`.mygopkg` 的只读 `resources/` 由宿主读取，不是界面持久化状态。

### 4.2 当前未提供（规划）

运行时内置 storage/偏好设置包；自动/隐式会话状态快照与跨重启恢复（Instance store 仅同 Instance HMR/Reload，`Close` 清空；`defineDevState` 仅显式开发期能力）；跨实例共享的 JS store/Instance store；正式路由/页面栈包与转场；原生 DevTools 面板/overlay/时间线、通用 Context、hook-slot 组件状态迁移。

### 4.3 能力状态与后续方向

- **Phase 4（v0.4.0，已支持）**：开发期显式粗粒度状态快照/注入；不等同于模块级 HMR。
- **Phase 5（M1–M4，Unreleased，opt-in 已支持）**：同 Session HMR 内核/组件复用/state cell/Instance store+Provider/依赖传播、静态样式快刷、DevMode source map、opt-in DevTools、`dev --hmr`、DevBridge fallback、发布剥离与真机 smoke；Instance store 限同 Instance 与 JSON 形状、`Close` 清空；样式仅内联静态 literal；source map 仅 DevMode HMR；发布用默认/`--release`；无正式路由/storage 包/原生 DevTools 面板。
- **Phase 6 / Backlog**：可选持久化/storage 包、独立路由包。

对外契约：除非显式使用 `createStore`/`Instance.Store()` 或 `EnableDevState`/`defineDevState`，**`Reload` 默认重置 Session JS 状态；持久化由宿主负责**。详见 [hot-reload.md](./hot-reload.md) 与 [03-roadmap.md](./03-roadmap.md)。

## 5. 状态相关诊断

`Instance.Diagnostics()` 返回 `{ID, State, ErrCode, Error, Stats, Reload, HotUpdate}`；`ReloadStatus()`/`HotUpdateStatus()` 返回历史快照（Close 后可读）；`Instance.Store().Diagnostics()` 返回版本重置/迁移诊断；Kernel stats 含 `reevaluated`/`accepted`/`stateCells`/`stores`/`acceptErrors`。`Instance.Stats()` 含 `Nodes`/`Styles`/`Callbacks`/`Ops`/`Builds`/`Cleanups`/`Reloads`/`Canvas`/`LiveShaders` 与打开期间 Reload/HMR 计数和 `Generation`（Close 后全零）。生命周期测试重点：Reload/Close 后 Handle 归零、goroutine/disposer/清理次数、Stream 订阅不泄漏；见 [hot-reload.md](./hot-reload.md) 与 [testing-and-performance.md](./testing-and-performance.md)。
