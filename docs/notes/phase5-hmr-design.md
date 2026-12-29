# Phase 5 预研 · 同 Runtime 细粒度 HMR 设计与可行 Spike

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-29 |
| 阶段 | Phase 5（v0.5）：预研/Spike 设计；**M1/M2/M3/M4 已按此实现**（M1 落地偏差与证据见 [`phase5-m1-validation.md`](./phase5-m1-validation.md)，M2 见 [`phase5-m2-validation.md`](./phase5-m2-validation.md)，M3 见 [`phase5-m3-validation.md`](./phase5-m3-validation.md)，M4 见 [`phase5-m4-validation.md`](./phase5-m4-validation.md)） |
| 环境 | Windows 11 amd64；Go 1.27.3；moejs `v0.1.1`；MyGo `v1.0.0-beta.17`；esbuild Go `0.28.2` |
| 实验位置 | [`experiments/phase5/`](../../experiments/phase5/README.md)（可重复 `go test`；Spike 保持为预研记录） |
| 关联文档 | [`03-roadmap.md`](../03-roadmap.md)、[`hot-reload.md`](../hot-reload.md)、[`state-and-persistence.md`](../state-and-persistence.md)、[`notes/phase4-validation.md`](./phase4-validation.md) |

## 1. 结论摘要

1. **同 Runtime 内重新执行变更代码可行，但不能用第二次 `Runtime.Load` 替换模块。** moejs v0.1.1 每个 Runtime 只允许加载一个 ESM `Module`，且每个模块身份只求值一次。Spike 验证了另一条受控路径：初始只 `Load` 一个稳定 ESM bootstrap（真实 `@mygo-tsx/core` + 模块注册表 kernel），后续热更新由 Go/宿主编译为 **classic script**，在**同一个 JS Runtime** 中多次 `RunScript`（即使 `DisableDynamicCode=true` 也可用；`eval`/`new Function`/`EvalScript` 会被禁用）。Spike 在真实 `reconciler.Session` + `adapter/mygo` + `ui.NewTester` 路径上跑通了增量替换、状态保持与失败回滚。
2. **推荐方案 A（降级版）：ESM bootstrap + 模块注册表/稳定导出 facade + 组件稳定 proxy + classic-script 热负载。** 初始产物仍是单个 ESM（保持 `Runtime.Load` 与现有 Engine/Session 生命周期兼容），内部增加模块边界与注册表；热更新只重新求值变化模块并只重渲染签名变化的组件实例。它同时满足本次 Spike 验证的状态保持、边界清理、失败保留旧界面与无泄漏初值。
3. **Spike 暴露了一个必须先解决的架构缺口：父组件重渲染会整棵子树重挂。** 当前 `packages/core` 是一次性 descriptor 挂载器，没有组件树/节点 diff；父组件代码变化触发重渲染时，未变化的子组件会被重新调用，子组件内部 `signal` 状态重置（模块级/Instance store 状态仍保留）。因此 Phase 5 需在实现前/中安排“组件实例树复用（mount/props 未变保留已挂载树）”与明确的 store 状态边界，否则不能对外承诺“未受影响实例状态保留”。这也是推荐把 Phase 5 拆成 4 个可独立验收里程碑、并把 Phase 4 Reload 保留为回退路径的原因。
4. **已有生产代码未改。** Spike 只改/新增了 `experiments/phase5/`，通过把实验 patch 追加到真实 core bundle 的方式验证接入点；`packages/core/src/index.ts`、`runtime/*`、`reconciler/*` 未改。

## 2. 目标与非目标

### 目标（Phase 5 预研范围）

- 只更新发生变化的模块/组件，保留未受影响实例的组件树、signal/store 与节点状态。
- 明确哪些状态保留、哪些重置、何时迁移/回滚，以及显式 store/Provider、路由状态、样式快刷、source map、DevTools 的前置设计。
- 给出可重复 Spike 证据与分阶段实施计划、风险与回退策略。

### 非目标（本任务不做）

- 不实现完整生产 HMR、不重构整个编译器、不改 CLI 默认输出格式。
- 不默认启用 HMR、不承诺未验证能力、不引入新依赖。
- 不改主工作区、不合并/推送 main、不运行/等待 CI。
- 不把实验性 `new Function` 路径当作生产安全边界（见 §6.12 与 §7）。

## 3. 现状核对（v0.4.0 基线）

| 模块/文件 | 当前行为与约束 | 对 Phase 5 的含义 |
| --- | --- | --- |
| `packages/core/src/index.ts` | JSX descriptor 运行时；组件函数在挂载时一次性调用，signal/effect 直接更新 HostNode；HostNode/CompositeEntry/ShowEntry/ForEntry 持有 owner 与 cleanup；`__mountComponent` 由 CLI wrapper 调用；`defineDevState` 仅显式粗粒度快照 | 没有组件实例重渲染 API 与组件树 diff；要支持 HMR，需给组件入口加稳定身份、实例记录、可替换 render owner 与重渲染/清理路径 |
| `runtime/compiler.go` / `runtime/script.go` | `Compiler` 用 `moejs.CompileWith`/`moejs.Link` 编译/链接 ESM；`Script.Start` 对每个 Session `rt.Load(mod)` 一次；`Call`/`PostCall` 只能按初始 `*Module` 的 Hook 调用；`Script` 不暴露执行额外脚本的 API | 同 Session HMR 需要新的 `runtime.Script` 经典脚本执行能力（Go 侧编译、`RunScript` 在同一 eventloop goroutine 执行），且保留超时/中断/错误分类；不能走 `Reload` 重建 Session |
| `reconciler/session.go` | Session 持有 handle 表、pending 校验、callback 表、UI mirror；`Close` 清理并终止 loop；`DispatchEvent`/`PostCall` 异步投递到 JS loop | 热更新应在同一 Session 内执行：旧子树 `removeChild` 校验/回调清理/新节点 batch 都沿用现有协议；无需 Handle 表重置，但要注意迭代重渲染的 `removeChild`/`insertChild` 顺序与回调清理 |
| `adapter/mygo/adapter.go` | `ApplyBatch` 将 op 应用到 `NodeRecord`；`buildChildren` 仅在节点创建时带 `dynamic: ["children"]` 时才用 `ui.For` 监听子列表，否则按初始 children 静态构建 | **Spike 实测发现**：组件热重渲染替换 host 子节点时，若父 host 创建时未标记 children 动态，新节点虽已进入 Session/NodeRecord 表，但界面不更新。HMR 需要让可能变化的 host 在创建时带 children 动态标记，或新增“标记动态/重建 children”协议 op |
| `mygotsx.go` | `Engine.Load`/`Instance.Reload` 整 Session 重建；`Reload` 暂存新 Session、旧 Session 清理、换装、回滚与统计；`DevBridge.Host` 将成功构建事件转为 `Instance.Reload`；`EnableDevState` 显式快照/注入 | Phase 5 增加同 Session `HotUpdate` 路径与兼容回退：热更新失败保留旧 Session；不支持 HMR 的产物/能力回退 `Reload`；现有 Reload 契约与 Phase 4 测试必须保持 |
| `packages/cli/src/cli.mjs` / `compiler/compiler.go` | esbuild 输出单文件 ESM，`@mygo-tsx/core` 内联、`__mygo_bridge` external；`Sourcemap` 为 `None`；`dev` 只生成整文件并通知 `Reload` | HMR 构建模式需输出稳定模块 ID/依赖/组件分段 hash/热负载；source map 需打开 esbuild map 并在运行时反查 |
| `docs/03-roadmap.md` Phase 5 | 前置依赖明确列出 Instance store/Provider、模块依赖图与稳定标识、路由、Dev Bridge/Reload 契约、source map、accept/dispose | 本设计给出这些前置项的实现顺序；与路线图回退检查点一致：若 HMR 引入不可控泄漏/语义，回退到整树替换 + 显式 store |

## 4. moejs `v0.1.1` 能力边界与证据

证据来源：模块缓存源码 `github.com/MoeForge/moejs@v0.1.1`（`runtime.go`、`module.go`、`script.go`、`importer.go`、`promise.go`、`engine/eval.go`）与 [`experiments/phase5/moejs_capabilities_test.go`](../../experiments/phase5/moejs_capabilities_test.go)。

| 能力 | 结论 | 证据 |
| --- | --- | --- |
| 同一 Runtime 再次 `Load` 新 ESM 模块 | **不支持**。`Runtime` 注释与实现：一个 runtime 最多一个已加载模块；`Load` 第二次返回 `runtime already loaded module ...` | 源码 `runtime.go` `Load` 开头的 `rt.mod != nil` 检查；实验子测试 `only_one_loaded_module` |
| 同一 Runtime 重新求值/替换模块 | **不能原地替换已加载模块身份**；但可（a）由 Go 编译 classic script 后反复 `RunScript` 注入全局/驱动注册表（b）通过 `Importer` 的 `import()` 让 runtime 求值新的 `*moejs.Module` 身份（每个身份仍只求值一次，旧身份不会重新求值） | `script.go` `CompileScript`/`RunScript` 文档与实验 `classic_scripts_reevaluate_without_dynamic_code`、`importer_can_evaluate_new_module_identities` |
| 全局脚本注入 | **支持**。`Runtime.RunScript` 可在 `Load` 后多次执行 classic script，读写同一 `globalThis`；脚本可运行多次；`Runtime.Load` 初始模块导出的函数在同一 runtime 中可调用 | 实验同一子测试：初始模块导出 `readCount`，连续 `RunScript` 后读到 25 |
| 动态编译/函数执行 | `eval`/`new Function`/`Realm.EvalScript` 在 `Options.DisableDynamicCode=true` 时抛 `EvalError`；**`CompileScript` + `RunScript` 不受 `DisableDynamicCode` 限制**；`CompileFunction` + `RunScript` 可在 runtime 创建函数对象；宿主也可用 `Runtime.Function` 创建 native function | 源码 `engine/eval.go` `EvalScript`、`Runtime.Options` 文档；实验同子测试与 `compile_function_and_run_script` |
| Promise / 任务 | 支持 `Promise`、`Runtime.NewPromise`（宿主创建并 settle）、`eventloop.Loop` 任务调度；模块顶层 await 受支持但 `Load` 可能返回 `ErrModulePending`；`Call`/`RunScript` 返回前会运行排队的 promise jobs；`eventloop` 负责 timers/immediates 与循环任务 | 源码 `promise.go`、`runtime.go` `loadGraph`/`ReleaseJobs`、`eventloop/eventloop.go`；实验 `promise_jobs_and_host_promise` |
| 错误栈格式 | `Runtime.StackTrace(*Exception)` 返回 `Name: message` + 每帧 `at fn (file:line:col)`（如 `ui.js:3:27`），可作为 source map 映射输入 | 实验子测试 `stack_trace_has_file_line_column` |
| 内存/代码保留 | `Runtime.Options.MemoryLimit` 计算 live/allocated；moejs 文档提示使用 `import()`/`import.meta`/direct eval 的脚本/模块会按不同代码身份保留记录；`Importer` 为其生命周期保留图；`eval` 缓存每 realm 有限（64） | 源码 `runtime.go`、`importer.go` 文档；实验 `script_compile_run_cost` 记录初始值 |

### 4.1 能力实测初值（本机无头样本，非性能保证）

命令：`go test ./experiments/phase5 -run TestMoejsRuntimeCapabilities -v`（2026-12-29，Windows amd64）。

- 编译 100 个约 1.0 KiB 的 classic script：平均约 `46.6 µs/个`（总计约 `4.66 ms`）。
- 同一已编译 script 运行 10,000 次：平均约 `568 ns/次`（总计约 `5.68 ms`）。
- 8 MiB 限制下 `Stats`: `live=0`，`allocated=request=1,441,280` bytes，`limitHits=0`（仅该测试负载，不含真实 UI 树）。
- 局限：这些数字不包含 esbuild 编译、真实组件树与适配器重建；不能外推为所有应用的 HMR 延迟承诺。热更新还需 Go `CompileScript` 与 `RunScript` 的完整路径测量（见 §7 待定项）。

## 5. 方案比较

### 方案 A（推荐）：ESM bootstrap + CommonJS 风格模块注册表 + 组件 proxy（同 Runtime）

- 初始 `Runtime.Load` 一个稳定 ESM bootstrap：内联真实核心运行时/桥接 + kernel + 模块注册表；不把用户模块直接作为 ESM 依赖树加载。
- 构建器把用户 TSX 模块拆成模块注册项（稳定 `moduleId`、内容 hash、组件函数 hash/模块非组件代码 hash、依赖列表、CJS 风格 factory）。
- 热更新负载是 classic script（增量模块 manifest + 变化模块 factory），由 Go 编译（`CompileScript`）后在原 Session eventloop 执行；kernel 按 hash 判断哪些模块重新求值，未变模块保留导出与模块级状态。
- 导出 facade 使用稳定对象 + live getter；组件导出包装为稳定 proxy（`moduleId#exportName`）；核心记录已挂载组件实例并只对签名变化的实例重渲染。
- 状态保留能力：高（未变模块状态、未变实例/子树、显式 store 可保留）；改造成本：中高（CLI/compiler 输出新格式 + core 组件实例/重渲染 + Session/Runtime API）；兼容性：通过 `--hmr`/新产物 capability 字段 opt-in，旧 ESM 产物继续走 Reload；性能：单 Runtime 无重建 Session/Handle 表，Spike 100 轮稳定。

### 方案 B（最低成本、退路）：保留现有 ESM 单 bundle，增强 Phase 4 Reload + 显式状态快照/Instance store

- 继续整 Session 重建，只扩展 `defineDevState`/Instance store 导出注入与脚本级快速构建；不做模块级运行时替换。
- 状态保留能力：仅显式声明状态（store/Provider/手动 snapshot）可保留，未声明 signal/组件实例/原生子树状态全部重置；无法满足“只更新变化模块界面/未受影响实例保留”。
- 改造成本低、兼容性最好、风险低；可作为任何 HMR 失败时的回退路线（路线图已明确该回退检查点）。

### 方案 C：ESM `Importer` 动态 `import()` 新模块身份 + facade（同 Runtime）

- moejs `Options.Importer` 允许 `import()` 解析到新的 `*moejs.Module` 身份，并在同一 Runtime 求值；Spike 已证明可以 `A → B` 切换并读到新导出。
- 但它仍需要与方案 A 相同的组件 proxy/实例树/状态边界改造，且模块求值是异步 promise job，热更新需与 eventloop 任务/超时协调；moejs 文档明确 `Importer`/runtime 为使用 `import()` 的代码身份保留记录，长期多代更新存在模块记录增长风险；不能替换已加载的根 ESM 身份。
- 结论：不推荐作为核心机制；可作为未来“标准 ESM 开发者工具链”实验方向，或在方案 A 的模块 factory 内部采用类似 live binding 语义。

| 维度 | A 注册表 + proxy（推荐） | B ESM 整包 + Reload/store | C ESM Importer `import()` |
| --- | --- | --- | --- |
| 同 Runtime 重新求值 | 是（classic script + 注册表 factory） | 否（新 Session） | 是（新 Module 身份，异步） |
| 未变模块/实例状态保留 | 高（Spike 已验证叶子与 store） | 仅显式 store/DevState | 需自建同等 proxy/状态层；模块记录保留风险 |
| 编译器/CLI 改造 | 中高：模块边界、ID、hash、增量负载 | 低 | 中高 + ESM loader/importer 图管理 |
| 兼容旧产物 | opt-in 新格式；旧格式回退 Reload | 完全兼容 | 新格式；需 Runtime Importer 配置 |
| 失败回滚 | 注册表/代理状态事务回滚，旧 UI 保留 | 已成熟（Phase 4） | 异步求值中途失败更难原子回滚 |
| `DisableDynamicCode` | 可兼容（CompileScript/RunScript） | 不相关 | 兼容 `import()`，但依赖 Importer |
| 主要风险 | core 实例树/动态 children、父重渲染、初始编译元数据 | 不满足细粒度目标 | 异步时序、moejs 模块记录长期增长、loader 复杂度 |

## 6. 推荐方案设计（Phase 5 实现蓝图）

### 6.1 构建产物与模块格式

- **默认 build 不变**：现有 `mygo-tsx build` 继续输出单文件 ESM，保证 v0.4 兼容。
- **新增 HMR 产物模式**（例如 `mygo-tsx build --hmr` / `dev --hmr`）：
  1. `bootstrap`：稳定 ESM，只包含 `@mygo-tsx/core`、`__mygo_bridge` 绑定封装、HMR kernel 与 mount/dispatch/hot-update 入口；由现有 `Runtime.Load` 加载一次。
     - 元信息头保持 `/* __MYGO_TSX_META__ ... */`，增加 `format: "mygo-tsx-hmr"`、`moduleGraph`/`capabilities` 可选字段；Engine 先校验版本/能力，不支持则拒绝并回退 Reload。
  2. **模块注册表负载**（classic script 或 JSON+script）：每个模块至少包含：
     - `id`：相对项目根的稳定模块 ID（`src/app.tsx`、`src/store.ts`；由入口推导，禁止依赖绝对路径/随机 hash 作为身份）。
     - `hash`：模块转换后代码 hash（决定是否重新求值）。
     - `initHash`：模块中组件函数之外的顶层代码 hash（imports、模块级状态/初始化代码）；用于组件签名与状态重置判定。
     - `components`：组件导出名到函数体 hash 的映射（由 compiler/JSX 转换阶段提供，不能只靠 regex/运行时 `toString` 猜测）。
     - `deps`：静态依赖模块 ID 列表（用于增量失效、拓扑求值、accept 边界）。
     - `factory`：CJS 风格 `(module, exports, require)` 函数体；热更新包只携带变化模块 factory 与完整 active module ID 列表（用于发现删除），未变模块不重复传输。
- 初始加载可以是“bootstrap + 初始完整模块负载”，后续 dev 更新由 CLI 输出 `generation`、`entryId`、`activeModuleIds`、`updatedModules`、`removedModules`、source map 引用。
- 兼容/版本规则：HMR 产物 schema 独立版本号（建议 `hmrSchema: 1`）；旧产物无此字段时 DevBridge Host 走 `Instance.Reload`，不在旧 ESM bundle 上硬套 HMR。

### 6.2 模块注册表与导出 facade

- **注册表记录**（每个模块 ID 一份，跨热更新稳定）：
  - 当前 `hash`/`initHash`/`factory`；`rawExports`（本次求值的导出对象）；`values`（对函数导出返回稳定 proxy，对值导出返回最新值）；`facade`（稳定对象）。
  - `facade` 为 import 方持有的同一对象；每个导出名通过 live getter 读取 `values[name]`。这样未重新求值的 importer 仍通过 `require("./dep").foo` 拿到最新导出（Spike 验证 esbuild CJS 转换的 `__toESM`/member access 通过 getter 可实时读取）。
  - 仅组件导出/组件函数使用稳定 proxy；**普通工具函数与 class 不应无差别包装**（Spike 的简化实现包装所有导出函数，见 §7 限制；生产需要 compiler 标记组件导出，普通导出保持普通函数/类语义）。
- **求值顺序与增量**：
  - 变化模块集合 = `updatedModules` + 未声明 `accept` 的受影响 importer（沿依赖图向上传播到 accept 边界或入口）。
  - 按依赖拓扑顺序重新求值；未变模块不重跑 factory，不重建顶层 signal/store。
  - 模块新增：创建记录并按依赖顺序求值；模块删除：从注册表移除、调用旧模块 `hot.dispose`、清理其组件实例（Spike 验证了 dispose 钩子与组件 cleanup）。
- **顶层状态**：仅靠重新执行 module factory 会把顶层 `signal/context/store` 重新初始化。为了达到“初始化代码不变时保留顶层 signal/store”，需要在 Phase 5 增加编译期/运行时状态单元（NSGo 思路）：
  - 编译期给模块顶层 `signal()`/`context()`/store 创建调用点分配稳定 site ID；运行时按 `(moduleId, siteId)` 存取状态；
  - 若模块 `initHash` 未变（只改组件函数体），重新求值 module factory 时复用同一状态单元；若 `initHash` 变化，默认重置并触发依赖重渲染/迁移；
  - 显式 Instance store/Provider 状态不依赖此机制，始终作为跨更新/Reload 的稳定容器。**此状态单元变换尚未在 Spike 实现/验证，列为 Phase 5 M2 待验证项；M1 先使用“状态放独立 store 模块/Instance store”约定。**

### 6.3 组件稳定身份、签名与实例重渲染

- **稳定 proxy**：`componentProxyId = moduleId + "#" + exportName`（默认导出用 `default`）；proxy 是长期稳定函数对象，内部 `__target` 指向当前模块导出的实现；模块更新只替换 target 与签名，不替换 import 方持有的 proxy 对象。
- **组件签名**建议：`hash(componentBody) + hash(moduleOutOfComponentCode) + explicit store/依赖版本（可选）`。
  - 仅当签名变化时重渲染该组件实例；签名不变实例完全不触碰（Spike 验证：更新 `StaticPanel` 函数体时 `CounterPanel`/`App` 不重渲染；`CounterPanel` 更新时 `StaticPanel` 不重渲染）。
  - 模块顶层/组件外代码变化（如新增 import）会改变该模块所有组件签名，导致同模块组件重渲染（Spike g3 验证）；这是有意的语义，避免组件闭包读到陈旧顶层绑定。
  - 生产签名必须来自 compiler 元数据；Spike 的 `initHash` 用“第一个导出函数之前的源码”近似，不足以处理复杂模块/顶层函数/多组件交错。
- **核心实例记录与重渲染**（Spike 在实验 patch 中验证的接入点）：
  - 组件挂载时识别 proxy 并创建 `componentEntry`：记录 proxy、props、签名、独立 `renderOwner`（挂载该次组件函数产生的 effect/cleanup 的所有者），并登记到实例集合；entry 被 dispose 时移除登记。
  - 重渲染单个实例：先 dispose 旧子 entries 与旧 `renderOwner`（触发 effect/onCleanup 清理），再创建新 `renderOwner` 调用最新 target，挂载渲染结果并同步父 host children；不触碰未变实例。
  - 渲染抛错：记录/上报错误（错误卡片/错误态），该实例暂不渲染；后续修复更新的签名变化可重渲染恢复（错误 overlay 语义与 Phase 4 对齐）。更新脚本编译/求值失败则事务回滚，保留旧 target 与旧 UI（Spike 验证）。
  - **父组件重渲染与子树复用（关键风险）**：Spike 证明当前 core 在父组件重渲染时会重建整棵子树，未变子组件实例被重新挂载、局部 signal 重置（见 §7.2）。Phase 5 需实现组件/节点挂载复用或明确强制边界：
    - 方案 1（推荐，Phase 5 M2）：组件实例树复用——父重渲染时按组件 proxy 身份 + key + props 浅比较，遇到已挂载且自身签名未变的子组件直接复用整个 entry 子树；host 节点按类型/静态 props/key 决定复用或替换，保留未受影响节点与子组件状态。
    - 方案 2（M1 临时边界）：M1 只保证被修改组件自身子树局部更新；父组件变化时允许子树重挂，但把需要保留的状态放入独立 store/Instance store，并在文档中明确“本地 signal 随组件重渲染重置”。M1 不得对外宣称已实现“未变子树自动保留”。
- **动态 children 协议**：Spike 发现 `adapter/mygo` 的 `buildChildren` 对未标记 `dynamic: ["children"]` 的节点只在首次构建固定 children；组件重渲染改变子节点时必须让宿主节点 children 可更新。设计：
  - 核心在创建“拥有 HMR 组件子节点”的 HostNode 时，或统一在 HMR 模式下对可能发生结构更新的容器节点，将 `"children"` 写入 create op 的 dynamic 标记（Spike 用 `parentHost.dynamicChildren = true` 在 seal 前实现，已验证界面正确替换）；
  - 或新增协议 op（如 `setDynamic(handle, keys)` / 局部子树重建）允许后续把静态节点升级为动态 children，并对 `NodeRecord` 触发增量重建；需要评估焦点/滚动保持与 NodeRecord 重建成本。Phase 5 应在协议层选定并补测试，不能只靠 core 临时变量。

### 6.4 状态保留/重置规则（草案，Phase 5 对外契约基础）

| 状态类别 | 同 Session 细粒度 HMR | 整 Session Reload（v0.4 兼容） | 备注 |
| --- | --- | --- | --- |
| 未变模块的模块级 `signal`/store/闭包变量（如 Spike `store.ts`） | **保留**（模块不重求值；Spike 验证 count 跨多次更新、store eval=1） | 默认重置；`EnableDevState` + `defineDevState` 可显式恢复 | 推荐把共享状态放独立 store 模块或 Instance store |
| 未变组件实例/子树内部状态（含本地 signal、effect、子节点） | **保留**（签名未变不重渲染；Spike 验证未变组件 render 计数不变、cleanup 未触发） | 重置 | 父组件重渲染时的子树复用需 M2；M1 见下方边界 |
| 变化组件自身的本地 signal/闭包状态 | 默认重渲染时重置（旧 renderOwner dispose） | 重置 | 若需保留，应提升到 store/Instance store；hook-slot 复用暂不承诺 |
| 变化模块顶层 `signal`/带状态的初始化代码 | 默认重置；计划用稳定 state cell 在 `initHash` 不变时保留（M2 待验证） | 重置 | 不得把 Spike 的 stage/store 模块保留外推为“任意模块顶层状态自动保留” |
| 变化模块的非组件导出 / helper | 新导出经 facade 生效；import 方重新求值/或按 accept 边界保留 | 重置 | 未声明 accept 的 importer 需失效重求值 |
| 组件 effect / `onCleanup` / 事件回调 | 旧实例 dispose 时执行 cleanup；新渲染创建新 effect/回调（Spike 验证 cleanup 计数） | 旧 Session 关闭时 cleanup | 不允许旧 effect/订阅残留；需长稳测试覆盖 |
| 宿主 Go 状态 / Engine 级 Stream / Service | 同 Instance 继续存在；Host Module/Service 归 Session，HMR 不重建 Session 则绑定保持（若模块热替换涉及宿主模块需显式版本/invalidate 规则） | Service/Host Module 随新 Session 清理重建；Engine Stream 保留 | 与 Phase 4 §3.1 对齐，HMR 需补 Host Module 热替换边界 |
| 原生 `NodeRecord` 状态（焦点、滚动、输入法、展开） | 未触发重渲染的节点保留；变化组件重渲染的子树节点替换后重置（除非 host 节点复用） | 全部重建 | M2 节点复用后尽量保留未变节点 |
| Instance store / Provider 显式状态 | **保留**（键控容器，跨 HMR/Reload 按规则迁移） | 保留（需 Phase 5 新 API；DevState 作为兼容入口） | Phase 5 前置项；支持 opt-out/reset/version |
| 路由/页面栈状态 | 若由 Instance store 承载可序列化状态则保留 | 同左（依赖 store） | 当前无正式路由包；先以 Instance store 承载导航状态，不引入隐式路由 |
| 核心样式缓存/已注册样式 ID | 核心运行时同实例则缓存可保留；受影响节点按新 style prop 更新 | 重置 | 样式只改时走样式快刷，见 §6.8 |
| 失败更新后的状态 | 注册表/proxy 回滚到旧值，旧 UI/状态保留且可交互（Spike 验证）；失败模块顶层已执行的任意 JS 副作用无法自动撤销（约定模块顶层避免副作用或要求 dispose 补偿） | Phase 4 暂存 Session 整体丢弃/回滚 | 需在文档中明确失败语义边界 |

### 6.5 失败语义与回滚

- **编译/静态校验失败**：Go 侧 esbuild/CompileScript 在扰动活动 Session 前失败；不调用热更新；返回结构化 `CompileError`/`HotUpdateError` stage；旧 UI/状态不变。
- **热更新脚本求值失败**（模块 factory 抛错/依赖解析失败）：
  - 事务内记录被修改模块的 `(hash, factory, rawExports, proxy targets/signatures/eval counters, facade keys)`；失败时恢复全部注册表/proxy 状态、移除新增模块，不执行重渲染（Spike 验证旧 UI 仍可交互，rollback 计数 +1，`generation` 不变）。
  - 限制：已执行的模块顶层 JS 副作用（全局变量、副作用调用、timer/stream 订阅）不能自动回滚；通过模块顶层禁止副作用约定、显式 `hot.dispose` 补偿与后续资源审计缓解。
- **组件渲染失败**：仅失败实例报错/不渲染其分支（或保留旧渲染，需在 M1/M2 明确选择并测试），其他实例与 store 保持；后续更新修复后重渲染恢复。
- **中断/超时/内存超限**：`RunScript` 走 Script 现有 `ExecTimeout`/Context 中断与 `isFatal` 处理；fatal 后 Script 进入 failed 状态，HMR 不能继续，实例应丢弃/回退整 Session Reload。
- **能力不支持**：旧产物、未启用 `--hmr`、archive 版本不匹配、用户关闭 HMR → DevBridge Host/Instance 回退 `Reload`；`Reload` 继续保留错误叠加层与 DevState。

### 6.6 依赖图与 `accept` / `dispose` API（草案）

- 依赖图由 compiler/CLI 输出（模块 ID → 依赖 ID + 导出/组件元数据），kernel 也维护运行时反向依赖邻接表。
- 默认规则（无显式 accept）：变化模块的 importer 视为受影响，沿依赖图向上失效到入口（重新求值模块 + 签名变化组件重渲染）；这保证状态/导出更新不陈旧，但可能扩大更新范围。
- 显式 accept 边界：模块通过 `import { hot } from "@mygo-tsx/core/hmr"`（建议入口）声明：
  ```ts
  // 只接受自身变化，或接受指定依赖变化
  hot.accept([], (ctx) => { /* 模块自身已重求值，可更新内部句柄 */ });
  hot.accept(["./store"], (ctx) => { /* store 变化时自行处理，不再向上传播 */ });
  hot.dispose((data) => { /* 旧模块/旧 effect 清理，data 传给新模块 */ });
  hot.data = {}; // 可选跨代数据
  ```
  语义：`accept` 边界阻止失效继续向 importer 传播（importer 不重新求值，依赖通过 live getter/facade 拿新导出）；`dispose` 在旧模块被替换/移除且新更新提交后调用（失败事务回滚时不调用已替换旧模块；Spike 在成功提交后调用 `__hmr_dispose` 验证删除场景）；`invalidate`/重置入口由 CLI/DevBridge 提供（强制整模块链或 Reload）。
- Spike 仅实现了简化 `__hmr_dispose` 导出并验证删除调用；accept 边界/跨代 data/传播规则未在 Spike 实现，列为 M2 任务。

### 6.7 样式快刷（Style Fast Refresh）

现状：core 用 `styleCache` 将 style spec 稳定序列化去重成 style ID，通过 `registerStyles`/`setProp("style", id)` 下发给 adapter；adapter 编译为 `s.Attr` 并绑定到 `NodeRecord` 的 style 信号。若仅样式/Token 变化，理想路径是不重新执行组件、不重建节点：

1. 编译期把静态/动态 style 表达式提取为按 `(moduleId, callsiteKey)` 标识的样式 bundle，与组件逻辑分离；样式 bundle 变化时只需重新下发样式定义。
2. 运行时维护 style site → NodeRecord/style 句柄映射（可由 core 在挂载时登记，adapter 在 `registerStyles` 时分配新 ID）；样式更新脚本/增量 payload 调用 `HMR_applyStyles(styles, assignments)`：`registerStyles` 新/变化样式 ID，仅对使用该 style site 的节点执行 `setProp(style, newId)`（动态样式 effect 仍只更新对应节点），不重新渲染组件、不重建 JS 状态/节点树。
3. Token/Theme 变化若通过 ThemeProvider style getter 表达，应触发 style 信号重算而非重挂；需要验证 `adapter/mygo` 的 `styleID`/Theme 处理不缓存旧 `s.Attr`（当前 adapter 有 `styleCache`/`rawStyles`，要按 generation 或样式版本失效）。
4. 回退：任何样式提取未覆盖的情况（如 style 与逻辑强耦合）退化为组件签名变化重渲染；样式快刷不得替代通用 HMR。Spike 未验证样式快刷，列为 M3。

### 6.8 Source Map 链路

- 当前 `compiler/compiler.go` 的 `api.BuildOptions.Sourcemap = api.SourceMapNone`，CLI `buildOnce` 也未生成 `.map`；错误栈从 core `reportError` → bridge `RuntimeError.Stack` 直接带给 overlay。
- Phase 5：
  1. esbuild 打开 `SourceMapExternal`（或附带 `sourcesContent` 的内联 map），保留每个模块/函数的源文件路径与 TSX 行列；HMR 模块注册项携带对应 source map（或 hot payload 生成组合 map，至少保证每模块 factory 有独立可反查映射）。
  2. 为 moejs 每个模块/热脚本提供稳定 `sourceName`（模块 ID/源文件路径），确保 `StackTrace` 帧包含 `file:line:col`（Spike 探测到 moejs 栈格式为 `at fn (file:line:col)`，见 §4）。
  3. 运行时增加 source map 反查层（VLQ/JSON 解析，不引入不必要大依赖；可复用 esbuild sourcemap 数据或简单的内置 decoder），将 JS 帧映射回 TSX 文件/行列；映射结果用于 `Instance.Err()`/错误卡片 DevMode 栈详情与 DevTools。
  4. 编译错误（esbuild diagnostics）已有 TSX 文件/行列；统一错误模型 `SourceLocation{File,Line,Column}`，区分编译位置与运行期 JS 栈映射位置。保持 Release 不泄露源路径。
- 待验证：moejs 栈在模块 factory/嵌套组件/异步回调中的 sourceName 与行列准确性；source map 解析库或自实现大小；HMR 热负载组合后的 offset 修正。

### 6.9 DevTools（基础，opt-in）

- 只在开发模式（`DevMode`/构建 `--dev` + 显式 opt-in）启用，不进入默认发布构建/不增加生产开销。
- 数据源：
  - HMR 模块图（ID、hash、initHash、依赖、eval 次数、更新历史/失败/回滚）。
  - 组件实例树（proxy ID、signature 变更、渲染次数、失败实例、props 摘要）。
  - signal/effect 概览：core 需新增轻量计数/注册表 hook（`signalCount`、active effects、owners/cleanups；Spike 的 render count/instance snapshot 是原型）。注意 effect 数量本身可能很大，需采样/计数而非全量强引用泄漏。
  - 节点/资源统计复用 `Instance.Stats()`/`Diagnostics()`/`adapter` 计数（Nodes/Styles/Callbacks、Builds/Cleanups、Canvas/Shader/Stream）。
  - 错误与 Reload/HotUpdate 历史（Phase 4 `ReloadStatus` 扩展或并列 `HotUpdateStatus`）。
- UI 形态：优先原生 overlay/独立开发者面板（由 host 决定显式打开），避免自动进入产品 UI；数据同步走与错误卡片类似的原生信号/队列，不在 JS 帧循环轮询。
- Spike 未实现 DevTools UI；M3 先做数据快照/JSON + 可开关无头测试，再做面板。

### 6.10 Instance store / Provider 与路由

- **Instance store** 是 Phase 5 跨 HMR 与 Reload 的显式状态容器，建议：
  - Go：`inst.Store()` 返回实例级 store（key/version 化、读写、快照/恢复、reset）；或扩展 `DevStateHooks`/`DevStateSnapshot` 作为兼容序列化层。
  - TSX：`createStore(key, initial, { version, migrate?, resetOn?: "reload"|"hmr"|"never" })` / `Provider` 提供作用域状态；或 `defineStore` 注册到 Instance store；组件通过稳定 key 读取，更新后自动订阅不重建节点。
  - 语义：同 Instance 的 HMR 默认保留已注册 store 状态；跨 Reload 默认保留已启用的 store（显式 opt-out/version 冲突触发迁移或重置）；`Close` 清理；宿主可注入/读取（开发状态导出与 `ExportDevState` 复用同一机制）。
  - 类型/迁移：版本号不匹配且无 `migrate` 时按文档默认重置并报告诊断，不静默使用旧形状。
- **路由/导航**：当前仓库无正式路由包；Phase 5 不强制引入内置路由，先把可序列化的 `route`/`pageStack` 放入 Instance store（`App` 读取 store 驱动 `Show`/`Dynamic`），提供示例与测试证明 HMR/Reload 保持；未来独立路由包可基于 Provider。
- Spike 未实现 store API；当前 `defineDevState` 仅作粗粒度 Reload 兼容入口，Phase 5 的 HMR 不得把它宣传为自动状态保持。

### 6.11 与 Session / Runtime / Instance / DevBridge 的接入点与风险

| 接入点 | 现状 | 建议改动（Phase 5 分阶段） | 风险 |
| --- | --- | --- | --- |
| `runtime.Script` | `Start` 后仅能 `Call`/`PostCall` 初始模块 Hook；无经典脚本注入 API | 新增 `RunClassicScript(ctx, name, src)`：Go 侧 `moejs.CompileScriptWith` 带 ctx；`runOnLoopSync` 在 eventloop goroutine 内 `rt.RunScript`；遵守 `ExecTimeout`/`Interrupt`/致命错误分类；不把动态 code 开关误用为限制宿主脚本 | Script/EventLoop 生命周期并发安全；脚本编译/执行错误不能污染正常状态；fatal 后必须 Reload；需要 race 测试 |
| `reconciler.Session` | Handle 表、事件/回放、Close；热路径无 | 新增 `ApplyHotUpdate(ctx, payload)`：在 JS loop 执行编译后的热脚本，执行后照常提交 op batches；保持 handle/callback 校验；失败不改变 handle 表/活动 UI；统计 HotUpdate 计数 | 旧节点替换 `removeChild`/`insertChild` 顺序、回调清理与 UI 线程 apply 失败回滚；不能绕过协议直接改 adapter |
| `adapter/mygo` + `protocol` | NodeRecord、dynamic children 仅创建时决定；`ApplyBatch` 对 dup/invalid handle 严格 | 支持 HMR 节点变更的 dynamic children 标记/协议；确保未变 NodeRecord 不被重建；评估新增 `setDynamic`/局部重建 op；测试焦点/滚动/事件保持 | 动态 children 递归重建可能丢失原生控件焦点；需无头 + 真机 smoke |
| `mygotsx.go` (`Instance`) | `Reload` 整 Session 暂存/换装/回滚/统计/错误叠加层 | 新增 `HotUpdate(ctx, source)`（或 `ReloadOrHotUpdate` 策略）：预编译、调用 Session HMR、失败保留旧 Session/UI；能力不支持/用户关闭时回退 `Reload`；增加 `HotUpdateStatus`/统计与错误阶段；`lastSource` 区分 HMR 产物 | 生命周期锁/取消/并发 Close；HMR 不能与 Reload 并发破坏状态；错误卡片映射 HMR 错误；旧 Reload 契约不能回归 |
| `devbridge` / CLI | Event schema v1 只有 ok/generation/outfile/entry（Reload） | 在单一 schema v1 内加入 `mode`（`reload`/`hmr`）与 HMR 字段（`hmrGeneration`/`updateFile`/`updateManifest`/`sourceMaps`）；项目未正式发布，不保留旧版本兼容；`Host.Apply` 优先 `HotUpdate`，失败/不支持回退 Reload；CLI `dev --hmr` 输出增量模块负载 + manifest | 单一 schema 覆盖 Reload/HMR；失败 HMR 通知不能触发破坏性半更新；多实例隔离（每个 Instance 自己的 kernel/Session） |
| `packages/core` | 一次渲染无实例记录；owner 以组件 entry 自身为 owner；无组件树复用 | 组件 proxy 识别/实例登记/独立 renderOwner/重渲染 API；动态 children 标记；M2 组件/节点复用；状态单元或 store API；cleanup/effect 可观测 hook | 修改直接影响现有核心测试/所有示例；必须保持现有非 HMR 路径零行为变化（patch opt-in kernel 标记） |
| `packages/cli` / `compiler` | 单文件 ESM；无模块边界元数据；`Sourcemap None`；无 HMR | HMR 构建模式输出 bootstrap + 模块注册负载/manifest/依赖图/组件 hash/sourcemap；保留旧 build 模式；esbuild 插件处理 TSX→CJS factory 与外部 core/host 模块 | 编译复杂度增加；CJS 转换语义（live binding/default interop/TLA/循环依赖）需测试；archive/typed bindings 兼容 |

### 6.12 API 草案（供 Phase 5 细化，不是当前已支持 API）

Go（示意）：

```go
// 热更新产物/入口由 CLI 或宿主构建器提供
type HotUpdate struct {
    Generation uint64
    Entry      string
    Manifest   []byte // activeModuleIds/deps/hashes/sourcemap refs
    Script     []byte // classic script: 增量模块 factory/manifest
}

type HotUpdateResult struct {
    Generation            uint64
    UpdatedModules        []string
    DisposedModules       []string
    RerenderedComponents  int
    PreservedInstances    int
    RolledBack            bool
}

func (ins *Instance) HotUpdate(ctx context.Context, upd HotUpdate) (HotUpdateResult, error)

// 回退策略由调用方/DevBridge Host 决定；不支持的产物返回明确错误或自动 Reload
```

Runtime / Reconciler（示意）：

```go
func (s *Script) RunClassicScript(ctx context.Context, name, source string) (any, error)
func (s *Session) ApplyHotUpdate(ctx context.Context, entry string, manifest, script []byte) (HotUpdateResult, error)
```

TSX 模块 HMR API（示意，M2 细化）：

```ts
import { hot } from "@mygo-tsx/core/hmr";

hot.accept(["./store", "./theme"], (ctx) => { /* 依赖变化后的处理 */ });
hot.dispose((data) => { /* 旧模块/effect/订阅清理；data 可传递给新模块 */ });
hot.data = { /* 可选跨代数据 */ };
```

状态 store（Phase 5 前置，示意）：

```ts
import { createStore } from "@mygo-tsx/core";
const session = createStore("app/session", () => ({ route: "/", count: 0 }), { version: 1 });
```

## 7. Spike 设计与结果

### 7.1 Spike 文件与运行方式

- 目录：[`experiments/phase5/`](../../experiments/phase5/README.md)
  - `moejs_capabilities_test.go`：moejs v0.1.1 能力/限制/耗时初值/栈格式。
  - `spike_test.go`：真实 `@mygo-tsx/core`（从 `runtime.CoreVirtualSource()` 读取）+ 实验 patch + 真实 `runtime.Compiler`、`reconciler.Session`、`adapter/mygo`、`ui.NewTester` 的端到端 HMR Spike。
  - `kernel.js`：实验模块注册表/导出 facade/组件 proxy/事务/统计；ESM bootstrap 导入。
  - `hmr_core_patch.js`：仅实验追加到 core bundle 的组件实例/重渲染/cleanup patch（不修改生产 core 源码）。
- 运行：
  ```sh
  go test ./experiments/phase5 -v -count=1 -timeout 120s
  ```
- 说明：Spike 的 Session 集成路径在 bootstrap 内使用 `new Function(source)` 执行热脚本以复用真实 `Session.Script().Call`，便于验证 NodeRecord/桥接/生命周期；这是**原型手段**，生产需按 §6.11 新增 Go 侧 `CompileScript` + `RunScript`，避免依赖 `DisableEval=false` 并在 Go 侧享有编译错误/超时/静态检查（moejs 能力测试已证明该路径在 `DisableDynamicCode=true` 下可用）。

### 7.2 已验证 / 失败或限制 / 待定

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 同 Runtime 重新执行变更代码 | **通过**：bootstrap 只 Load 一次，多次 classic script 注册/重求值；单个 Runtime 第二次 Load 被 moejs 拒绝 | `TestMoejsRuntimeCapabilities/only_one_loaded_module`、`classic_scripts_reevaluate_without_dynamic_code`；`TestSpikeSmoke`/主 Spike |
| `DisableDynamicCode=true` 下宿主受控热脚本 | **通过**：CompileScript/RunScript 可运行；eval/new Function/EvalScript 被拒 | `classic_scripts_reevaluate_without_dynamic_code` |
| 已有 signal/store 状态热更新保留 | **通过（独立 store 模块）**：初始点击 `count=1`；多次更新 `widgets.tsx` 后 `count` 仍为 1→2→3→4，`store.ts` eval 次数保持 1 | `TestHotUpdatePreservesStateAndRerendersOnlyChangedComponents`（g1/g2/g3/g4/g5） |
| 组件稳定身份/仅变化签名重渲染 | **通过**：g1 仅改 `StaticPanel`，App/CounterPanel render=1，StaticPanel=2；g2 仅改 `CounterPanel`，StaticPanel 仍=2、App=1；旧组件 cleanup 执行 | 同上（render 计数、`__hmrCleanups`） |
| 组件渲染逻辑变化生效 + 新 effect 生效 | **通过**：`counter-v2` 文本更新，随后点击 `Inc` 更新到 `counter-v2:2` | 同上 |
| 新增模块 | **通过**：g3 新增 `banner.tsx` 并被 `widgets.tsx` import，Banner 首次挂载渲染 `banner-v1` | 同上 |
| 删除模块 + dispose/cleanup | **通过**：g5 删除 `banner.tsx` 与 import；Banner DOM 移除，`__hmr_dispose` 调用 1 次，组件 cleanup 计数增加 | 同上 |
| 失败更新回滚保留旧界面 | **通过（编译/求值失败）**：g4 模块 factory 抛 `hot-eval-boom`，UI/世代/组件 render 不变，旧界面仍可点击更新 count；`rollbacks=1`。热脚本语法错误计入 `compileFailures=1` 且不改变状态 | 同上 |
| 桥接/NodeRecord/生命周期真实路径 | **通过**：真实 `reconciler.Session` handle 校验、`adapter/mygo` NodeRecord 应用、`ui.Tester` 点击/可见文本；流程中 Handle 节点数保持 6→6、回调数 1→1、goroutine 无增长（3→3） | 主 Spike、`TestRepeatedHotUpdatesBounded` |
| 连续 100 轮更新无 Handle/callback/goroutine 泄漏初值 | **通过**：100 轮共约 `201.7 ms`，平均约 `2.02 ms`/轮（含建脚本/new Function/应用 UI）；NodeCount=6、CallbackCount=1 每轮稳定；generation=100；store eval=1 | `TestRepeatedHotUpdatesBounded` 日志 `PHASE5_SPIKE repeated 100 updates` |
| 父组件重渲染保留未变子树 | **失败/未实现**：更新 `App` 文本时 App 重渲染会把整个子树重挂，未变的 `Leaf` 被重新调用（render 2），其内部 `signal` 从 6 重置为 5；store signal 保留为 1 | `TestParentComponentUpdateRemountsChildSubtree` |
| 失败更新撤销任意 JS 副作用 | **未保证**：事务只恢复注册表/facade/proxy 状态；失败模块顶层在抛错前已经执行的全局副作用/timer/订阅无法自动回滚 | 设计约定 + `kernel.js` 事务范围 |
| 生产级组件标记/普通函数语义 | **未实现（Spike 简化）**：Spike 把所有导出函数包装成 proxy，可能破坏 class/需要精确保留 `toString` 的 helper；生产由 compiler 标记组件导出 | `kernel.js` 注释/实现 |
| 增量模块传输/依赖图 accept 传播 | **未实现（Spike 简化）**：更新脚本携带全部模块 factory（按 hash 跳过未变模块），没有 `accept` 边界和依赖图失效传播；新增 `initHash` 由 SpiKe 的简单 regex 近似 | `spike_test.go` `initHashOf`、`buildGenerationScript`、`kernel.js` |
| 模块顶层状态在“初始化代码未变”时保留（NSGo 式 state cell） | **待定/未实现**：Spike 只验证独立 store 模块；变化模块顶层 `signal` 会随 re-evaluate 重置 | 见 §6.2 顶层状态设计 |
| 样式快刷 / source map 反查 / DevTools / Instance store / 路由 | **待定/未实现**（本 Spike 未做端到端验证） | 见 §6.7–§6.10；moejs 栈格式与当前 Sourcemap None 已核对 |
| 真实窗口（焦点/滚动/输入法）跨 HMR | **未验证**（仅 `ui.Tester` 无头）；`adapter/mygo` dynamic children 重建对原生状态影响需真机 smoke | §9 风险 |
| moejs 长期千轮/真实界面内存 | **待定**：仅 100 轮无头初值与 8 MiB 脚本基准；需更大轮次 + MemoryLimit/Stats + 真机测量 | §4、§7.3 |
| 生产 `runtime.Script` Go 侧 CompileScript + RunScript 路径 | **待定**：Spike 用 `new Function` 验证想法；moejs 能力测试验证了 Go 侧 CompileScript/RunScript 可行，但还未接入 `Session`/`Instance` API | §6.11；M1 |

### 7.3 验证注意

- Spike 100 轮平均耗时含测试 harness 每轮 esbuild Transform 全模块、构建完整 script、`new Function` 编译与 UI Frame，不代表生产增量负载延迟；生产只发送变化模块且由 Go 预编译。
- Spike 的失败回滚测试是“模块求值中途抛错”；没有验证“模块顶层已有部分副作用后回滚”，该边界需靠 API 约定与资源审计。
- Spike 的 `__mygo_dispose`/`__hmrCleanups` 是原型探针；生产对外 API 需按 §6.6 设计并加类型声明/测试。

## 8. Phase 5 里程碑拆分与预估

估算为工程投入初值（单人工作日，含测试/文档，不含 CI/真实窗口环境等待），实现前应按实际代码评审调整。

| 里程碑 | 独立验收目标 | 关键工作 | 预估 |
| --- | --- | --- | --- |
| **M1 基础运行时与模块内核** | 同 Session 叶子模块热替换可用、状态保持/失败回滚有自动化测试、旧 Reload 不回归 | compiler/CLI 输出 HMR 模块注册表（稳定 ID/hash/initHash/组件元数据/依赖，`--hmr` opt-in）；bootstrap kernel/导出 facade/事务；`runtime.Script.RunClassicScript` + `Session.ApplyHotUpdate`；core 组件 proxy/实例记录/renderOwner/重渲染/cleanup；动态 children 标记协议；基础 `__hmr_dispose`；Session/Instance HotUpdate API 与计数；Spike 用例升级为正式测试（无 `new Function` 依赖）；无头/race/回退测试 | 3–5 天 |
| **M2 状态边界与组件树复用** | 父/子组件重渲染时未变实例保留；Instance store/Provider 与路由状态可保持；accept/dispose/依赖传播规则生效；失败语义文档化 | core 组件/节点挂载复用（proxy+key+props 浅比较，保留未变子树）与动态节点兼容；状态单元/顶层 signal 保留（或明确只支持 store 并文档化边界）；Instance store/Provider Go+TS API、版本迁移/opt-out/reset；依赖图失效传播与 `hot.accept`/`hot.dispose`/`hot.data`；`defineDevState` 兼容迁移；路由状态示例；失败副作用/资源清理约定与测试 | 3–5 天 |
| **M3 样式快刷、source map、DevTools 基础** | 仅样式/Token 变化不重建 JS/NodeRecord；运行期错误栈映射回 TSX 文件/行列；DevMode opt-in 可查看节点/状态/HMR 概览 | 编译期样式 bundle/site 映射与 `HMR_applyStyles`/adapter 样式版本失效；esbuild sourcemap 输出 + moejs sourceName + 反查层 + 错误卡片/`Instance.Err()` 映射；core signal/effect 计数与实例/模块/错误快照 API；原生 DevTools 面板/JSON 开关与无头测试；Release 不包含/不泄露 | 3–4 天 |
| **M4 工作流、真机与文档发布** | CLI dev/HMR 模板、DevBridge 回退、多实例隔离、真实窗口 smoke 与长稳通过；文档/CHANGELOG/迁移说明完成 | CLI `dev --hmr` 增量负载/manifest/sourcemap 通知；DevBridge schema 扩展与 `Host.Apply` 优先 HotUpdate/失败回退 Reload；连接断开/重建/多 Instance 隔离；Windows 真实窗口 smoke（HMR 成功/失败回滚/焦点滚动/输入法回归）与长稳/内存 opt-in 指标；示例与对外文档（hot-reload、roadmap、state、CHANGELOG、notes/phase5-validation）更新 | 2–4 天 |
| **合计** | Phase 5 退出标准（路线图 §Phase 5） | 建议按 M1→M2→M3→M4 顺序验收；M2 的父/子树复用与状态单元是最大不确定性，若评审后工作量超预期，可先交付“叶子组件 HMR + 显式 store”并保留 Reload/整树替换回退 | 约 11–18 天 |

## 8.1 M1 落地偏差摘要（2026-12-29）

M1 已按本节目标在**生产路径**实现（`compiler.TransformFSHMR`/`BuildHMRUpdate`、`packages/cli build --hmr`、`runtime.Script.RunClassicScript`、`reconciler.Session.ApplyHotUpdate`、`Instance.HotUpdate`、core HMR kernel/组件 proxy/实例重渲、动态 children 标记、基础 `__hmr_dispose`、测试/指标/文档）。详细证据与边界见 [`phase5-m1-validation.md`](./phase5-m1-validation.md)。与设计原文的主要偏差：

1. 动态 children 采用 create op 写入 `dynamic:["children"]`（core 在挂载 HMR 组件时标记直接宿主父节点），未新增 `setDynamic` 协议 op。
2. 组件元数据采用 compiler/CLI 共享的词法声明段扫描器（默认/大写函数声明与大写箭头 const，`initHash` 去除组件段后的源码 hash），未接入 esbuild AST/JSX 插件；循环本地依赖明确 `CompileError`，参考组件包未纳入 HMR 打包。
3. 增量脚本只发送新增/变化模块 factory + 全量 active 模块 ID；依赖图向上失效传播与 `hot.accept/dispose/data` 仍按计划留 M2（M1 仅 `__hmr_dispose`）。
4. 组件渲染抛错的 M1 策略为：保留旧分支、上报错误（`RenderFailures>0`）、事务本身提交；后续修复更新重渲成功后清理错误态恢复；不实现失败更新的 UI 原子回滚。
5. 顶层 `initHash` 稳定 state cell 未实现（M2）；M1 状态保持约定为独立 store 模块与签名未变 proxy 实例，父组件重渲仍重挂子树（原设计已列为 M2 风险项）。
6. `dev --hmr` 增量监听与 DevBridge `Host.Apply` 优先 HotUpdate/回退 Reload 尚未实现（M4；当前 CLI `dev --hmr` 明确报错，DevBridge 保持 Reload）；M1 未新增真实窗口 HMR smoke（仅无头/race，真机跨 HMR 验证归 M4）。

## 8.2 M4 落地摘要（2026-12-29）

M4 已按 §8 目标实现并验证：CLI `dev --hmr` 增量监听/update 负载/schema v1 HMR manifest/source map 通知、DevBridge schema v1 与 `Host.Apply` 优先 `HotUpdate`/失败回退 `Reload`、manifest 删除重建与多 Instance 隔离测试、构建模式与发布剥离（默认/`--release` 无 HMR bootstrap/source map，`--hmr` 与 `--release` 互斥）、opt-in 真实窗口 HMR smoke（成功 HMR/failure rollback/焦点滚动输入回归）与 opt-in 长稳/内存指标。详细实现、测试与本地验证证据见 [`phase5-m4-validation.md`](./phase5-m4-validation.md)。M1 偏差列表中的第 6 项（`dev --hmr`/DevBridge/真机 HMR）已由 M4 补齐；M1/M2/M3 的固有边界（字段见各验证记录）保持不变。

## 9. 风险与回退策略

1. **父组件重渲染子树重挂 / 本地状态丢失（已命中）**：Spike 已证实。缓解：M2 组件实例树复用；在此之前文档明确“本地 signal 随所属组件重渲染重置，共享状态放 store/Instance store”。回退：若复用实现导致协议/渲染复杂度失控，路线图允许回退到“模块级整树替换 + 显式 store 保持”，不承诺自动 signal 保留。
2. **动态 children / NodeRecord 重建**：未标记 dynamic 的 host 子列表不刷新（Spike 实测）；方案需覆盖所有可能结构变化的 host 并保持事件/焦点；若 `setDynamic`/重建引发原生状态问题，回退为受影响父组件整棵 host 子树替换 + store 保持。
3. **core 改动回归**：组件 renderOwner/清理/重渲染会影响现有 signal/effect/cleanup 生命周期；必须保持非 HMR 路径行为不变（HMR 由 kernel 标记 opt-in），运行现有 core 测试、示例构建、Reload 契约与 race。
4. **失败回滚不彻底**：模块顶层副作用无法撤销可能造成订阅/timer 泄漏；通过 `hot.dispose` 约定、禁止顶层副作用的 lint/文档、失败后资源审计与强制 Reload 逃生门控制；测试中必须覆盖失败后重试与资源计数。
5. **moejs 内存/身份保留**：`Importer`/`import()` 或 direct eval 路径有代码记录增长风险；推荐 classic script 路径且热 script 不使用 eval/import；上线前用真实界面长稳（数百/千轮）检查 `Runtime.Stats` 与 Go heap。若增长不可控，改用增量重建 Session + 显式 store 回退。
6. **`DisableDynamicCode` 与安全**：生产热脚本由 Go 侧 `CompileScript` 编译，不打开 `eval/new Function` 权限给用户代码；若 Script API 纳入 `ExecTimeout`/中断不足，先不启用 HMR 或回退 Reload。
7. **编译器改造范围**：模块边界/CJS factory/组件分段元数据/source map 会让 CLI/compiler 复杂度上升；默认 build 保持旧 ESM，新格式 capability 声明；archive、typed bindings、host modules 与外部 `@mygo-tsx/core` 互操作需逐项兼容测试。
8. **source map / DevTools 泄漏**：DevMode/Release 分层；Release 去掉源路径与 DevTools 数据；映射失败降级到原 JS 栈。
9. **并发/生命周期**：HMR 与 Reload/Close 用现有 lifecycle 锁串行化；HMR 执行在 JS eventloop；取消/超时/Close 竞态测试必须覆盖，避免与新 Session 重建路径交错。

## 10. 现有文档一致性建议

- [`docs/03-roadmap.md`](../03-roadmap.md) Phase 5 前置项/风险检查点与本设计一致；已在 Phase 5 段增加本设计与 M1 验证链接，并把“父组件/子树复用与状态单元”标为 M2 风险验证项。
- [`docs/hot-reload.md`](../hot-reload.md) 已按 M1–M4 落地更新：默认 Reload 契约保持，opt-in HMR（`--hmr`/`Instance.HotUpdate`/`dev --hmr`）、DevBridge schema v1 优先 HotUpdate/回退 Reload、发布剥离与真实窗口 smoke 均已支持；后续方向（原生 DevTools 面板/overlay、正式路由/storage 包等）明确标未支持。
- [`docs/notes/CURRENT.md`](./CURRENT.md) 已记录 M1–M4 完成、当前能力与后续遗留，并链接本设计与各里程碑验证记录。
- 状态边界与 `defineDevState` 文档（`state-and-persistence.md`）仍保持“显式粗粒度 Reload 快照”表述；Instance store/Provider API 留待 M2 实现后再同步。
- `docs/hot-reload.md` 已明确区分 `Instance.Reload`（整 Session）与 `Instance.HotUpdate`（同 Session 模块）两条路径；M4 已实现 DevBridge 选择规则（schema v1 优先 HotUpdate、失败/不支持回退 Reload）并更新文档。

## 11. 本地验证记录（分支）

| 命令 | 结果 |
| --- | --- |
| `gofmt -w experiments/phase5` / `go vet ./experiments/phase5` | 通过、无输出 |
| `go test ./experiments/phase5 -v -count=1 -timeout 120s` | 通过：moejs 能力 7 子测试 + HMR 主流程 + 父重渲染限制证据 + 100 轮稳定性；测试本身约 0.2–0.3s（不含 Go 编译） |
| `CGO_ENABLED=0 go test ./runtime ./reconciler ./compiler ./devbridge -count=1` | 通过 |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 见最终实现提交/报告；本分支未改生产代码，预期与基线一致（若本机缺 `node_modules`，依赖 Node CLI 构建的示例测试会按既有方式失败，报告中注明） |
| `npm run test:core` 等 Node 检查 | 本机无 `node_modules`，本任务未引入 JS 改动/依赖；实验完全用 Go 内嵌真实 core + esbuild Go API，不依赖 Node 安装 |

未运行/等待 CI，未触发 workflow_dispatch；未做真实窗口验证（本 Spike 仅无头），macOS/Linux 未验证。

