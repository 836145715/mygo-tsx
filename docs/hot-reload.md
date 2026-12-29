# UI 热加载与开发工作流

本文说明当前版本（v0.4 + Phase 5 M1/M2/M3）的 UI 热重载契约、失败回滚/恢复、通用 Dev Bridge、开发错误叠加层、粗粒度状态快照/注入、可观测指标、opt-in 的同 Session 模块 HMR、组件树复用/状态单元/Instance store/Provider/依赖传播、样式快刷、源码映射（source map）与 opt-in DevTools 快照能力与验证方式。默认 `Instance.Reload` 仍是整 Session/整视图级重载；Phase 5 **M1/M2/M3** 额外提供 opt-in 的 `--hmr` 产物与 `Instance.HotUpdate` 同 Session 热替换（未变模块与未变父子实例状态保持、组件/节点树复用、Instance store/Provider 与路由状态、顶层 state cell、依赖图 accept/dispose/data 传播、样式快刷/source map/失败回滚）；Phase 5 M4 的 CLI dev HMR 全链路、DevBridge HotUpdate 适配与真实窗口长稳仍未实现。

## 1. 当前能力速览（v0.4 + Phase 5 M1/M2 opt-in）

| 能力 | 当前状态（v0.4 / M2） | 说明 |
| --- | --- | --- |
| `Instance.Reload(ctx, src)` | 已支持 | 整 Session 重建并替换根视图；预校验/编译/模块/新 Session 创建/状态恢复/Mount 失败均回滚保留旧 Session 与旧 UI |
| 换装失败回滚 | 已支持 | 新 Session 在缓冲调度器上预挂载，成功后才关闭旧 Session；失败丢弃暂存 Session 并释放资源；Instance store 新 Session 写入使用暂存 overlay，失败丢弃 |
| Reload 串行化与取消 | 已支持 | 与 Close/其他 Reload 串行；等待锁与各阶段尊重 `ctx` 取消/超时，返回含阶段信息的 `*protocol.ReloadError` |
| 通用 Dev Bridge | 已支持 | 新增 Go 包 `mygotsx/devbridge`：事件 schema、Bus 回调/订阅通道、manifest 文件监听、宿主 `Host.Apply` 适配 `Instance.Reload` |
| `mygo-tsx dev` | 已支持 | Dev Bridge 首个接入方：manifest `schema:1`、成功/失败事件字段、`--on-build` 双态回调与 env、`--on-reload` 成功回调 |
| 开发错误叠加层 | 已支持 | 原生错误卡片显示错误类别、组件路径/属性、编译位置、超时/内存摘要、最近成功/失败 Reload 世代与尝试计数；DevMode 详细诊断，Release 降级 |
| 状态快照/注入 | 已支持（可选，粗粒度） | `Instance.EnableDevState` + `DevStateHooks`（宿主状态）与 `defineDevState`（显式 JS 快照）；默认 Reload 仍重置未声明 JS 状态，不是 HMR |
| Instance store / Provider | 已支持（M2） | `Instance.Store()` Go 容器 + TSX `createStore`/`StoreProvider`/`useStore`：键控、版本/迁移、`resetOn` opt-out、跨 HMR/Reload 保留、Close 清理、宿主读取/注入；路由/页面栈可用可序列化 store 承载（无正式路由包） |
| 指标与泄漏测试 | 已支持 | `InstanceStats` 增补 Reload/HMR 计数与世代、`LiveShaders`；`Diagnostics().Reload` / `ReloadStatus()` / `Diagnostics().HotUpdate` / `HotUpdateStatus()`；混合成功/失败/取消长稳测试与 HMR 100 轮测试 |
| 同 Session HMR（Phase 5 M1/M2/M3，opt-in） | 已支持（M3 边界） | `mygo-tsx build --hmr` / `compiler.TransformFSHMR` + `Instance.HotUpdate` / `Session.ApplyHotUpdate`：同 Session 热替换、组件/节点树复用、顶层 state cell、Instance store/Provider、依赖图传播与 `hot.accept`/`dispose`/`data`、Failure 事务回滚、`DisableDynamicCode`、静态样式快刷、DevMode source map 反查、opt-in DevTools 快照；无 CLI dev HMR/DevBridge HotUpdate/真实窗口长稳 |
| 样式快刷（Phase 5 M3，opt-in HMR） | 已支持（静态内联 literal） | compiler/CLI HMR 提取组件内静态 `style={{...}}` literal 为 `(moduleId#Component#styleN)` style site；样式-only 更新只下发 `__hmr.styles(...)`，运行时只对绑定节点 `setProp("style", newId)`，不重跑组件/不重建节点/保留本地 signal；动态/变量样式编辑与移除回退组件签名重渲染；非法 spec 预检失败事务回滚无半更新；Token/Theme 信号更新不重挂 |
| Source map（Phase 5 M3，DevMode） | 已支持（HMR） | HMR esbuild 外部 source map（含 `sourcesContent`）+ 每模块 `SourceName`/`sourceMap`/`lineOffset` 注册；`sourcemap` 包 VLQ 反查 JS 栈到 TSX `File:Line:Column`；`RuntimeError.Location`/`MappedStack`、`Instance.Err()`/错误卡片/`Diagnostics().Location` 生效；Release 丢弃 map/不映射/不泄露；旧非 HMR 产物不变 |
| DevTools 快照（Phase 5 M3，opt-in） | 已支持（JSON/快照 API） | 仅 DevMode 且显式 `EnableDevTools` 后可用；`DevToolsSnapshot()`/`DevToolsJSON()` 返回 HMR 模块图/历史、组件实例签名/渲染次数/失败/props 摘要、signal/effect/owner/cleanup 计数、`Stats`/`Reload`/`HotUpdate` 与错误/操作历史；Release 返回 `ErrDevToolsDisabled` 且不计数；无原生面板/overlay（M3 仅数据 API） |
| 设计后续项（Phase 5 M4） | 规划中 | CLI `dev --hmr` 增量链路、DevBridge `Host.Apply` 优先 `HotUpdate`/回退 `Reload`、真实窗口跨 HMR 长稳与发布收尾 |

### 1.1 同 Session HMR（Phase 5 M1/M2/M3，opt-in）

M2 提供**开发期 opt-in** 的模块级热替换路径，不改变默认 `build`/`dev` 行为、不默认启用、也不替代 `Instance.Reload`。权威设计与 M1/M2/M3 验证/偏差见 [`notes/phase5-hmr-design.md`](./notes/phase5-hmr-design.md)、[`notes/phase5-m1-validation.md`](./notes/phase5-m1-validation.md)、[`notes/phase5-m2-validation.md`](./notes/phase5-m2-validation.md) 与 [`notes/phase5-m3-validation.md`](./notes/phase5-m3-validation.md)。

**启用方式**：

```sh
# 1) 构建 HMR bootstrap 产物（单文件 ESM，静态 meta format="mygo-tsx-hmr"）
mygo-tsx build src/ui.tsx --outfile dist/ui.js --hmr

# 2) 宿主 Engine.Load 加载成功后，用同 Session 更新事务应用后续增量负载
#    （增量负载由 compiler.TransformFSHMR + compiler.BuildHMRUpdate /
#     后续 M4 的 dev --hmr 生成）
res, err := inst.HotUpdate(ctx, mygotsx.HotUpdate{
    Generation: 1,
    Entry:      "src/ui.tsx",
    Manifest:   manifestJSON,
    Script:     updateScript,
})
```

- **Go API**：`compiler.TransformFSHMR(ctx, fsys, entry)` 输出 `HMRBuild{Bootstrap, Modules, EntryID, Externals}`（稳定相对模块 ID、hash、initHash、组件元数据、本地 deps、CJS factory）；`compiler.BuildHMRUpdate(prev, next, generation)` 生成只含变化/新增模块的经典脚本与 JSON manifest；`Instance.HotUpdate(ctx, HotUpdate{Generation, Entry, Manifest, Script})` 返回 `HotUpdateResult{Generation, Entry, UpdatedModules, AddedModules, RemovedModules, DisposedModules, ReevaluatedModules, AcceptedModules, RerenderedComponents, PreservedInstances, RenderFailures, RolledBack}`；`Instance.HotUpdateStatus()`/`Stats()`/`Diagnostics().HotUpdate` 提供 HMR 世代、尝试/成功/失败/回滚/编译失败计数。
- **Runtime / Reconciler**：`runtime.Script.RunClassicScript(ctx, name, source)` 用 moejs `CompileScriptWith` + 同 eventloop `RunScript` 执行 Go 侧编译的经典脚本，**不使用 `eval`/`new Function`**，在 `DisableEval: true` 下可用；`reconciler.Session.ApplyHotUpdate(ctx, entry, manifest, script)` 在既有 Session/Handle 表/eventloop 内运行内核事务。
- **模块格式**：bootstrap 内嵌 `@mygo-tsx/core` HMR kernel、模块注册表与 live getter 导出 facade；仅 compiler/CLI 标记的组件导出包装为稳定 proxy（`moduleId#exportName`）；工厂为 esbuild CJS 风格正文字符串/函数字面量（非动态 eval）。模块变更按 hash 跳过未变模块，未变模块顶层 signal/store 不重求值、状态保持。
- **组件/节点树复用（M2）**：HMR 父组件重渲时，按描述符树 reconcile：未变子组件 proxy（proxy 身份 + key + props 浅比较 + 签名未变）完全不触碰、保留本地 signal/effect/节点 ID；props 变化原地重渲并重置该实例本地状态、key/组件变化只重挂受影响子树；同类型/同 key 的 host/text 节点复用节点 ID 并重建绑定（事件 callback ID 稳定，不增长 handle）；支持新增/删除/移动、`Show` 同分支 reconcile、`For` keyed 行复用/嵌套组件 reconcile 与 `Dynamic`/`StoreProvider`。HMR 树 host 初始 props 标记 dynamic；若新 props 引入原 create op 未标记的 key 或给无动态 children 的 host 增加 children，则回退替换该 host entry。
- **顶层 state cell（M2）**：compiler/CLI 把模块初始化阶段按名（含别名）从 `@mygo-tsx/core` 导入并直接调用的 `signal(...)` 包装为 `__mygo_hmr_state(siteId, ...)`；`initHash` 与传递依赖 hash 均未变（典型为只改组件函数体）时保留原 signal 值，初始化代码/依赖变化时重建并重置，且若模块使用 state cell 则通过 `stateEpoch` 触发其组件重渲。组件/helper/箭头函数内的 signal 不受影响（组件重渲仍重置本地 signal）。
- **Instance store / Provider（M2）**：TSX `createStore(key, initial, {version, migrate, resetOn})` 返回响应式 `Store<T>`（`get/peek/set/update/reset/subscribe`），同 Session 注册表跨模块重求值稳定；默认跨 HMR 与 Reload 保留，`resetOn:"hmr"|"reload"|"never"` 控制重置；版本不匹配时 `migrate` 迁移或重置并记录诊断（不静默使用旧形状）；`StoreProvider` + `useStore` 提供作用域 store，HMR 重渲保留挂载时捕获的 scope；`resetStore`/`resetAllStores`/`listStores` 提供重置/查询入口。Go 侧 `Instance.Store()` 提供线程安全 `Get/Value/Keys/Set/SetVersion/Delete/Reset/Clear/Snapshot/Restore/Diagnostics`，宿主可读取/注入 JSON 形状值；`Reload` 暂存 overlay 成功才提交、失败丢弃；`Close` 清空。`defineDevState` 保留为独立粗粒度 Reload 快照入口。路由/页面栈可用可序列化 store 承载（无正式路由包）。
- **依赖图传播与 hot API（M2）**：
  ```ts
  import { hot } from "@mygo-tsx/core/hmr";
  hot.accept([], (ctx) => { /* 仅接受自身变化 */ });
  hot.accept(["./store"], (ctx) => { /* 接受依赖变化，不再向上传播；ctx.dependency = "src/store.ts" */ });
  hot.dispose((data) => { data.fromOld = "v1"; /* 旧 generation 清理；data 传给新代 */ });
  hot.data; // 跨代共享数据
  hot.decline();
  ```
  无 accept 边界时变化模块沿依赖图向上重求值 importer（`ReevaluatedModules`）直到入口；接受边界阻止传播并触发回调（`AcceptedModules` 为 `"selfModule"` 或 `"importer<-dependency"`）；旧代在成功提交后、accept 回调和组件重渲前 dispose（支持 `hot.data` 与 `__hmr_dispose` 兼容）；`hot.data` 为跨代共享引用，推荐在组件渲染/accept 回调中读取。
- **状态边界（M2）**：保持未变模块状态、顶层 state cell（按上述条件）、未变实体子树与 Instance store；组件自身变化/props 变化/key 变化重渲时其本地 signal 重置；组件本地副作用/effect/`onCleanup`/事件在旧 renderOwner dispose 时清理，未变子组件不触发 cleanup；`Show` 分支切换与 `For` 行移除/新增按既有语义挂载/释放；详见 [`notes/phase5-m2-validation.md`](./notes/phase5-m2-validation.md) §3 规则表。
- **失败语义**：编译/元信息/能力错误在扰动 Session 前失败（`*protocol.HotUpdateError` stage `compile`/`source`/`capability`；旧 UI/世代不变）；模块 factory 求值失败（含传播重求值的 importer）由 kernel 事务回滚注册表/facade/proxy/签名/handlers/`hot.data` 引用/state cells/store 注册表，移除新增模块，返回 stage `script` 且 `RolledBack=true`，不执行 dispose/accept，旧 UI 保持可交互；组件渲染抛错保留旧分支并记录错误（`RenderFailures>0` + 错误卡片），后续修复更新重渲成功后清理错误态恢复；dispose/accept 回调异常上报并计数（`disposeErrors`/`acceptErrors`）但不回滚已提交更新；模块顶层已执行的任意 JS 副作用无法自动回滚（约定避免顶层副作用或 `hot.dispose`/`__hmr_dispose` 补偿）。timeout/memory limit 属 fatal，Script 失败后需 `Reload`。
- **能力回退**：旧 ESM 产物或非 HMR 产物调用 `HotUpdate` 返回 stage `capability`，不改 UI；继续使用 `Instance.Reload`。`Instance.Reload` 成功会按新源码 meta 重置 HMR 状态/能力，同时 Instance store 按规则保留。
- **当前 M3 能力与边界（opt-in HMR，DevMode）**：
  - **样式快刷（Style Fast Refresh）**：`compiler.TransformFSHMR` 与 CLI `build --hmr` 对组件内联静态 `style={{ ... }}` object literal 做词法提取（仅纯 literal 值，含嵌套对象/数组；变量、getter、函数调用、模板插值等动态样式不提取），改写为 `__mygo_hmr_style("moduleId#Component#styleN")`；组件 hash 以占位符替代被提取 literal 内容，因此仅改样式字面量时 module/component hash 不变；style bundle（`HMRModule.Styles`、`HMRStyleDef{Site,Hash,Spec}`）通过 `__hmr.styles({ site: { hash, spec } })` 注册（bootstrap 初始、`BuildHMRUpdate` 只发送变化 site，manifest `UpdatedStyles` 列出；`HotUpdateResult.UpdatedStyles` 返回成功应用的 site）。运行时 core 维护 style site → 节点绑定表：更新只预检后对每个绑定节点 `internStyle(newSpec)` 并 `setProp("style", newID)`，**不执行组件函数、不重建节点/组件实例、不重置组件本地 signal**；`spec: null` 将节点 style 清为 0。更新事务中样式先暂存，失败（含 adapter 预检/校验失败、模块 factory 抛错）统一 abort 回滚，不半更新、旧 UI/旧样式保持；成功后再应用并 flush ops。动态样式 getter 仍由样式 effect 只更新自身节点；编辑未提取的动态/变量表达式或移除 `style` 属性时组件签名变化，回退通用组件 HMR 重渲染。`ThemeProvider`/Token 变化走 `rec.theme()`/样式信号重算（`ui.Themed`/`s.Dynamic`），不重挂节点；adapter 以新 style ID 编译新 spec（`s.Attr` 缓存按样式内容不可变复用；HMR 不原地覆盖 ID），`ValidateStyleSpec` 复用 `compileStyleSpec` 做事务内预检。
  - **Source map 链路（DevMode）**：HMR 路径的 esbuild transform 开启外部 Source Map v3 并内嵌 `sourcesContent`；`HMRModule` 携带 `SourceName`（稳定源路径/模块 ID）与 `SourceMap`（不进入 JSON manifest），bootstrap/update 脚本在 `kernel.module(...)` 第 6 参携带 `{ sourceName, lineOffset, sourceMap }`；kernel 通过 bridge `hmrRegisterSourceMap` 注册到 Go `sourcemap.Registry`（按生成脚本名 + 模块行偏移 + VLQ 映射反查，`hot-update-N.js`/bootstrap 各自映射，旧脚本 map 有界保留）。`runtime` 增强 `Call`/`RunClassicScript`/加载异常栈；`Session.reportError`/`ApplyHotUpdate` 在 DevMode 对 `RuntimeError.Stack` 做反查：`RuntimeError.Location *protocol.SourceLocation{File,Line,Column}` 为映射后的 TSX 位置，`MappedStack` 为映射后的栈（未映射帧保留原样），`Stack` 保留原始 JS 栈；映射失败/无 map 时 `Location==nil`、`MappedStack==""` 降级原 JS 栈。`CompileError.Location` 与 `RuntimeError.Location` 共用 `protocol.SourceLocation` 但字段区分编译位置与运行期映射位置。`Instance.Err()`、`Instance.Diagnostics().Location` 与 DevMode 错误卡片显示“位置: File:Line:Column”及映射后调用栈；Release（`DevMode:false`）不注册/不保留 map、不映射、不会出现在错误卡片/DevTools，旧非 HMR 产物无 source map 行为不变（映射失败时降级原 JS 栈）。
  - **DevTools 基础（opt-in）**：仅 `EngineOptions.DevMode: true` 且显式调用 `Instance.EnableDevTools()` 后启用；Release/关闭后 `EnableDevTools()` 返回 false、`DevToolsSnapshot()`/`DevToolsJSON()` 返回 `ErrDevToolsDisabled`（`Close` 后为 `protocol.ErrClosed`）。Go API：`EnableDevTools() bool`、`DisableDevTools()`、`DevToolsEnabled() bool`、`DevToolsSnapshot() (DevToolsSnapshot, error)`、`DevToolsJSON() ([]byte, error)`。快照包含：`HMR`（modules: `ID/hash/initHash/deps/components/exports/evals/selfAccept/acceptSpecs`；mounted instances: `proxyId/signature/renders/failed/hostId/props` 摘要（keys+类型摘要，不保留引用）；history 成功与 rollback 条目含 updated/added/removed/reevaluated/accepted/styles/rerendered/preserved/renderFailures；rollbacks/disposeErrors/acceptErrors/stateCells/styleSites/stores/lastResult）、`Components`、`Reactive`（core 轻量计数：signalsCreated/effectsCreated/activeEffects/ownersCreated/activeOwners/cleanupsRegistered/activeCleanups，仅计数不持引用；DevMode Session 创建时开启计数，Release 不开启）、`Stats`、`Reload`、`HotUpdate`、`Error`（含统一 `Location`）与 `History`（启用期间记录 error/reload/hot_update 事件，有界）。M3 先提供 JSON/快照与开关 API（不实现原生面板/overlay）；DevTools 数据仅通过显式查询取得，不影响默认 UI。非 HMR 构建的 wrapper 也导出 `__mygo_devtools_set_enabled`/`__mygo_devtools_snapshot`（`hmr:null`），旧产物缺少该可选 hook 时降级为 Go 侧 Stats/Reload/HotUpdate/Error 快照。
- **当前 M3 限制与 M4 未实现**：M2 边界（循环依赖不支持、不打包 `mygoui-tsx`、state cell 仅顶层 `signal()`、`hot.accept` 模块级、无 hook-slot/正式路由包等）保持不变；样式提取仅覆盖组件内联静态 literal（变量/动态表达式/跨模块样式定义未提取，按组件签名变化回退重渲染）；style site 按组件名+序号稳定（新增/删除 literal 会改变组件 hash 并触发该组件重渲染，非快速刷新）；`ThemeProvider` 仍为既有信号重算语义（未新增 Theme bundle 快速刷新协议）；source map 仅 HMR 产物（默认 legacy `build`/`compiler.TransformFS` 保持 `Sourcemap: None` 与无源路径泄露）；Release 下 HMR 产物仍由构建器内嵌 map 文本（供 DevMode 使用），运行时丢弃且不暴露/不映射，发布产物不应携带 HMR/source map（M4 发布流程收尾）；映射覆盖 bootstrap/hot-update 脚本中的模块 factory 与回调栈，`__mygo_mount`/core 内部帧未映射时保留原样；DevTools 无原生面板/overlay/时间线/火焰图，仅 JSON 快照与 Go 结构；`mygo-tsx dev --hmr` 增量监听/manifest/update 脚本通知、DevBridge `Host.Apply` 优先 `HotUpdate`/回退 `Reload`、真实窗口 HMR smoke 与长稳仍属 M4。

## 2. `Instance.Reload` 契约（v0.4）

`Instance.Reload(ctx, src)` 是**整 Session 重建**，契约以 Go 文档注释、测试 `phase4_reload_contract_test.go` 与本节为准。

### 2.1 成功路径

1. **串行化与前置检查**：实例未关闭；等待实例生命周期锁（与 Close/其他 Reload 串行，等待时尊重 `ctx` 取消）；拒绝在 JS 回调中调用（返回含 `ReloadError` stage `precheck` 的 `*protocol.BridgeError`）。
2. **读取与预校验新源码**：归档签名校验（若来自归档）、静态协议元信息校验、宿主模块/服务工厂构建（`BuildHostModules`）、编译（`Engine` 编译缓存或 esbuild compiler）。这些都在扰动旧 Session 之前完成；失败保留旧 Session、旧 Handle 与当前 UI。
3. **可选状态导出**：若调用方启用了 `EnableDevState`，导出显式声明的宿主状态（`ExportHost`）与 JS 快照（模块 `__mygo_export_dev_state` / `defineDevState.snapshot`），并注入宿主状态（`ImportHost`）。
4. **暂存新 Session**：用独立缓冲调度器创建新 Session、在 Mount 前注入显式 JS 快照，再调用 `__mygo_mount`。此阶段任何修改 UI 的回调都被缓冲，不会触碰正在显示的旧界面。
5. **提交换装**：新 Session 挂载成功后：
   - 立即失效旧 Session 的逻辑 Handle 表并停止接受旧事件/op；
   - 终止并等待旧 JS 事件循环；旧 Session 的 `OnCleanup` / service `Close`/`Dispose` 清理运行；
   - 向 UI 线程投递旧视图清理（disposer、节点卸载）；
   - 切换 adapter 到新 generation，将暂存的新 Session 初始 UI 批次在旧 UI cleanup **之后**入队，替换根子树；
   - 清空 `Instance.Err()`，更新 Reload 统计与世代，并重新推送当前窗口尺寸。
6. **后续交互**：新 Session 的异步错误回调切回实例的 live error handler，事件/渲染错误进入可恢复错误态并显示错误卡片。

所有旧 Handle 在换装后立即失效，旧 Handle ID 不可能寻址到新节点的资源；旧 UI cleanup 先于新初始批次执行。

### 2.2 失败矩阵与回滚策略

所有失败（除实例已关闭返回 `protocol.ErrClosed` 外）都包装为 `*protocol.ReloadError`（字段 `Stage` / `Attempt` / `Generation` / `Err`），`errors.As` 可解包到原始结构化错误（`*protocol.ProtocolError`、`*protocol.CompileError`、`*protocol.RuntimeError`、`*archive.Error`、`*protocol.TimeoutError` 等），`protocol.CodeOf` 返回原始类别，`protocol.ReloadStageOf(err)` 返回阶段。

| 失败阶段 | `ReloadError.Stage` | 旧 Session / 当前 UI | 回滚计数 | 返回值 / 状态 |
| --- | --- | --- | --- | --- |
| 关闭后再调用 Reload | — | 不受影响 | 否 | `protocol.ErrClosed`（不包装） |
| 在 JS 回调中调用 Reload | `precheck` | 不受影响 | 否 | `*protocol.BridgeError`（被 ReloadError 包装） |
| 源码读取/空源码错误 | `source` | **保持旧 Session 与旧 UI** | 否 | `*protocol.CompileError` |
| 归档校验失败 | `archive` | **保持旧 Session 与旧 UI** | 否 | `*archive.Error` |
| 静态元信息/协议错误 | `meta` | **保持旧 Session 与旧 UI** | 否 | `*protocol.ProtocolError` |
| 宿主模块/服务工厂构建失败 | `module` | **保持旧 Session 与旧 UI**；新工厂已清理 | 否 | `*protocol.RuntimeError` |
| 常规模块编译/语法错误 | `compile` | **保持旧 Session 与旧 UI** | 否 | `*protocol.CompileError` |
| `ctx` 取消/超时（预校验或等待锁） | `cancel` | **保持旧 Session 与旧 UI** | 视是否已进入暂存阶段 | `*protocol.TimeoutError` |
| 显式状态导出/宿主导入失败 | `state` | **保持旧 Session 与旧 UI**；宿主状态尽力恢复 | 视阶段 | 原始错误包装 |
| 新 Session 创建失败（如模块顶层抛错） | `session` / `cancel` | 丢弃暂存 Session 与临时宿主绑定；**保持旧 Session 与旧 UI** | 是（`session`） | 原始错误包装 |
| 新 Session 状态恢复或 `Mount` 失败 | `state` / `mount` / `cancel` | 丢弃暂存 Session；旧 Session 与旧 UI 保持可交互 | 是 | 原始错误包装 |
| 关闭旧 Session 自身失败 | `swap` | 恢复旧 active 引用并丢弃暂存 Session（极少见内部竞态） | 是 | `*protocol.BridgeError` |
| 换装提交后 JS 回调运行期错误 | —（不来自 Reload） | 新 Session 进入可恢复错误态，显示原生错误卡片 | — | `Instance.Err()` / `Diagnostics().State=error`；可再次 Reload 或点击“重新加载” |

**结论**：预校验/归档/元信息/模块/编译/取消/暂存 Session/状态恢复/Mount 失败均保留旧 Session 与旧 UI；只有成功提交后才关闭旧 Session。提交后的运行期失败进入错误态，最近一次成功源码仍可用于“重新加载”或后续 Reload 恢复。

### 2.3 并发、串行化与取消

- 同一 Instance 的 `Reload` 与 `Close` 由生命周期锁串行化；并发多个 `Reload` 依次执行，每次成功都递增成功世代。
- 等待锁与各阶段均检查 `ctx`；取消/超时的 Reload 不改变旧 Session（若已创建暂存 Session 则回滚并计入 `ReloadRollbacks`）。已经进入提交换装后的 `Reload` 不会被中途取消。
- 不要在 UI 线程回调内阻塞等待 `Close`/`Reload`；不要在 JS 回调中调用 `Close()` 或 `Reload()`。宿主应在独立 goroutine 中响应开发通知。
- `Reload` 不接收新的 `MountOptions`；首次 `Load` 的 `ID` 与 `Props` 会被复用。需要更新初始数据时使用宿主状态/服务、状态快照注入或 `Close` 后重新 `Load`。

### 2.4 DevMode 与 Release 错误策略

- **DevMode**：未知组件/属性/Token/动画/图形配置 Fail-Fast，返回含组件路径的结构化 `RenderError`；错误卡片显示完整诊断上下文与 Reload 历史。
- **Release**：尽量降级（未知组件占位、跳过非法属性）；错误卡片保留标题/消息/重新加载按钮与错误类别，省略组件路径、属性、阶段、JS 栈与最近成功/失败明细，仅保留紧凑 Reload 摘要。

## 3. 状态策略与显式快照/注入

### 3.1 默认行为

| 状态 | `Reload` 默认行为 | `Close` 行为 |
| --- | --- | --- |
| 宿主 Go 状态（宿主 struct、Engine 级数据） | 保留 | 由宿主决定 |
| Host Module / Typed Service 实例 | 新 Session 预构建时先调用新 factory（先于旧 Session 清理），随后旧 Session 清理运行 | 清理（`Close`/`Dispose`/`OnCleanup`） |
| Engine 级 Stream | 保留（数据通道属于 Engine） | 需宿主显式 `Close`；不随 Instance 自动销毁 |
| Session JS 状态（signal、模块变量、闭包、effect） | **重置**（新 Session 从初始状态开始） | 丢弃 |
| 原生临时/UI 状态（焦点、滚动、输入法组合、展开状态等） | 随节点树重建重置 | 销毁 |
| 持久化数据（文件/数据库/配置） | 不受运行时影响，由宿主读写 | 不受运行时影响 |

### 3.2 可选粗粒度开发状态快照/注入（v0.4）

开发期可显式启用（默认关闭）以下**粗粒度、声明式**契约，用于重建后恢复部分开发状态；**不承诺**模块级热点保留、自动依赖图、未声明 signal/store 保留或细粒度 HMR：

```go
type DevStateSnapshot struct {
    Host       map[string]any `json:"host,omitempty"`
    JS         any            `json:"js,omitempty"`
    Generation uint64         `json:"generation,omitempty"`
}

type DevStateHooks struct {
    ExportHost func() (map[string]any, error)
    ImportHost func(state map[string]any) error
}

inst.EnableDevState(mygotsx.DevStateHooks{ExportHost: ..., ImportHost: ...})
inst.DisableDevState() // 下一次 Reload 恢复默认“重置 JS 状态”
snap, err := inst.ExportDevState(ctx)   // 手动导出当前显式状态
err = inst.RestoreDevState(ctx, snap)   // 手动注入当前活动 Session
```

TSX 侧通过 `@mygo-tsx/core` 导出 `defineDevState({ snapshot, restore })` 声明要保留的 JS 状态（示例见 `examples/dev-state`）：

```tsx
import { signal, defineDevState, Column, Button, Text } from "@mygo-tsx/core";

export default function App(props: any) {
  const count = signal(0);
  defineDevState({
    snapshot: () => ({ count: count.get() }),
    restore: (s: any) => { if (s && typeof s === "object") count.set(Number(s.count) || 0); },
  });
  return <Column><Button onClick={() => count.update((n) => n + 1)}>Inc</Button><Text>{() => "Count: " + count.get()}</Text></Column>;
}
```

语义：

- `EnableDevState` 后，`Reload` 在换装前调用 `ExportHost` 与模块的快照 hook；在暂存新 Session Mount 前调用 `ImportHost` 并把 JS 快照作为 pending 注入，新 Session 组件 setup 中调用 `defineDevState` 时立即 `restore`。
- 只有显式声明/返回的字段被恢复；未声明的信号、模块变量、DOM/原生焦点滚动输入法状态、未声明 store 一律重置。旧产物没有该 hook 时静默跳过。
- 导出/注入失败返回 `ReloadError` stage `state` 并保留旧 Session；宿主 `ImportHost` 失败时尽力恢复已导出的宿主状态。
- 手动 `ExportDevState`/`RestoreDevState` 与 Reload/Close 串行化；`RestoreDevState` 先调用 `ImportHost`，再在活动 JS 事件循环上调用模块 restore hook。
- 生产持久化仍由宿主存储负责；该契约不改变 Runtime Core 默认不持久化原则。详见 [state-and-persistence.md](./state-and-persistence.md)。

### 3.3 Instance store / Provider 与显式状态（M2）

Instance store 与 `defineDevState` **独立且可并存**：`defineDevState` 仍是 Phase 4 的显式粗粒度 Reload 快照/注入；Instance store 是 M2 的键控结构化状态容器，默认跨同 Session HMR 与 Reload 保留，不依赖 `EnableDevState`。

```go
// Go 宿主读取/注入（JSON 形状值；跨 Reload 保留，Close 清空）
entry, ok := inst.Store().Get("app/counter")
_ = inst.Store().Set("app/counter", 10)          // 异步通知活动 JS 已注册 store
_ = inst.Store().SetVersion("app/counter", 2, 10)
keys := ins.Store().Keys()
diag := ins.Store().Diagnostics()                // VersionResets / MigrationErrors / LastKey / LastReason
```

```tsx
import { createStore, StoreProvider, useStore, Show, Column, Row, Button, Text } from "@mygo-tsx/core";

// 默认跨 HMR 与 Reload 保留；resetOn:"reload" 在 Reload 时重置，resetOn:"hmr" 在 HMR 时重置。
const route = createStore<{ page: string; stack: string[] }>(
  "app/route",
  () => ({ page: "home", stack: ["home"] }),
  { version: 1 }
);

function Router() {
  const routeStore = useStore<typeof route>("route") || route;
  return (
    <Column>
      <Button onClick={() => routeStore.update((r) => ({ page: "settings", stack: [...r.stack, "settings"] }))}>
        Settings
      </Button>
      <Text>{() => "route=" + routeStore.get().page + " depth=" + routeStore.get().stack.length}</Text>
      <Show when={() => routeStore.get().page === "settings"} fallback={<Text>Home</Text>}>
        <Text>Settings</Text>
      </Show>
    </Column>
  );
}

export default function App() {
  return <StoreProvider stores={{ route }}><Router /></StoreProvider>;
}
```

- 版本冲突：`stored.version !== options.version` 时调用 `migrate(oldValue, fromVersion, toVersion)`；无 `migrate` 或迁移抛错则重置为 initial 并记录诊断（`Instance.Store().Diagnostics()`），不静默使用旧形状。
- opt-out/reset：`resetOn: "hmr" | "reload" | "never"`（默认 `"never"`）；TSX `resetStore(key)` / `resetAllStores()`；宿主 `Store().Delete/Reset/Clear`。
- Reload 失败不提交暂存 Session 的 store 写入；`Close` 清空 store。`StoreProvider` 仅提供 store 作用域（非通用 Context API），当前无正式路由包，路由/页面栈用可序列化 store 承载。

## 4. 通用 Dev Bridge（`mygotsx/devbridge`）

`devbridge` 是与具体构建器/CLI 解耦的开发期桥接契约，只负责“构建结果通知 → 宿主重载适配”；产物校验、Reload 失败回滚与错误展示仍由 `Instance.Reload` / `devbridge.Host` / 错误叠加层负责。

### 4.1 事件 schema（schema v1）

```json
{
  "schema": 1,
  "generation": 2,
  "ok": true,
  "outfile": "/abs/dist/ui.js",
  "entry": "/abs/src/ui.tsx",
  "moduleId": "demo",
  "builtAt": "2026-12-29T12:00:00.000Z",
  "error": ""
}
```

构建失败事件为 `ok:false`、携带 `error`（以及可选 `outfile`/`entry`/`moduleId`/`builtAt`），`generation` 保持上次成功值；旧 manifest 缺失 `schema` 仍可解码（`Schema == 0`）。`devbridge.Event.Validate` 校验字段，`Decode`/`Encode`/`WriteManifest` 提供 JSON 编解码与原子写。

### 4.2 通知通道与宿主适配

- `devbridge.Bus`：`NewBus`、`OnBuild(fn)` 回调订阅与 `Subscribe(buffer)` 缓冲通道订阅（慢消费者保留最新事件），`Publish(Event)` 校验并分发。
- `devbridge.FileWatcher`：轮询 manifest 文件，仅在内容变化且 JSON 合法时发出事件；半写入/非法 JSON 跳过并在下一轮重试。`WatchFileToBus` 可将其接入 Bus。
- `devbridge.Host`：`Apply(ctx, event)` 将事件转换为 `Instance.Reload`：
    - `ok:true`：按 `LoadSource`（默认 `mygotsx.FromFile`）读取 `outfile` 并调用 `Instance.Reload`；可设 `ReloadTimeout`；`Result.Reloaded=true`。
  - `ok:false`：**不调用 Reload**，返回 `Reloaded=false` 与结构化 `*protocol.CompileError`，旧 Session/UI 保持不变；`Host` 区分最近成功/失败世代并统计尝试次数。
- 任意构建器可直接发布 `Event`、写同 schema manifest 或调用 `Host.Apply`，不依赖 `mygo-tsx dev`。

### 4.3 两条接入路径

1. **`mygo-tsx dev`（首个接入方）**：写 `schema:1` manifest（成功/失败均含完整字段），支持 `--on-build <command>` 在每次构建成功/失败后通知宿主（env 见 5.3），`--on-reload` 仅在成功后执行。宿主可监听 manifest（`FileWatcher`）或通过回调命令转发到 Bus/Host。
2. **自定义构建器/脚本（无 CLI）**：自行生成 `outfile` 与 manifest（或直接 `Bus.Publish(Event)`），由宿主 watcher → Bus → `Host.Apply` 驱动 Reload；仓库测试 `TestDevBridgeCustomBuilderWithoutCLI` 与 `devbridge/devbridge_test.go` 覆盖成功/失败事件区分、旧 UI 保留与后续恢复。
3. **`quickstart.Options.Dev`（单窗口便利层）**：传入 `&quickstart.DevOptions{Manifest: "dist/manifest.json", OnResult: ...}` 即由 `mygotsx/quickstart` 创建 `FileWatcher` 与 `Host`，在 `App.Run` 结束时停止 watcher；失败事件经 `OnResult` / `Options.OnError` 暴露，不打断真实窗口。见 [quickstart.md](./quickstart.md)。

## 5. 当前 CLI `dev` 用法

### 5.1 命令

```sh
node packages/cli/bin/mygo-tsx.mjs dev <entry.tsx> --outfile dist/ui.js \
  [--module-id <id>] [--manifest dist/manifest.json] \
  [--on-reload "<command>"] [--on-build "<command>"]

# Phase 5 M1 opt-in HMR bootstrap（单文件 ESM，format="mygo-tsx-hmr"）
node packages/cli/bin/mygo-tsx.mjs build <entry.tsx> --outfile dist/ui.js --hmr
```

默认 `entry` 为 `src/ui.tsx`，默认 `outfile` 为 `dist/ui.js`。`--on-reload` / `--on-build` 也支持环境变量 `MYGO_TSX_ON_RELOAD` / `MYGO_TSX_ON_BUILD`。

### 5.2 监听与重建行为

- 监听入口文件所在目录（支持时递归包含本地模块），忽略输出目录、产物与 manifest；内容轮询作为原子替换/时间戳粒度的兜底。
- 去抖约 50 ms 重建；构建中到达的变更在当前构建完成后排队处理。
- 使用与 `build` 相同的 esbuild 打包逻辑与静态协议头（`minEngineVersion` 当前 `0.4.0`）。
- 构建失败时**保留上次成功产物**，不写半成品，并写入 `ok:false` manifest（`generation` 保持上次成功值，含 `outfile`/`entry`/`moduleId`/`builtAt`/`error`）。
- 构建成功时递增 `generation`，写产物与 `ok:true` manifest。

### 5.3 manifest 与回调环境变量

- 成功 manifest 字段：`schema`、`generation`、`ok`、`outfile`、`entry`、`moduleId`、`protocolVersion`、`builtAt`。
- 失败 manifest 字段：`schema`、`generation`（上次成功世代）、`ok:false`、`outfile`、`entry`、`moduleId`、`protocolVersion`、`error`、`builtAt`。

`--on-build` 在每次构建尝试后执行（成功/失败均执行），`--on-reload` 仅在成功后执行；环境变量：

| 环境变量 | 含义 |
| --- | --- |
| `MYGO_TSX_RELOAD_SCHEMA` | `1`（Dev Bridge 事件 schema） |
| `MYGO_TSX_RELOAD_OK` | `1` 成功 / `0` 失败 |
| `MYGO_TSX_RELOAD_FILE` | 产物绝对路径 |
| `MYGO_TSX_RELOAD_GENERATION` | 当前构建世代（失败时为上次成功值） |
| `MYGO_TSX_RELOAD_ENTRY` | 入口文件路径 |
| `MYGO_TSX_RELOAD_MODULE_ID` | 指定 `--module-id` 时设置 |
| `MYGO_TSX_RELOAD_BUILT_AT` | 构建时间（ISO 字符串） |
| `MYGO_TSX_RELOAD_ERROR` | 仅失败事件设置：构建错误信息 |

### 5.4 宿主接入方式

1. **监听 manifest（`devbridge.FileWatcher` + `Host`）**：监视 `ok` 与 `generation`，成功事件由 Host 读取 `outfile` 调用 `Instance.Reload`；失败事件不重载但保留诊断。
2. **回调命令**：`--on-build` 命令把环境变量转成事件（通知宿主进程 / 本地 IPC / 写入队列），宿主再调用 `Host.Apply`。
3. **自定义构建器**：直接实现同 schema 的通知或使用 `devbridge.Bus`。

宿主最小接入示例：

```go
watcher := &devbridge.FileWatcher{
    Path: "dist/manifest.json",
    OnEvent: func(ev devbridge.Event) {
        res := host.Apply(ctx, ev) // ok=false 不调用 Reload，返回 CompileError
        if res.Err != nil {
            log.Printf("reload/build: %v", devbridge.FormatResult(res))
        }
    },
}
go func() { _ = watcher.Run(ctx) }()

host := &devbridge.Host{Instance: inst} // LoadSource 默认 mygotsx.FromFile；可设 ReloadTimeout
```

开发期建议开启 `EngineOptions{DevMode: true}` 获得严格校验与完整错误叠加层。

## 6. 开发错误叠加层

原生错误卡片（`adapter/mygo`）保留标题“界面渲染错误”、错误消息与“重新加载”按钮及可访问名称，并在 v0.4 增强：

- **错误类别**：`错误类型: render/runtime/compile/protocol/timeout/memory_limit/bridge/archive/closed`。
- **组件上下文**：节点类型/ID、组件路径（如 `Box > Column > Button`）、属性名；编译错误位置（文件:行:列）；运行期编译/运行阶段与截断 JS 栈；DevMode 下 HMR source map 成功反查时显示运行期映射 TSX 位置（`位置: File:Line:Column`）与映射后调用栈（原 JS 栈保存在 `RuntimeError.Stack`，映射失败回退原栈）；Release 不显示位置/栈；超时/内存摘要。
- **Reload 世代与尝试**：`重载: 世代 N · 尝试 A（成功 S / 失败 F / 回滚 R）`、`最近成功重载: 世代 X（第 Y 次尝试）`（初始加载显示初始世代）、`最近失败重载: 第 Z 次尝试（阶段 stage，保留世代 N）` 或“无”。
- **DevMode vs Release**：DevMode 显示以上完整诊断；Release 仅显示标题/消息/错误类别与紧凑 `重载: 世代 N · 尝试 A · 失败 F`，省略组件路径、属性、阶段、JS 栈与最近成功/失败明细。
- **重新加载**：按钮重载最近一次成功加载的源码；失败仍保留错误态，后续新 `Reload` 可修复。提交换装后的新 Session 错误会正确进入实例错误处理与卡片。

## 7. 指标与诊断

- `Instance.Stats()` 增补（实例仍打开时）：`Generation`、`ReloadAttempts`、`ReloadSuccesses`、`ReloadFailures`、`ReloadRollbacks`、`LiveShaders`，以及 HMR `HMRGeneration`、`HotUpdateAttempts`、`HotUpdateSuccesses`、`HotUpdateFailures`、`HotUpdateRollbacks`；原有 `Nodes`/`Styles`/`Callbacks`/`PendingOps`/`DroppedOps`/`Batches`/`AppliedOps`/`Builds`/`Cleanups`/`Reloads`/`CanvasDraws`/`LiveCanvases` 保持。Close 后 `Stats()` 仍全零。
- `Instance.Diagnostics()` 增加 `Reload ReloadStatus`（`Generation`、`Attempts`、`Successes`、`Failures`、`Rollbacks`、`LastSuccessAttempt`、`LastSuccessGeneration`、`LastFailureAttempt`、`LastFailureStage`、`LastOK`）、`HotUpdate HotUpdateStatus`（`Generation`、`Attempts`、`Successes`、`Failures`、`Rollbacks`、`CompileFailures`、`LastUpdatedModules`、`LastRemovedModules`、`LastRerenderedComponents`、`LastPreservedInstances`、`LastRenderFailures`、`LastFailureStage`、`LastOK`）与 `Location *protocol.SourceLocation`（当前错误的编译位置或 DevMode HMR 运行期映射位置，无则 nil）；`Instance.ReloadStatus()` / `Instance.HotUpdateStatus()` 可直接获取同一快照（Close 后仍可读取历史）。
- `Instance.HotUpdateResult` 增加 `UpdatedStyles []string`（成功应用的 style site）；`HMRManifest.UpdatedStyles` 列出样式 bundle 变化 site；HMR kernel stats（`__mygo_hmr_stats`/DevTools）增加 `lastAppliedStyles`、`styleSites`、`history`、实例 `signature`/`proxyId`/`hostId`/`props` 摘要与模块 `components/exports/evals/deps` 等。
- DevTools opt-in 快照：`Instance.EnableDevTools()/DisableDevTools()/DevToolsEnabled()/DevToolsSnapshot()/DevToolsJSON()`；仅 DevMode 生效，Release 返回 `ErrDevToolsDisabled`；快照内容与边界见 §1.2 与 [`notes/phase5-m3-validation.md`](./notes/phase5-m3-validation.md)。
- 回滚计数：`ReloadRollbacks` 统计进入暂存/换装准备阶段（状态导入、新 Session/状态恢复/Mount/swap）失败后丢弃暂存工作并保留旧 Session 的次数；预校验/编译/模块/取消前失败只计 `ReloadFailures`。HMR 的 `HotUpdateRollbacks` 统计模块 factory 求值失败后由 kernel 回滚事务的次数；编译/语法/能力/precheck 失败计入 `HotUpdateFailures`（`CompileFailures` 另计编译/源/能力前失败）。
- 混合长稳测试 `TestPhase4MixedReloadStability` 默认运行 30 轮成功/编译失败/Mount 失败/取消混合 Reload，验证 Handle 数量稳定、Stream 订阅与 Widget disposer 数量守恒、`LiveCanvases`/`LiveShaders` 仅保留当前视图并最终归零、goroutine 无持续增长；设置 `MYGO_TSX_PHASE4_METRICS=1` 运行扩展 120/200 轮并输出 `PHASE4_MIXED_RELOAD` 指标行。实测记录见 [`docs/notes/phase4-validation.md`](./notes/phase4-validation.md)。

## 8. Phase 5 边界

**M1/M2/M3 已支持（opt-in，范围见 1.1/1.2）**：

- `mygo-tsx build --hmr` / `compiler.TransformFSHMR` 的 HMR bootstrap 与模块注册表产物；默认构建不变；
- 同 Session 热替换（`Instance.HotUpdate` / `Session.ApplyHotUpdate` / `Script.RunClassicScript`）：未变模块 store 状态保持、组件 proxy 选择性重渲、模块增删与基础 `__hmr_dispose`、失败事务回滚、`DisableDynamicCode`；
- 组件/节点树复用（父组件重渲保留未变子组件本地状态与节点 ID；props/key/move/add/remove、`Show`/`For`/`Dynamic`/`StoreProvider` reconcile）；
- 顶层 `signal()` state cell（`initHash` + 传递依赖 hash 不变保留，初始化/依赖变化重置并触发组件重渲）；
- Instance store / Provider（Go `Instance.Store()` + TSX `createStore`/`StoreProvider`/`useStore`、版本/迁移、`resetOn`、诊断、宿主读取/注入、路由/页面栈状态保持）；
- 依赖图失效传播与 `hot.accept` / `hot.dispose` / `hot.data` / `hot.decline`；`ReevaluatedModules`/`AcceptedModules` 结果字段与旧 `__hmr_dispose` 兼容；
- 样式快刷（静态内联 style literal 提取、`__hmr.styles`、style site → 节点绑定、无组件重渲更新、动态/变量/移除回退、事务内预检与失败回滚、Theme/Token 信号更新）；
- Source map（HMR 外部 map + `sourcesContent`、模块 `SourceName/SourceMap/lineOffset`、VLQ 反查、`RuntimeError.Location/MappedStack`、DevMode 错误卡片/`Diagnostics().Location`、Release 不映射/不泄露）；
- DevTools opt-in 快照（模块图/组件实例/历史/Reactive 计数/Stats/错误与操作历史，`EnableDevTools`/`DevToolsSnapshot`/`DevToolsJSON`，Release 禁用）；
- M1/M2/M3 可观测：HMR 世代/尝试/成功/失败/回滚/编译失败/渲染失败计数、kernel stats（reevaluated/accepted/stateCells/styles/stores/acceptErrors/history）。

**仍在规划、当前不支持（M4 与后续）**：

- CLI `dev --hmr` 增量监听/manifest/update 脚本通知、DevBridge `Host.Apply` 优先 `HotUpdate`/回退 `Reload`、真实窗口 HMR smoke 与长稳指标；
- 原生 DevTools 面板/overlay/时间线/火焰图（M3 仅 JSON/快照 API）；样式快刷对变量样式/跨模块样式定义/Theme bundle 的提取（当前回退组件重渲染或既有主题信号）；
- 发布流程中 HMR/source map 产物剥离与发布模式构建开关（Release 运行时已不映射/不暴露，但 HMR 产物文本仍含 map 供 DevMode，发布不应携带 HMR 产物）；
- 正式路由包、storage 包、通用 Context 框架、hook-slot 组件状态迁移、`mygoui-tsx` 等参考包打包进 HMR。

Phase 4 的“状态快照/注入”是显式粗粒度恢复，不等同于 Phase 5 自动模块级状态保持。M1/M2/M3 的模块格式/API/偏差、测试/性能证据与 M4 边界详见 [`notes/phase5-m1-validation.md`](./notes/phase5-m1-validation.md)、[`notes/phase5-m2-validation.md`](./notes/phase5-m2-validation.md) 与 [`notes/phase5-m3-validation.md`](./notes/phase5-m3-validation.md)；设计预研与 Spike 记录见 [`notes/phase5-hmr-design.md`](./notes/phase5-hmr-design.md)。

## 9. 验证清单

### 9.1 无头测试（本地执行，不触发 CI）

```sh
# Phase 5 M1/M2/M3：同 Session 模块 HMR 生产路径（状态保持/选择性重渲/组件树复用/state cell/store/传播/回滚/样式快刷/source map/DevTools/DisableDynamicCode/并发/CLI）
CGO_ENABLED=0 go test . -run 'TestHMR|TestCLIHMR|TestDevTools' -count=1 -v -timeout 240s
CGO_ENABLED=0 go test ./runtime ./compiler ./protocol ./sourcemap -run 'TestRunClassicScript|TestTransformFSHMR|TestHMRMeta|TestHotUpdate|TestRuntimeErrorIncludesJSStack|TestParseLookup' -count=1 -v
CGO_ENABLED=0 go test . -run 'TestReload|TestErrorCard|TestDevState|TestPhase4|TestDevBridge' -count=1 -v -timeout 180s

# 通用 Dev Bridge 包单元测试
CGO_ENABLED=0 go test ./devbridge -count=1 -v

# CLI dev 监听/重建/manifest/回调（含 --on-build 失败通知与 schema）
CGO_ENABLED=0 go test . -run 'TestCLIDevWatchRebuildNotifyManifest|TestCLIDevGenericBuildNotifications' -count=1 -v -timeout 180s

# 参考状态快照示例
CGO_ENABLED=0 go test ./examples/dev-state -count=1 -v

# 混合 Reload 长稳与 opt-in 指标记录
MYGO_TSX_PHASE4_METRICS=1 CGO_ENABLED=0 go test . -run 'TestPhase4MetricsOptIn|TestPhase4MixedReloadStability' -count=1 -v -timeout 240s

# 全部无头测试
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s
```

### 9.2 真实窗口 smoke（opt-in，需要桌面环境）

```sh
npm run build:smoke-window
MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowSmoke -count=1 -v -timeout 180s
```

真实窗口验证覆盖：成功 Reload 重置状态、编译失败保留旧视图、Mount 失败回滚保留旧 Session 并继续交互、连续多次 Reload、错误卡片 DevMode 上下文与“重新加载”恢复、真实输入/IME/交互不回归、Close/Wait 清理。Windows 实机已通过；macOS/Linux 需在有桌面会话的环境按同一命令补测（真实窗口测试默认 opt-in，不阻塞无头测试）。

### 9.3 手工检查清单

- [ ] 修改 TSX 后 `mygo-tsx dev` 更新产物、manifest `schema:1`、`ok:true` 且 `generation` 递增；
- [ ] 引入语法错误时 manifest `ok:false` 且保留上次产物，`--on-build` 收到 `OK=0` 与错误，宿主 `Host.Apply` 不触发 Reload 且旧界面不变；
- [ ] 修复后再次构建 `generation` 递增并可 Reload 成功；
- [ ] 网络/元信息/归档/模块/编译/新 Session/Mount/状态失败均保留旧 Session（`ReloadError.Stage` 可区分）；
- [ ] 运行期错误后错误卡片显示 DevMode 结构化上下文与 Reload 世代/尝试，Release 降级不泄露内部细节；
- [ ] 启用 `EnableDevState` 时显式声明的宿主机/JS 状态跨 Reload 恢复，`DisableDevState` 后恢复默认重置；
- [ ] 构建 `mygo-tsx build --hmr` 产物并用 `Engine.Load` + `Instance.HotUpdate`（`compiler.BuildHMRUpdate`）验证：仅变化组件重渲、未变模块 store/state cell 状态保持、父重渲保留未变子组件本地状态、增删/移动/key 复用、`Show`/`For` 兼容、增删模块 dispose/cleanup、失败事务回滚保留旧 UI、`DisableDynamicCode` 可用；
- [ ] 依赖变化时未声明 accept 的 importer 传播重求值（`ReevaluatedModules`），`hot.accept(["./store"])` 边界阻止传播并回调，`hot.dispose`/`hot.data` 跨代传递且失败事务不 dispose；修复更新恢复组件渲染错误态；
- [ ] `createStore`/`StoreProvider`/`useStore` 与 `Instance.Store()` 验证：宿主读取/注入、HMR/Reload 保留、`resetOn:"hmr"|"reload"`、版本冲突重置+诊断、`migrate`、路由/页面栈导航状态在 HMR/Reload 后保留、`Close` 清空、失败 Reload 不提交暂存 store 写入；
- [ ] 旧 ESM 产物调用 `HotUpdate` 返回 stage `capability` 且 UI 不变，随后 `Reload` 正常（HMR 为 opt-in，不破坏旧 Reload/DevBridge）；
- [ ] 仅修改内联静态样式字面量：`BuildHMRUpdate` 不含 module call 仅含 `__hmr.styles`，`UpdatedStyles` 列出 site，更新后组件渲染次数/节点数/本地 signal 保持，`__hmr.styles({site:{spec:null}})` 清除节点样式；动态样式/变量样式/移除 style 回退组件重渲染；无效样式 spec 预检失败回滚且零 UI 变更；
- [ ] DevMode 组件渲染/事件回调/热更新 factory 抛错经 source map 映射回 TSX `File:Line:Column` 并显示在错误卡片/`Diagnostics().Location`；Release 模式 `RuntimeError.Location==nil`、错误卡片无位置/栈、DevTools 禁用；
- [ ] DevMode 中默认 `DevToolsSnapshot` 返回 `ErrDevToolsDisabled`，`EnableDevTools` 后返回模块图/组件实例/props 摘要/Reactive 计数/Stats/错误与历史，`DisableDevTools` 后再次禁用，Release `EnableDevTools` 返回 false；
- [ ] 混合多次 Reload 后 `Stats()` 的 Nodes/资源计数稳定、无 goroutine/stream/Widget/Canvas/Shader 泄漏；
- [ ] 宿主 `RegisterService`/`RegisterModule`/Widget `OnDispose` 在 Reload 时按预期清理并重建，Stream 归属 Engine 不被误销毁。
