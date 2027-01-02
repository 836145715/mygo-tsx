# 02 · 架构设计说明书（SAD）

| 项目 | 内容 |
| --- | --- |
| 产品 | mygo-tsx |
| 版本 | v0.5.0（Phase 0–5 已实施；Phase 5 M1–M4 为 opt-in 同 Session HMR 能力） |
| 日期 | 2026-12-30 |
| 状态 | 当前架构已实现并验证；Phase 5 M1–M4 的 opt-in 同 Session HMR/样式快刷/source map/DevTools、CLI `dev --hmr`/DevBridge schema v1 与发布剥离为开发期 opt-in 能力，边界见 [hot-reload.md](./hot-reload.md)；历史证据见 [CHANGELOG.md](../CHANGELOG.md) 与 [notes/README.md](./notes/README.md) |
| 关联文档 | [01-requirements.md](./01-requirements.md) · [03-roadmap.md](./03-roadmap.md) · [docs/README.md](./README.md) |

## 1. 架构目标与原则

mygo-tsx 在 MyGo 1.0 与 moejs 之上提供“用 TSX 编写原生界面”的运行时与工具链。五条原则：

1. **零浏览器内核、零 CGO**：桌面端全链路纯 Go；moejs 用纯 Go 解释器（不启用 JIT），兼容 `CGO_ENABLED=0`、Hardened Runtime 与内存限制。
2. **细粒度响应式直驱**：Solid 风格模型，无 Virtual DOM Diff；组件只执行一次，状态变更经 signal/effect 精准更新单个节点属性或控制流子树。
3. **控制面与数据面分离**：moejs 负责布局、校验与低频业务意图；高频交互态、IME、滚动、数据流与重型原生控件留在原生侧或经 Stream 直通。
4. **Session 级隔离与回收**：跨边界实体统一用整数 Handle，由 Session 托管，视图替换或销毁时批量释放。
5. **微内核 + 可插拔扩展**：Runtime Core 保持最小运行时/协议/渲染适配/扩展接口；编译、类型生成、归档、组件库作为可选扩展或参考库独立演进。

**非目标**：不做 WebView 渲染、DOM/CSS 兼容层或工具类样式引擎；不提供 Node.js 兼容运行时，不依赖 npm / `node_modules`（`@mygo-tsx/core`、`mygoui-tsx` 是虚拟模块 / tsconfig `paths` 别名，不是 npm 包）；Runtime Core 不内置业务控件。

## 2. 分层与依赖规则

| 层 | 组成 | 依赖规则 |
| --- | --- | --- |
| **Runtime Core** | 根包 `mygotsx`、`protocol/`、`runtime/`、`reconciler/`、`adapter/mygo/`、`registry/`、`packages/core` | 只依赖 Go 标准库、MyGo、moejs；`protocol`/`runtime`/`reconciler` 不导入 MyGo；`adapter/mygo` 与控件工厂接口持有 MyGo 依赖；不导入 Official Extensions 或参考库 |
| **Official Extensions** | `cmd/mygotsx`、`cmd/build-core`、`cmd/verify`+`check-drift`+`internal/drift`、`compiler/`、`bindinggen/`+`cmd/mygotsx-bindings`、`archive/`+`cmd/mygopkg`、`devbridge/`、`quickstart/` | 按需引入的构建/监听、虚拟模块同步、验证/漂移检查、内存编译、声明生成、签名归档、开发期通知/宿主适配、单窗口入口；依赖 Runtime Core（`devbridge` 仅标准库与公共 API；`quickstart` 另依赖 MyGo/`compiler`/`devbridge`），不反向进入核心 |
| **Examples & Reference Libraries** | `examples/`、`packages/mygoui-tsx` | 依赖 Runtime Core（及所需扩展/`quickstart`）；独立演进，不阻塞核心发布 |

依赖方向：`Host Application → Runtime Core`；Runtime Core 含 `mygotsx` 及 `protocol/runtime/reconciler/adapter/registry/packages/core`；Official Extensions 与 Examples/Reference Libraries 只向外层依赖、不反向进入核心。运行时数据流单向：JS → Session → UI 线程；UI 事件只入队 JS 事件循环。编译与工具链不改变运行时协议语义：预编译产物、内存编译产物与归档包都交给同一 `Engine.Load` / `Instance.Reload` 链路；`--hmr` 产物仍由 `Engine.Load` 加载，后续同 Session 更新走 opt-in `Instance.HotUpdate`（旧产物/失败回退 `Reload`）。核心二进制不包含 esbuild（仅导入 `mygotsx/compiler` 时进入）；`archive/` 仅用标准库密码学与 ZIP 能力。

## 3. 架构总览

```text
Host Application (Go): Engine.RegisterWidget/Module/Service · NewStream · Load · Instance
        │ mygotsx（Go 公开 API：Engine / Instance）
        ▼
adapter/mygo/    NodeRecord/递归 buildNode · style.Attr · 事件桥 · Context.Post · 错误卡片 · 动画/图形（依赖 MyGo）
reconciler/      Session · Handle 表 · 指令校验/op 缓冲 · batchCommit · 事件派发
runtime/         moejs 编译缓存 · 虚拟模块 Resolver · Session 事件循环 · 内存/超时/中断 · 权限 · 错误映射
registry/        WidgetFactory · ModuleFactory · ServiceFactory · Stream
protocol/        ProtocolVersion · Op/Meta · 静态元信息解析 · 结构化错误
```

```text
挂载：Load(src) → 校验 → runtime(moejs Compile/Link/Load) → JS 顶层执行 → createNode/registerStyles...
  → op 缓冲 → batchCommit → UIDispatcher.Post → UI 线程 → adapter/mygo 构建/绑定节点树 → Content()/Render()
更新：signal.set() → effect → setProp/控制流指令 → op 缓冲 → JS flush → batchCommit → UIDispatcher.Post
  → UI 线程写 MyGo ui.Signal → 原生绑定刷新
事件：交互 → 原生回调（UI 线程）→ reconciler(callbackId) → Loop.RunOnLoop（入队）→ JS 回调 → 更新 signal/调用宿主能力
Reload：校验/编译（失败保留旧 Session）→ 可选显式状态导出/注入 → 暂存新 Session 并 Mount（失败丢弃暂存）
  → 关闭旧 Session（Handle 失效、终止 loop、旧 cleanup 入队）→ 新 generation + 提交初始批次（旧 cleanup 之后）→ 替换根视图
同 Session HMR（Phase 5 M1/M2，opt-in）：build --hmr 输出 ESM bootstrap（core+kernel+注册表+state cell）
  → HotUpdate（与 Reload/Close 串行）→ Script.RunClassicScript（同 eventloop，无 eval）
  → kernel 事务（hash 跳过未变模块、变化重求值、live facade+稳定 proxy）→ 依赖传播/hot.accept
  → dispose/data → accept → store/state cell → 节点树 reconcile → flushOps → batchCommit/UI；失败事务回滚保留旧 UI
  旧 ESM/能力不支持 → stage capability → 继续走 Reload
销毁：Close() → closed/失效 Handle/丢弃事件/op → Loop.Terminate（等 JS 退出）→ 清空 JS Runtime 引用
  → UIDispatcher.Post（UI 线程逆序 disposer/卸载节点）→ 清空 UI 侧 Handle/节点表（异步）
```

## 4. 运行形态

| 形态 | 说明 |
| --- | --- |
| 宿主嵌入（主要） | 导入 `mygotsx`：整窗用 `Instance.Content()`（`*ui.Content` 包装 `ui.View`）给 `WindowOptions.Content`；容器嵌入在 view 构建上下文调用 `Instance.Render()` 返回 `ui.Element` |
| 预编译/运行时编译 | `go run ./cmd/mygotsx build` 生成单文件 ESM（`dist/ui.js`），宿主 `FromFile`/`FromBytes` 加载；可选 `compiler/` 在内存编译 TSX→ESM，源码不读本地文件系统 |
| 签名归档 | `archive/` 打包并 Ed25519 签名生成 `.mygopkg`；`FromPackageFile`/`FromArchiveBytes` 或 `ModuleSource.Archive` + `TrustedKeys` 校验后进入同一加载链路 |
| 开发期热重载 | `mygotsx dev` 监听/去抖重建并写 schema v1 manifest（`mode:"reload"`）/执行回调；`dev --hmr` 写 `mode:"hmr"` 事件；`devbridge/` 提供构建器无关事件/Bus/FileWatcher/Host，`Host.Apply` 对 HMR 优先 `HotUpdate`、失败/不支持回退 `Reload` |
| 同 Session HMR（opt-in） | `build --hmr`/`TransformFSHMR` 输出模块注册表 bootstrap；`Instance.HotUpdate` 同 Session 应用经典脚本更新（状态保持、组件 proxy 选择性重渲、增删模块 dispose、失败事务回滚），含静态样式快刷、DevMode source map、opt-in DevTools 快照（Release 禁用）、CLI `dev --hmr` 与发布剥离。边界见 [hot-reload.md](./hot-reload.md) |

## 5. 仓库结构与包地图

```text
mygo-tsx/
├── go.mod / go.sum                 # Go 模块 mygotsx（Runtime Core 不导入 esbuild）
├── mygotsx.go                      # 公开 API：Engine / Instance / ModuleSource / MountOptions
├── protocol/                       # 协议常量、Meta、Op、元信息校验、结构化错误
├── runtime/                        # moejs 封装：编译缓存、虚拟模块 Resolver、事件循环、限额、权限、错误映射
├── sourcemap/                      # Source Map v3 VLQ 解码与 JS 栈反查
├── reconciler/                     # Session、Handle 表、指令执行、批次调度、事件派发
├── adapter/mygo/                   # MyGo 渲染适配（NodeRecord、样式/动画/图形/事件/错误卡片）
├── registry/                       # Widget/Module/Service 注册表与 Stream（多 Engine 隔离）
├── compiler/                       # 可选：esbuild Go API 内存编译与 HMR 构建
├── archive/                        # 可选：.mygopkg 归档、Ed25519 签名/校验、CLI
├── devbridge/                      # 可选：构建器无关开发期通知（Event/Bus/FileWatcher/Host）
├── quickstart/                     # 可选：高层启动入口（Run*/Prepare*/Dev），依赖 MyGo/compiler/devbridge
├── bindinggen/                     # typed Go service 的 TS 声明生成库
├── cmd/                            # mygotsx · build-core · verify · check-drift · mygopkg · mygotsx-bindings · bridgegen · componentgen · stylegen · nativegen · iconcodegen
├── internal/drift/                 # 漂移检查实现与自测
├── packages/
│   ├── core/                       # @mygo-tsx/core 运行时源码/类型/单测（虚拟模块）
│   └── mygoui-tsx/                 # 可选参考组件库（独立版本与归属声明，不进入 Runtime Core）
├── examples/                       # 参考示例集合（独立演进；按场景见各示例 README）
├── docs/                           # 文档、规范、指南、设计说明与内部 notes
└── README.md / CHANGELOG.md
```

`packages/core` 源码经 `go run ./cmd/build-core` 同步为 `runtime/*_virtual.js` 并 `go:embed` 内嵌；`tsconfig.json` 的 `paths` 将它和 `mygoui-tsx` 映射到 `.d.ts`，均为虚拟模块/路径别名而非 npm 包；仓库没有 `package.json`/`package-lock.json`/`node_modules`，运行期与构建期都不需要 Node。`docs/notes/` 是内部记录，索引见 [notes/README.md](./notes/README.md)。

## 6. 关键架构决策（ADR 摘要）

| 编号 | 决策 | 理由与代价 |
| --- | --- | --- |
| D1 | 渲染后端选 MyGo 1.0，集中在 `adapter/mygo` | 纯 Go/无 CGO/原生 GPU 自绘；beta API 需薄封装与契约测试 |
| D2 | JS 引擎选 moejs（纯 Go 解释器） | 纯 Go、轻量、支持内存上限与中断；alpha API 在 `runtime/` 封装，不启用 JIT |
| D3 | 选 TSX 而非 JSON UI / 直接绘图 API | 组件化、类型友好、生成准确率高；需 jsx-runtime/响应式层/构建工具 |
| D4 | 响应式采用“函数 getter 属性 + Signal”而非编译期转换 | 仅用 esbuild 实现，无 Babel 依赖 |
| D5 | JS↔Go 用整数 Handle 桥接而非暴露 Go 对象 | 避免引用泄漏、统一回收、协议可版本化 |
| D6 | 每 Session 独占一个 JS goroutine（事件循环），JS→UI 只入队 | 符合 moejs 单 goroutine 模型，避免竞争与死锁 |
| D7 | 动画/交互态/高频流下沉原生侧 | 避免 JS 逐帧回调放大桥接压力 |
| D8 | 运行时 TSX 编译放可选子包 `compiler/` | 保持 Runtime Core 精简；引入 esbuild 约 +5–8 MB |
| D9 | adapter 采用 **NodeRecord 描述符渲染器**（属性 Signal + 子节点列表 Signal + 递归 `buildNode`，每控件声明式映射表） | 匹配 MyGo retained + signals（`*ui.Signal`/`*ui.Memo`/`func() T`、`s.Dynamic`/`s.When`、`ui.For`、`ui.OnCleanup`）；控制流仍走 JS 子节点列表协议 |
| D10 | `Instance.Reload` 默认整 Session 重建 | 隔离简单可靠，旧 Handle 失效；v0.4 暂存 Session + 缓冲调度器提交前保留旧 Session 并可回滚；Phase 5 M1/M2 以 opt-in HMR 保留未变模块/state cell/store 状态 |
| D11 | `RegisterService` 默认同步 JSON 形状方法，首参 `context.Context` 自动异步 Promise | 同步与事件循环串行避免重入/死锁；异步独立 goroutine 安全 settle，ctx 随 Close/Reload 取消 |
| D12 | 归档格式与校验用标准库 Ed25519 + ZIP | 零额外依赖、宿主显式信任公钥、执行前校验；无信任库/证书链/吊销 |
| D13 | Phase 5 M1/M2 HMR 采用**同 Runtime 模块注册表 + 组件稳定 proxy + 描述符树 reconcile + Go 编译 classic script**，由 `--hmr` opt-in | 每 Runtime 仅允许一个 ESM Module；`RunScript` 不依赖 `eval`/`new Function`（`DisableDynamicCode` 安全），支持状态与事务回滚；state cell 仅顶层直接命名 `signal()`，HMR 树 host 新增未标记 prop/children 回退替换子树，无 hook-slot/通用 Context/正式路由包；失败顶层副作用不可撤销，默认 Reload 保留 |

## 7. 模块设计

### 7.1 protocol/

定义平台无关协议常量、类型与执行前校验：`ProtocolVersion = 1`、`EngineVersion = "0.5.0"`；`Op`（第 8 节）与 `Meta{ProtocolVersion, MinEngineVersion, ModuleID, Format, HMRSchema, EntryID, Capabilities}`（`FormatHMR="mygo-tsx-hmr"` 要求 `hmrSchema==1` 且非空 `entryId`）；`ValidateSource` 在 Compile/Link/Load 前扫描源码头部 `/* __MYGO_TSX_META__ ... */` 或 `ModuleSource.Meta` sidecar，冲突报 `ProtocolError`；导出 `__mygo_tsx_meta__` 仅作诊断。错误码 `compile`/`protocol`/`runtime`/`timeout`/`memory_limit`/`bridge`/`render`/`archive`/`closed`/`hot_update`；`ReloadError`/`HotUpdateError` 携带阶段与世代，`RenderError` 含 `NodeType/NodeID/Prop/Path`。

### 7.2 runtime/

封装 moejs：按源码哈希缓存编译结果（`Engine` 另以 16 项/8 MiB LRU 共享重载源码字节）；Resolver 只返回 JS 模块，`__mygo_bridge`、`@mygo-tsx/core`、jsx-runtime 与宿主模块/服务编译为虚拟模块，运行时只为入口静态 import 图实际引用的模块临时安装随机命名全局并由模块顶层捕获删除；每 Session 一个独立 `moejs/eventloop` goroutine，Runtime 只经 `RunOnLoop` 使用，宿主函数仅在 JS goroutine 同步执行（只读写 Session 内存与 op 缓冲），`AsyncHostFunc` 用 `Loop.NewPromise` + 独立 goroutine + 事件循环 settle，Close/Reload 取消 Session ctx 并终止 loop。限制：`MaxMemoryBytes`（默认 32 MiB）映射 `MemoryLimit`（超限返回 `MemoryLimitError`，JS 不可 catch，进入 Error 态）；`ExecTimeout`（默认 2s）约束单次同步任务/回调；`DisableEval` 映射 `DisableDynamicCode`，`MaxDynamicSource` 限长。权限：默认不安装 `webapi`/`node`，仅 JS 标准库与宿主注入能力。`Script.RunClassicScript` 用 `CompileScriptWith`+`RunScript` 执行经典脚本，不经 `eval`/`new Function`，错误映射结构化错误且不污染 Script；moejs 错误统一映射结构化错误，`Runtime.StackTrace` 保留截断栈。

### 7.3 reconciler/

NodeID/StyleID/CallbackID 为 uint32 单调递增不复用，关闭后失效；桥接函数同步校验并追加 `pending`，`batchCommit` 或任务结束强制 flush，经 `UIDispatcher.Post` 交 UI 线程按序整批应用；`insertChild` 支持 anchor，同父重复 insert 为移动语义，`removeChild` 递归卸载并释放事件/Widget 流/disposer；`setProp` 可带原生 change revision，UI 丢弃落后旧写回、JS 按模型值重同步；事件表按 `NodeID` 查表并经 `RunOnLoop` 异步派发，异常捕获上报；校验失败返回结构化错误而非 panic；`Close()` 立即失效 Handle、终止等待事件循环、UI 异步清理，`Done()`/`Wait()` 等清理完成，统计供 `Instance.Stats()`。开发期有 `ExportDevState`/`RestoreDevState`；`Session.ApplyHotUpdate(ctx, entry, manifest, script)` 校验 manifest、经 `RunClassicScript` 执行 kernel 事务并保持 Handle/eventloop 不变，失败返回 `*protocol.HotUpdateError` 且不写 Session `Err`，维护世代/尝试/成功/失败/回滚计数，`ClearError()` 清理可恢复错误态，`StoreHost` 接入 store bridge。

### 7.4 adapter/mygo/

依赖 MyGo 的渲染适配层，把节点映射为 MyGo 1.0 原生组件与 `ui.Signal`。MyGo 为 **retained + signals**：view 只构建一次，属性/样式接受值、`*ui.Signal`、`*ui.Memo` 或 `func() T` 绑定且只跟随读到的 Signal；结构变化由子节点列表 Signal 与 `ui.For` 负责，销毁由 `ui.OnCleanup` 负责。

**NodeRecord 描述符**：UI 线程为每个 `NodeID` 维护记录：控件映射表（builder、可动态绑定属性、事件名映射）；**属性 Signal**（按需持有 `ui.Signal[T]`，覆盖文本、`disabled`/`hidden`、样式、输入值、`streamId` 等；静态节点写常量，仅 `Op.Dynamic` 声明的属性建立绑定）；**子节点列表 Signal**（有序子节点 ID 列表，`insertChild`/`removeChild` 只修改它；动态 children 用 `ui.For`，静态直接构建；HMR 组件以 `dynamic: ["children"]` 标记宿主父节点，HMR host 初始 props 标记 dynamic 支持原地 setProp）；**事件表**（事件名 → `callbackId` 与监听）；**清理登记**（事件解绑、Canvas、Widget 流、Session disposer）。

**递归 `buildNode(record)`**：按 type 查映射表调用 builder（未知类型 DevMode 返回 `RenderError`，Release 显示占位卡）→ 动态属性用 getter/`*ui.Signal`、静态直接写入 → 样式常量经 `s.Of(...)` 按哈希共享，动态经 `s.Dynamic`/`s.When`（`styleDiff` 只重算变化属性）→ 子节点用 keyed `ui.For`（key=NodeID）递归构建/复用/销毁 → `ui.OnCleanup` 注册清理。

`Content()` 返回 `ui.View(func(){ ins.Render() })`，`Render()` 在 `ui.Current()` 有效时调用 `buildNode(rootRecord)`；`Show`/`For`/`Dynamic` 映射为修改子节点列表 Signal + `ui.For` 按 key 复用；批次经 `UIDispatcher.Post`（真实窗口 `Post`/`Window.Update`，无头 `ui.NewTester` 捕获、`Frame()` drain）在 UI 线程执行；`Close()` 逻辑失效并终止 JS loop 后经 `Post` 逆序清理；原生输入由 `ui.TextInput`/`ui.TextArea` 托管（IME 不经 JS，revision 防护）。样式/动画/图形映射见 [AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md) 与第 11 节。

### 7.5 registry/ 与 @mygo-tsx/core

- **WidgetFactory**：自定义控件，工厂在 view 构建期返回 builder `func() Element`；`WidgetContext` 提供 `NodeID`/`Prop*`/`PropSignal`/`OnProp`/`Emit`/`OnDispose`/`Stream`/`SubscribeStream`，props 在 UI 线程写入，事件经 `Emit` 回 JS `on*`。
- **ModuleFactory**：每 Session 生成宿主能力全局与虚拟模块（`func(HostSession) (map[string]HostFunc, error)`），`HostSession` 提供 `ID()`/`OnCleanup(fn)`，导出仅 JSON 兼容值。
- **ServiceFactory**：`RegisterService` 每 Session 调用一次，反射导出方法并校验 JSON 形状签名（普通 `HostFunc`，首参 `context.Context` 为 `AsyncHostFunc`）；`Close`/`Dispose` 钩子不导出；不支持签名在 Load/Reload 报错；specifier 与 Module/Service 共用命名空间并拒绝冲突。规则见 [typed-bindings.md](./typed-bindings.md)。
- **Stream**：`Engine.NewStream()` 私有高频通道，`ID()` 从 1 递增，`Push`/`PushString` 任意 goroutine 可调用，`Subscribe` 在调用者 goroutine 同步（Widget 侧经 UI 调度器），`Close` 丢弃订阅；注册表与流按 Engine 隔离。
- **@mygo-tsx/core**：`jsx-runtime`（函数组件只执行一次，`on*` 稳定回调并卸载移除，函数值/`Signal` 识别为 getter，静态属性只发静态值、动态写入 `dynamic` 清单）；响应式原语 `signal`/`memo`/`effect`/`batch`/`onCleanup`；受控值经 `change`+revision 回写；`Show`/`For`/`Dynamic`；`windowSize()`、`afterNextFrame(fn)`（一次性下一呈现帧回调，由原生 `ui.AfterFrame` 驱动、无 JS 帧循环，返回取消函数）、`widget("Name")`、`ThemeProvider`；批量缓冲经 `batchCommit(ops)` 整批提交。HMR 组件 proxy 经 `host/reconcile.ts` 复用同类型/同 key 节点与未变子树，旧 renderOwner dispose 清理；`store.ts` 提供 `createStore`/`StoreProvider`/`useStore`，`hmr/state.ts` 提供顶层 state cell，`hmr/kernel.ts` 处理依赖传播/`hot.accept|dispose|data`/事务回滚。

### 7.6 Go CLI `cmd/mygotsx` 与工具链

- `build [entry] [--outfile] [--module-id] [--hmr | --release]`：esbuild（`0.28.2`）打包 TSX 为单文件 ESM，内联 core，`__mygo_bridge` 与裸说明符保持 external，源码首行写协议 meta；显式选择项目根（最近 tsconfig/jsconfig 祖先 → 含入口 cwd → 入口目录），模块 ID 相对该根；默认/`--release` 不含 HMR bootstrap/source map，`--release` 剥离 `__mygo_devtools_*` fail-closed；`--hmr`（opt-in、与 `--release` 互斥）输出 CJS factory 模块注册表 bootstrap（`format:"mygo-tsx-hmr"`、`hmrSchema:1`、`entryId`）与 DevMode source map，并打包工作区包 `PackageSource`。
- `dev [--hmr] [--on-build] [--on-reload] [--manifest]`：监听入口目录/去抖重建（仅排除生成的精确产物与严格位于监听根下的 outDir）、失败保留上次产物并写 `schema:1` manifest；`--on-build` 每次构建后执行（`MYGO_TSX_RELOAD_*`，Reload 事件成功/失败均设 `MYGO_TSX_RELOAD_MODE=reload`，HMR 为 `hmr`），`--on-reload` 仅成功后执行；`dev --hmr` 写 `mode:"hmr"` 事件与增量/source map 通知并校验更新 manifest 的 `baseGeneration`/`prevHashes` 基线。契约见 [hot-reload.md](./hot-reload.md)。
- 配套工具：`cmd/build-core`、`cmd/verify`、`cmd/check-drift` + `internal/drift`、`cmd/mygotsx-bindings`、`cmd/bridgegen`、`cmd/componentgen`、`cmd/stylegen`、`cmd/nativegen`、`cmd/iconcodegen`；类型检查用 `go tool tsgo`；仓库不含 Node CLI、npm 脚本或 `package.json`。
- **compiler/**：`TransformTSX`/`TransformTSXContext` 内存编译（内置 core，拒绝本地路径与 URL scheme，上限 2 MiB）；`TransformFS` 只在传入 `fsys` 内解析相对 import 与可选 `PackageSource`；`LoadTSX` 失败返回结构化 `CompileError` 且不改 Engine 状态；`TransformFSHMR` 接受同形 `PackageSource`（工作区包编译为 HMR 模块），输出模块元数据与 bootstrap（词法扫描组件段 hash/`initHash`，顶层 `signal()` 注入 state cell，循环本地 import 报错），`BuildHMRUpdate` 只发新增/变化模块并在 manifest/脚本写入 `baseGeneration`/`prevHashes` 基线，入口变化要求 Reload；核心包不导入 esbuild。
- **archive/ 与 bindinggen/**：`.mygopkg` ZIP（`manifest.json`、`ui.js`、可选 `resources/`、`signature.json`），Ed25519 签名覆盖 `mygo-tsx-package-v1\n || manifest.json` 原始字节，`ModuleSource.Archive` + `TrustedKeys` 在 Load/Reload 前校验；`bindinggen` + `cmd/mygotsx-bindings` 生成 ambient `declare module "host:<name>"` `.d.ts`，支持源码标记/`--bind`/`--check`（见 [typed-bindings.md](./typed-bindings.md)）。
- **devbridge/ 与 quickstart/**：`devbridge` 提供 Dev Bridge 单一 schema v1（`mode` 区分 Reload/HMR）、`Bus`、`FileWatcher`、`Host.Apply` 与 `quickstart.Options.Dev`；`quickstart` 封装 `Run*`/`Prepare*`，源码模式复用 `compiler.TransformFS`，预编译模式加载 CLI 产物，不进入 Runtime Core 依赖图。见 [getting-started.md](./getting-started.md)。

## 8. JS ↔ Go 桥接协议 v1

### 8.1 版本校验

产物源码头部携带可静态扫描的元信息：

```text
/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.5.0"} */
```

引擎执行前校验：`protocolVersion` 主版本必须等于引擎支持版本；`minEngineVersion` 不得高于当前引擎（`0.5.0`）；缺失（允许 `ModuleSource.Meta` 补充）、非法 JSON 或冲突返回 `ProtocolError` 且不执行模块代码；`__mygo_tsx_meta__` 导出仅作诊断。

### 8.2 内置虚拟模块 `__mygo_bridge`

由宿主编译缓存为虚拟 JS 模块，封装宿主经 `Runtime.SetGlobal` 安装的原生函数；函数只在 JS goroutine 同步执行，只读写 Session 内存状态与 op 缓冲。

| 函数 | 职责 |
| --- | --- |
| `registerStyles(styles)` | 注册静态样式表 |
| `createNode(type, props?, dynamic?)` / `createText(text, dynamic?)` | 创建节点/文本节点并返回整数 NodeID；`dynamic` 声明可变化属性 |
| `setProp(id, key, value, rev?)` | 更新属性/样式 ID/文本/streamId/受控值 revision |
| `insertChild(parent, child, anchor?)` / `removeChild(parent, child)` | 锚点插入（同父重复为移动）/卸载子树并递归清理 |
| `addEvent(id, event, cbId)` / `removeEvent` | 绑定/解绑事件（JS 侧维护 cbId → fn） |
| `batchCommit(ops?)` | 将本轮缓冲操作一次性提交到 UI 线程（空参 flush 或显式 ops） |
| `reportError(message, stack?)` | 内部错误上报 |
| `windowSize` / `subscribeWindowSize` | 内部窗口尺寸查询与订阅，支撑 `windowSize()` 响应式信号 |
| `subscribeAfterFrame(cbId)` / `unsubscribeAfterFrame(cbId)` | 一次性下一呈现帧回调订阅/取消，支撑 `afterNextFrame(fn)`；adapter 的 `ui.AfterFrame` 钩子在 layout/present 后经 `Session.DispatchAfterFrame` 同步派发（同 frameSync 时序，microtask/ops 提交在下一帧 motion tick/layout 前），触发后自动退订，Close/Reload 清理 |

### 8.3 指令格式

`Op` 为 JSON 对象（Go 侧严格校验类型/范围）：

```ts
type Op =
  | { op: "registerStyles"; styles: Record<string, Record<string, unknown>> }
  | { op: "createNode"; id: number; type: string; props?: Record<string, unknown>; dynamic?: string[] }
  | { op: "createText"; id: number; text: string; dynamic?: string[] }
  | { op: "setProp"; id: number; key: string; value: unknown; rev?: number }
  | { op: "insertChild"; parent: number; child: number; anchor?: number }
  | { op: "removeChild"; parent: number; child: number }
  | { op: "addEvent"; id: number; event: string; cbId: number }
  | { op: "removeEvent"; id: number; event: string; cbId: number };
```

- 单个 `Op` 与批次数量有上限，越界记录结构化错误并在 DevMode 进入错误态；同批内重复属性/子列表更新可合并。
- `value` 仅支持 JSON 基础类型、数组、普通对象与整数 `streamId`；函数/闭包/Go 对象不得作为普通属性值，回调一律走 `addEvent`。
- 非法 Handle、未知指令/属性/Token：DevMode Fail-Fast 返回 `RenderError`；Release 合理降级（未知组件占位卡片、非法属性/样式忽略）。
- UI → JS 事件为只读对象 `{ type, target, value?, x?, y?, key?, modifiers?, ... }`，由 adapter 归一化；回调异常被捕获上报；高频事件/数据不走此通道（见第 9 节与 Stream 数据面）。

## 9. 并发与线程模型

| 角色 | 数量 | 拥有 / 可访问 |
| --- | --- | --- |
| MyGo UI 线程（或宿主 UI 调度器） | 1 | MyGo 节点树、`ui.Signal`、adapter 状态、Session 渲染侧 Handle 表；所有 `ui` 操作在主线程；Tester 中 UI 线程是测试 goroutine，`Tester.Frame()` drain `Context.Post` |
| Session JS goroutine（moejs eventloop） | 每 Instance 1 | moejs Runtime、JS 状态、reconciler JS 侧缓冲与回调表；同一时刻只被一个 goroutine 使用 |
| 宿主业务/调用 goroutine | 若干 | 业务经线程安全接口交互、数据面流直通 Widget；调用 `Load`/`Reload`/`Close` 等 API，不得在 JS 回调所在 goroutine 调用会等待 loop 自身的方法 |

1. **单向数据流**：JS 不直接读写 MyGo 对象，只向 Session 追加 op；adapter 只在 UI 线程执行批次，经 `UIDispatcher.Post(func())` 入队（测试用 `ui.NewTester` 的 `Context.Post` + `Frame()`）。
2. **投递与异步**：UI → JS 默认经 `Loop.RunOnLoop` 入队，UI 线程不等待；JS → UI 桥接函数（含 `batchCommit`）交给 `UIDispatcher.Post` 后即返回。例外是 `schema/native/events.json` 标记 `frameSync` 的离散 pointer/click 事件与 `Shortcut` `trigger` 事件，以及 adapter 文本编辑策略匹配的 `change`（仅 `Input`/TextArea、`OneTimeCodeInput`、`ComboboxBase`；Switch/Slider/Split/Select 等保持异步）：adapter 经 `Session.DispatchEventSync` 在 UI 线程同步调用 JS 事件循环（受 `ExecTimeout` 约束），等回调及其 microtask/promise job drain 完成（副作用 op 已交给 `Dispatcher.Post`）再返回，使状态更新、文本编辑 `onChange`/筛选/popup 控制流与原生动画首帧在同帧对齐参考 Go 同步处理；`pointer` 的 `move` 以及 `pointermove`/scroll/drag 等高频事件仍走异步投递。
3. **重入规则**：JS 回调可同步调用宿主模块/服务；宿主函数需回 UI 时经 UI 调度器异步投递；禁止在 JS goroutine/回调中调用 `Close()`/`Reload()`（返回 `BridgeError` 或拒绝）。
4. **关闭顺序**：`Close()` 可从任意非 JS goroutine 调用：标记 closed → 失效 Handle/丢弃事件与 op → 终止事件循环 → UI 线程逆序执行 disposer/卸载节点/清空表 → 释放 Runtime 与 Go 引用；`Done()`/`Wait(ctx)` 等清理完成。
5. **串行化**：同一 Instance 的 Load/Reload/HotUpdate/Close 由生命周期锁串行；`HotUpdate` 在现有 Session 内执行且可在 JS 回调中拒绝；`Content()`/`Render()` 必须在主线程、`ui.Current()` 有效的 view 构建上下文调用。
6. **Reload 顺序**：校验/编译（失败保留旧 Session）→ 可选状态导出/注入 → 暂存新 Session 并 Mount（失败丢弃暂存）→ 关闭旧 Session（旧 Handle 失效、旧 cleanup 入队）→ 新 generation + 提交初始批次（在旧 cleanup 之后）→ 替换根视图；提交后运行期失败进入 Error 态并切回 live handler。

## 10. 内存与生命周期模型

### 10.1 Handle 与所有权

Handle 由 Session 分配，仅在该 Session 有效，跨 Session/关闭后使用返回 `InvalidHandle`/`BridgeError`；JS 不持有 Go 对象，Go 不持有 JS 闭包（回调由整数 `cbId` 映射，表在 JS 侧）；原生资源（事件监听、Widget 实例、流订阅、Canvas 离屏资源、service 生命周期钩子）统一登记 disposer，随节点卸载或 Session 关闭清理。

### 10.2 Instance 状态机

```text
Created ──Load OK──▶ Active ──Reload──▶ Loading ──▶ Active
                       │                  │
                       ├── 运行期错误 ──▶ Error ──Reload──▶ Active
                       │                  │
                       └──── Close ◀──────┴── Load 失败 ──▶ Failed ──▶ Closed
                                                          任何状态 ──Close──▶ Closed
```

- `Error` 态保留挂载区域并显示原生错误卡片，宿主可 `Reload`/`Close`；`Closed` 后方法返回 `ErrClosed`（或幂等）；`Diagnostics()` 返回 `{ID, State, ErrCode, Error, Stats, Reload, HotUpdate}` 一致快照，`Stats()` 在 Close 后归零。
- **HMR 状态（M1–M4）**：`HotUpdate` 不重建 Session/Handle；`Generation` 单调递增（首次成功=1，初始 0，失败不推进）；`Stats()`/`Diagnostics()` 暴露 HMR 计数；`Reload` 成功重置 HMR 状态并更新 capability；旧 ESM 产物返回 stage capability 且可用 `Reload`；成功且无组件渲染失败的 HMR 更新清理可恢复 Error 态。`Instance.Store()` 为线程安全 JSON 键控容器：跨 HMR/Reload 保留、`Close` 清空、`Reload` 提交暂存 overlay、失败丢弃；TSX `createStore`/`StoreProvider`/`useStore` 经 bridge 同步。规则见 [state-and-persistence.md](./state-and-persistence.md)。

### 10.3 内存上限与回收

| 层级 | 机制 |
| --- | --- |
| 单次/实例任务内存 | moejs `MemoryLimit` + 事件循环 `RebaseAllocation`；引擎默认 32 MiB 可配置；超限中断且 JS 不可 catch，实例进入 Error 态 |
| 长对话/多卡片 | 宿主对不可见卡片调用 `Close()`，或保存业务状态后销毁、滚回时重建；自动状态持久化由宿主负责 |
| Go 侧 | 删除节点、清空 map、置空 Runtime 引用；生命周期测试用 `runtime.GC()`/heap 指标与 goroutine 计数确认可回收 |
| 源码共享 | 同一 Engine 按内容哈希共享重载源码字节（有界 LRU）与编译结果，避免多实例重复拷贝/编译 |

## 11. 渲染、样式、动画与图形边界

- **样式**：原生语义 props + Token，不支持 CSS class/字符串/工具类语法；尺寸用逻辑像素/枚举；Token 对齐 `style.Palette`，局部主题用 `ui.Themed`/`ui.NewThemeKey`；交互态 `s.*` 内部属性必须为常量；常量 bundle 按内容哈希共享，动态样式用 `s.Dynamic`/`s.When`。
- **动画/图形**：JS 只声明目标与意图；`enter`/`exit` → `s.Enter`/`s.Exit`，`animate` → `ui.Animate`/`SpringOptions`，`matchId` → `ui.Transition.Match`（reduced-motion，未暴露逐帧/时间轴 API 或 `Draggable`）。`Svg` → `ui.ParseSVG`+`ui.Image`；`Canvas` → 受限命令数组 + 离屏缓存（命令≤1024、clip≤8 层、路径≤64 KiB、文本≤4 KiB；尺寸 1..2048、面积≤4M 像素）；`ShaderBox` → `ui/shader` 白名单预设 + 安全 Uniforms，Go 注入 `Time`、≤60fps、尊重 `ReducedMotion`，自定义 Kage 仅 `TrustCustomShaders=true` 且 ≤16 KiB。
- **归档与诊断**：`Reload` 重新校验同一归档来源；原生错误卡片保留标题/消息/重载按钮与可访问名称，追加错误类别、组件路径/属性、编译位置、超时/内存摘要、截断 JS 栈与 Reload 世代/尝试，DevMode 完整诊断、Release 降级。细节见 [AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md) 与 [security.md](./security.md)。

## 12. 安全模型与错误边界

完整威胁模型与资源边界见 [security.md](./security.md)。要点：不可信输入包括第三方/动态/AI 生成的 TSX 与被篡改产物/归档；默认不暴露文件系统/网络/子进程/系统 API，宿主能力仅经显式注册注入；死循环由超时+中断限制，内存由 `MemoryLimit`+rebase 限制，动态代码可禁用/限长，事件风暴由批次/队列上限限制，跨实例由独立 Runtime/Handle/回调表隔离，归档执行前 Ed25519 校验并限制路径/条目/解压大小。错误类别：`CompileError`/`ProtocolError`/`RuntimeError`/`TimeoutError`/`MemoryLimitError`/`BridgeError`/`RenderError`/`archive`，宿主用 `Instance.Err()` 与 `protocol.CodeOf(err)` 查询；失败时实例区域切原生错误卡片，其他实例不受影响；DevMode Fail-Fast，Release 降级。

## 13. 组件体系与 MyGo 映射

核心组件覆盖布局/表单/原语/数据（`List`/`Table`/`Tree`）/视觉反馈/叠加菜单/图形（`Svg`/`Canvas`/`ShaderBox`）/主题（`ThemeProvider`），映射到 MyGo 原生控件/builder（`ui.TextInput`/`ui.TextArea`、`ui.Select`、`ui.List`/`Table`/`Tree`、`ui.ParseSVG`+`ui.Image`、`ui/shader`）；`Show`/`For`/`Dynamic` 经子节点列表 Signal + keyed `ui.For` 渲染；自定义控件统一为创建 `ui.Element` 的 builder。`OneTimeCodeInput` host 直接映射 `ui.OneTimeCodeInput`（单 `RoleTextField`、原生 boxes/焦点/键盘/粘贴/IME/autofill；props `value/length/groups/alphanumeric/validation/accept/masked` 与 `change/complete/submit` 事件），`HeadlessOTPField`/`UIArcOTPField` 消费该原生节点。完整清单与契约见 [AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md)。

## 14. 公开 API 摘要

宿主入口为 `mygotsx`：`EngineOptions`（`MaxMemoryBytes`、`ExecTimeout`、`DevMode`、`DisableEval`、`MaxDynamicSource`、`TrustCustomShaders`）、`NewEngine`、`RegisterWidget/Module/Service`、`NewStream`、`Load`；`Instance` 提供 `Content()`/`Render()`/`Reload()`/`HotUpdate()`/`Store()`/`Close()`/`Done()`/`Wait()`/`Err()`/`Stats()`/`Diagnostics()`；`ModuleSource` 支持内存字节、文件与签名归档（`FromBytes`/`FromFile`/`FromPackageFile`/`FromArchiveBytes`），执行前元信息来自静态 header 或 `ModuleSource.Meta`；可选 `compiler/` 提供 `TransformTSX`/`TransformTSXContext`/`TransformFS`/`LoadTSX`/`TransformFSHMR`/`BuildHMRUpdate`。`Content()`/`Render()` 在主线程/view 构建期调用；`Close()` 逻辑失效 + 异步 UI 清理，需等待用 `Done()`/`Wait(ctx)`。扩展与示例见 [extensions.md](./extensions.md)、[typed-bindings.md](./typed-bindings.md)、[getting-started.md](./getting-started.md)。

## 15. 测试策略与质量门禁

测试分层：单元测试（protocol/Op、Handle 生命周期、signal/effect、样式映射、registry/service/stream、core/mygoui JS，含 `go test ./packages/core/test ./packages/mygoui-tsx/test`）、协议/桥接与错误码、`ui.NewTester` 集成测试（加载/点击/输入/控制流/主题/图形/错误恢复）、生命周期与泄漏（Load/Close、Reload 后 Handle 归零）、容错（语法/版本错误、事件抛错、超时、内存超限、非法 Handle、归档篡改）、并发（`-race`）、opt-in 真实窗口 smoke 与无头性能基准。命令与口径见 [development.md](./development.md)、[verification.md](./verification.md) 与 [testing-and-performance.md](./testing-and-performance.md)。质量门禁：合并前 `gofmt`/`go vet`、核心测试、示例类型检查与构建、并发改动 `go test -race`；协议变更同步 `protocol/`、TS 类型与兼容性说明；升级 MyGo/moejs 单独提交并通过完整 adapter 测试并在 `CHANGELOG.md` 说明；CI 仅手动触发（`workflow_dispatch`）。

## 16. 风险与缓解

**高风险**：MyGo beta API 变动（锁定 tag、adapter 集中封装、契约测试）；线程模型或批次乱序（所有权规则、单向投递、`-race`）。**中风险**：moejs alpha API/bug（`runtime/` 隔离、事件循环专项测试）；中文 IME/受控输入（原生托管、revision 防护）；高频批次过大（batch 合并/去重、静态裁剪绑定）；信号读写时机（读取仅绑定函数、写入仅 UI `Post`）；大型界面内存（记录预算、优化动态绑定与原生复用）。**低风险**：esbuild 增大二进制（独立可选子包）。

## 17. 版本与兼容策略

- **协议版本**：`protocolVersion` 主版本与引擎绑定；破坏性变更（指令语义/参数含义）必须升主版本；`minEngineVersion` 阻止旧引擎加载新产物；新增可选指令在旧引擎上应被拒绝（`ProtocolError`）。
- **引擎版本**：语义化版本 `v0.x.y`，v0.x 允许破坏性变更但须在 `CHANGELOG.md` 与迁移说明标注；当前 `v0.5.0`、协议 v1；Phase 5 M1–M4 的 opt-in HMR 已随 0.5.0 发布。
- **依赖锁定与发布物**：`go.mod` 固定 Go 版本、MyGo/moejs/esbuild 与 `tool`（含 `tsgo`），无 `package.json`/`package-lock.json`；发布物为 Go 模块/CLI、TSX 源码与类型声明（虚拟模块/工作区包而非 npm 发布物）、文档与示例；旧产物按 `minEngineVersion` 兼容，新特性在旧引擎上可能降级，需按 `CHANGELOG.md` 重建。
