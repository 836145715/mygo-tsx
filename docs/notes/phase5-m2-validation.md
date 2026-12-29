# Phase 5 M2 验证记录 · 状态边界与组件树复用（HMR）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-29 |
| 阶段 | Phase 5 / M2（仅 M2；M1 全部能力保留，M3–M4 未实现） |
| 环境 | Windows 11 amd64；Go 1.27.3；moejs `v0.1.1`；MyGo `v1.0.0-beta.17`；esbuild `0.28.2`；Node 23 |
| 关联文档 | [`phase5-hmr-design.md`](./phase5-hmr-design.md)、[`phase5-m1-validation.md`](./phase5-m1-validation.md)、[`../hot-reload.md`](../hot-reload.md)、[`../state-and-persistence.md`](../state-and-persistence.md)、[`../03-roadmap.md`](../03-roadmap.md) |
| 代码提交 | `761a7a4` core/runtime/reconciler、`469ce76` compiler/cli、`a11b287` mygotsx Instance store、`58dd49c` tests |

## 1. 范围与结论

M2 目标（设计 §8）：**父/子组件重渲染时未变实例保留；Instance store/Provider 与路由状态可保持；accept/dispose/依赖传播规则生效；失败语义文档化**。本里程碑只实现 M2，不包含 M3（样式快刷、source map、DevTools）或 M4（CLI `dev --hmr` 全链路、DevBridge `HotUpdate` 适配、真实窗口跨 HMR 长稳/发布）。

已落地并验证：

1. **组件/节点树复用**：HMR 父组件重渲时按描述符树 reconcile 旧 entries：同类型/同 key 的 host/text 节点原地复用（节点 ID 保留、props/style/事件重新绑定且事件 callback ID 稳定）、未变子组件 proxy（proxy 身份 + key + props 浅比较 + 签名未变）完全不触碰、props 变化子组件原地重渲、key/组件变化只重挂受影响子树；支持新增/删除/移动、`Show` 条件分支（同分支复用时 reconcile 子组件）、`For` 行（keyed 复用/行内容重渲并 reconcile 嵌套组件）、`Dynamic` 内部 proxy 与 `StoreProvider` scope。
2. **顶层状态单元（state cell）**：Go compiler 与 CLI HMR 构建把模块初始化阶段直接导入的顶层 `signal(...)` 调用包装为 `__mygo_hmr_state(siteId, () => signal(...))`；运行时按 `(moduleId, siteId)` 存取，`initHash` 与传递依赖 hash 均未变时保留值；`initHash` 或依赖变化时重置，并通过模块 `stateEpoch` 混入组件签名触发引用它的组件重渲。事务快照/回滚/删除清理覆盖 state cells。
3. **Instance store / Provider（Go + TS API）**：Go `Instance.Store()` 线程安全、JSON 形状、跨同 Session HMR 与 `Reload` 保留、`Close` 清理、版本/迁移/诊断/宿主注入读取；TS `createStore`/`resetStore`/`resetAllStores`/`listStores`/`StoreProvider`/`useStore`；`createStore` 默认跨 HMR/Reload 保留，支持 `version`/`migrate`/`resetOn:"hmr"|"reload"|"never"`；`Reload` 通过会话暂存 overlay 提交，失败丢弃新 Session 写入；`defineDevState` 保留为独立的粗粒度 Reload 快照入口。
4. **依赖图失效传播与 hot API**：kernel 基于模块 `deps` 维护反向依赖，按变化模块/新增/删除向上传播到 importer，直到 accept 边界或入口；支持 `import { hot } from "@mygo-tsx/core/hmr"` 的 `hot.accept(...)`、`hot.dispose(cb)`、`hot.data`、`hot.decline()`；无 accept 时 importer 以已注册 factory 按拓扑顺序重求值（`ReevaluatedModules`），接受边界不重求值并回调带上下文；旧 generation 在成功提交后 dispose，支持跨代 `data`；旧 `__hmr_dispose` 兼容保留。
5. **失败语义与回滚**：编译/元信息/能力失败不变；模块（含传播重求值）求值失败由事务回滚注册表/facade/proxy/签名/处理器/hot.data 引用/state cells/store 注册表，新增模块移除，不执行 dispose/accept，旧 UI 保持可交互；组件渲染抛错保留旧分支并显示错误卡片，后续修复更新成功可清理错误态恢复；dispose/accept 回调异常上报并计数但不回滚已提交更新；顶层任意 JS 副作用仍不自动撤销。
6. **路由状态验证**：仓库仍不引入正式路由包；以 `createStore("app/route", ...)` 承载可序列化 `{page, stack}` 导航状态并通过 `StoreProvider`/`useStore` 提供给组件，测试验证导航状态与页面栈在 HMR 与 `Reload` 后保留，`Show` 驱动页面切换。

## 2. 实现模块与 API

### 2.1 core 组件树复用（`packages/core/src/host/`）

- **`host/entries.ts`**：entries 增加稳定身份元数据（`entryKind`/`key`/`componentFn`/`componentProps`/`renderOwner`）；`HostNode` 记录 create op 的 `dynamicKeys`/`hasDynamicChildren`、`boundKeys` 与稳定 `eventBindings`；`Owner.disposeCleanups()` 支持只释放节点绑定而不销毁节点身份/子 entries；新增 `ProviderEntry`、Show/For 的 `reconcileCapable` 标记。
- **`host/props.ts`**：从原 mount 逻辑拆分 `prepareHostProps`/`bindHostProps`/`prepareTextValue`/`bindTextNode`，供初始挂载与节点复用共享；事件按 event 复用同一 callback ID，事件移除发送 `removeEvent`（`bridge-ops` 新增 `opRemoveEvent`）。
- **`host/mount.ts`**：HMR 树挂载模式下（`enterHmrMount`）host 节点在 create op 动态列表中包含所有初始 prop key 与 `children` 动态标记（opt-in，仅 HMR 路径；非 HMR create op 保持原样），并给 plain component 分离 `renderOwner`（组件自身 effects/cleanup）与稳定 entry（子组件 owner）；`Show`/`For` 挂载 effect 可复用（`installShowEffect`/`installForEffect`/`createForRow`），`Dynamic` 通过组件描述符挂载以纳入 proxy 实例跟踪；新增 `mountProviderEntry`。
- **`host/reconcile.ts`**：
  - `reconcileChildrenInto(value, oldEntries, parentHost, parentOwner, options)` 将新渲染描述符（数组展开、fragment/text/host/component/show/for/dynamic/provider）与旧 entries 匹配：
    - **HMR proxy**：`proxy === norm.component`、key 相等；props 浅比较且签名未变 → 原样返回（不调用组件函数、不触碰子树）；props 变化或签名变化 → 更新 `inst.props` 后 `renderHmrInstance`（本地 signal 重置，旧 renderOwner cleanup 执行）；key/组件变化 → dispose 旧 entry 并挂载新实例。
    - **plain component**（核心组件/本地非 proxy 组件）：同函数 + key 匹配；props 浅相等 → 原样复用；props 变化 → 在分离 `renderOwner` 下重渲染并 reconcile 子 entries（渲染抛错保留旧分支并记录错误）。
    - **host/text 节点**：同类型/kind/key；复用节点 ID，重建 props/style/event 绑定；缺失 prop 重置；如果新 props 引入 create op 未标记过的 key（或给原无动态 children 的 host 增加 children），返回 `null` 回退为替换该 entry（其子树重挂）。
    - **Show**：条件仍为同一真值时用新 children/fallback 描述符 reconcile 原分支（保留嵌套子组件状态）；条件切换时挂载新分支并 dispose 旧分支，重新安装响应式 effect。
    - **For**：重新求值 items，keyed 行复用稳定 row/entries；行内容按新 render 描述符 reconcile 嵌套子组件；移除行 dispose entries/renderOwner/owner；重排通过 `HostNode.syncChildren` 发出最小 `insertChild` 移动 op。
    - **Dynamic**：复用动态容器并按组件/值描述符 reconcile 内部（HMR proxy 可被跟踪复用）。
    - **Provider**：store 映射不变时保留 scope 并 reconcile 子项；映射变化回退为替换 Provider entry。
  - `renderHmrInstance`：组件函数在独立 `Owner(entry)` 下执行并恢复捕获的 Provider scope；成功时 dispose 旧 `renderOwner`（仅组件自身 effects/cleanup），reconcile 子 entries（owner 为稳定 entry）；组件函数抛错时保留旧分支/旧 UI 并执行 `reportError`，记录当前签名避免重复尝试，后续签名变化可恢复。
  - `rerenderHmrChangedInstances` 统计本次更新中实际重渲的既有实例数；`disposeHmrModuleComponents` 保持 M1 语义。
- **`reactive.ts`**：`Owner.disposeCleanups()` 分离直接 cleanups/effects 释放与子 owner 递归 dispose。

### 2.2 顶层 state cell（`packages/core/src/hmr/state.ts`、`compiler/hmr_state.go`、`packages/cli/src/hmr-state.mjs`）

- **编译期**：Go/CLI 对称词法扫描器识别 `import { signal [as alias] } from "@mygo-tsx/core"`，在模块顶层（排除 component 段、`function` 声明/函数表达式体、箭头函数体/表达式体、class 体）把直接调用 `signal(...)` 改写为：
  ```js
  __mygo_hmr_state(siteId, () => signal(...))
  ```
  并在文件头注入 `import { __mygo_hmr_state } from "@mygo-tsx/core";`；siteId 按源码顺序稳定编号。`initHash` 仍基于原始源码（组件段之外）计算，不因注入改变。
- **运行时**：`__mygo_hmr_state(siteId, init)` 在 kernel 求值上下文（`moduleId`/`initHash`/`depsSig`）下按 `moduleId#siteId` 存取；满足 `prev.initHash === initHash && prev.depsSig === depsSig` 时直接返回旧值（不重新调用初始化），否则调用 `init()` 覆盖并记录新签名。
- **依赖签名**：`depsSig` 递归包含直接 deps 的 `id=hash` 与其传递依赖签名（模块图无环）；依赖变化时传播重求值的 importer 自动看到新 `depsSig` 并重置 cell。
- **组件失效联动**：kernel 记录模块是否使用 state cell 与 `stateEpoch`；当模块 `initHash` 或 `depsSig` 变化且模块使用 cell 时递增 `stateEpoch` 并混入组件签名（`initHash|componentHash|stateN`），驱动引用该 cell 的组件重渲，避免旧闭包继续读取旧 signal。
- **事务与清理**：kernel `begin` 快照 cells，`abort` 恢复；提交时裁剪签名不匹配的残留 cell；删除模块时删除其 cells。
- **边界**：仅覆盖模块初始化阶段按名（含别名）直接导入并直接调用的 `signal()`；命名空间调用 `core.signal(...)`、经变量/高阶传递的调用、`memo`/`effect` 等其它原语、组件/helper/箭头函数内部的 signal 不包装。`createStore` 状态由 store 注册表/Instance store 保持；`defineDevState` 仍只服务 Reload 显式快照。

### 2.3 Instance store / Provider（`store.go`、`reconciler/store.go`、`runtime/bridge.js`、`packages/core/src/store.ts`）

**Go（`mygotsx`）**：

```go
type StoreEntry struct { Version int; Value any }
type StoreDiagnostics struct {
    VersionResets, MigrationErrors, Total uint64
    LastKey, LastReason string
}
func (ins *Instance) Store() *InstanceStore

func (s *InstanceStore) Get(key string) (StoreEntry, bool)
func (s *InstanceStore) Value(key string) (any, bool)
func (s *InstanceStore) Keys() []string
func (s *InstanceStore) Set(key string, value any) error
func (s *InstanceStore) SetVersion(key string, version int, value any) error
func (s *InstanceStore) Delete(key string) bool
func (s *InstanceStore) Reset(key string) bool
func (s *InstanceStore) Clear()
func (s *InstanceStore) Snapshot() map[string]StoreEntry
func (s *InstanceStore) Restore(snapshot map[string]StoreEntry) error
func (s *InstanceStore) Diagnostics() StoreDiagnostics
```

- 值必须为 JSON 形状（`json.Marshal` 校验/深拷贝）；`Get`/`Value`/`Snapshot` 返回拷贝；`Set` 沿用已有 entry version（新 key 默认 1），`SetVersion` 显式指定。
- **生命周期**：`Instance.Load`/`Reload` 初始化同一个 store；同 Session HMR 直接使用当前 Session；`Close` 清空并标记关闭（之后 `Set` 返回 `protocol.ErrClosed`，`Get` 为空，历史 `Diagnostics` 仍可读）。
- **Reload 暂存**：新 Session 通过 `sessionStoreBinding` overlay 读写（base 为共享 store），只有 `Mount`/换装成功后才 `Commit()` 应用 overlay 并切到直写模式；任何失败/取消丢弃 overlay，旧 Session 与旧 store 不受影响。
- **宿主注入/读取**：JS `createStore` 初始化或变更时通过 bridge `storeSnapshot`/`storeContext`/`storeSet`/`storeDelete`/`storeDiagnostic` 同步到 Go store；宿主 `Store().Set`/`SetVersion` 更新后通过 `Script.PostCall("__mygo_store_apply", ...)` 异步通知活动 Session 的已注册 store（未注册 key 在下次 createStore 时由 `storeSnapshot` 水合）；`Delete`/`Reset` 通过 `__mygo_store_reset` 重置已注册 store。旧产物缺少该 hook 时静默跳过（best effort）。
- **版本冲突/迁移诊断**：JS 侧检测 `stored.version !== options.version`：有 `migrate` 则调用，抛错/缺失均重置为 initial 并 `storeDiagnostic` 上报；Go `InstanceStore.Diagnostics()` 返回累计 `VersionResets`/`MigrationErrors`/`LastKey`/`LastReason`（不写入 Session error、不弹错误卡片）。

**TS（`@mygo-tsx/core`）**：

```ts
export type StoreResetOn = "hmr" | "reload" | "never";
export interface StoreOptions<T> {
  version?: number; // 默认 1
  migrate?: (value: any, fromVersion: number, toVersion: number) => T;
  resetOn?: StoreResetOn; // 默认 "never"（HMR 与 Reload 都保留）
}
export interface Store<T> {
  readonly key: string; readonly version: number;
  get(): T; peek(): T;
  set(value: T | ((prev: T) => T)): void;
  update(fn: (prev: T) => T): void;
  reset(): void;
  subscribe(fn: (value: T) => void): () => void;
}
export function createStore<T>(key: string, initial: T | (() => T), options?: StoreOptions<T>): Store<T>;
export function resetStore(key: string): boolean;
export function resetAllStores(): void;
export function listStores(): string[];
export function StoreProvider(props?: any): unknown;
export function useStore<T>(store: Store<T>): Store<T>;
export function useStore<T = any>(key: string): Store<T> | undefined;
```

- **注册表跨 HMR 稳定**：模块求值重跑时同 key `createStore` 返回既有 handle/signal；不重建 signal/订阅；若同 Session 内 options 的 version/resetOn 改变则按持久化版本变更处理（migrate 或 reset + 诊断）。
- **初始值/水合顺序**：读取 Go 快照与 `storeContext()`（`mode:"load"|"reload"`）；`resetOn:"reload"` 在 Reload 新 Session 忽略旧值；否则按版本匹配/迁移/重置；无持久值则调用 initial。只有 JSON entry 与上次同步值不同才回写 Go，避免 Reload 暂存无谓覆盖并发旧 Session 状态。
- **HMR 事务积分**：kernel 事务期间挂起 Go 同步，`abort` 恢复注册表/值/配置并丢弃新 store，`commit` 才同步脏 key；`resetOn:"hmr"` 在成功提交时重置为 initial 并通知订阅/同步 Go。
- **Provider 作用域**：`StoreProvider` 接受单个 `store`（按其 `key` 暴露）或 `stores` 名称映射；`jsx` 将 `<StoreProvider>` 直接规范化为 `provider` 描述符；`useStore(key)` 沿当前 scope 链查找并回退到 Session 注册表（已创建的同 key store），`useStore(store)` 原样返回；HMR 实例在挂载时捕获 scope，重渲时恢复，使父级 Provider 下的子实例在后代 HMR 更新中仍能解析同一 store。
- **与 `defineDevState` 的关系**：二者独立且可并存。`defineDevState` 继续是 Phase 4 的显式粗粒度 Reload 快照/注入（默认 Reload 不保留未声明 JS 状态）；Instance store（`createStore`）是 M2 的结构化键控状态容器，默认跨 HMR/Reload 保留，不依赖 `EnableDevState`；两者共同遵守 `Reload` 失败不提交、Close 清理与序列化边界。

**路由/导航最小验证**：无正式路由包；以 `createStore("app/route", () => ({ page, stack }), { version: 1 })` 存可序列化导航状态，`StoreProvider`/`useStore` 注入，`Show` 按 `route.page` 切换页面；测试验证导航点击、HMR 组件更新与 Reload 后 route/pageStack 保留，以及 `resetOn`/版本重置/Close 清理。

### 2.4 依赖图传播与 hot API（`packages/core/src/hmr/kernel.ts`、`packages/core/src/hmr/api.ts`）

- **构建入口**：`@mygo-tsx/core/hmr` 在 HMR artifact 中由 kernel 的 `require` 拦截，返回每模块稳定 `hot` 命名空间；模板/Go compiler 将该 specifier 视为内置（不登记为 host external）。非 HMR（legacy）构建通过 `packages/core/src/hmr/api.ts` 打包惰性 no-op `hot`；compiler `registerCoreVirtuals` 提供最小 legacy shim。
- **API**：
  ```ts
  hot.accept() / hot.accept(cb?) / hot.accept([], cb?)       // 自接受边界（空 deps = 自身变化）
  hot.accept(["./store"], cb?)                               // 接受指定依赖变化边界
  hot.dispose((data) => { /* 旧 generation 清理；data 可传递给新代 */ })
  hot.data                                                   // 跨代共享数据对象/值
  hot.decline()                                              // 清除当前代 accept 处理
  ```
  `cb(ctx)` 的 `ctx`：`{ moduleId, dependency: string|null, self: boolean, generation, updatedModules, addedModules, removedModules, data }`；依赖 spec 相对模块 ID 解析为稳定模块 ID。
- **传播规则**：
  1. 直接更新/新增/删除模块先按 payload 求值新 factory 并替换代理 target/signature。
  2. 从变化源沿反向依赖（由当前 `meta.deps` 构建）向上传播：
     - 源模块 `selfAccept` → 触发 self accept 通知并停止向 importer 传播；
     - importer 已在本事务直接更新/新增 → 不再重复重求值；
     - importer 接受该依赖 → 记录 dep accept 通知并停止穿过该 importer 传播；
     - 否则 mark importer 受影响：快照旧 generation、重置当前代 handlers、把该 importer 也加入传播队列，最终按依赖拓扑顺序用已注册 factory 重新求值（`ReevaluatedModules`）。
  3. 入口没有 importer，传播自然到入口结束；没有 accept 的链会使 importer 一路重求值（状态单元依赖签名变化 → 重置/触发组件重渲）。
  4. 新增模块只进入新增集合；删除模块从注册表移除并对其旧代执行 dispose。
- **hot.data / dispose 时序**：新模块 factory 先求值（注册新代 handlers；`hot.data` 指向跨代数据），全部受影响模块求值成功后提交：删除 removed 模块 → 对 changed/re-evaluated/removed 旧代执行 `hot.dispose(data)` 与旧 `__hmr_dispose` → 执行 accept 回调 → 提交 store 事务/裁剪 cells/rerender 组件/清理 removed 组件。失败事务不调用 dispose/accept。`hot.dispose` 回调拿到的 `data` 即当前 `rec.data`（跨代对象传递）；新模块在顶层求值阶段若直接读 dispose 写入的值可能早于提交，推荐在组件渲染/accept 回调中读取 `hot.data`。
- **结果字段**（`Instance.HotUpdate` / `Session.ApplyHotUpdate` 的 `HotUpdateResult`）：
  - `UpdatedModules`：payload 直接变化的既有模块；
  - `AddedModules` / `RemovedModules`：新增/删除模块；
  - `ReevaluatedModules`：因依赖传播重求值的 importer（不含直接更新模块）；
  - `AcceptedModules`：接受边界通知，格式 `"selfModule"`（自接受）或 `"importer<-dependency"`；
  - `DisposedModules`：执行过旧代 dispose 的模块（变更、重求值、删除）；
  - `RerenderedComponents`/`PreservedInstances`/`RenderFailures`/`RolledBack` 保持与 M1 语义兼容（`RerenderedComponents` 统计本次更新中既有实例重渲次数，新挂载初始渲染不计）。
- **统计**：`__mygo_hmr_stats()` 增补 `reevaluated`/`accepted` 结果与 `acceptErrors`、`stateCells`、`stores`（key/version/resetOn 无 raw value）、模块 `selfAccept`/`acceptSpecs`。

### 2.5 编译器/CLI/包装入口

- `compiler.TransformFSHMR` 在 esbuild transform 前对源码做 state cell 注入；模块 `Code`/`Hash` 基于注入后代码，`initHash`/组件段基于原始源码；`@mygo-tsx/core/hmr` 与 `@mygo-tsx/core`/`jsx-runtime` 一样视为内置。
- CLI `build --hmr` 镜像同一注入（`packages/cli/src/hmr-state.mjs`），并解析 `@mygo-tsx/core/hmr`（legacy build 解析到 `packages/core/src/hmr/api.ts`；HMR 构建工厂由 kernel 拦截）。
- HMR bootstrap 与 legacy 包装入口导出 `__mygo_store_apply`/`__mygo_store_reset` 以支持宿主 store 注入；`__mygo_hmr_state`/`__mygo_store_*` 在 `@mygo-tsx/core` 类型声明中标注 `@internal`，导出面与 `.d.ts` parity 检查同步（`check:drift` 6/6）。
- `@mygo-tsx/core/package.json` 增加 `./hmr` 导出与 `hmr.d.ts` 类型。

## 3. 状态保留/重置规则（M2 契约）

| 状态类别 | 同 Session HMR | 整 Session Reload | Close | 备注 |
| --- | --- | --- | --- | --- |
| 未变模块的模块级状态（含未重求值模块/独立 store 模块） | 保留（不重求值） | 默认重置；Instance store 另行保留 | 丢弃 | 仍在变化模块中用 `signal()` 初始化时见下一行 |
| 变化模块顶层 `signal()` state cell | `initHash` 与传递依赖 hash 均未变（典型为仅改组件函数体）→ 保留值；初始化代码或依赖变化 → 重建 signal/重置值并（若模块使用 cell）递增 `stateEpoch` 触发其组件重渲 | 重置（新 Session 无旧 cell；store 除外） | 丢弃 | Compiler/CLI 仅包装模块顶层直接命名的 `signal()`；非 signal 顶层变量/依赖副作用不自动保留/撤销 |
| 未变组件实例/子树（HMR proxy 身份 + key + props 浅相等 + 签名未变） | 保留（不调用组件函数，本地 signal/effect/子节点/节点 ID 保留） | 重置 | 丢弃 | 父组件重渲时同样复用；`HostNode` 事件 callback ID 稳定 |
| 变化组件/变化 props/变化 key 的实例 | 重渲染或重挂载：本地 signal 重置、旧 `renderOwner` effects/`onCleanup`/事件解绑清理；props 变化时子树的未变孙组件继续 reconcile 复用 | 重置 | 丢弃 | 不支持 hook-slot/类组件局部状态迁移；需持久则提升到 store/Instance store |
| 模块非组件导出/helper | 变化模块 facade live getter 更新；受影响 importer 传播重求值或 accept 边界保留 | 重置 | 丢弃 | 依赖变化时 importer 组件签名只随自身组件/initHash/stateEpoch 变化 |
| 组件 effect / `onCleanup` / 事件回调 | 旧 renderOwner dispose 时执行 cleanup；新渲染创建新 effect/回调；事件绑定按 event 复用 callback ID | 旧 Session 关闭时 cleanup | 清理 | 未变子组件不触发 cleanup；不残留旧 effect/订阅 |
| `Show` 分支子组件 | 条件真值不变时 reconcile 保留；条件切换时旧分支 dispose、新分支挂载 | 重置 | 清理 | 分支切换会重置分支内子组件本地状态 |
| `For` 行 | keyed 行复用/移动；行内容更新时 reconcile 嵌套子组件；移除行 dispose | 重置 | 清理 | 行 render 函数自身 effects 在行更新时重建；嵌套未变组件保持 |
| 原生节点/NodeRecord 状态（焦点/滚动/输入法等） | 未变/复用 host 节点保留节点 ID 与原生控件实例；替换节点（类型/key/新增未标记 prop/children）重建并重置 | 全部重建 | 销毁 | HMR 树 host 初始 props 全部标记 dynamic 以支持原地 setProp |
| Instance store / `createStore` | **默认保留**（同 Session 注册表稳定；`resetOn:"hmr"` 则重置） | **默认保留**（经 Go InstanceStore 水合；`resetOn:"reload"`、版本冲突无 migrate 或 migrate 抛错则重置；migrate 成功则迁移） | 清空 | 值需 JSON 形状跨 Reload/宿主；同 Session HMR 可保存任意 JS 值直到同步失败/Reload |
| 路由/导航状态 | 若由 Instance store 承载可序列化 route/pageStack 则保留 | 同左（依赖 store 保留规则） | 清空 | 当前无正式路由包；示例/测试用 store + Provider |
| 宿主 Go 状态 / Engine Stream / Service | 同 Session 保留（HMR 不重建 Session） | Go 宿主数据/Engine stream 保留；Session service/host module 重建 | 宿主自行管理 | 与 Phase 4 契约一致 |
| `defineDevState` 显式 JS 快照 | 不参与 HMR（HMR 用 store/state cell） | 仅在 `EnableDevState` 时按 Phase 4 规则导出/注入 | 清理 | 兼容保留，独立于 Instance store |
| 组件渲染失败 | 保留旧分支/旧 UI 状态，记录错误卡片/`Instance.Err()`、`RenderFailures>0`；后续签名变化成功重渲可恢复并清理错误态 | 换装前失败保持旧 Session；换装后运行期错误进入错误态 | — | 与 M1 一致；本轮新增子组件通过 props 变化失败/恢复测试 |
| 失败更新后的注册表/状态 | 事务回滚注册表/facade/proxy 签名/处理器/hot.data 引用/state cells/store 注册表与延迟同步；已提交的顶层 JS 副作用不可撤销 | 暂存 Session 丢弃；store overlay 丢弃 | — | 顶层避免副作用，资源用 `hot.dispose`/`__hmr_dispose` 清理 |

## 4. 失败语义与保证

- **编译/元信息/能力失败**：在扰动 Session 前失败，不执行脚本，注册表/UI/世代不变。
- **模块求值失败（直接或传播重求值）**：kernel `end()` 抛错由脚本 catch 调用 `abort()`：恢复全部被触碰模块快照（hash/initHash/meta/factory/rawExports/values/proxies targets/signatures/renders/evalCount/handlers/hot.data 引用/depsSig/stateEpoch）、删除事务新增模块、恢复 state cells 与 store 注册表（并丢弃延迟 bridge 同步），**不执行**旧代 dispose、accept 回调、store 提交与组件重渲；旧 UI 保持可交互，`RolledBack=true`、世代不推进。
- **组件函数渲染失败**：`renderHmrInstance` 在提交前先调用组件函数，抛错则丢弃新 renderOwner、保留旧 children/UI 分支、上报错误（错误卡片 + `Instance.Err()` + `RenderFailures`），并记录已尝试签名避免无关更新重复重试；后续签名变化/新 props 重渲成功可清理可恢复错误态（`HotUpdate` 仅在 `RenderFailures==0` 时清理）。
- **组件挂载子项失败**：延续 M1 边界，替换该实例分支、记录失败；后续可重渲恢复。
- **dispose/accept 回调异常**：在成功提交阶段捕获并 `reportError`，分别计入 `disposeErrors`/`acceptErrors`；不回滚已提交注册表/UI；不影响其它回调继续执行。
- **传播重求值失败**：与直接模块求值失败同一事务回滚（直接更新模块的旧 target/签名也一并恢复）。
- **超时/内存超限**：`RunClassicScript` fatal 标记 Script failed；HMR 不能继续，应 `Reload`；事务可能留在打开状态，旧 Session 需丢弃。
- **已 disposed/removed 模块安全**：removed 模块从注册表移除后调用旧代 dispose 与组件实例清理；重复删除/重复 dispose 不重复触发；dispose 异常被隔离。旧 `__hmr_dispose` 仍与 `hot.dispose` 一并执行。
- **不可保证**：失败模块在抛错前已执行的任意顶层 JS 副作用（全局变量、未登记的 timer/订阅、原生句柄）无法自动撤销；需要 `hot.dispose`/显式清理补偿、避免顶层副作用或失败后 `Reload`。

## 5. 测试与验证证据

### 5.1 新增/更新测试

- **core Node（`packages/core/test/hmr-m2.test.mjs`，由 `npm run test:core` 运行）**：
  - 父组件 HMR 更新：未变子 proxy/节点 subtree 复用（无 `createNode`、节点 ID 保留、父文本 setProp 更新、子本地 signal 保持、renders 计数仅父+1）。
  - props 变化（仅变化子组件重渲重置本地状态，未变 sibling 保留）、key 变化（仅受影响 key 重挂、其它保留）、keyed 重排（复用节点 + `insertChild` 移动）、删除（`removeChild` + cleanup）与保留 sibling 状态。
  - `Show` 同条件分支保留/切换重置；`For` 父更新保留行内子组件状态、重排复用、行移除清理。
  - state cell：组件-only 编辑保留；initHash 变化重置；依赖变化重置并重渲；失败事务回滚保留旧 cell。
  - store：创建/同 key 复用/宿主快照同步、版本冲突重置+诊断、`migrate`、`resetOn:"hmr"` 重置与 `resetOn:"never"` 保留、失败事务创建 store 回滚、Provider/useStore 响应式。
  - kernel 传播：store 依赖变化被 `hot.accept(["./store"])` 边界阻止（widgets/app 不重求值、accept 回调上下文）、self-accept 阻止向上传播并运行 dispose/data/self 回调、无 accept 时 importer 重求值、失败事务不 dispose 并回滚。
- **core 既有更新**：`hmr.test.mjs` 中原 M1 断言“StaticPanel 重渲重挂 Banner（Banner renders=2、cleanups=2）”更新为 M2 复用契约（Banner renders=1、仅 StaticPanel cleanup），其余 M1 断言保留。
- **Go compiler**：`compiler/hmr_test.go` 新增 `TestTransformFSHMRStateCellInstrumentation`：顶层 signal 被唯一包装为 `__mygo_hmr_state(0, ...)`、helper/箭头/组件内 signal 不被包装、组件-only 编辑保持 initHash/改变 module hash。
- **Go/UI 集成（`phase5_hmr_m2_test.go`）**：
  - `TestHMRM2ParentChildReconciliation`：真实 Session/UI 父更新保留 Child/Keyed 本地状态与节点/回调计数，props 变化仅重置 A，B 重排移动保持状态，key 变化仅重挂 A。
  - `TestHMRM2TopLevelStateCells`：compiler 注入下组件-only 编辑保留顶层 signal；顶层初始值变化重置；依赖变化传播重求值 consumer/entry 并重置 derived cell/重渲。
  - `TestHMRM2StoreProviderRoutingReload`：Provider/useStore 路由状态（`{page,stack}`）导航与 `Show` 页面切换；HMR 后 route/pageStack/counter 保持；宿主 `Store().Get` 读取与 `Store().Set` 异步注入更新 UI；Reload 后 store 保留、`resetOn:"reload"` 重置、版本冲突重置并产生诊断；Close 清空 store；无泄漏/错误。
  - `TestHMRM2AcceptDisposeDataAndRollback`：`hot.accept(["./store"])` 边界阻止 widgets/app 重求值并回调更新 UI；self-accept 阻止向上传播、dispose 写 `hot.data` 供新代读取并更新 UI；失败 factory 回滚保留旧 UI/不 dispose；修复更新恢复并传递新 data。
  - `TestHMRM2ChildRenderFailureRecovers`：父更新改变子 props 触发子组件抛错 → `RenderFailures=1`/错误卡片；下一更新修复 → 重渲成功/清错误/UI 恢复。
  - `TestCLIHMRStateCellParity`：真实 `node packages/cli/bin/mygo-tsx.mjs build --hmr` 产物顶层 signal state cell 经 Go `TransformFSHMR`+`BuildHMRUpdate` 组件-only 更新后状态保持。
  - `TestHMRM2MultiInstanceIsolation`：同一 artifact 两个 Instance 独立 store/UI；仅更新 Instance 1 不影响 Instance 2；Close Instance 1 只清其 store，Instance 2 仍可交互。
- **M1 回归**：`TestHMRM1ParentRerenderRemountsChildSubtree` 更新/重命名为 `TestHMRParentRerenderPreservesChildSubtree`（M2 覆盖原边界，断言父更新保留 Leaf 本地 signal）；其余 M1 测试（状态保持/选择性重渲/增删 dispose/失败回滚/组件修复/100 轮/DisableDynamicCode/capability fallback/host module/并发 Close race/CLI 产物）全部保留通过。
- **既有回归**：Phase 4 Reload 契约/失败矩阵/取消/并发、DevState、DevBridge、CLI dev、混合 Reload 长稳、examples build、Gallery 无头与全量 race 在 `verify:full` 中通过。

### 5.2 本机执行命令与结果（2026-12-29）

```sh
# 全量本地验证（不含 CI；仅本地）
npm run verify:full
# 结果：14/14 PASS（89.95s，2026-12-29）
#   drift 6/6、typecheck、typed-bindings strict、core/mygui 单测、drift self-test、
#   bindings --check、go build ./examples/...、build:examples、go vet、gofmt、
#   CGO_ENABLED=0 go test ./...（13.28s）、Gallery 无头（6.89s）、
#   CGO_ENABLED=1 go test -race ./...（58.02s）全部通过

# 专项（补充 verbose 证据）
CGO_ENABLED=0 go test . -run 'TestHMR|TestCLIHMR' -count=1 -v -timeout 240s
# 结果：新增 M2 测试 7 个（6 个 TestHMRM2* + TestCLIHMRStateCellParity）+ M1 9 个全部 PASS
CGO_ENABLED=0 go test ./compiler ./protocol ./reconciler ./runtime -count=1
npm run build:core && npm run test:core
npm run check:drift
npm run test:drift
```

未运行/未等待 GitHub Actions CI，未触发 `workflow_dispatch`。

### 5.3 性能与泄漏初值（本机无头样本，非承诺）

- `TestHMRRepeatedUpdatesBounded`（2026-12-29，Windows 11 amd64；M2 后 M1 流程）：100 轮连续模块更新总计约 `194.7 ms`，平均约 `1.95 ms/轮`（全量重编译测试负载约 `1.26 ms/轮`，`Instance.HotUpdate` + `ui.Tester.Frame` 约 `0.66 ms/轮`）；每轮稳定 `Nodes=7`、`Callbacks=1`、goroutine `3→3`。
- M2 新增 Go/UI 测试本机耗时（含构建/首次会话）：父/子 reconcile `0.07s`、state cell `0.05s`、store/Provider/路由/Reload `0.06s`、accept/dispose/data/rollback `0.03s`、子组件渲染失败恢复 `0.02s`、CLI state cell parity `0.19s`、多实例隔离 `0.03s`（这些是测试墙钟耗时，不是单次 HMR 延迟承诺）。
- M1 既有基线仍可用：classic script 编译约 `46.6 µs/个`、运行约 `568 ns/次`、8 MiB 限额样本 `live=0`；真实界面/节点应用成本需以目标应用复测。

## 6. 与设计/M1 的偏差与边界

1. **HMR 树 host 动态标记**：未新增 `setDynamic` 协议 op；进入 HMR 树（`enterHmrMount`）的 host 节点在 create op 中把初始 prop 全部列入 `dynamic` 并标记 `children`（仅 HMR 产物路径，非 HMR create op 保持 M1/原行为）。复用 host 时若新 props 引入 create op 未标记过的 key，或给原本无动态 children 的 host 新增 children，回退为替换该 host entry（子树重挂）；这保证正确性但可能重置该局部子树状态。
2. **事件绑定**：复用 host 的同一 event 复用原 callback ID（不新增 `addEvent`），事件移除发送 `removeEvent` 释放 callback；避免重复 HMR rerender 造成 handle 计数增长。
3. **plain component 重渲**：HMR 树内普通组件（核心组件/本地非 proxy 组件）使用分离 `renderOwner` 在 props 变化时原地重渲并 reconcile 子项；非 HMR 路径保持原挂载所有权结构不变。
4. **state cell 范围**：只包装模块顶层按名/别名从 `@mygo-tsx/core` 直接导入并直接调用的 `signal(...)`，不包装命名空间调用、动态/间接调用、`memo`/`effect` 等；非 signal 顶层初始化代码会随 factory 重跑但不会被保留。依赖变化重求值 importer 时 `stateEpoch` 仅在该模块使用 state cell 时递增并触发其组件重渲；不使用 state cell 的 importer 组件不因依赖变化自动重渲（保持 M1 选择性重渲语义，组件读取依赖应通过 facade live getter/store signal 或 accept 回调处理）。
5. **Instance store 同步模型**：Go `InstanceStore` 是权威持久快照，JS `createStore` 写入经 bridge 同步到 Go；宿主 `Store().Set/Delete/Reset` 通过 `PostCall` 异步通知活动 JS store（best effort，旧产物无 hook 时仅更新 Go 快照供下次 Reload）；values 需 JSON 形状。`StoreProvider` 是 store 作用域机制，未引入通用 Context API/完整路由包。
6. **kernel 结果/时序**：`DisposedModules` 包含变更、传播重求值与删除模块的旧代 dispose；`UpdatedModules` 仍只表示 payload 直接变化的既有模块，传播重求值在 `ReevaluatedModules`，接受边界在 `AcceptedModules`；`hot.dispose` 在新模块 factory 求值成功后、accept 回调和组件重渲前执行，`hot.data` 为跨代共享引用（顶层求值时不一定已包含旧 dispose 写入）。
7. **失败回滚范围**：事务回滚覆盖注册表/proxy/处理器/hot.data 引用/state cells/store 注册表与延迟 Go 同步；顶层已执行的任意全局 JS 副作用仍不可撤销（与设计/M1 一致）。
8. **未验证/未实现**：没有 M3（样式快刷/source map/DevTools/effect 计数）、没有 M4（CLI `dev --hmr` 增量监听/manifest/update 脚本、DevBridge `Host.Apply` 优先 HotUpdate/回退 Reload、连接恢复/多实例 dev 流程、真实窗口 HMR smoke/长稳）；没有 mygoui-tsx 等参考包打包进 HMR、没有循环本地依赖、没有组件挂载子项阶段抛错的原子回滚、fatal timeout/memory 后不能同 Session 继续更新（应 Reload）。

## 7. 未实现项（M3/M4 边界）

- **M3**：仅样式/Token 变化不重建 JS/NodeRecord 的样式快刷（样式 bundle/site、`HMR_applyStyles`、adapter 样式版本失效）；esbuild sourcemap 输出与运行期错误栈映射回 TSX；DevMode opt-in DevTools 数据快照/面板（模块图/实例树/signal/effect 计数/错误与 HMR 时间线）。
- **M4**：CLI `dev --hmr` 增量监听/模块清单/update 脚本/source map 通知；DevBridge Event schema 扩展与 `Host.Apply` 优先 `HotUpdate`/失败回退 `Reload`；断连重建/多 Instance dev 隔离；真实窗口跨 HMR smoke（焦点/滚动/输入法）、长稳/内存 opt-in 指标；发布文档/CHANGELOG/迁移说明收尾。
- 仍不包含：正式路由包、storage/持久化包、跨实例共享 JS store、通用 Context/Provider 框架、hook-slot 组件状态迁移。
