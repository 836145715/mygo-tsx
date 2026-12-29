# 02 · 架构设计说明书（SAD）

| 项目 | 内容 |
| --- | --- |
| 产品 | mygo-tsx |
| 版本 | v0.4（Phase 0–4 已实施；Phase 5 M1/M2/M3/M4 已实施） |
| 日期 | 2026-12-29 |
| 状态 | 当前架构已实现并验证；Phase 5 M1–M4 的 opt-in 同 Session HMR/样式快刷/source map/DevTools、CLI `dev --hmr`/DevBridge schema v1 与发布剥离见 [`notes/phase5-m1-validation.md`](./notes/phase5-m1-validation.md)、[`notes/phase5-m2-validation.md`](./notes/phase5-m2-validation.md)、[`notes/phase5-m3-validation.md`](./notes/phase5-m3-validation.md) 与 [`notes/phase5-m4-validation.md`](./notes/phase5-m4-validation.md)；详细历史记录见 `docs/notes/` |
| 关联文档 | [01-requirements.md](./01-requirements.md) · [03-roadmap.md](./03-roadmap.md) · [docs/README.md](./README.md) |

## 1. 架构目标与原则

mygo-tsx 在 MyGo 1.0 与 moejs 之上提供“用 TSX 编写原生界面”的运行时与工具链。架构遵循五条原则：

1. **零浏览器内核、零 CGO**：桌面端全链路纯 Go。moejs 使用纯 Go 解释器（不启用 JIT），兼容 `CGO_ENABLED=0`、macOS Hardened Runtime 与单运行时内存限制。
2. **细粒度响应式直驱**：采用 Solid 风格响应式模型，无 Virtual DOM Diff。组件函数只在挂载时执行一次；状态变更通过 signal/effect 精准更新单个原生节点属性或控制流子树。
3. **控制面与数据面分离**：moejs 负责布局编排、表单校验与低频业务意图；高频交互态（hover / focus / pressed）、IME 组合、滚动、高频数据流与重型原生控件由 Go 宿主与原生层处理，或经 Stream 直通控件。
4. **Session 级隔离与回收**：JS 闭包不长期暴露给 Go 节点树；跨边界实体统一用整数 Handle 标识，由 Session 托管，视图替换或销毁时批量释放。
5. **微内核 + 可插拔扩展**：Runtime Core 保持最小运行时、协议、渲染适配与扩展接口；编译、类型生成、归档校验与组件库等能力作为可选扩展包或参考库独立演进。

### 非目标（Non-goals）

- 不做 WebView 渲染、DOM/CSS 兼容层或工具类样式引擎。
- 不提供 Node.js 兼容运行时；不依赖 npm / `node_modules`（TSX 的 `@mygo-tsx/core`、`mygoui-tsx` 说明符是虚拟模块 / tsconfig `paths` 别名，不是 npm 包）。
- Runtime Core 不内置业务流程、终端、代码编辑器等重型业务控件；这些通过自定义控件、宿主模块或参考库提供。

## 2. 分层与依赖规则

### 2.1 三层划分

| 层 | 组成 | 定位 | 依赖规则 |
| --- | --- | --- | --- |
| **Runtime Core** | 根包 `mygotsx`、`protocol/`、`runtime/`、`reconciler/`、`adapter/mygo/`、`registry/`、`packages/core`（`@mygo-tsx/core`） | 最小运行时、桥接协议、Session 协调、MyGo 渲染适配、扩展接口与 TSX 运行时 | 只依赖 Go 标准库、MyGo、moejs；`protocol` / `runtime` / `reconciler` 不导入 MyGo；`adapter/mygo` 与控件工厂接口持有 MyGo 依赖；不导入任何 Official Extensions 或参考库 |
| **Official Extensions** | `cmd/mygotsx`（Go CLI）、`cmd/build-core`、`cmd/verify` + `cmd/check-drift` + `internal/drift`、`compiler/`、`bindinggen/` + `cmd/mygotsx-bindings`、`archive/` + `cmd/mygopkg`、`devbridge/`、`quickstart/` | 按需引入的工具链与扩展能力：TSX 构建/监听、虚拟模块同步、验证/漂移检查、内存编译、typed service 声明生成、签名归档、构建器无关开发期通知/宿主适配、单窗口高层启动入口 | 依赖 Runtime Core（`devbridge` 只依赖标准库与公共 API；`quickstart` 为便利层，依赖 MyGo、Runtime Core 公共 API、`compiler` 与 `devbridge`；Go CLI 依赖 `compiler`/`devbridge`/`protocol`）；被宿主按需导入；不反向进入 Runtime Core 依赖图 |
| **Examples & Reference Libraries** | `examples/`、`packages/mygoui-tsx` | 参考示例与参考组件库，展示平台用法并驱动缺口发现 | 依赖 Runtime Core（以及需要的 Official Extensions 与 `quickstart`）；独立版本演进，不阻塞 Runtime Core 发布 |

### 2.2 依赖方向

```text
Host Application (Go)
        │  import mygotsx (Runtime Core public API)
        ▼
Runtime Core: mygotsx → protocol / runtime / reconciler / adapter/mygo / registry
        ▲                         │
        │                         └─ packages/core (@mygo-tsx/core TSX runtime)
        │
Official Extensions (按需): cmd/mygotsx / cmd/build-core / compiler / bindinggen + cmd / archive + cmd / devbridge / quickstart
        ▲
        │
Examples & Reference Libraries: examples/* / packages/mygoui-tsx
```

- 运行时数据流单向：JS → Session → UI 线程；UI 事件只入队 JS 事件循环。
- 编译与工具链能力不改变运行时协议语义：预编译产物、内存编译产物与归档包最终都交给同一 `Engine.Load` / `Instance.Reload` 链路；Phase 5 M1–M4 的 `--hmr` 产物仍通过 `Engine.Load` 加载，后续同 Session 更新走 opt-in `Instance.HotUpdate`（旧产物/失败回退 `Reload`）。
- 核心二进制不包含 esbuild：只有导入 `mygotsx/compiler` 时才进入二进制（见 `docs/notes/phase2-validation.md`）。
- `archive/` 仅使用 Go 标准库密码学与 ZIP 能力，可由宿主或 CLI 按需使用。

## 3. 架构总览

### 3.1 分层图

```text
┌──────────────────────────────────────────────────────────────────────┐
│                        Host Application (Go)                         │
│   Engine.RegisterWidget / RegisterModule / RegisterService           │
│   Engine.NewStream / Engine.Load / Instance.Content / Render / Reload│
└──────────────────────────────┬───────────────────────────────────────┘
                               │  mygotsx（Go 公开 API：Engine / Instance）
┌──────────────────────────────▼───────────────────────────────────────┐
│  扩展层 registry/                                                     │
│    WidgetFactory · ModuleFactory · ServiceFactory · Stream            │
├──────────────────────────────────────────────────────────────────────┤
│  渲染适配层 adapter/mygo/            （依赖 MyGo 的渲染适配层）         │
│    节点工厂 · NodeRecord 描述符/递归 buildNode · style.Attr 样式表 ·    │
│    事件桥 · Context.Post 调度 · 错误卡片 · 动画/图形映射                │
├──────────────────────────────────────────────────────────────────────┤
│  桥接协调层 reconciler/              （不依赖 MyGo）                    │
│    Session · Handle 表 · 指令校验与 op 缓冲 · batchCommit · 事件派发    │
├──────────────────────────────────────────────────────────────────────┤
│  脚本沙箱层 runtime/                 （不依赖 MyGo）                    │
│    moejs Module 编译缓存 · 虚拟模块 Resolver · Session 事件循环 ·       │
│    内存/超时/中断 · 权限隔离 · 错误映射                                 │
├──────────────────────────────────────────────────────────────────────┤
│  协议层 protocol/                    （纯常量/类型与校验）              │
│    ProtocolVersion · Op/Meta · 静态元信息解析 · 结构化错误              │
├──────────────────────────────────────────────────────────────────────┤
│  工具与扩展（按需）: packages/core · cmd/mygotsx · compiler/ ·          │
│                      archive/ · bindinggen/ + cmd/mygotsx-bindings      │
└──────────────────────────────────────────────────────────────────────┘
```

### 3.2 运行时数据流

```text
挂载：
  宿主 ──Load(src)──▶ 元信息/归档校验 ──▶ runtime（moejs Compile/Link/Load）
     ──▶ JS 模块顶层执行 ──▶ registerStyles / createNode / ... ──▶ reconciler op 缓冲
     ──▶ batchCommit ──▶ UIDispatcher.Post（Context.Post / Window.Update）
     ──▶ UI 线程应用 ──▶ adapter/mygo 构建/绑定 MyGo 节点树
     ──▶ Instance.Content()（整窗）或 Instance.Render()（容器构建期）交给宿主

更新：
  signal.set() ──▶ 精细订阅 effect ──▶ 单个 setProp / 控制流指令
     ──▶ op 缓冲 ──▶ JS 侧 flush 或任务结束 flush ──▶ batchCommit
     ──▶ UIDispatcher.Post ──▶ UI 线程批次 ──▶ 写 MyGo ui.Signal ──▶ 原生绑定刷新

事件：
  用户交互 ──▶ MyGo 原生回调（UI 线程）──▶ reconciler（callbackId）
     ──▶ Loop.RunOnLoop（只入队）──▶ JS 事件循环
     ──▶ JS 回调执行 ──▶ 更新 signal / 调用宿主模块或服务 ──▶ 回到「更新」

Reload：
  宿主 ──Reload(ctx, src)──▶ 预校验/模块/编译（失败保留旧 Session）
     ──▶ 可选显式状态导出/注入（宿主状态 + defineDevState JS 快照）
     ──▶ 暂存新 Session（缓冲调度器；Mount 失败丢弃暂存并保留旧 Session）
     ──▶ 关闭旧 Session（逻辑 Handle 立即失效、终止 loop、旧 UI cleanup 入队）
     ──▶ 新 generation + 提交暂存初始批次（在旧 cleanup 之后入队）──▶ 替换根视图

同 Session HMR（Phase 5 M1/M2，opt-in）：
  构建器 ──build --hmr / TransformFSHMR──▶ ESM bootstrap（core + HMR kernel + 模块注册表 + 顶层 state cell 注入，meta format=mygo-tsx-hmr）
  宿主 ──HotUpdate(ctx, {Generation, Entry, Manifest, Script})──▶ 生命周期锁（与 Reload/Close 串行）
     ──▶ Script.RunClassicScript（Go CompileScriptWith + 同 eventloop RunScript，无 eval/new Function）
     ──▶ kernel 事务 begin/module/end（未变模块按 hash 跳过；变化模块重求值；live facade + 组件稳定 proxy）
     ──▶ 依赖图向上传播（importer 重求值或 hot.accept 边界；ReevaluatedModules/AcceptedModules）
     ──▶ 成功提交后旧代 dispose/hot.data → accept 回调 → store 提交/state cell 裁剪 → 组件/节点树 reconcile 重渲
     ──▶ flushOps → 既有 batchCommit/UI 线程路径；失败在 JS 事务 abort 回滚并保留旧 UI
  Instance store：Instance.Store()（Go，跨 Reload 保留/Close 清空）↔ bridge storeSet/storeSnapshot ↔ TSX createStore/StoreProvider
  能力不支持/旧 ESM 产物 ──▶ HotUpdate 返回 stage capability ──▶ 继续走 Instance.Reload

销毁：
  Instance.Close() ──▶ 标记 closed，立即失效 Handle / 丢弃后续事件/op
     ──▶ Loop.Terminate（中断并等待 JS goroutine 结束）──▶ 清空 JS 侧 Runtime 引用
     ──▶ UIDispatcher.Post（UI 线程逆序执行 disposer、卸载节点）
     ──▶ 清空 UI 侧 Handle/节点表（异步清理，不阻塞 UI 线程）
```

## 4. 运行形态

| 形态 | 说明 |
| --- | --- |
| 宿主嵌入（主要） | Go 应用导入 `mygotsx`：整窗嵌入用 `Instance.Content()`（`*ui.Content`，内部包装 `ui.View`）作为 `mygo.WindowOptions.Content`；容器嵌入在 MyGo view 构建上下文中调用 `Instance.Render()` 返回 `ui.Element` 并在当前父节点添加子树 |
| 预编译产物 | 开发者用 Go CLI（`go run ./cmd/mygotsx build`）生成单文件 ESM（`dist/ui.js`），宿主 `FromFile` / `FromBytes` 加载 |
| 运行时编译 | 宿主导入可选子包 `compiler/`，在 Go 内存中用 esbuild API 把 TSX 字符串转译为 ESM 后 `Load`；源码不读取本地文件系统 |
| 签名归档 | 宿主用 `archive/` 打包并 Ed25519 签名，生成 `.mygopkg`；宿主 `FromPackageFile` / `FromArchiveBytes` 或 `ModuleSource.Archive` + `TrustedKeys` 校验后进入同一加载链路 |
| 开发期热重载 | `mygotsx dev`（`go run ./cmd/mygotsx dev`）监听文件、去抖重建并写 manifest（schema v1，`mode:"reload"`）/执行回调；`dev --hmr` 写同一 schema v1 的 HMR 事件（`mode:"hmr"`、增量 update 脚本/嵌入 manifest/source map 通知）；`devbridge/` 提供构建器无关事件（单一 schema v1）、Bus、文件监听与 Host 适配；`Host.Apply` 对 HMR 更新优先 `Instance.HotUpdate`、失败/不支持回退 `Instance.Reload`，默认 Reload 仍整 Session 重建并支持暂存回滚与可选粗粒度状态快照 |
| 同 Session HMR（opt-in） | `mygotsx build --hmr` / `compiler.TransformFSHMR` 输出模块注册表 bootstrap；`Instance.HotUpdate` 在同一 Session 内应用经典脚本更新：未变模块 store 状态保持、组件 proxy 选择性重渲、增删模块 dispose、失败事务回滚；M3 增补静态样式快刷（style site 绑定与 `__hmr.styles`）、DevMode source map（外部 map + 模块行偏移 + VLQ 反查 → `RuntimeError.Location`/错误卡片）与 opt-in DevTools JSON 快照（仅 DevMode；Release 禁用）；M4 补齐 CLI `dev --hmr`、DevBridge schema v1 `Host.Apply`、发布剥离（默认/`--release` 无 HMR/map）与 opt-in 真实窗口 HMR smoke/长稳 |

## 5. 仓库结构与包地图

```text
mygo-tsx/
├── go.mod / go.sum                 # Go 模块 mygotsx（Runtime Core 不导入 esbuild）
├── mygotsx.go                      # 公开 API：Engine / Instance / ModuleSource / MountOptions
├── protocol/                       # 协议常量、Meta、Op、静态元信息校验、结构化错误（SourceLocation/ReloadError/HotUpdateError）
├── runtime/                        # moejs 封装：编译缓存、虚拟模块 Resolver、事件循环、限额、权限、错误映射
├── sourcemap/                      # Source Map v3 VLQ 解码与按脚本/模块行偏移反查 JS 栈（无外部依赖）
├── reconciler/                     # Session、Handle 表、指令执行、批次调度、事件派发、Close/Done/Wait
├── adapter/mygo/                   # MyGo 渲染适配（NodeRecord 渲染器、样式/动画/图形/事件/错误卡片）
├── registry/                       # Widget / Module / Service 注册表与 Stream 数据面（多 Engine 隔离）
├── compiler/                       # 可选 Go 子包：esbuild Go API 内存编译（TransformTSX / TransformFS / LoadTSX / HMR TransformFSHMR + BuildHMRUpdate）
├── archive/                        # 可选 Go 子包：.mygopkg 归档格式、Ed25519 签名/校验、CLI 实现
├── devbridge/                      # 可选 Go 子包：构建器无关开发期通知（Event/Bus/FileWatcher/Host）
├── quickstart/                     # 可选 Go 子包：高层几行启动入口（RunSource/RunBytes/Run*E/Prepare*/Dev 监听），依赖 MyGo/compiler/devbridge
├── bindinggen/                     # typed Go service 的 TypeScript 声明生成库（标准库 go list/parser/types）
├── examples/typed-bindings/bindings/  # 参考示例的 typed service 定义（Go struct + 生成声明）
├── cmd/
│   ├── mygotsx/                    # Go CLI：build/dev（esbuild 打包、--hmr/--release、dev --hmr 增量监听）
│   ├── build-core/                 # 从 packages/core/src 生成 runtime/*_virtual.js（-check 校验同步）
│   ├── verify/                     # 统一本地验证入口（fast|full）
│   ├── check-drift/                # 只读契约/生成物/版本/文档链接检查
│   ├── mygopkg/                    # mygopkg pack | verify | keygen
│   └── mygotsx-bindings/           # mygotsx-bindings --pkg --out [--check] [--bind]
├── internal/drift/                 # 漂移检查实现与自测
├── packages/
│   ├── core/                       # @mygo-tsx/core 运行时源码/类型/单测（虚拟模块，不是 npm 包）
│   └── mygoui-tsx/                 # 可选参考组件库（独立版本与归属声明，不进入 Runtime Core；不是 npm 包）
├── examples/                       # 参考示例集合（独立演进；按场景见各示例 README）
├── docs/                           # 文档中心、规范、指南、设计说明与内部 notes
└── README.md / CHANGELOG.md
```

说明：

- `packages/core` 是 TSX 运行时与类型契约；其源码经 `go run ./cmd/build-core` 同步为 `runtime/*_virtual.js` 并由 `go:embed` 内嵌，供运行时 Resolver 解析 `@mygo-tsx/core` 与 `@mygo-tsx/core/jsx-runtime`（`@mygo-tsx/core/hmr` 由 HMR 构建内置）；根 `tsconfig.json` 的 `paths` 将 `@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`mygoui-tsx` 映射到对应 `.d.ts`（`packages/core/hmr.d.ts` 为 HMR 类型声明）。它们是虚拟模块/类型别名说明符，不是 npm 包。
- Go CLI `cmd/mygotsx` 是开发期构建工具：`@mygo-tsx/core` 内联进产物，`__mygo_bridge` 与裸说明符保留给运行时，`mygoui-tsx` 按工作区包源码解析。仓库没有 `package.json`/`package-lock.json`/`node_modules`，运行期与构建期都不需要 Node。
- `packages/mygoui-tsx` 是独立演进的参考组件库（主题 Token、Headless 行为层与 UIArc 风格层），展示运行时样式能力；它不是 Runtime Core 的依赖，也不阻塞平台阶段。
- `examples/` 中的示例用于验证与展示平台能力，包括最小计数界面、复杂布局与控件、自定义控件与数据面、真实窗口 smoke、动画与图形、typed bindings、参考组件库展示等；具体目录与说明见各示例 README，总览见 [README.md](../README.md)。
- `docs/notes/` 是内部开发记录（阶段验证、性能/审查/缺口/合并记录），不是对外契约；对外核心文档不依赖内部阶段编号或审查编号。

## 6. 关键架构决策（ADR 摘要）

| 编号 | 决策 | 理由 | 代价 / 风险 |
| --- | --- | --- | --- |
| D1 | 渲染后端选 MyGo 1.0，且集中在 `adapter/mygo` | 纯 Go、无 CGO、原生 GPU 自绘；提供 `ui.View` / builder 嵌入、窗口与面板等基础能力 | MyGo beta API 可能变动，需要适配层薄封装与契约测试 |
| D2 | JS 引擎选 moejs（纯 Go 解释器） | 纯 Go、无 CGO、Runtime 轻量、支持内存上限与中断、适合多实例 | 仍处 alpha，需在 `runtime/` 内封装；不启用 JIT |
| D3 | 选 TSX 而非 JSON UI / 直接调用绘图 API | 组件化、类型友好、代码生成准确率高、可复用心智 | 需要实现 jsx-runtime、响应式层与构建工具 |
| D4 | 响应式采用“函数 getter 属性 + Signal”而非编译期转换 | 仅用 esbuild 即可实现，无 Babel 依赖 | 手写 `() => x.get()` 略啰嗦；函数 getter 自动订阅 |
| D5 | JS↔Go 使用整数 Handle 桥接而非暴露 Go 对象 | 避免跨运行时引用泄漏、统一回收、协议可版本化 | 需要维护 Handle 表与生命周期 |
| D6 | 每个 Session 独占一个 JS goroutine（事件循环），JS→UI 只入队不直写 | moejs Runtime 单 goroutine 模型；避免跨线程竞争与死锁 | 需要批次调度与有序关闭流程 |
| D7 | 动画 / 交互态 / 高频流下沉原生侧 | JS 逐帧回调会放大桥接压力并影响流畅度 | 需要原生能力覆盖；JS 只声明意图 |
| D8 | 运行时 TSX 编译放在可选子包 `compiler/` | 保持 Runtime Core 二进制精简；需要内存编译的宿主按需引入 | 引入 esbuild 约 +5–8 MB 体积 |
| D9 | adapter 采用 **NodeRecord 描述符渲染器**：通用属性 Signal + 子节点列表 Signal + 递归 `buildNode`，每控件保留声明式映射表 | MyGo 1.0 是 retained + signals 架构：属性/样式接受值、`*ui.Signal`、`*ui.Memo` 或 `func() T`，每绑定只跟随读到的 Signal；`s.Dynamic`/`s.When`、`ui.For`、`ui.OnCleanup` 等能力使通用渲染器可行 | 递归 `buildNode`、`ui.For` key 复用与 `s.Dynamic` 重跑需契约测试；当前控制流仍走 JS 子节点列表协议（原生特化属可选优化，未证明收益前不推进） |
| D10 | 当前 `Instance.Reload` 默认整 Session 重建 | Session/Handle 隔离语义简单可靠，旧 Handle 立即失效，旧原生资源与 JS 状态不会串入新版本；v0.4 用暂存 Session + 缓冲调度器在提交前保留旧 Session，失败可回滚，并仅恢复显式声明的粗粒度开发状态 | JS 局部状态默认重置、以显式状态快照/Instance store 保留跨 Reload 状态；Phase 5 M1/M2 另以 opt-in 同 Session HMR 保留未变模块/实例/state cell/store 状态 |
| D11 | `RegisterService` 默认同步 JSON 形状方法，首参 `context.Context` 自动异步 Promise | 同步方法保持与 Session 事件循环串行，避免重入/死锁；异步方法在独立 goroutine 运行并通过 eventloop 线程安全 settle，ctx 随 Close/Reload/Session 结束取消；长耗时/推送仍可使用模块、流与自定义控件 | 异步方法可与同步/清理并发，共享状态需宿主同步；事件订阅仍不支持，需要生成器与 `.d.ts` 同步 Promise 签名 |
| D12 | 归档格式与校验使用标准库 Ed25519 + ZIP | 零额外依赖、宿主显式信任公钥集合、JS 执行前校验 | 不提供信任库/证书链/吊销与多入口包 |
| D13 | Phase 5 M1/M2 HMR 采用**同 Runtime 模块注册表 + 组件稳定 proxy + 描述符树 reconcile + Go 编译 classic script**，由 `--hmr` opt-in | moejs 每个 Runtime 只允许一个 ESM Module；`CompileScriptWith`/`RunScript` 不依赖 `eval`/`new Function`（`DisableDynamicCode` 安全），注册表/facade 支持模块级状态保持与事务回滚；组件 proxy + 树 reconcile 保留未变父子实例/节点，state cell/Instance store/Provider 与依赖传播 accept/dispose/data 提供明确状态边界 | 需要模块元数据/依赖列表与旧产物 opt-in capability；state cell 仅顶层直接命名 `signal()`，HMR 树 host 新增未标记 prop/children 回退替换子树，无 hook-slot/通用 Context/正式路由包；失败顶层 JS 副作用不可撤销；默认 Reload 仍保留为回退 |

## 7. 模块设计

### 7.1 protocol/

职责：定义与平台无关的协议常量、类型与执行前校验。

- `ProtocolVersion = 1`、`EngineVersion = "0.4.0"`；
- 指令 `Op`（见第 8 节）与 `Meta{ProtocolVersion, MinEngineVersion, ModuleID, Format, HMRSchema, EntryID, Capabilities}`；`Format` 为空表示旧 ESM 产物，`FormatHMR="mygo-tsx-hmr"` 要求 `hmrSchema==1` 且非空 `entryId`；`ValidateSource(source, override)` 在任何 Compile/Link/Load 之前扫描源码头部的 `/* __MYGO_TSX_META__ ... */` 或使用 `ModuleSource.Meta` sidecar；两者同时存在且冲突时报 `ProtocolError`；
- 源码导出 `__mygo_tsx_meta__` 仅用于诊断，不作为执行前校验依据；
- 结构化错误类型与 `CodeOf(err)`：`compile`、`protocol`、`runtime`、`timeout`、`memory_limit`、`bridge`、`render`、`archive`、`closed`、`hot_update`；`ReloadError` 包装 Reload 阶段（`source`/`archive`/`meta`/`module`/`compile`/`cancel`/`state`/`session`/`mount`/`swap`/`precheck`）与尝试/世代信息，`CodeOf` 透传内部错误类别，`ReloadStageOf` 返回阶段；`HotUpdateError` 包装 HMR 阶段（`precheck`/`source`/`capability`/`compile`/`script`/`cancel`/`closed`）与上次成功世代，`HotUpdateStageOf` 返回阶段；
- `RenderError` 携带 `NodeType` / `NodeID` / `Prop` / `Path`（如 `Column > Row > Button`），`CompileError` 携带文件/行列/消息，`TimeoutError` / `MemoryLimitError` 携带阶段与限额信息。

### 7.2 runtime/

职责：封装 moejs，提供“可限额、可中断、可销毁”的脚本执行环境。

- **模块编译缓存**：`runtime.Compiler` 按源码内容哈希缓存编译结果，同一 `dist/ui.js` 被多实例加载时只编译一次；`Engine` 另按内容哈希在有限 LRU 中共享重载源码字节（16 项 / 8 MiB 上限）。
- **虚拟模块 Resolver**：`moejs.Link(entry, Resolver)` 的 Resolver 只返回 JS 模块；`__mygo_bridge`、`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime` 由宿主侧编译为虚拟模块注入；宿主模块/服务由 `Engine` 注册表按 specifier 生成虚拟 JS 模块包装，运行时只为入口静态 import 图中实际引用的模块临时安装按 Session 随机命名的全局能力对象，模块顶层捕获并删除该全局；未 import 的模块不会出现在 `globalThis` 上。
- **每 Session 一个事件循环**：使用 `github.com/MoeForge/moejs/eventloop` 在专属 goroutine 上运行 Runtime。API 包含 `New`、`Run`、`Start`、`Stop`、`Terminate`、`Interrupt`、`RunOnLoop`、`Hold`、`NewPromise` 等；`Start` 运行期间 Runtime 只能经 `RunOnLoop`（或事件循环任务）使用。宿主函数（`__mygo_bridge`）仅在 JS goroutine 上同步执行，只读写 Session 内存状态与 op 缓冲，不直接触碰 MyGo；`AsyncHostFunc`（typed service 首参 `context.Context`）在调用时通过 `Loop.NewPromise` 返回 Promise，Go 方法在独立 goroutine 运行，settle 回调从任意 goroutine 投递回事件循环完成结果/错误转换与 Promise settle；Script 关闭/Reload 取消其 Session context 并终止 loop。禁止在 loop 自身调用 `Stop`/`Terminate`。
- **资源限制**：
  - `moejs.Options.MemoryLimit`：`EngineOptions.MaxMemoryBytes` 映射到单实例 JS 内存上限（默认 32 MiB；`0` 使用默认值；负值不限）；超限返回 `*moejs.InterruptedError` 内含 `*moejs.MemoryLimitError`（`errors.Is(err, moejs.ErrMemoryLimit)`），JS `try/catch` 无法吞掉；事件循环默认跨任务 rebase 分配量；超限后实例进入 Error 态，建议丢弃旧 Runtime 重建。
  - 执行超时：`EngineOptions.ExecTimeout`（默认 2s）约束单次同步任务与回调；通过 `RunContext` 或事件循环中断实现；超时后实例进入 Error 态。
  - 动态代码：`DisableEval` 映射 `moejs.Options.DisableDynamicCode`；`MaxDynamicSource` 映射动态源码长度上限（默认遵循 moejs 1 MiB 默认，负值不限）。
  - 事件队列与指令数上限防止事件风暴打满内存；批次/队列越界记录结构化错误并进入错误策略。
- **权限模型**：默认不安装 `webapi` / `node` 包；只有 JS 标准库与宿主安装的全局。宿主能力经 `RegisterModule` / `RegisterService` 显式注入。由于同一 Engine 的已注册 specifier 在链接期仍对模块可见，最终权限边界由宿主函数/服务方法按 Session 身份校验。
- **Script 经典脚本执行（Phase 5 M1）**：`Script.RunClassicScript(ctx, name, source)` 用 `moejs.CompileScriptWith` 编译并 `Runtime.RunScript` 在同一 Runtime/eventloop 执行，返回 completion 值 `ToGo`；不经过 `eval`/`new Function`，在 `DisableDynamicCode=true` 下可用；语法错误映射 `*protocol.CompileError` 不污染 Script，运行时异常映射 `*protocol.RuntimeError`，timeout/memory 为 fatal sticky；与 `Call` 共用超时/ctx 取消/中断/错误映射。
- **错误映射**：把 moejs 语法错误、解析错误、JS 异常、超时/内存中断、内部错误映射为本项目结构化错误；`Runtime.StackTrace` 保留截断后的 JS 栈用于错误卡片与 `Instance.Err()`。

### 7.3 reconciler/

职责：把 JS 侧的声明式指令变成有序、可验证、可回收的 Session 变更。

核心职责与语义：

- **Session 与 Handle 空间**：NodeID / StyleID / CallbackID 均为 uint32，单调递增不复用；Session 关闭后全部失效，后续迟到指令/事件计数丢弃。
- **op 缓冲与批次**：JS 桥接函数同步执行时做最小校验并追加到 `pending`；JS 侧 `batchCommit` flush，或 runtime 在每次 `RunOnLoop` 任务/调用结束时强制 flush。Go 侧收到批次后经 `UIDispatcher.Post` 交给 UI 线程一次性按序应用，再触发 MyGo 帧刷新；顺序即语义（`createNode → setProp → insertChild → addEvent`）。
- **树操作**：`insertChild(parent, child, anchor?)` 支持锚点插入；同一父节点重复 insert 表示移动语义，用于 keyed 控制流重排；`removeChild` 递归卸载子树并释放关联原生资源（事件、Widget 流、disposer）。
- **受控值修订**：`setProp` 可携带原生 change 事件对应的 revision；UI 侧丢弃落后于最新原生编辑的旧写回，JS 侧在拒绝/变换写回时按当前模型值重同步，避免快速输入丢字与受控拒绝失效。
- **事件**：`addEvent` / `removeEvent` 维护事件表；原生回调在 UI 线程按 `NodeID` 查表并通过 `Loop.RunOnLoop` 异步派发到 JS 事件循环；JS 回调异常被捕获并上报，不阻塞后续事件。
- **错误隔离**：校验失败产生结构化错误并使实例进入错误态，不发生 panic；`OnError` 记录最近错误并通知适配器显示错误卡片。
- **生命周期**：`Close()` 立即失效逻辑 Handle、终止并等待事件循环，随后经 UI 调度器异步清理；`Done()` / `Wait(ctx)` 在 UI 清理排空后完成；`Mount(ctx)` 在指定上下文下执行挂载；提供 `NodeCount/StyleCount/CallbackCount/PendingOps/DroppedOps/Batches/AppliedOps` 统计供 `Instance.Stats()` 暴露。
- `Session.ExportDevState` / `Session.RestoreDevState` 调用模块可选显式开发状态 hook（缺失时不是错误）；`Session.SetOnError` 允许暂存 Reload 在提交后把错误回调切回实例级 handler。
- **同 Session HMR（M1–M4）**：`Session.ApplyHotUpdate(ctx, entry, manifest, script)` 校验 manifest（hmrSchema/entry）、通过 `Script.RunClassicScript` 执行已编译热脚本（kernel 事务），保持 Handle 表/eventloop/回调不变，解析 kernel JSON 结果（含 `ReevaluatedModules`/`AcceptedModules`）；失败返回 `*protocol.HotUpdateError` 且不写 Session `Err`（旧 UI 可交互）；维护 Session 级 HMR 世代/尝试/成功/失败/回滚计数；`Session.ClearError()` 供成功 HMR 清理可恢复错误态；`StoreHost` 可选接口接入 Instance store bridge（storeSnapshot/Context/Set/Delete/Diagnostic）。`Close`/`Mount`/`Dispatch*` 与旧 Reload 路径不变。

### 7.4 adapter/mygo/

职责：依赖 MyGo 的渲染适配层，把抽象节点映射为 MyGo 1.0 原生组件与 `ui.Signal`。MyGo 1.0 是 **retained + signals** 架构：view 只构建一次；属性与样式属性接受值、`*ui.Signal`、`*ui.Memo` 或 `func() T` 绑定，每个绑定只跟随它读到的 Signal；结构变化由子节点列表 Signal 与 `ui.For` 负责，销毁清理由 `ui.OnCleanup` 负责。

#### 7.4.1 NodeRecord 描述符

每个 `NodeID` 在 UI 线程对应一条 `NodeRecord`（仅 UI 线程访问）：

- `type` 与对应控件映射表条目（builder、可动态绑定的属性、事件名映射）；
- **属性 Signal**：按需持有 `ui.Signal[T]`，覆盖可动态绑定的文本、`disabled` / `hidden`、样式 bundle/ID、输入值、`streamId` 等；静态节点直接写常量/静态属性，只有 `Op.Dynamic` 声明的动态属性才建立响应式绑定（内存与桥接优化）；
- **子节点列表 Signal**：有序子节点 ID 列表；`insertChild` / `removeChild` 只修改该列表；动态 children 用响应式 `ui.For` 监听，静态 children 直接构建；Phase 5 M1/M2 的 HMR 组件在其 create op 中以 `dynamic: ["children"]` 标记直接宿主父节点，HMR 树内 host 节点还把初始 props 标记为 dynamic（opt-in）以支持复用节点原地 setProp 更新，适配器无需新协议 op；
- **事件表**：事件名 → 当前 `callbackId` 与原生监听注册信息；节点挂载前后都可更新，原生回调按 `NodeID` 查当前表；
- **清理登记**：节点/行卸载时执行的清理（解绑事件、释放 Canvas、关闭 Widget 流、Session disposer 等）。

#### 7.4.2 递归 `buildNode(record)`

流程：

1. **按 type 查映射表**：调用 builder 创建 MyGo 元素；未知类型在 DevMode 返回 `RenderError`，Release 模式显示占位错误卡。
2. **属性绑定**：动态属性用函数 getter 或 `*ui.Signal` 绑定；静态属性直接写入原生属性；批次应用时只写对应 Signal 或常量。
3. **样式**：常量部分经 `s.Of(...)` 编译并按内容哈希缓存共享；动态部分通过 `s.Dynamic(func() s.Attr {...})` 读取样式 Signal，或用属性函数/`s.When` 绑定；`s.Dynamic` 重跑时 MyGo `styleDiff` 只重算实际变化属性。
4. **子节点**：在 builder 的 `Children` 中用 keyed `ui.For`（key=NodeID）递归构建；key 复用/移动，新 key 构建，离开的 key 销毁并触发清理。
5. **清理**：用 `ui.OnCleanup` 注册节点/行离开或窗口关闭时的清理，与 Session 关闭清理衔接。

#### 7.4.3 样式、控件与渲染细节

- **样式模型**：原生语义 props + Token，不使用 CSS class/字符串。JS 语义名（`bg`/`fg`/`muted`/`accent` 等）由适配器映射到 MyGo `style.Palette` 字段；`ThemeProvider` 支持 `theme` / `accent` / `spacing` / `palette`（含焦点环/圆角/字号覆盖），映射 `ui.Themed` / `ui.NewThemeKey` / `ThemeKey.With`；参考组件库的 Oklch/Oklab 调色在 TS 主题模块计算并输出 hex/hex8，不引入 CSS 表达式。
- **交互态与扩展属性**：`s.Hover / s.Pressed / s.Focused / s.FocusVisible / s.Disabled / s.Checked / s.Enter / s.Exit` 内部只接受常量属性；适配器支持 `shadow`（单/多图层 `s.Shadow(BoxShadow)`）、`fontWeight`、`alignSelf`、`overflow`、`noWrap`、`maxLines`、`wrap`、`cursor`、`placeholderColor`、长度关键字 `w/h/min*/max*: "fill" | "fit" | "auto" | "minContent" | "maxContent"`、定位 `position`/`top`/`right`/`bottom`/`left`/`zIndex` 与 `focusVisible` 状态等。
- **`Content()` / `Render()`**：`Content()` 返回 `ui.View(func(){ ins.Render() })` 赋给 `WindowOptions.Content`；`Render()` 在 MyGo view 构建上下文（`ui.Current()` 有效）中调用 `buildNode(rootRecord)` 创建并返回根元素；初始批次在 UI `Post` 队列中异步应用，错误时切换到原生错误卡片。
- **控制流**：`Show` / `For` / `Dynamic` 当前统一映射为“条件或列表变化 → 修改父记录子节点列表 Signal → `ui.For` 按 key 复用/销毁/构建”；原生 `ui.Show`/`ui.For`/`ui.DynamicOn` 特化作为可选优化保留在后续评估中。
- **UI 线程与调度**：批次经 `UIDispatcher.Post`（真实窗口 `ui.Context.Post` / `Window.Update`，无头 `ui.NewTester` 捕获、`Frame()` drain）在 UI 线程执行；不要假设 `Post` 同步执行，也不要在主线程回调内阻塞等待 `Post` 回调。
- **异步 Close**：`Close()` 先标记 closed、失效 Handle、丢弃迟到事件/op，终止 JS loop，再经 `UIDispatcher.Post` 在 UI 线程逆序执行 disposer、卸载节点、清空 NodeRecord/样式表；`Done()`/`Wait(ctx)` 可等待清理完成。
- **事件与 IME**：原生输入控件通过 `ui.TextInput(*Signal[string])` / `ui.TextArea` 托管文本值，打字与中文 IME 组合不经过 JS 往返；原生改动经 `OnChange` 触发轻量事件异步投递 JS，JS 写回受控值经 revision 防护，避免旧写回覆盖新输入。
- **错误降级**：错误卡片由适配器 builder 实现（错误摘要、细节上下文、重新加载按钮），不依赖 JS 仍可工作；重新加载按钮会重载最近一次成功加载的源码。
- **窗口尺寸**：`windowSize()` 通过 `ui.Context.Size()` + `ui.Watch` 与桥接事件同步窗口尺寸，无 JS 轮询。
- **动画映射**：`enter` / `exit` → `s.Enter` / `s.Exit`；`animate`（曲线或 spring）→ `ui.Animate(&ui.Transition{...})` / `SpringOptions`；`matchId` → `ui.Transition.Match`。JS 只声明目标与过渡意图，插值在原生层完成。
- **图形映射**：`Svg` → `ui.ParseSVG` + `ui.Image`；`Canvas` → 受限命令数组 + 离屏 `ui.NewCanvas` 缓存，尺寸/命令变化才重绘，卸载/Close 释放并计入 `LiveCanvases`；`ShaderBox` → `ui/shader` 白名单预设 + 安全 Uniforms + Go 注入 `Time` 与限帧（≤60fps，尊重 reduced-motion），`blur` 在非加速环境回退 `tint` 填充；自定义 Kage 源码仅 `EngineOptions.TrustCustomShaders` 时允许且 ≤16 KiB。

### 7.5 registry/

- **WidgetFactory**：注册自定义原生控件；工厂在 view 构建期（`ui.Current()` 有效）被调用并返回 builder `func() Element`。`WidgetContext` 提供 `NodeID`、`Prop`、`PropString`、`PropInt`、`PropSignal`（稳定的 `*ui.Signal[any]`）、`OnProp`、`Emit`、`OnDispose`、`Stream`、`SubscribeStream`；响应式 props 在 UI 线程写入，事件经 `Emit` 回到 JS `on*`，卸载/关闭运行 `OnDispose`。
- **ModuleFactory**：为每个 Session 生成宿主能力全局对象与虚拟 JS 模块；工厂签名 `func(HostSession) (map[string]HostFunc, error)`；`HostSession` 提供 `ID()` 与 `OnCleanup(fn)`；导出函数只接受/返回 JSON 兼容值。
- **ServiceFactory**：`RegisterService(specifier, func(HostSession) any)`；每 Session 调用一次 factory 得到 struct 指针/值，扫描导出方法并校验 JSON 形状签名，普通方法包装为 `HostFunc`，首个参数为 `context.Context` 的方法包装为 `AsyncHostFunc`（`HostModule.AsyncHost`，JS 返回 Promise；ctx 由 Script 按 Session 生命周期取消，异步结果在 event loop 上转换/settle）；`Close`/`Dispose` 生命周期钩子不导出并由 Session 清理自动调用；不支持签名（含非首参/返回值/DTO 中的 `context.Context`）在 Load/Reload 报错；specifier 与 Module/Service 共用命名空间并拒绝冲突。
- **Stream**：`Engine.NewStream()` 创建 Engine 私有高频通道；`ID()` 从 1 递增；`Push`/`PushString` 可任意 goroutine 调用；`Subscribe` 回调在调用者 goroutine 同步执行（Widget 侧 `SubscribeStream` 经 UI 调度器投递到 UI 线程）；`Close` 丢弃订阅并使后续推送无操作；订阅 panic 被 recover。
- **隔离**：注册表归属 `Engine`，不同 Engine 的 Widget / Module / Service / Stream 相互隔离。

### 7.6 @mygo-tsx/core（TypeScript 运行时）

- **jsx-runtime**：实现 `jsx` / `jsxs` / `jsxDEV` / `Fragment`；字符串类型 → 原生/自定义节点指令，函数类型 → 组件函数只执行一次；`on*` 属性包装为稳定回调并在节点卸载时移除；非回调函数值/`Signal` 自动识别为响应式 getter；静态属性与样式在挂载期求值并只发送静态值，动态属性写入节点 `dynamic` 清单供适配器裁剪绑定。
- **响应式原语**：`signal`（`get` / `peek` / `set` / `update`，支持自定义 `equals`）、`memo`、`effect`、`batch`、`onCleanup`；运行时依赖追踪，嵌套 effect 由所属 owner 自动清理；检测到响应式更新循环会报错。
- **受控值**：`Input`、`Select`、`Toggle/Checkbox/Switch`、`Tabs`、`Sidebar/List/Table/Tree`、`Split`、`Popover/Dialog/Menu` 的原生交互经 `change` 事件携带 revision 回写 JS，JS 更新 signal 后回流原生；支持第一次设置初始值。
- **控制流**：`Show`（`when` + `fallback`）、`For`（`each` + `key`，JSX 与函数写法等价，按 key 复用、item 引用变化时重建该行）、`Dynamic`（组件类型变化替换子树）。
- **组件与类型**：核心组件集合及完整 `index.d.ts` / `jsx-runtime.d.ts`；`windowSize()` 原生窗口尺寸信号；`widget("Name")` 声明自定义控件标签；`ThemeProvider` 映射原生主题覆盖；动画/图形 props 归并到样式与组件契约。
- **HMR 组件实例与树复用（M1/M2，`packages/core/src/hmr/`、`host/reconcile.ts`、`host/props.ts`、`host/mount.ts`、`store.ts`）**：仅带 kernel 标记的组件 proxy 进入 HMR 路径；实例记录 proxy/props/签名/独立 `renderOwner`/捕获 Provider scope；`host/reconcile.ts` 在父/子重渲时按描述符树复用同类型/同 key host/text 节点（节点 ID/事件 callback ID 保留）、未变子 proxy 与 `Show`/`For`/`Dynamic`/`Provider` 子树，props/key 变化只重渲/重挂受影响实例；旧 renderOwner dispose 执行 effect/`onCleanup`/事件/节点清理（组件渲染抛错保留旧分支并上报，后续修复可恢复）；删除模块清理残留实例；`store.ts` 提供 `createStore`/`StoreProvider`/`useStore` 与 HMR 事务集成；`hmr/state.ts` 提供顶层 state cell；`hmr/kernel.ts` 处理依赖传播、`hot.accept/dispose/data` 与事务回滚。非 HMR 路径保持原有挂载行为。
- **桥接批量**：JS 侧在本地维护节点镜像与操作缓冲，一次 flush 通过 `batchCommit(ops)` 整批提交；控制面与数据面分离，数据面不经过 JS。
- **协议元信息**：导出 `__mygo_tsx_meta__` 仅作诊断，执行前校验由源码头部 magic comment 或 `ModuleSource.Meta` 完成；HMR bootstrap 另含 `format/hmrSchema/entryId/capabilities`。

### 7.7 Go CLI `cmd/mygotsx` 与 Go 工具命令

- `go run ./cmd/mygotsx build [entry] [--outfile <path>] [--module-id <id>] [--hmr | --release]`：默认 esbuild Go API（锁定 `0.28.2`）打包 TSX，`jsx: automatic` + `jsxImportSource: "@mygo-tsx/core"`，输出单文件 ESM；内联 core 虚拟模块；`__mygo_bridge` 与裸说明符保留 external；源码首行写入 `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.4.0"} */`；导出 `__mygo_mount(props)`、`__mygo_dispatch(cbId, payloadJSON)`、`__mygo_export_dev_state`、`__mygo_restore_dev_state`、`__mygo_store_apply/reset`、`__mygo_tsx_meta__` 与默认导出；默认/`--release` 不包含 HMR bootstrap/source map（`--release` 另去掉 devtools helper 导出）。`--hmr`（opt-in，开发期；与 `--release` 互斥）把各本地模块转换为 CJS factory 并输出带 HMR meta（`format:"mygo-tsx-hmr"`, `hmrSchema:1`, `entryId`）的 bootstrap（内嵌 core HMR kernel + 注册表负载 + host externals imports + DevMode source maps）。`--help` / `--version` 提供用法与版本输出。
- `go run ./cmd/mygotsx dev [entry] [--outfile <path>] [--module-id <id>] [--manifest <path>] [--on-reload <command>] [--on-build <command>] [--hmr]`：默认监听入口目录（递归包含本地模块）、去抖重建；失败保留上次成功产物并写 `schema:1`、`mode:"reload"` manifest `{generation, ok:false, error, outfile, entry, moduleId, builtAt}`；成功后写完整 manifest `{schema:1, mode:"reload", generation, ok:true, ...}`；`--on-build` 在每次构建尝试后执行（`MYGO_TSX_RELOAD_OK=1|0`、`_ERROR` 等环境变量），`--on-reload` 仅成功后执行。`dev --hmr` 初始写 HMR bootstrap + 同一 schema v1 的 `mode:"hmr"` 事件，后续写 update 负载/内嵌 `updateManifest`/`sourceMaps` 通知/更新 bootstrap fallback 与 HMR env；失败写 `ok:false` 并保留上次产物。宿主可监听 manifest（`devbridge.FileWatcher`）或通过回调交给 `devbridge.Host.Apply`（HMR 更新事件优先 `Instance.HotUpdate`、失败回退 `Instance.Reload`）。
- 多文件组织：相对静态 import 被 esbuild 打包进单文件；支持解析 workspace 参考组件库（`mygoui-tsx`）的 TSX 源码。
- 配套 Go 工具：`cmd/build-core`（生成/校验 `runtime/*_virtual.js`）、`cmd/verify`（`fast|full` 统一验证）、`cmd/check-drift` + `internal/drift`（只读漂移检查与自测）、`cmd/mygotsx-bindings`（typed service `.d.ts` 生成）。TypeScript 类型检查通过 `go tool tsgo -p tsconfig.json` / `tsconfig.typed-bindings.json`（`go.mod` tool 指令锁定）。仓库不包含 Node CLI、npm 脚本或 `package.json`。

### 7.8 compiler/（可选 Go 子包）

- `TransformTSX(filename, source) ([]byte, []Diagnostic, error)`：封装 esbuild Go API，在内存中完成 TSX → 单文件 ESM（含静态协议头）；`@mygo-tsx/core` / jsx-runtime 为内置虚拟模块，`__mygo_bridge` 与裸说明符保持 external；不读取本地文件系统（相对/绝对路径与 `file:`/`http:`/`data:` 导入被明确拒绝为 `CompileError`）；源码上限 `MaxTransformSourceBytes`（2 MiB）。
- `TransformTSXContext(ctx, filename, source)`：`TransformTSX` + `ctx` 取消 + 源码大小限制。
- `TransformFS(ctx, fsys, entry, packages...)`：从 `fs.FS` 读取 TSX 入口并在内存编译；相对 import 只在传入的 `fsys` 内解析（不读取宿主机任意路径），`@mygo-tsx/core` 内建虚拟模块，`PackageSource` 可为裸说明符（如工作区 `mygoui-tsx`）提供包根 `fs.FS` + 入口；其余裸说明符保持 external 交由运行时，绝对路径/URL scheme 被拒绝；每个文件受 2 MiB 上限约束。
- `LoadTSX(ctx, engine, filename, source, opts)`：编译后交给 `Engine.Load`；编译失败返回结构化 `*protocol.CompileError` 与 `[]Diagnostic`（File/Line/Column/Text），不改动 Engine 状态。
- **HMR 构建（Phase 5 M1–M4）**：`TransformFSHMR(ctx, fsys, entry)` 在 `fs.FS` 内递归解析本地相对 import，按模块输出 `HMRModule{ID(相对路径), Hash, InitHash, Deps, Components, Code(CJS factory)}` 与拓扑顺序，生成单文件 ESM `Bootstrap`（meta format=`mygo-tsx-hmr`、schema 1、entryId/capabilities、core HMR kernel、初始注册表负载、裸 host module externals imports）。组件元数据由词法声明段扫描（`hmr_meta.go`）给出组件段 hash 与 `initHash`；顶层直接命名的 `signal()` 调用由 `hmr_state.go`/CLI 对称注入为 `__mygo_hmr_state(siteId, ...)` state cell（`initHash` 仍基于原始源码）；`@mygo-tsx/core/hmr` 视为内置模块（legacy 构建回退 inert stub）；循环本地 import 明确返回 `CompileError`；不解析 `PackageSource`（参考包视为 host external）。`BuildHMRUpdate(prev, next, generation)` 只发送新增/变化模块 factory，返回经典脚本与 JSON `HMRManifest`（active/updated/removed）；入口变化要求改为 Reload。
- 核心包不导入 esbuild：`go list -deps` 对 Runtime Core 包不包含 esbuild/compiler；需要内存编译的宿主才引入 `compiler/`。

### 7.9 archive/ 与 bindinggen/（可选扩展与工具）

- `archive/`：`.mygopkg` ZIP 格式（`manifest.json`、`ui.js`、可选 `resources/`、`signature.json`）；Ed25519 签名覆盖 `mygo-tsx-package-v1\n || manifest.json 原始字节`；`Create` / `Sign` / `Bytes` / `Write` / `WriteFile` / `Read` / `ReadFile` / `Verify` / `Open` 与 `cmd/mygopkg` CLI（`pack` / `verify` / `keygen`）；`ModuleSource.Archive` + `TrustedKeys` 在 Load/Reload 执行前校验；不存储私钥、不内嵌信任库/证书链/吊销；错误码 `archive`。
- `bindinggen/` + `cmd/mygotsx-bindings`：标准库 `go list` + `go/parser` + `go/types` + `go/importer` 扫描同包 struct 方法，生成 ambient `declare module "host:<name>"` `.d.ts`；支持源码标记 `// mygotsx:service host:<name>` 或 `--bind`，支持 `--check` 确定性校验；不支持类型明确报错，不降级为 `any`；运行时反射绑定与生成器共享类型映射规则。详见 [typed-bindings.md](./typed-bindings.md)。
- `devbridge/`（可选扩展，仅依赖标准库与 Runtime Core 公共 API）：构建器无关的 Dev Bridge 事件单一 schema v1（`mode` 区分 Reload 与 HMR，不保留旧版本兼容）、`Bus` 回调/订阅、`FileWatcher` manifest 轮询（manifest 删除后可恢复）、`Host.Apply`（HMR 更新优先 `Instance.HotUpdate`、失败/不支持回退 `Instance.Reload`）与 `quickstart.Options.Dev`；`mygotsx dev` / `dev --hmr` 是首个接入方，自定义构建器可直接发布同 schema 事件。详见 [hot-reload.md](./hot-reload.md)。

### 7.10 quickstart/（可选便利层）

- `quickstart/` 是独立可选子包（`mygotsx/quickstart`），把单窗口常见生命周期封装成 `RunSource` / `RunBytes` / `RunFile` / `RunFS` 及其 `*E`（返回错误）与 `Prepare*`（返回 `*quickstart.App`，便于 `ui.NewTester`/自定义宿主），内部按 `NewEngine` → `OnEngine` → `Load` → `OnReady` → 结束清理 → `mygo.App.WhenReady` → `NewWindow(Instance.Content())` → `mygo.App.Run()` 执行。
- `Options` 覆盖窗口尺寸/标题/Min/Max/`UseContentSize`、`EngineOptions`、`MountOptions`、`OnEngine`、`MountProps`、`OnReady`、`WindowSetup`、`OnClose`、`Dev`（经 `devbridge.FileWatcher`/`Host.Apply` 应用事件：Reload 事件与初始 HMR bootstrap 走 Reload，HMR 更新事件优先 HotUpdate/失败回退 Reload；失败构建事件保留旧 UI 并回调 `OnResult`/`OnError`）、`Packages`（源码模式裸包 `fs.FS`）、`Context` 与 `OnError`。
- 源码模式（`RunSource`）复用 `compiler.TransformFS`，示例可 `//go:embed src/*.tsx` 实现 fresh clone 无需预构建即可运行；代价是二进制链接 compiler/esbuild。预编译模式 `RunBytes`/`RunFile`/`RunFS` 直接加载 CLI 产物。`quickstart` 依赖 MyGo、Runtime Core 公共 API、`compiler` 与 `devbridge`，不进入 Runtime Core 依赖图；核心/适配层/协议/运行时/reconciler 的边界保持不变。详见 [quickstart.md](./quickstart.md)。

## 8. JS ↔ Go 桥接协议 v1

### 8.1 版本校验

编译产物源码头部携带可静态扫描的元信息：

```text
/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.4.0"} */
```

引擎在执行前校验：`protocolVersion` 主版本必须等于引擎支持版本；`minEngineVersion` 不得高于当前引擎版本（当前 `0.4.0`）；缺失元信息（允许 `ModuleSource.Meta` 补充）、JSON 非法或冲突返回 `ProtocolError`，不执行模块代码。`__mygo_tsx_meta__` 导出仅作诊断。

### 8.2 内置虚拟模块 `__mygo_bridge`

`__mygo_bridge` 由宿主编译并缓存为虚拟 JS 模块，薄封装宿主经 `Runtime.SetGlobal` 安装的原生函数；宿主函数只在 JS goroutine 同步执行，只读写 Session 内存状态与 op 缓冲。函数表：

| 函数 | 概念签名 | 职责 |
| --- | --- | --- |
| `registerStyles` | `(styles: Record<number, StyleSpec>) => void` | 注册静态样式表 |
| `createNode` | `(type: string, props?: Record<string, any>, dynamic?: string[]) => NodeID` | 创建基础节点或已注册 Widget，返回整数句柄；`dynamic` 声明可后续变化的属性 |
| `createText` | `(initial: string, dynamic?: string[]) => NodeID` | 创建文本节点 |
| `setProp` | `(id: NodeID, key: string, value: any, rev?: number) => void` | 更新单个属性 / 样式 ID / 文本 / streamId / 受控值 revision |
| `insertChild` | `(parent: NodeID, child: NodeID, anchor?: NodeID) => void` | 挂载子节点到锚点前；同父重复 insert 为移动 |
| `removeChild` | `(parent: NodeID, child: NodeID) => void` | 卸载子树并递归清理 |
| `addEvent` | `(id: NodeID, event: string, cbId: CallbackID) => void` | 绑定事件（JS 侧维护 cbId → fn） |
| `removeEvent` | `(id: NodeID, event: string, cbId: CallbackID) => void` | 解绑事件 |
| `batchCommit` | `(ops?: Op[]) => void` | 将本轮缓冲的操作一次性提交到 UI 线程（支持空参 flush 或显式 ops 兼容形式） |
| `reportError` | `(message: string, stack?: string) => void` | 内部错误上报（core 捕获异常后上报为结构化错误） |
| `windowSize` / `subscribeWindowSize` | 内部窗口尺寸查询与订阅 | 支撑 `windowSize()` 响应式信号 |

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

约束：

- 单个 `Op` 与单批次数量有上限；越界记录结构化错误并在 DevMode 中断当前任务进入错误态。
- `value` 仅支持 JSON 基础类型、数组、普通对象与整数 `streamId`；函数/闭包/Go 对象不得作为普通属性值传递，回调一律走 `addEvent`。
- 非法 Handle、未知指令、未知属性/Token：DevMode Fail-Fast 返回 `RenderError`；Release 模式合理降级（未知组件占位卡片、非法属性/样式忽略）。
- 同一批内相同属性/子列表的重复更新可合并，写入 Signal 后由 MyGo 统一触发绑定刷新与下一帧重排/重绘。

### 8.4 事件负载

UI → JS 的事件对象为只读普通对象：`{ type, target, value?, x?, y?, key?, modifiers?, ... }`，由 adapter 归一化；JS 回调异常被捕获并上报，不影响后续事件。高频事件/数据不通过此通道（见第 9 节与 Stream 数据面）。

## 9. 并发与线程模型

### 9.1 线程 / goroutine 角色

| 角色 | 数量 | 拥有 / 可访问 |
| --- | --- | --- |
| MyGo UI 线程（或宿主 UI 调度器） | 1 | MyGo 节点树、`ui.Signal`、adapter 全部状态、Session 的渲染侧 Handle 表。MyGo 要求所有 `ui` 操作在主线程；Tester 中“UI 线程”是运行测试的 goroutine，`Tester.Frame()` drain `Context.Post` |
| Session JS goroutine（moejs eventloop） | 每 Instance 1 | moejs Runtime、JS 状态、reconciler 的 JS 侧缓冲与回调表；同一时刻只被一个 goroutine 使用 |
| 宿主业务 goroutine | 若干 | 通过 `RegisterModule` / `RegisterService` 提供的线程安全接口与 Session 交互；数据面流直接对接 Widget |
| 宿主调用 goroutine | 若干 | 调用 `Engine.Load` / `Instance.Reload` / `Close` 等公开 API；不得在 JS 回调所在 goroutine 调用会等待 loop 自身的方法 |

### 9.2 关键规则

1. **单向数据流**：JS 永不直接读写 MyGo 对象，只向 Session 追加 op；adapter 只在 UI 线程执行批次。批次通过 `UIDispatcher.Post(func())` 入队；测试实现用 `ui.NewTester` 捕获的 `Context.Post` + `Tester.Frame()`。
2. **UI → JS 只投递**：原生事件经 `Loop.RunOnLoop` 入队到 JS goroutine；UI 线程不等待 JS 执行结果。
3. **JS → UI 不同步**：桥接函数（含 `batchCommit`）只把批次交给 `UIDispatcher.Post` 后返回，不阻塞等待 UI 线程完成，避免互相等待死锁。
4. **重入规则**：JS 回调中可同步调用宿主模块/服务函数；宿主函数若需回到 UI，必须通过 UI 调度器异步投递。禁止在 JS goroutine / 回调中调用 `Instance.Close()` 或 `Instance.Reload()`（返回结构化 `BridgeError` 或拒绝）。
5. **关闭顺序**：`Close()` 可从任意非 JS goroutine 调用，采用“逻辑失效 + 异步 UI 清理”：标记 closed → 失效 Handle/丢弃新事件与 op → 终止事件循环 → UI 线程逆序执行 disposer、卸载节点、清空 NodeRecord/样式表 → 释放 Runtime 与 Go 引用。`Done()` / `Wait(ctx)` 供宿主等待 UI 清理完成；不要在 UI 线程回调内阻塞等待。
6. **Load / Reload / HotUpdate / Close 串行化**：同一 Instance 同一时刻只允许一个 Load/Reload/HotUpdate/Close 操作进行，使用实例级生命周期锁；`HotUpdate` 在现有 Session 内执行、与 Reload/Close 串行且可在 JS 回调中拒绝；`Content()` / `Render()` 必须在 MyGo view 构建上下文（主线程、`ui.Current()` 有效）调用。
7. **Reload 顺序**：先校验/模块/编译新源码并可选导出/注入显式开发状态（失败保留旧 Session）；随后在缓冲调度器上暂存新 Session 并 Mount（失败丢弃暂存、保留旧 Session/UI）→ 关闭旧 Session（旧 Handle 失效、旧 cleanup 入队）→ 切换新 generation 并提交暂存初始批次（在旧 cleanup 之后入队）→ 替换根视图；提交后的运行期失败进入 Error 态，错误回调切回实例 live error handler。

### 9.3 一次更新的时序

```text
signal.set()
  └─ effect 运行（JS goroutine）
       └─ __mygo_bridge.setProp(...)  → pending 追加
  └─ JS 侧 flush 或 RunOnLoop 任务结束 flush → batchCommit(ops)
       └─ reconciler 校验 → UIDispatcher.Post（Context.Post / Window.Update）
UI 线程（下一帧/Frame）：
  └─ 按序应用 ops → 写 MyGo ui.Signal（文本/属性绑定）→ MyGo 本帧重排/重绘
```

## 10. 内存与生命周期模型

### 10.1 Handle 与所有权

- Handle 由 Session 分配，只在该 Session 有效；跨 Session/关闭后使用返回 `InvalidHandle` / `BridgeError`。
- JS 不持有 Go 对象，Go 不持有 JS 闭包：回调由整数 `cbId` 映射，表在 JS 侧；Session 销毁时整表丢弃。
- 原生资源（事件监听、Widget 实例、流订阅、Canvas 离屏资源、service 生命周期钩子）统一登记 disposer，随节点卸载或 Session 关闭清理。

### 10.2 Instance 状态机

```text
Created ──Load OK──▶ Active ──Reload──▶ Loading ──▶ Active
                       │                  │
                       ├── 运行期错误 ──▶ Error ──Reload──▶ Active
                       │                  │
                       └──── Close ◀──────┴── Load 失败 ──▶ Failed ──▶ Closed
                                                          任何状态 ──Close──▶ Closed
```

- `Error` 状态下实例保留挂载区域并显示原生错误卡片；宿主可 `Reload` 或 `Close`。
- `Closed` 后调用任何方法返回 `ErrClosed`（或幂等语义，按 API 约定）。
- `Instance.Diagnostics()` 返回 `{ID, State, ErrCode, Error, Stats, Reload, HotUpdate}` 一致快照；`Reload` 为 `ReloadStatus`、`HotUpdate` 为 `HotUpdateStatus`；`Stats()` 在 Close 后归零（`ReloadStatus()`/`HotUpdateStatus()` 仍可读取历史）。
- **HMR 状态（M1–M4）**：`Instance.HotUpdate` 不重建 Session/Handle；`Generation` 为单调 HMR 世代（首次成功更新=1；初始 0），失败不推进；`Stats()`/`Diagnostics()` 暴露 HMR 计数；`Reload` 成功重置 HMR 状态并按新源码 meta 更新 capability；旧 ESM 产物调用 `HotUpdate` 返回 stage capability 且可用 `Reload`。`Error` 态在成功且无组件渲染失败的 HMR 更新后清理并恢复（`Adapter.ClearError` + `Session.ClearError`）。`Instance.Store()` 为线程安全 JSON 形状键控容器：跨 HMR/Reload 保留、`Close` 清空、`Reload` 成功提交暂存 overlay、失败丢弃；TSX `createStore`/`StoreProvider`/`useStore` 通过 bridge 同步。

### 10.3 内存上限与回收

| 层级 | 机制 |
| --- | --- |
| 单次/实例任务内存 | moejs `MemoryLimit` + 事件循环 `RebaseAllocation`（默认覆盖整个 run 的保留量 + 分配量）；引擎默认 32 MiB，可配置；超限中断且 JS 不可 catch，实例进入 Error 态 |
| 长对话 / 多卡片 | 宿主对不可见卡片调用 `Close()` 或由宿主保存业务状态后销毁，滚回时重建；当前不提供自动状态快照 |
| Go 侧 | 删除节点、清空 map、置空 Runtime 引用；生命周期测试用 `runtime.GC()` / heap 指标与 goroutine 计数确认可回收 |
| 源码共享 | 同一 Engine 按内容哈希共享重载源码字节（有界 LRU），避免多实例重复拷贝；编译结果由 Engine 级编译缓存共享 |

## 11. 渲染、样式、动画与图形边界

### 11.1 样式

- **样式模型为原生语义 props + Token**：不提供 CSS class 语法、工具类写法或 CSS 字符串解析；JS 只声明语义 props（逻辑像素数值、对齐/方向枚举、颜色 Token/hex），由 adapter 映射到 MyGo `s.Of(attrs...)` / `s.Dynamic(...)` 与 `style` 属性。
- 所有尺寸 / 间距 / 圆角 / 字号使用逻辑像素数字（如 `p={12}`、`radius={8}`）或枚举（`"full"`、`"auto"`），不混用 CSS 字符串单位。
- 语义 Token 对齐 MyGo `style.Palette`；`Palette` 值跟随窗口 `ui.Theme`，局部主题用 `ui.Themed` / `ui.NewThemeKey`。
- 交互态映射 `s.Hover / s.Pressed / s.Focused / s.FocusVisible / s.Disabled / s.Checked / s.Enter / s.Exit`，其内部属性必须为常量；状态切换由引擎解析，不触发 JS 回调。
- 样式按内容哈希缓存共享常量 bundle；动态样式用 `s.Dynamic` / `s.When` / 属性函数绑定；`s.Dynamic` 重跑时 MyGo `styleDiff` 只重算实际变化属性。

### 11.2 动画

- 不向 JS 暴露逐帧 `requestAnimationFrame` 驱动节点坐标；JS 只声明目标状态与过渡意图。
- 声明式动画映射到 MyGo 原生能力：`enter`/`exit` → `s.Enter`/`s.Exit`；数值/样式过渡 → `ui.Animate(&ui.Transition{...})` 与 `SpringOptions`（支持曲线或 spring 预设/物理参数）；`matchId` → `ui.Transition.Match` 共享元素过渡（配合 `position`/`size`/`fly`/`scaleContent`）。
- 动画属性可写在 `style` 内或作为组件顶层属性；默认支持 reduced-motion；当前未暴露 JS 数值 `Animated` 对象、时间轴/关键帧编排 API（`ui.Timeline`/`ui.Keyframes`/`ui.Loop`/`ui.OnFrame`）或 `Draggable` 手势。
- `matchId` 仅在共享元素同时出现在同一帧（如 `Show` 分支切换）时生效，元素需具有相等的 `matchId` 与过渡配置。

### 11.3 图形

- `Svg`：映射 `ui.ParseSVG` + `ui.Image`，只解析标记字符串，不读取外部文件/网络；保留 SVG 自身颜色/尺寸。
- `Canvas`：映射 `ui.NewCanvas` + `Canvas.Draw`/`Bitmap` + 离屏缓存；命令数组在 UI 线程校验为受限操作（命令上限 1024 条、嵌套 clip 8 层、路径 64 KiB、文本 4 KiB；画布尺寸 1..2048 且面积 ≤ 4M 像素）；仅命令/尺寸变化才重绘，卸载/Close 释放；DevMode 非法操作返回 `RenderError`，Release 尽量降级。
- `ShaderBox`：MyGo 提供 `ui/shader`（Kage 风格 shader）而非内置 `ShaderBox` 控件，adapter 包装为受控产品表面：默认只允许白名单预设 `shimmer` / `wave` / `meshGradient` / `blur` 与安全 Uniforms 白名单（`speed` / `amplitude` / `frequency` / `blur` / `colorA` / `colorB` / `colorC` / `tint` / `highlight`）；Go 在 `Draw` 注入 `Time`、请求帧率 ≤60fps、尊重 `ReducedMotion`；`blur` 在 `!Accelerated()` 环境回退 `tint` 填充；自定义 Kage 源码仅 `EngineOptions.TrustCustomShaders=true` 时编译且限制 ≤16 KiB。

### 11.4 归档与诊断

- **签名归档**：见 7.9 与 [security.md](./security.md)；`Instance.Reload` 会重新校验同一归档来源，拒绝篡改并保留旧 Session。
- **错误卡片与诊断**：原生错误卡片保留标题/消息/重新加载按钮与可访问名称，追加错误类别、节点/组件路径/属性、编译位置、超时/内存摘要、截断 JS 栈，以及 Reload 世代/尝试计数和最近成功/失败 Reload；DevMode 显示完整诊断，Release 降级为类别与紧凑 Reload 摘要。`Instance.Diagnostics()` 提供状态/错误码/`ReloadStatus`/统计快照。

## 12. 安全模型、错误与容错

### 12.1 威胁模型

不可信输入包括：第三方编译产物、动态下发的 TSX 源码、AI 生成的 TSX 源码、被篡改的 `dist/ui.js` 或归档包。假设宿主 Go 代码与宿主显式授权的模块/服务可信。

| 威胁 | 缓解 |
| --- | --- |
| 死循环 / 重计算 | 单次执行超时 + 中断；超时后实例进入 Error 态 |
| 内存炸弹 | `MemoryLimit` + 事件循环 rebase；超限中断且脚本无法 catch |
| 越权访问文件 / 网络 / 进程 | 默认无此类全局；仅通过 `RegisterModule`/`RegisterService` 显式授权，宿主函数自行做参数校验与路径限制 |
| 动态代码逃逸 | 可配置禁用 `eval` / `new Function` 或限制动态源码长度 |
| 事件风暴 / 指令洪水 | 批次与队列上限；超出则记录结构化错误并进入错误策略 |
| 跨实例污染 | 每实例独立 Runtime、Handle 表、回调表；不可变编译产物仅共享代码 |
| 错误导致宿主崩溃 | reconciler 与 adapter 捕获 JS 异常与内部 panic（recover）；桥接函数不 panic |
| 不可信归档 | 执行前 Ed25519 校验、清单与资源哈希绑定、路径/条目/解压大小限制 |
| 图形资源滥用 | Canvas/Shader 参数与尺寸上限；自定义 shader 需显式信任开关 |

### 12.2 错误分类

| 类型 | 来源 | 宿主可见信息 |
| --- | --- | --- |
| `CompileError` | CLI / compiler 转译或模块加载语法错误 | 文件名、行列、消息、源码片段 |
| `ProtocolError` | 版本不匹配、元信息缺失/冲突、非法指令 | 期望/实际版本、原因 |
| `RuntimeError` | JS 异常、模块构建/服务绑定错误 | 错误名、消息、JS 栈、阶段/上下文 |
| `TimeoutError` | 执行超时 | 阶段（加载/回调）、耗时 |
| `MemoryLimitError` | 内存超限 | 限额、已用、JS 栈 |
| `BridgeError` | 非法 Handle、参数不合法、在 JS 回调中调用 Close/Reload | 指令、Handle、原因 |
| `RenderError` | adapter / 原生控件失败、DevMode 校验失败 | 节点类型、节点 ID、属性、组件路径、底层错误 |
| `archive`（`*archive.Error`） | 归档格式/签名/完整性/路径校验失败 | 校验阶段、文件/条目、原因 |

### 12.3 错误边界

- 加载失败或运行期异常时，adapter 在实例区域切换到原生错误卡片（错误摘要 + 重新加载按钮 + 诊断细节）；已挂载的其他实例不受影响。
- DevMode 开启时：未知组件/属性/Token/动画/图形配置 Fail-Fast，返回含组件路径的结构化错误，便于开发者与代码生成工具定位。
- Release 模式：尽量降级（未知组件占位、跳过非法属性并记录错误），不显示敏感细节。
- 宿主可用 `Instance.Err()` 获取原始结构化错误、`protocol.CodeOf(err)` 分类，用 `Instance.Diagnostics()` 获取一致性快照。

## 13. 组件体系与 MyGo 映射

| 分组 | 组件 | 对应 MyGo 能力（基于锁定 `v1.0.0-beta.17` 核对） |
| --- | --- | --- |
| 布局容器 | `Box`、`Column`、`Row`、`ScrollView` | `ui.Box`、`ui.Column`、`ui.Row`、`ui.ScrollView` |
| 布局容器 | `Grid`、`Split`、`Tabs`、`TabsBase`、`Sidebar` | `ui.Box` + style Grid Tracks（`s.Columns`/`s.Rows` 等）；`ui.Split*`；`ui.Tabs` / `ui.TabsBase`；`ui.Sidebar` |
| 动态控制 | `Show`、`For`、`Dynamic` | 通过子节点列表 Signal + keyed `ui.For` 渲染；原生 `ui.Show`/`ui.For`/`ui.DynamicOn` 特化为后续可选优化 |
| 基础与表单 | `Text`、`Button`、`ButtonBase`、`Input`、`Select`、`ComboboxBase`、`Toggle`、`Checkbox`、`Switch`、`RadioGroup`、`RadioBase`、`Slider` | `ui.Text`、`ui.Button`/`ui.ButtonBase`、`ui.TextInput`/`ui.TextArea`（无 `ui.Input` 类型）、`ui.Select`/`ui.ComboboxBase`、`ui.Toggle`/`ui.Checkbox`/`ui.Switch`、`ui.RadioGroup`/`ui.RadioBase`、`ui.Slider` |
| 无样式原语 | `CheckboxBase`、`SwitchBase`、`ToggleBase` 等 | `ui.CheckboxBase`/`ui.SwitchBase`/`ui.ToggleBase` 及对应 base 原语 |
| 数据控件 | `List`、`Table`、`Tree` | `ui.List`、`ui.Table`、`ui.Tree`（虚拟化原生控件） |
| 视觉/反馈 | `Icon`、`Image`、`Badge`、`Spinner`、`Divider`、`Progress`、`Toast`、`Shortcut` | `ui.Icon`、`ui.Image`（仅 data URL/SVG 标记，不读本地路径）、`ui.Badge`、`ui.Spinner`、`ui.Divider`、`ui.ProgressBar`、`Context.AddToast`、`ui.Shortcut` |
| 叠加与菜单 | `Popover`、`PopoverBase`、`Dialog`、`DialogBase`、`Menu` | `ui.Popover*`、`ui.Dialog*`、`ui.PopoverMenuButton`（窗口内菜单） |
| 视觉图形 | `Svg`、`Canvas`、`ShaderBox` | `ui.ParseSVG` + `ui.Image`；`ui.NewCanvas` + `Canvas.Draw`/`Bitmap`；`ui/shader` 包装（无内置 `ui.ShaderBox` 控件） |
| 主题 | `ThemeProvider` | `ui.Themed` / `ui.NewThemeKey` / `Theme.WithAccent` / `Spacing` |

补充：MyGo 自定义控件没有 `ui.View` 接口，统一为在当前 view 构建上下文创建 `ui.Element` 的 builder；`Image` 的本地路径限制属于 adapter 策略，不是 MyGo API 强制。参考组件库在 `@mygo-tsx/core` 原语之上实现主题 Token、Headless 行为与样式层，不改变核心组件契约。

## 14. 扩展、集成与公开 API 摘要

### 14.1 Go 公开 API

```go
package mygotsx

type EngineOptions struct {
    MaxMemoryBytes     int64         // 单实例 JS 内存上限；0=默认 32 MiB，负值=不限
    ExecTimeout        time.Duration // 单次同步任务/回调超时；默认 2s
    DevMode            bool          // 未知组件/属性/Token/动画/图形配置 Fail-Fast
    DisableEval        bool          // 禁用 eval / new Function
    MaxDynamicSource   int           // 动态代码源码长度上限；0=默认，负值=不限
    TrustCustomShaders bool          // 允许 ShaderBox 自定义 Kage 源码（默认 false）
}

func NewEngine(opts EngineOptions) *Engine
func (e *Engine) RegisterWidget(name string, factory WidgetFactory) error
func (e *Engine) RegisterModule(specifier string, factory ModuleFactory) error
func (e *Engine) RegisterService(specifier string, factory ServiceFactory) error
func (e *Engine) NewStream() *Stream
func (e *Engine) Load(ctx context.Context, src ModuleSource, opts MountOptions) (*Instance, error)

type MountOptions struct {
    ID    string         // 实例标识（宿主日志）
    Props map[string]any // 传给 __mygo_mount(props) / App(props) 的 JSON 值
}

type ModuleSource struct {
    Name        string
    Source      []byte
    File        string
    Meta        *protocol.Meta
    Archive     []byte
    TrustedKeys []ed25519.PublicKey
}

func FromBytes(src []byte) ModuleSource
func FromBytesNamed(name string, src []byte) ModuleSource
func FromFile(path string) (ModuleSource, error)
func FromArchiveBytes(data []byte, trustedKeys ...ed25519.PublicKey) (ModuleSource, error)
func FromPackageFile(path string, trustedKeys ...ed25519.PublicKey) (ModuleSource, error)

func (ins *Instance) ID() string
func (ins *Instance) Content() *ui.Content
func (ins *Instance) Render() ui.Element
func (ins *Instance) Reload(ctx context.Context, src ModuleSource) error
func (ins *Instance) Close() error
func (ins *Instance) Done() <-chan struct{}
func (ins *Instance) Wait(ctx context.Context) error
func (ins *Instance) Err() error
func (ins *Instance) Stats() InstanceStats
func (ins *Instance) Diagnostics() InstanceDiagnostics
```

补充说明：

- `ModuleSource` 支持内存字节、文件与签名归档；执行前协议元信息来自静态 header 或 `ModuleSource.Meta`，不从 JS 导出对象读取。
- `Content()` / `Render()` 在主线程 / view 构建期调用；`Close()` 采用逻辑 Handle 立即失效 + JS loop 终止 + UI cleanup 异步投递，不保证返回前节点已从窗口移除；需要等待时使用 `Done()` / `Wait(ctx)`。
- `WidgetFactory` 返回 builder `func() ui.Element`（在 view 构建期调用）；`ServiceFactory` 返回 struct 指针/值，工厂每 Session 调用一次。
- 可选编译器 API（`compiler/` 子包）：

```go
func TransformTSX(filename, source string) ([]byte, []Diagnostic, error)
func TransformTSXContext(ctx context.Context, filename, source string) ([]byte, []Diagnostic, error)
func LoadTSX(ctx context.Context, engine *mygotsx.Engine, filename, source string, opts mygotsx.MountOptions) (*mygotsx.Instance, error)
```

### 14.2 宿主模块注入示例

```go
e.RegisterModule("host:files", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
    sess.OnCleanup(func() { /* Session 关闭或 Reload 清理 */ })
    return map[string]mygotsx.HostFunc{
        "openPath": func(args []any) (any, error) { /* 校验参数与权限 */ },
    }, nil
})
```

实现说明：`RegisterModule` 在 Session 创建时按工厂生成宿主导出，经按 Session 随机命名的全局对象安装，并由虚拟 JS 模块在顶层捕获和删除该全局后导出受控函数。TSX 侧 `import { openPath } from "host:files"`；裸说明符由 CLI/compiler 保留 external，由运行时 Resolver 解析。所有导出由宿主负责线程安全、参数校验与权限限制。

### 14.3 自定义控件与数据面示例

```go
e.RegisterWidget("TerminalView", func(ctx mygotsx.WidgetContext) (func() ui.Element, error) {
    term, err := terminal.New(terminal.Options{})
    if err != nil {
        return nil, err
    }
    ctx.OnDispose(func() { _ = term.Close() })
    ok := ctx.SubscribeStream(uint32(ctx.PropInt("streamId")), func(data []byte) {
        term.Feed(data) // UI 线程回调，不经过 moejs
    })
    _ = ok
    return func() ui.Element { return terminal.View(term) }, nil
})
```

TSX 侧重控件只传 `streamId` / `sourceId` 等整数句柄，终端输出、表格分页流等由 Go 侧直接喂给控件，不经过 JS。自定义控件的 `label` prop 是控件自身数据，适配器不会再用它覆盖控件返回元素的无障碍名称；需要显式名称时在元素上调用 `.Label(...)`。

### 14.4 运行时编译与修复循环

```text
TSX 源码字符串（编辑器 / 生成器 / 模型输出）
  └─ compiler.TransformTSX / LoadTSX（内存编译，虚拟 @mygo-tsx/core，不读本地文件）
  └─ Engine.Load（沙箱、限额、协议校验）
  └─ Instance.Content()（整窗）或 Instance.Render()（宿主容器内）嵌入
  └─ 失败 → CompileError / RenderError / RuntimeError（结构化）
       → 宿主可回传重试或重建
  └─ 交互 → RegisterModule / RegisterService 暴露的宿主能力
```

宿主可对不可见界面调用 `Close()` 并在需要时重建；当前不提供自动快照，持久化由宿主负责。

## 15. 测试策略与质量门禁

| 层级 | 内容 | 工具 |
| --- | --- | --- |
| 单元测试 | protocol 校验/Op 类型、Handle 生命周期、signal/effect 依赖追踪、样式哈希/映射、registry/service/stream、core/mygoui JS 行为 | `go test`（含 Go+moejs 执行的 `go test ./packages/core/test ./packages/mygoui-tsx/test`） |
| 协议/桥接测试 | 指令流与错误码；虚拟模块/宿主模块隔离 | Go 测试 |
| 集成测试 | 真实编译 TSX 产物后经 `ui.NewTester` 加载、点击、输入、控制流切换、主题、图形与错误恢复 | `go test`（不依赖显示器） |
| 生命周期测试 | 反复 Load/Close、Reload 后 Handle 表归零、无 goroutine/监听泄漏、后台恢复 | `go test`、`-race`、opt-in 指标 |
| 容错测试 | 语法错误、版本错误、事件抛错、死循环超时、内存超限、非法 Handle、归档篡改 | Go 测试 |
| 并发测试 | 多实例并发加载更新、关闭与事件竞态、流推送 | `go test -race` |
| 真实窗口 smoke | GPU 截图、真实 pointer/key/text/IME、Reload/Close、真实窗口尺寸变化 | MyGo automation 插件，显式 opt-in |
| 性能基准 | 加载耗时、桥接延迟、实例内存、页面/主题切换、Reload 长稳 | 无头 Tester 计时 / opt-in `MYGO_TSX_*_METRICS` |

质量门禁：

- 本地合并前：`gofmt` / `go vet`、核心单测与集成测试、示例类型检查与构建、涉及并发时 `go test -race`。
- 协议变更必须同步更新 `protocol/`、TS 类型与兼容性说明，并按破坏性程度提升 `protocolVersion` 主版本或保持兼容新增。
- 升级 MyGo / moejs 必须单独提交并通过完整 adapter 集成测试，在 `CHANGELOG.md` 说明。
- CI 工作流仅手动触发（`workflow_dispatch`），用于跨平台无头回归；日常开发与发布前以本地验证命令为准，不等待或触发 CI。
- 完整命令见 [development.md](./development.md) 与 [testing-and-performance.md](./testing-and-performance.md)。

## 16. 风险与缓解

| 风险 | 等级 | 缓解 |
| --- | --- | --- |
| MyGo beta API 变动导致 adapter 频繁修改 | 高 | 锁定 tag；adapter 内集中封装；`ui.NewTester` 契约测试；升级单独提交 |
| moejs alpha API 变动 / bug | 中高 | `runtime/` 内隔离；固定版本；事件循环与中断行为专项测试；保留替换引擎的接口边界 |
| 线程模型复杂或批次乱序 | 高 | 明确所有权规则（第 9 节）；JS 侧单写、UI 侧单写、单向投递；`-race` 与竞态测试 |
| 中文 IME / 受控输入体验 | 中高 | 输入值托管原生；`OnChange` 异步通知 JS；受控 revision 防旧写回覆盖；轻量事件不逐键穿越重计算 |
| 高频更新导致批次过大或掉帧 | 中 | JS 侧 batch 合并、同属性覆盖去重、静态节点裁剪动态绑定；批次上限；高频数据直通控件 |
| 信号读写时机违反 MyGo 约定 | 中 | 属性读取只放在绑定函数 / `s.Dynamic`，写入只在 UI 线程 `Post` 批次；测试用 `Tester` 断言验证 |
| 对 MyGo API 理解偏差 | 中 | 以本地模块源码与 `ui/doc.go` 为准逐项核对，产出验证记录；未实测 API 不写入代码契约 |
| esbuild 子包增大二进制 | 低 | 独立可选子包；Runtime Core 与 CLI 构建不依赖 |
| 样式表达力边界 | 中 | 明确逻辑像素 + 原生语义 props + Token；图形逃生舱按 MyGo 原语评估 |
| 过早抽象 / 脱离真实需求 | 中 | 以参考示例与真实宿主集成需求驱动；组件与扩展按阶段验证 |
| 大型界面内存超过目标 | 中 | 已记录 Session 内存归因与预算；持续优化动态绑定裁剪、原生控件与原语复用；不把局部结果外推为普遍保证 |

## 17. 版本与兼容策略

- **协议版本**：`protocolVersion` 主版本与引擎绑定；破坏性变更（指令语义、参数含义）必须升主版本；`minEngineVersion` 阻止旧引擎加载新产物；新增可选指令在旧引擎上应被明确拒绝（`ProtocolError`）。
- **引擎版本**：语义化版本 `v0.x.y`；v0.x 阶段允许破坏性变更，但必须在 `CHANGELOG.md` 与迁移说明中标注；当前 `0.4.0`，协议 v1。
- **依赖锁定**：`go.mod` 唯一固定 Go 版本、MyGo / moejs / esbuild Go module 与 `tool`（包括 `tsgo`）；仓库不再有 `package.json` / `package-lock.json`；升级需通过契约测试。
- **发布物**：Go 模块（Runtime Core 与可选 compiler/archive/bindinggen）、Go CLI 命令（`cmd/mygotsx` 等）、TSX 源码/类型声明（`packages/core`、`packages/mygoui-tsx`，虚拟模块/工作区包而非 npm 发布物）、文档与示例。
- **兼容说明**：旧版本构建产物在 `minEngineVersion` 不高于当前引擎时可继续加载；新特性 props 在旧引擎上可能被忽略或降级，需按 `CHANGELOG.md` 迁移说明重建。

## 18. 附录：Phase 0 假设验证结论与当前实现摘要

### 18.1 Phase 0 假设验证结果（已回填）

详细实验记录见 `docs/notes/phase0-validation.md`、`docs/notes/mygo-api-check.md`、`docs/notes/dependencies.md`。

1. **MyGo 容器承载外部视图**：MyGo 没有外部可实现的 `ui.View` 接口；外部组件以 builder `func() ui.Element` 在当前 view 上下文嵌入，整窗用 `ui.View(func()) *ui.Content` 赋给 `WindowOptions.Content`；跨 goroutine 调度入口为 `ui.Context.Post` / `mygo.Window.Update`；Tester 由 `Frame()` drain。
2. **`ui.Signal` 细粒度更新**：属性均接受值 / `*Signal` / `*Memo` / `func() T` 绑定，结合 `s.Dynamic`/`s.When`、`ui.For`/`ui.OnCleanup` 采用 NodeRecord 描述符渲染器通用化，无需逐控件手写响应式管道。
3. **`ui.NewTester` 测试能力**：`ui.NewTester(view func(), w, h)` 可覆盖嵌入实例、输入、点击、Show/For 切换；不验证真实窗口/GPU/OS 输入法/主线程循环。
4. **moejs 事件循环与内存限制**：真实 API 含 `Run/Start/Stop/StopNoWait/Terminate/Interrupt/RunOnLoop/Hold/NewPromise`；超限返回 `*InterruptedError` 内含 `*MemoryLimitError` 且 JS 不可 catch；中断后需 `ClearInterrupt`。
5. **moejs 虚拟模块注入**：Resolver 只返回 JS `*Module`；`__mygo_bridge` 与宿主模块经 `Runtime.SetGlobal` 注入 `NativeFunc` 全局对象并由虚拟模块包装。
6. **`s.Of` 样式缓存与 Palette**：常量 bundle 可共享；动态属性用 `s.Dynamic`/`s.When`/属性函数；真实 Palette 字段为 `Background/Text/TextMuted/...`（非 `bg/fg/muted`）；状态属性仅常量。
7. **静态元信息**：协议导出值不能在 `Load` 前读取（moejs `Module.Exports()` 仅返回导出名）；因此采用源码头部 magic comment/sidecar 在 Compile/Link/Load 前校验。
8. **异步关闭**：`Close()` 的 UI 清理经异步 `Context.Post` 投递，不能在 UI 线程回调内同步等待；由此确立“逻辑失效 + 异步清理 + `Done()`/`Wait()`”关闭语义。

### 18.2 当前实现要点与设计偏差

- **虚拟模块内嵌**：`runtime` Resolver 同时提供 `__mygo_bridge`、`@mygo-tsx/core`、jsx-runtime、hmr 与 Engine 注册的宿主模块；core 虚拟源码由 `go run ./cmd/build-core` 同步为 `runtime/*_virtual.js` 并 `go:embed`；Go CLI 产物内联 core，仅保留 `__mygo_bridge` import。
- **批处理与静态绑定**：`Op` 包含 `registerStyles`、`dynamic` 清单与受控值 `rev`；core 一次 flush 通过 `batchCommit` 整批提交；adapter 对静态属性直接赋值、仅对动态属性建立 Signal 绑定；`windowSize()` 经原生信号与事件同步。
- **错误与 DevMode**：错误卡片由 adapter builder 实现（原生摘要、诊断上下文与重新加载按钮），未改用 `ui.Errored`；DevMode 校验未知组件/属性/Token/动画/图形配置并带 `RenderError.Path`；HMR DevMode 错误通过 source map 映射为 `RuntimeError.Location`/`MappedStack` 并在错误卡片显示 TSX 位置；Release 合理降级且不映射/不泄露。
- **扩展机制**：`RegisterWidget` 具备响应式 props、`Emit`、`OnDispose` 与流订阅；`RegisterModule` 按 Session 绑定并在虚拟模块顶层捕获/删除随机全局；`RegisterService` 反射绑定 struct 方法（普通同步 `HostFunc`，首参 `context.Context` 自动异步 `AsyncHostFunc`/Promise 并在 Close/Reload 取消），`cmd/mygotsx-bindings` 生成一致 `.d.ts`（异步方法省略 ctx、返回 `Promise<T>`）；`Stream` 数据面不经过 moejs。
- **热重载**：`Instance.Reload` 采用两阶段换装（暂存新 Session、失败回滚保留旧 Session/UI、提交后运行期错误进入 Error 态并切回 live error handler）；`mygotsx dev` 提供监听、重建、`schema:1`（`mode:"reload"`）manifest 与 `--on-build`/`--on-reload` 通知，`dev --hmr` 在同一 schema v1 下提供 `mode:"hmr"` 增量事件/update 负载/source map 通知；`devbridge/` 提供构建器无关 Dev Bridge 单一 schema v1（`Host.Apply` 优先 HotUpdate/回退 Reload）；显式粗粒度开发状态快照/注入已支持；Phase 5 M1–M4 opt-in 同 Session HMR（组件树复用/state cell/Instance store/Provider/依赖传播/静态样式快刷/source map/opt-in DevTools 快照/CLI `dev --hmr`/发布剥离/真实窗口 smoke）已支持；原生 DevTools 面板/overlay 与正式路由/storage 包仍属后续规划。
- **分发与图形**：`.mygopkg` + Ed25519 校验、`ModuleSource.Archive`/`TrustedKeys`、`mygopkg` CLI 已实现；声明式动画与 `Svg`/`Canvas`/`ShaderBox` 映射已按真实 MyGo API 落地；细节与历史验证见 `docs/notes/phase3-validation.md` 等内部记录。
