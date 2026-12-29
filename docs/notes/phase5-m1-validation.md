# Phase 5 M1 验证记录 · 基础运行时与模块内核（同 Session HMR）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-29 |
| 阶段 | Phase 5 / M1（仅 M1；M2–M4 未实现） |
| 环境 | Windows 11 amd64；Go 1.27.3；moejs `v0.1.1`；MyGo `v1.0.0-beta.17`；esbuild `0.28.2`；Node 23 |
| 关联文档 | [`phase5-hmr-design.md`](./phase5-hmr-design.md)、[`../hot-reload.md`](../hot-reload.md)、[`../02-architecture.md`](../02-architecture.md)、[`../03-roadmap.md`](../03-roadmap.md) |
| 代码提交 | `5ebb8cd` runtime、`a8c9b03` protocol、`8f39dc6` core、`7b85da1` compiler、`31b4c47` cli、`fccf31b` mygotsx |

> 注：M1 记录的若干边界（父组件重渲重挂子树、无依赖传播/state cell/Instance store）已在 Phase 5 **M2** 更新为组件树复用/状态单元/Instance store/依赖传播契约；当前对外边界以 [`phase5-m2-validation.md`](./phase5-m2-validation.md) 为准，本文保留 M1 历史记录与证据。

## 1. 范围与结论

M1 的目标是**同 Session 叶子模块热替换可用、状态保持/失败回滚有自动化测试、旧 Reload 不回归**。本里程碑仅实现设计文档 §8 的 M1，不包含父/子树复用（M2）、样式快刷/source map/DevTools（M3）或 CLI dev HMR 全链路/真机长稳（M4）。

已落地并验证：

1. **`--hmr` opt-in 产物**：CLI `mygo-tsx build --hmr` 与 Go `compiler.TransformFSHMR` 输出带模块注册表的单文件 ESM bootstrap；默认非 HMR 构建、协议头与行为保持不变。
2. **同 Runtime 经典脚本热负载**：新增 `runtime.Script.RunClassicScript`，Go 侧 `moejs.CompileScriptWith` + 同 eventloop `RunScript`；不依赖 `eval`/`new Function`，`DisableDynamicCode=true` 可用，遵守 `ExecTimeout`/ctx 取消/内存限额/错误映射与 fatal 语义。
3. **模块注册表 kernel 与导出 facade**：`@mygo-tsx/core` 内建 HMR kernel（`__createHMRKernel`），记录稳定模块 ID/hash/initHash/组件元数据/本地 deps，live getter facade、组件稳定 proxy、事务快照/回滚、模块增删与 `__hmr_dispose`、统计。
4. **组件稳定身份与选择性重渲**：叶子组件实例按 proxy 签名只重渲变化组件；旧实例 `renderOwner`/effect/`onCleanup`/事件回调清理；父组件变化仍重挂子树的 M1 边界已保留并测试记录。
5. **动态 children 标记**：挂载 HMR 组件时对直接宿主父节点使用现有 create op 的 `dynamic: ["children"]` 标记（`HostNode.dynamicChildren`），`adapter/mygo` 已按该标记用 `ui.For` 更新子列表，无需新协议 op。
6. **Session / Instance HotUpdate API**：`Session.ApplyHotUpdate`、`Instance.HotUpdate`、`HotUpdate`/`HotUpdateResult`/`HotUpdateStatus`；与 Reload/Close 生命周期锁串行化；`Stats()`/`Diagnostics()` 增加 HMR 世代/成功/失败/回滚计数；不支持 HMR 的旧产物返回结构化 capability 失败并保留 `Reload`。
7. **测试**：Spike 用例升级为生产路径（真实 compiler/CLI/Engine/Session/adapter/`ui.NewTester`），覆盖状态保持、选择性 proxy 重渲、模块增删/dispose、失败回滚、组件渲染失败恢复、连续 100 轮、`DisableDynamicCode`、host module external、并发/Close race、旧 Reload 与 Phase 4 DevBridge 回归。

## 2. 实现模块与 API

### 2.1 静态元信息与错误类型（`protocol/`）

`protocol.Meta` 增加可选字段（旧产物不带这些字段且语义不变）：

```json
{
  "protocolVersion": 1,
  "minEngineVersion": "0.4.0",
  "format": "mygo-tsx-hmr",
  "hmrSchema": 1,
  "entryId": "src/ui.tsx",
  "capabilities": ["hmr-module-registry", "hmr-hot-update"]
}
```

- `Format` 为空 = 旧 ESM 产物；`FormatHMR = "mygo-tsx-hmr"` 必须同时满足 `hmrSchema == 1` 与非空 `entryId`；其他 format 拒绝为 `ProtocolError`。
- 新增 `HotUpdateError{Stage, Generation, Err}`，阶段常量 `precheck/source/capability/compile/script/cancel/closed`；`HotUpdateStageOf` 返回阶段，`CodeOf` 透传底层结构化错误类别（如 `compile`/`runtime`/`protocol`）。

### 2.2 runtime 经典脚本（`runtime/script.go`）

```go
func (s *Script) RunClassicScript(ctx context.Context, name, source string) (any, error)
```

- 编译阶段：`moejs.CompileScriptWith(name, source, moejs.CompileOptions{Context: ctx})`，语法错误映射 `*protocol.CompileError`，**不**把 Script 标记 failed，旧/当前状态不受影响。
- 执行阶段：与 `Call` 共用 `runOnLoopSync`（同 eventloop goroutine、`ExecTimeout`、ctx 取消、`Interrupt`、result `ToGo` 转换）；JS 异常映射 `*protocol.RuntimeError`；timeout/memory limit 为 fatal，sticky `Failed()`，之后任务返回同一 fatal 错误。
- 关闭/失败后返回 `protocol.ErrClosed`/sticky 错误；不使用动态代码路径，`DisableDynamicCode` 不受影响。

### 2.3 HMR 产物与 kernel（`compiler/`、`packages/cli`、`packages/core`）

**HMR bootstrap ESM**（单文件，由 `Engine.Load` 按旧流程加载）：

- 头部静态 meta：`format: "mygo-tsx-hmr"`, `hmrSchema: 1`, `entryId`, `capabilities`。
- 内联 core 命名空间与 `__createHMRKernel(__core)`，初始化 `globalThis.__mygo_hmr`；对裸说明符（注册的 host module）生成静态 `import * as __mygo_ext_N from "<spec>"` 并 `kernel.external(spec, ns)`，保证 runtime 的 host global 注入与旧产物一致。
- 使用 `begin(0, {entry, active})` → `module(...)` → `end()` 初始化模块注册表；任何模块求值失败在 catch 中 `abort()` 后重新抛出（作为 Load 失败）。
- 导出 `__mygo_mount(props)`（调用 `kernel.mount(entryId, props)`）、`__mygo_dispatch`、`__mygo_export_dev_state`、`__mygo_restore_dev_state`、`__mygo_tsx_meta__`，以及诊断/测试入口 `__mygo_hmr_stats()`、`__mygo_hmr_probe(name)`。

**模块记录与 factory**：

```js
kernel.module(id, hash, initHash, { components: { "Name": "segmentHash" }, deps: ["depId"] },
  function (module, exports, require) { /* esbuild CJS factory body */ });
```

- `id`：相对入口/project 根的 slash 稳定路径（如 `src/store.ts`、`src/widgets.tsx`），不依赖绝对路径或随机 hash。
- `hash`：esbuild CommonJS 转换后 factory 代码的 SHA-256 前 16 位。
- `initHash`：模块源码中**所有组件声明段之外**代码（imports、顶层初始化/helper/非组件导出）的 SHA-256 前 16 位。
- `components`：组件导出名 → 组件声明段 hash。M1 由 compiler/CLI 的词法段扫描器提取顶层 `export default/function` 与首字母大写的 `export function`/`export const|let|var`（过滤 `__hmr_*`/`__mygo*` 内部名）；组件签名 = `initHash + "|" + componentHash`。
- `deps`：转换后 `require("./...")` 解析到的本地模块 ID 列表；裸说明符（`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime` 除外）登记为 host externals。
- M1 限制：不支持循环本地依赖（明确 `CompileError`）；不打包 `mygoui-tsx` 等参考包（视为 host external，M2+ 扩展）；组件段识别覆盖常见函数声明/大写箭头 const，不覆盖复杂重导出/类/对象字面量返回类型边界。

**kernel 语义**：

- 模块记录跨更新稳定：`facade` 是 import 方持有的同一对象，导出通过 live getter 读取 `rec.values[key]`；仅 `components` 元数据声明的函数导出包装为稳定 proxy（id = `moduleId#exportName`），普通工具函数/值/class 不包装。
- proxy 保存 `__mygoHmrTarget` 与 `__mygoHmrSignature`；模块更新仅替换 target/signature，不替换 import 方持有的 proxy 对象。
- 未变模块按 hash 跳过 factory，不重跑顶层代码，不重建模块级 `signal/store`。
- 事务：`begin(generation, info)` 要求 generation 单调大于上次成功 generation（>0）且无重叠事务；`module()` 在改动已有记录前快照 `(hash,initHash,meta,factory,evaluated,rawExports,values,proxies,proxy targets/signatures/renders,facade keys,evalCount)`，新模块登记到 `added`；`abort()` 恢复快照并删除新增模块，rollbacks+1；`end()` 计算 removed（不在 active 列表），删除记录、对变化模块旧导出与删除模块调用 `__hmr_dispose`（异常计入 disposeErrors 并 `reportError`）、只重渲签名变化的 mounted proxy 实例、清理已删除模块的残留组件实例，并返回结果对象。
- 更新脚本是 Go 编译的经典脚本（IIFE），调用 `globalThis.__mygo_hmr.begin/module/end`，catch 中 `abort()` 并重抛；不包含任何 `eval`/`new Function`。
- 统计（`__mygo_hmr_stats()` JSON）：`generation`、`updates`、`rollbacks`、`disposeErrors`、`lastChangedInstances`、`failedInstances`、`modules[id]{hash,initHash,evals,deps,components,exports}`、`renders[proxyId]`、`instances`、`lastResult`。

**增量更新 payload 与 manifest**（`compiler.BuildHMRUpdate(prev, next, generation)`）：

- 只传输新增/hash 变化的模块 factory，`active` 列表携带 next 全量模块 ID（供删除检测）；`removed` 模块不在脚本中重复传输。
- 返回 JSON `HMRManifest{hmrSchema, generation, entry, activeModuleIds, updatedModules, removedModules}` 与经典脚本。
- 入口变化（不同 entryId）返回错误，应使用 `Instance.Reload`。
- 不包含依赖图失效传播（M2）：依赖变化不会自动重求值未变 importer，依赖导出通过 live getter/facade 读取；未声明 accept 的传播、`hot.accept/dispose/data` 留给 M2。

### 2.4 core 组件身份与重渲（`packages/core/src/hmr/`、`host/mount.ts`）

- `createHmrProxy(id)` 创建稳定 proxy，调用时累计 `__mygoHmrRenders` 并转发当前 target。
- `mountDescriptor` 仅对 `isHmrProxy` 组件走 `mountHmrComponentEntry`：对 `parentHost.dynamicChildren = true`（sealCreate 写入 `dynamic:["children"]`）；建立 `CompositeEntry` + `HmrInstance{proxy,props,signature,renderOwner,renders,failed}` 并登记全局实例集合；entry 被 dispose 时注销。
- 重渲：先用新的 `Owner(entry)` 调最新 target；若组件函数抛错，则 dispose 新 Owner、保留旧子树/旧 UI 分支、上报错误、记录已尝试签名（后续无关更新不重复重试，签名变化可恢复）。成功后 dispose 旧子树与旧 renderOwner（effect/`onCleanup`/事件解绑/宿主节点清理），挂载新子树、更新签名；`rerenderHmrChangedInstances()` 只遍历签名变化的实例并在最后统一 `flushOps`。
- `disposeHmrModuleComponents(moduleId)` 清理删除模块残留实例并从父宿主同步移除节点。
- 非 HMR 组件路径不经过 HMR 实例/proxy 分支，行为保持不变。

### 2.5 Session / Instance HotUpdate API（`reconciler/hotupdate.go`、`hotupdate.go`）

```go
type HotUpdate struct {
    Generation uint64
    Entry      string
    Manifest   []byte
    Script     []byte
}
type HotUpdateResult = reconciler.HotUpdateResult // Generation/Entry/Updated/Added/Removed/Disposed/RerenderedComponents/PreservedInstances/RenderFailures/RolledBack
type HotUpdateStatus struct { Generation, Attempts, Successes, Failures, Rollbacks, CompileFailures, LastUpdatedModules, LastRemovedModules, LastRerenderedComponents, LastPreservedInstances, LastRenderFailures, LastFailureStage, LastOK }

func (s *Session) ApplyHotUpdate(ctx context.Context, entry string, manifest, script []byte) (HotUpdateResult, error)
func (ins *Instance) HotUpdate(ctx context.Context, upd HotUpdate) (HotUpdateResult, error)
func (ins *Instance) HotUpdateStatus() HotUpdateStatus
```

- `Session.ApplyHotUpdate`：关闭检查、attempt 计数、ctx 取消检查、非空脚本/manifest JSON/HMR schema 校验；通过 `Script.RunClassicScript` 在现有 eventloop 执行；解析 kernel 返回的 JSON；更新 Session 级 HMR 世代/成功/失败/回滚计数；失败包装 `*protocol.HotUpdateError`，**不**把更新失败写入 Session `Err`（旧 UI 保持可交互），只有 fatal runtime 需要 `Reload`。
- `Instance.HotUpdate`：与 Reload/Close 共用生命周期 `ctxLock` 串行；JS 回调中调用拒绝（stage precheck）；非 HMR 产物返回 stage capability（`ProtocolError` 提示改用 Reload）；要求 `Generation >= 1` 且大于上次成功世代；成功且无组件渲染失败时清理可恢复错误态（`Session.ClearError` + `Adapter.ClearError`，用于组件渲染失败修复后的恢复）；更新 `HotUpdateStatus`。
- `Stats()` 增补 `HMRGeneration`、`HotUpdateAttempts/Successes/Failures/Rollbacks`；`Diagnostics()` 增补 `HotUpdate HotUpdateStatus`；Close 后 `Stats()` 仍归零，`HotUpdateStatus()` 可读取历史；成功 `Reload` 重置 HMR 状态与 capability（按新源码 meta）。
- `Instance.Load`/`Reload` 从校验后的 meta 设置 HMR capability；`Reload` 行为与 Phase 4 契约不变。

### 2.6 CLI / compiler 构建接口

- CLI：`mygo-tsx build [entry] --outfile <path> [--module-id <id>] [--hmr]`；`--hmr` 使用 `packages/cli/src/hmr-build.mjs` + `hmr-meta.mjs`，输出带 HMR meta 的 bootstrap 单文件；默认 `build` 完全沿用旧路径；`dev --hmr` 明确报“尚未实现（M4）”，默认 `dev` 行为不变。
- Go compiler：`TransformFSHMR(ctx, fsys, entry) (*HMRBuild, error)` 与 `BuildHMRUpdate(prev, next, generation) (script, manifest []byte, err error)`；`HMRBuild{EntryID, Modules, Externals, Bootstrap}`。Go 与 CLI 使用同构的模块转换、require 扫描、词法组件段扫描与 bootstrap 格式；两者产物都被生产测试加载并交叉更新。

## 3. 状态、失败与回滚语义

| 场景 | 行为 |
| --- | --- |
| 未变模块的模块级 `signal/store` | **保留**（不重求值；`store` eval 次数保持 1，UI count 跨更新保持） |
| 签名未变的已挂载 proxy 实例 | **不触碰**（不重渲、cleanup 不执行） |
| 签名变化的组件实例 | 重渲：旧 renderOwner/子 entry dispose（effect/`onCleanup`/事件/节点清理），新 target 挂载；组件本地 signal 重置，共享状态放独立 store 模块可保持 |
| 父组件重渲 | **M1 边界**：未变子组件实例被重挂并重渲（本地 signal 重置），模块 store 保留；完整父子复用是 M2 |
| 模块新增 | 按依赖顺序求值并注册，新组件首次挂载；结果 `AddedModules` |
| 模块删除 | 从 active 移除、删记录、旧导出 `__hmr_dispose` 执行、残留组件实例清理；结果 `RemovedModules`/`DisposedModules` |
| 编译错误/脚本语法错误 | `RunClassicScript` 编译失败返回 `CompileError`；registry/世代/UI 不变；`CompileFailures+1`，不增加 rollback |
| 模块 factory 求值抛错 | 更新脚本 catch → `kernel.abort()` 恢复注册表/proxy/签名/渲染计数并移除新增模块；`HotUpdate` 返回 `HotUpdateError` stage `script`；旧 UI 保留可交互；`Failures/Rollbacks+1`；世代不变 |
| 模块顶层副作用 | 与设计一致：已执行的任意全局副作用/timer/订阅无法自动撤销；约定避免顶层副作用或显式 dispose 补偿 |
| 组件函数渲染抛错 | 保留旧子树分支，记录错误卡片/Instance 错误，更新事务结果 `RenderFailures>0` 且不清理错误态；后续修复签名变化重渲成功后自动清理错误态并恢复 UI（自动化测试覆盖） |
| 组件渲染后挂载子项抛错 | 已替换该实例分支，记录错误/失败态；后续签名变化可重渲恢复（边界，未单独验证） |
| 非 HMR 产物调用 HotUpdate | `HotUpdateError` stage `capability`，不执行脚本、不改 UI；继续用 `Reload` |
| 超时/内存上限 | `RunClassicScript` fatal 标记 Script failed；HMR 不能继续，应 `Reload`（M1 文档边界）；fatal 时 registry 事务可能留在未提交状态，旧 Session 需丢弃 |
| Reload 与 HotUpdate/Close | 同一生命周期锁串行；HotUpdate 成功不清空 Handle 表/Session；Reload 成功会重置 HMR 世代/状态并按新 Source 更新 capability |
| 旧 UI/错误诊断 | 成功更新且无渲染失败时清理旧可恢复错误态；失败更新本身不写 Session Err，避免错误卡片覆盖旧界面 |

## 4. 与设计文档的偏差（M1 落地记录）

1. **动态 children**：采用设计允许的“在 create op 写入 `dynamic:["children"]`”方案（core 在挂载 HMR 组件时给直接宿主父节点打 `HostNode.dynamicChildren=true`），未新增 `setDynamic` 协议 op/局部子树重建；`adapter/mygo` 已支持该标记，M1 无协议版本变更。
2. **组件元数据来源**：生产实现使用 compiler/CLI 共享语义的**词法声明段扫描器**（`compiler/hmr_meta.go` / `packages/cli/src/hmr-meta.mjs`）而非 esbuild AST/JSX 转换插件：稳定 ID/hash/initHash/组件段 hash/deps 来自转换后的 require 扫描与源码声明段；覆盖顶层默认/大写函数声明与大写箭头 const，不支持循环依赖和任意 re-export/类组件边界（文档明确）。
3. **增量 payload 粒度**：`BuildHMRUpdate` 只发送变化/新增模块并携带全量 active ID，但 M1 不做依赖图向上失效传播或 `hot.accept/dispose/data`（原设计列为 M2）；变化依赖通过 facade live getter/组件 proxy 读取，未变 importer 不重求值。
4. **组件渲染失败策略**：设计允许“报错/保留旧渲染”范围；M1 选择**记录错误卡片并保留旧分支**，更新事务本身提交（`RenderFailures>0`），后续干净修复更新清理错误态恢复。组件挂载子项阶段抛错仍会替换失败实例分支。
5. **顶层状态单元**：未实现 NSGo 式 `initHash` 稳定 state cell；变化模块顶层 signal/store 会随 factory 重求值重置（M2）；M1 状态保持约定为独立 store 模块（未变不重求值）。
6. **CLI/DevBridge/工作流**：CLI 仅实现 `build --hmr` 初始产物；`dev --hmr` 增量监听/manifest/source map、DevBridge `Host.Apply` 优先 HotUpdate/回退 Reload 均留 M4；当前 DevBridge 仍走 `Instance.Reload`（回归测试通过）。`quickstart` 源码模式仍产出旧 ESM，未新增 HMR 快捷入口。
7. **参考组件库/包**：`TransformFSHMR`/CLI HMR 不解析 `PackageSource`（如 `mygoui-tsx`）；非 core 裸 specifier 作为 host external；需要参考库 HMR 的构建扩展留后续。
8. **真实窗口 smoke**：M1 仅无头 `ui.NewTester` + race；未新增真实窗口 HMR opt-in smoke（Phase 4 真实窗口 Reload 基线未受影响），真实窗口跨 HMR 的焦点/滚动/输入法验证与长稳归 M4。
9. **产物元信息**：meta 增加 `format/hmrSchema/entryId/capabilities`；`protocol.Meta` 现含 `[]string`，旧测试 struct 直接比较改为 `reflect.DeepEqual`（仅测试修正）。

## 5. 测试与验证证据

### 5.1 本机新增/升级测试

- `runtime/classic_script_test.go`
  - `TestRunClassicScriptSameRuntimeAndDisableDynamicCode`：同 Runtime 多次经典脚本共享 `globalThis`、completion 值转换、`DisableDynamicCode=true` 下 `eval` 仍被禁（`EvalError`）、执行后 `Script.Call` 可继续。
  - `TestRunClassicScriptErrorsAndFatalState`：语法错误 `*CompileError`（Script 仍可用）、异常 `*RuntimeError`（非 fatal）、ctx 预取消 `*TimeoutError`、无限循环 ExecTimeout 进入 sticky failed、Close 后 `ErrClosed`。
- `protocol/hmr_test.go`：HMR meta 解析/校验（缺 schema、错 schema、缺 entryId、未知 format、legacy 兼容）、`HotUpdateError` 解包/`CodeOf`/阶段。
- `compiler/hmr_test.go`：图拓扑、稳定 ID、Hash/InitHash、组件段 hash（含 `ArrowPanel` 大写箭头 const、`__hmr_dispose` 非组件、小写函数非组件）、deps、Bootstrap meta、组件内变更仅改组件 hash、增量脚本仅含变化模块、新增/删除模块 manifest、循环依赖/语法/缺失 import/entry 变化错误。
- `packages/core/test/hmr.test.mjs`（`npm run test:core`）：kernel 初始注册与挂载；仅改 `StaticPanel` 时只重渲该 proxy（renders 1/2、旧 cleanup 执行、store/extra 不重求值）；失败 factory 回滚（恢复 hash/签名/renders、删除事务中新增模块、rollback+1、不增 dispose）；删除模块调用 `__hmr_dispose` 并清理组件实例。
- 根包 `phase5_hmr_test.go`（升级 Phase 5 Spike 生产路径，无 `new Function`）
  - `TestHMRHotUpdatePreservesStateAndRerendersOnlyChangedComponents`：g1 仅改 `StaticPanel`（1 组件重渲、store count/清理状态保持）；g2 仅改 `CounterPanel`（StaticPanel 不动、旧 cleanup 执行、后续点击生效）；g3 新增 Banner + import（initHash 变化两组件重渲、Banner 首次挂载）；g4 模块 factory 抛错（`HotUpdateError` stage `script`、`RolledBack=true`、世代不变、旧 UI 可交互）；语法坏脚本（stage `compile`、`CompileError`、`CompileFailures+1`、旧 UI/世代不变）；g5 删除 Banner + import（`__hmr_dispose` 与 cleanup 生效、Removed/Disposed 含 banner、store count 保持、可交互）；节点 7→7、回调 1→1、诊断 `HotUpdate` 计数 `Generation 5 / Attempts 6 / Successes 4 / Failures 2 / Rollbacks 1 / CompileFailures 1`。
  - `TestHMRM1ParentRerenderRemountsChildSubtree`：更新 App 仅重渲 App，未变 Leaf 被重挂（本地 signal 5 重置）、store count=1 保留、UpdatedModules 仅 app.tsx — 明确 M1 边界。
  - `TestHMRComponentRenderFailureRecoversOnFix`：组件函数抛错更新记录 `RenderFailures=1` 与错误，修复签名更新成功后重渲、清错误态、store count 保留。
  - `TestHMRRepeatedUpdatesBounded`：100 轮连续更新，每轮节点数/回调数稳定（7/1），store 状态保持，goroutine 3→3，Generation/Successes=100.
  - `TestHMRWithDisableDynamicCode`：`EngineOptions.DisableEval=true` 下初始挂载（`eval` 被禁）、交互与 HMR 更新成功。
  - `TestHMRCapabilityFailureAndLegacyReloadFallback`：旧 ESM 产物调用 `HotUpdate` 返回 stage `capability`、UI 不变；随后 `Reload` 成功并重置 HMR 状态。
  - `TestHMRHostModuleExternalAndReloadInterop`：HMR 产物 import `host:hmr-test` 注册模块成功渲染/更新；HMR 实例可 `Reload` 到旧 ESM 产物。
  - `TestHMRConcurrentUpdatesAndCloseRace`：两个并发相同世代 `HotUpdate` 恰好一个成功、另一个结构化 precheck 失败；`HotUpdate` 与 Close 并发无死锁/panic、清理排空。
  - `TestCLIHMRBuildArtifactLoadsAndUpdates`：真实 `node packages/cli/bin/mygo-tsx.mjs build src/ui.tsx --hmr` 产物加载、meta 校验、交互；再用 Go `TransformFSHMR` + `BuildHMRUpdate` 对该产物热更新，store 状态保持。
- 旧回归：Phase 4 Reload 契约/失败矩阵/取消/并发、DevState、DevBridge、CLI dev、`TestPhase4MixedReloadStability`（verify:full 内）、`examples/*`、Gallery 无头全部通过。

### 5.2 本机执行命令与结果（2026-12-29）

```sh
# 全量本地验证（不含 CI；仅本地）
npm run verify:full
# 结果：14/14 PASS（211.35s）
#   drift 6/6、typecheck、typed-bindings strict、core/mygui 单测、drift self-test、
#   bindings --check、go build ./examples/...、build:examples、go vet、gofmt、
#   CGO_ENABLED=0 go test ./...、Gallery 无头、CGO_ENABLED=1 go test -race ./... 全部通过

# 专项（补充 verbose 证据）
go test . -run 'TestHMR|TestCLIHMR' -count=1 -v -timeout 240s   # 9 tests PASS
go test ./runtime ./compiler ./protocol -run 'TestRunClassicScript|TestTransformFSHMR|TestHMRMeta|TestHotUpdate' -count=1 -v
npm run test:core                                                # core + core HMR tests passed
npm run check:drift                                              # 6/6 passed
CGO_ENABLED=0 go test . -run 'TestReload|TestDevState|TestPhase4|TestDevBridge|TestCLIDev' -count=1 -timeout 240s # PASS
```

`verify:full` 中 `go test -race ./...` 覆盖了新增 `TestHMR*`、`TestCLIHMR*` 与 runtime/hmr 测试（Windows CGO=1 通过）。未运行/未等待 GitHub Actions CI，未触发 `workflow_dispatch`。

### 5.3 性能初值（本机无头样本，非承诺）

`go test . -run TestHMRRepeatedUpdatesBounded -count=1 -v`（2026-12-29，Windows 11 amd64）：

- 100 轮连续更新：总计约 `309.6 ms`，平均约 `3.10 ms/轮`；
  - 其中每轮重新 `TransformFSHMR` 编译全量 3 个模块 + 生成增量脚本约 `2.14 ms/轮`（测试为了构造下一版本全量重编译，不代表生产增量构建延迟；增量构建/传输属 M4）；
  - `Instance.HotUpdate`（Go→JS classic script 编译执行 + 内核事务/选择性重渲 + flush）+ `ui.Tester.Frame` 应用约 `0.95 ms/轮`。
- 每轮稳定：`Nodes=7`、`Callbacks=1`、goroutine `3→3`（无 Handle/回调/goroutine 泄漏初值）；Generation=100。
- 先前 Spike 测得 moejs 能力基线（`experiments/phase5`，仍适用）：100 个约 1 KiB classic script 编译平均约 `46.6 µs/个`、同已编译 script 运行 10,000 次平均约 `568 ns/次`；8 MiB 限额样本 `Stats live=0 limitHits=0`。这些不含真实界面、esbuild 构建或适配器重建，不能外推为所有应用的 HMR 延迟承诺。

## 6. 未实现项与里程碑边界

- **M2（未实现，留接入点）**：父/子树组件实例与 host 节点复用（proxy+key+props 浅比较）、未变子树保留；Instance store / Provider / 版本迁移/opt-out；路由状态示例；模块依赖图向上失效传播与 `hot.accept` / `hot.dispose` / `hot.data`；`initHash` 不变时的顶层 signal/store state cell；`defineDevState` 兼容迁移；失败顶层副作用/资源清理契约完善。
- **M3（未实现）**：仅样式/Token 变化的样式快刷（`HMR_applyStyles`/样式 site）；source map 输出/反查与错误卡片/`Instance.Err()` 源码位置；DevMode opt-in DevTools 数据快照/面板；signal/effect 计数与实例树快照 API。
- **M4（未实现）**：CLI `dev --hmr` 增量监听/模块清单/update 脚本/source map 通知；DevBridge Event schema 扩展与 `Host.Apply` 优先 HotUpdate/失败回退 Reload；连接断开/重建/多实例隔离；真实窗口 HMR smoke、焦点/滚动/输入法/长稳/内存 opt-in 指标；对外文档发布口径/CHANGELOG/迁移说明收尾。
- **M1 内明确未覆盖**：循环本地依赖；依赖变化自动传播未变 importer；任意导出形式组件元数据；mygoui-tsx 等参考包打包进 HMR；组件挂载子项阶段抛错后的原子回滚；fatal timeout/memory 后同 Session 继续更新（应 Reload）；真实窗口跨 HMR 验证。

## 7. 风险与回退

1. **父重渲子树重挂（已命中，按设计保留为 M1 边界）**：状态提升到独立 store 模块/后续 Instance store；文档明确组件本地 signal 随所属组件重渲重置。若 M2 复用实现失控，路线图允许回退到“整树替换 + 显式 store”。
2. **动态 children 标记范围**：M1 仅标记直接宿主父节点；若组件渲染把结构变化放到更上层宿主或非直接父节点，需要 M2 节点复用/更完整标记策略；当前测试覆盖 HMR 组件直接嵌套宿主场景。
3. **词法组件元数据边界**：复杂导出（re-export、class、非标准声明、跨行无分号等）可能落入 `initHash` 整体变化或未被识别为组件；后续可替换为 compiler AST/JSX 插件元数据，格式字段已稳定（`components` map + `hash/initHash/deps`）。
4. **失败事务不能撤销顶层 JS 副作用**：约定模块顶层避免副作用，使用 `__hmr_dispose` 清理；后续失败后资源审计/强制 Reload 逃生门。
5. **fatal 后事务残留**：`RunClassicScript` timeout/memory 使 Script failed，kernel 事务可能停在打开状态；实例应依错误/诊断执行 `Reload`（文档化，不承诺同 Session 继续）。
6. **测试覆盖边界**：未做真实窗口跨 HMR smoke、长稳数百/千轮与真实界面内存测量；按 M4 补测。
