# 开发指南

面向在 mygo-tsx 仓库开发或接入 TSX 界面的开发者：工程结构、多文件约定、类型解析、构建/热重载、验证与测试、诊断/错误处理与排查。版本与路线图见 [README.md](../README.md) 与 [03-roadmap.md](./03-roadmap.md)。

## 1. 工程结构

```text
mygo-tsx/
├── go.mod / go.sum · mygotsx.go  # module mygotsx；公开 API：Engine / Instance / ModuleSource / MountOptions
├── protocol/ runtime/ sourcemap/ reconciler/   # 协议/错误、moejs 封装、Source Map、Session/事件
├── adapter/mygo/ registry/       # MyGo 渲染适配（含错误卡片）、Widget/Module/Service/Stream
├── compiler/ archive/ devbridge/ quickstart/   # 可选子包：内存编译、归档、Dev Bridge、高层入口
├── bindinggen/ + cmd/mygotsx-bindings/         # typed service .d.ts 生成器
├── cmd/ · internal/drift/        # mygotsx CLI、build-core、verify、check-drift、mygopkg、生成器（bridge/component/style/native/icon）；漂移检查与自测
├── packages/                     # core（@mygo-tsx/core）与 mygoui-tsx（参考组件库）；非 npm 包
├── examples/ · docs/             # 示例（counter/workbench/.../gallery）与文档中心、内部记录 docs/notes/
```

- 分层与依赖规则见 [02-architecture.md](./02-architecture.md)。
- `runtime/*_virtual.js` 由 `go run ./cmd/build-core` 从 `packages/core/src` 生成并内嵌；**改 core 源码后必须同步提交**，`-check` 校验。
- `packages/core` 源码入口 `src/index.ts`/`src/jsx-runtime.ts`，类型入口 `index.d.ts`/`jsx-runtime.d.ts`；`@mygo-tsx/core`（含子路径）与 `mygoui-tsx` 是**虚拟模块 / tsconfig `paths` 说明符，不是 npm 包**，打包时内联，编译不依赖 `node_modules`。
- 示例默认嵌入 `src/*.tsx` 由 `quickstart.RunSource`/`compiler` 启动时编译（`launcher`/`gallery`/`smoke-window` 用底层 API）；`dist/` 是 gitignored 产物，按需 `go run ./cmd/mygotsx build` 生成，测试构建到临时文件。`quickstart/` 为可选便利层，见 [getting-started.md](./getting-started.md)。

## 2. 多文件 TSX 编写约定

按“组件/页面拆分”组织多文件 TSX，Go CLI 与 `compiler/` 的 esbuild 自动打包相对静态 import：

- 每个组件/控件/页面独立文件（`components/<name>.tsx`、`pages/<id>.tsx`），共享 hooks/工具/类型独立成模块；
- 内部统一**相对静态 import**（`./components/Sidebar`、`../utils`），目录 `index.ts` barrel 汇总导出；公共包入口 `src/index.ts`（同步维护 `.d.ts`）；
- 相对 import 的 `.ts`/`.tsx` 由 esbuild 打包为单文件 `ui.js`；避免把组件、页面、示例数据与测试堆进单个大文件；类型检查覆盖 `examples/**/*.tsx`、`packages/core/src/**/*.ts` 与参考组件库。

> 命名：TSX 中 `key` 仅用于列表 key；`Shortcut` 按键名用 `keyName`/`hotkey`。宿主模块说明符用裸说明符（如 `host:xxx`），在 CLI/compiler 中保持 external。

## 3. tsconfig 与 VS Code 类型解析（TS2875）

根目录 `tsconfig.json` 固定 `jsx: "react-jsx"`、`jsxImportSource: "@mygo-tsx/core"`、`moduleResolution: "Bundler"`、`strict: true`、`noUnusedLocals`/`noUnusedParameters: true`、`noEmit: true`，`include` 覆盖 `examples/**/*.tsx`、`examples/**/*.d.ts`、`packages/core/**/*.d.ts`、`packages/core/src/**/*.ts` 与参考组件库源码/类型。`paths`（**纯 TypeScript 类型别名，不是 npm 包解析**）：`@mygo-tsx/core` → `./packages/core/index.d.ts`、`@mygo-tsx/core/jsx-runtime` → `./packages/core/jsx-runtime.d.ts`、`mygoui-tsx` → `./packages/mygoui-tsx/index.d.ts`；`@mygo-tsx/core/hmr` 类型在 `packages/core/hmr.d.ts`。

- VS Code TS Server 打开示例 TSX 即可解析 JSX 类型，不出现 `TS2875`；`paths` 不使用 `node_modules`；Go 编译器解析为内嵌虚拟模块或工作区包源码。
- 类型检查：`go tool tsgo -p tsconfig.json`（示例 + core/mygoui 源码）；`tsgo` 版本由 `go.mod` 的 `tool` 指令锁定，无需安装 `typescript`/`tsc`；`tsconfig.typed-bindings.json`（`skipLibCheck: false`）严格校验生成声明，已纳入 `verify fast|full`；改 core/参考组件库源码后需类型检查并 `go run ./cmd/build-core`。
- 宿主模块/服务（如 `host:calculator`）类型用 ambient `.d.ts`：入口 TSX 顶部加 `/// <reference path="./host-bindings.d.ts" />` 并确保 include 覆盖；生成命令见 [typed-bindings.md](./typed-bindings.md)。

## 4. 本地验证与测试

不要运行/等待/触发 GitHub Actions CI（`ci.yml` 仅 `workflow_dispatch` 手动触发）。完整步骤/参数/漂移检查见 [verification.md](./verification.md)；最常用：

```sh
go run ./cmd/verify fast    # 日常快速反馈（默认）
go run ./cmd/verify full    # 发布前完整验证
go run ./cmd/check-drift    # 只读漂移检查（契约/版本/文档计数/解耦守卫/链接）
go run ./cmd/build-core     # 同步 runtime/*_virtual.js
```

真实窗口 smoke 与性能/长稳指标默认 opt-in，测试分层、开关与口径见 [testing-and-performance.md](./testing-and-performance.md)。

### 4.1 无头集成测试要点

`ui.NewTester(view, w, h)` 在 CPU 渲染器中构建界面；用真实 Go CLI（`go run ./cmd/mygotsx build`）构建 TSX 到临时文件，`Engine.Load` 后以 `Click`/`Focus`/`Type`/`Frame`/`Advance`/`Resize` 驱动并断言文本、无障碍树与像素。参考：`examples/counter/counter_test.go`、`examples/typed-bindings/typed_bindings_test.go`。

- 每次 `Engine.Load` 用独立 `Instance`；view 回调调 `ins.Render()`；`Click`/`Focus` 按可访问名称定位，断言用 `tt.HasExactText`/`tt.Texts()`；`Close()` 后先 `tt.Frame()` 排空清理再等 `ins.Done()`。
- 用条件等待（`tt.Frame()` + 截止时间 + 检查 `ins.Err()`），禁止固定 `sleep`；仓库示例共用 `mygotsx/internal/testwait`（`Wait`/`ClickAndWait`/`WaitFrames`/`WaitClose`）；失败先看 `ins.Err()` 与 `tt.Texts()`。

```go
// out 由 go run ./cmd/mygotsx build ... --outfile out 生成
src, err := mygotsx.FromFile(out)
eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "counter-test"})
if err != nil { t.Fatal(err) }
tt := ui.NewTester(func() { ins.Render() }, 520, 480)
defer tt.Close()
wait("initial render", func() bool { return tt.HasExactText("mygo-tsx Counter") }) // 条件等待见 counter_test.go
if err := tt.Click("Increment"); err != nil { t.Fatal(err) }
wait("increment", func() bool { return tt.HasExactText("Count: 1") })
if err := ins.Close(); err != nil { t.Fatal(err) }
tt.Frame()
```

## 5. 构建与热重载流程

### 5.1 嵌入式 TSX 源码（示例默认）

```go
//go:embed src/*.tsx
var source embed.FS

// main 中：quickstart.RunSource(source, "src/ui.tsx", quickstart.Options{Title: "Demo", Width: 480, Height: 420})
```

- `quickstart.RunSource` 调 `compiler.TransformFS`：Go esbuild 启动时编译；`@mygo-tsx/core` 及子路径为内建虚拟模块，相对 import 只从传入 `fs.FS` 读取，`host:*` 与 `__mygo_bridge` 保持 external；`mygoui-tsx` 是工作区包说明符；`Options.Packages` 可打包工作区/本地包；源码/文件上限 2 MiB。
- 预编译/可控 production 分发用 `RunBytes`/`RunFile`/`RunFS`；`quickstart` 链接 compiler（esbuild），对体积敏感时用底层 `mygotsx` API 或预编译工作流（见 [getting-started.md](./getting-started.md)）。

### 5.2 单次构建（Go CLI 预编译）

```sh
go run ./cmd/mygotsx build <entry.tsx> --outfile dist/ui.js [--module-id <id>]
```

- esbuild Go API（锁定 `0.28.2`）打包 TSX（`jsx: automatic`，`jsxImportSource: "@mygo-tsx/core"`）；内联 `@mygo-tsx/core`，`__mygo_bridge` 与裸说明符保持 external。
- **显式项目根**：CLI 选择入口最近的含 `tsconfig.json`/`jsconfig.json` 的祖先目录；否则为包含入口的当前工作目录；否则为入口自身目录。根之上的 import 被拒绝；绝对路径入口不再以卷根为 import 根；模块 ID 相对所选根（`--help` 的 `Import root:` 有说明）。
- 产物首行注入 `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.5.0"} */`，导出 `__mygo_mount`/`__mygo_dispatch`/`__mygo_tsx_meta__`、默认导出及可选状态/store hook。
- 默认与 `--release` 无 HMR bootstrap/source map，`--release` 另剥离 `__mygo_devtools_*` helper（剥离 fail-closed：尾部导出块或预期 devtools 导出缺失/不完整时报错）；`--hmr` 为开发期 HMR bootstrap（含 DevMode source map），与 `--release` 互斥；`--hmr` 会通过 `TransformFSHMR` 打包工作区包源码（如 `mygoui-tsx`）。

### 5.3 开发监听

```sh
go run ./cmd/mygotsx dev <entry.tsx> --outfile dist/ui.js \
  [--module-id <id>] [--manifest dist/manifest.json] \
  [--on-reload "<command>"] [--on-build "<command>"]
go run ./cmd/mygotsx dev <entry.tsx> --hmr --outfile dist/ui.js --manifest dist/manifest.json
```

- 默认 `dev` 监听入口目录并去抖重建，仅排除生成的精确产物（`outfile`、manifest、`--outfile.update.<n>.js`、`.map` 侧车）与严格位于监听根下的 `outDir`，不忽略 outfile 同目录内的其他源文件；失败保留旧产物并写 schema v1 manifest（`mode:"reload"`）；`--on-build` 每次尝试都执行并注入 `MYGO_TSX_RELOAD_*` 回调 env（`MYGO_TSX_RELOAD_MODE=reload` 成功/失败均设置），`--on-reload` 仅成功后执行。
- `dev --hmr` 写 `mode:"hmr"` manifest、增量 update 负载与 source map 侧车（更新 manifest 含 `baseGeneration`/`prevHashes` 基线并在写出事件前校验），并注入 `MYGO_TSX_RELOAD_MODE=hmr`/`_HMR_GENERATION`/`_UPDATE_*`/`_SOURCE_MAPS`；失败写 `ok:false` 保留旧产物/世代。
- 宿主用 `devbridge.FileWatcher`/`Host`（或 `quickstart.Options.Dev`）：HMR 优先 `Instance.HotUpdate`，基线不匹配/失败或旧产物不支持时回退 `Instance.Reload(outfile)`；`Host.Apply` 串行化并按单调世代过滤过期/重复事件（`ErrStaleEvent`）；默认 `dev` 走 `Instance.Reload(ctx, src)`；完整契约见 [hot-reload.md](./hot-reload.md)。

### 5.4 运行时内存编译

需要 Go 进程内编译 TSX 时导入可选子包 `mygotsx/compiler`（`TransformTSX`/`TransformTSXContext`/`TransformFS`/`TransformFSHMR`/`LoadTSX`）；`TransformTSX` 不读本地文件（上限 2 MiB），`TransformFS` 与 `TransformFSHMR` 只在传入 `fs.FS` 内解析相对模块与可选 `PackageSource`（HMR 会打包工作区包模块并写入基线世代/上一代 hash），诊断结构化。详见 [extensions.md](./extensions.md) 与 [security.md](./security.md)。

## 6. 调试、诊断与错误

### 6.1 结构化错误与错误码

`protocol.CodeOf(err)` 分类（非结构化错误返回空串；`ErrClosed` 返回 `closed`）；权威类型见 `protocol/errors.go`、`protocol/meta.go`：

| 错误码 | 典型类型 / 场景 |
| --- | --- |
| `compile` | `CompileError`：读模块/语法/链接错误、未注册 `host:*`（含 `File`/`Line`/`Column`/`Message`） |
| `protocol`/`runtime` | `ProtocolError`（协议头/版本、`Meta` 与归档清单冲突）；`RuntimeError`（顶层/回调异常、factory、绑定校验） |
| `timeout`/`memory_limit` | `TimeoutError`（执行/Load 超时）；`MemoryLimitError`（超 `MaxMemoryBytes`，默认 32 MiB，JS 吞不掉） |
| `bridge`/`render` | `BridgeError`（非法 Handle/参数或 JS 回调中调 `Close`/`Reload`）；`RenderError`（渲染失败或 DevMode 未知/非法组件、属性、Token、动画/图形） |
| `archive`/`closed` | `archive.Error`（签名/公钥/清单与资源哈希/ZIP 结构）；`protocol.ErrClosed` |

`Load`/`Reload` 的 `error` 可直接传 `CodeOf`；Reload 失败通常包装为 `*protocol.ReloadError`（`Stage`/`Attempt`/`Generation`），用 `ReloadStageOf(err)` 取阶段。`Instance.Err()` 返回最近结构化错误，成功 `Reload` 后清空；宿主模块/Service 的 Go `error` 在 TSX 中均可 `catch`（见 [typed-bindings.md](./typed-bindings.md)）。

### 6.2 DevMode 与 Release

- `DevMode: true`（推荐开发期）：未知组件、未知/非法属性、非法 Token、非法动画/图形配置返回 `*protocol.RenderError`，带组件路径（如 `Column > Row > Button`）与 `NodeType`/`NodeID`/`Prop`/`Path`。Release（默认）：未知组件显示占位卡片，其余非法配置忽略并尽量降级，不要依赖降级行为。内存/超时后状态不应假设可信，恢复优先 `Reload`/重建（限制属于同进程隔离，见 [security.md](./security.md)）。
- DevMode HMR 产物用 source map 把运行期栈映射回 TSX `File:Line:Column`（`RuntimeError.Location`/`MappedStack`、卡片与 `Diagnostics().Location`）；Release 不注册/不映射/不泄露源路径与 `sourcesContent`；默认 `build`/`TransformFS` 无 source map。

### 6.3 `Instance.Diagnostics()` 与 `Stats()`

- `Diagnostics()` 快照：`ID`、`State`（`active`/`error`/`closed`/`idle`）、`ErrCode`、`Error`、`Stats`、`Reload`（`Generation`/`Attempts`/`Successes`/`Failures`/`Rollbacks`/最近阶段）、`Location`；`ReloadStatus()` 可单独取同一快照（Close 后仍可读）。
- `Stats()` 含节点/样式/回调计数、`PendingOps`/`DroppedOps`/`Batches`/`AppliedOps`、`Builds`/`Cleanups`/`Reloads`、`CanvasDraws`/`LiveCanvases`/`LiveShaders`、`Generation` 及 `ReloadAttempts`/`Successes`/`Failures`/`Rollbacks`，`Close` 后归零/实例为 `closed`（字段见 `mygotsx.go`）。用途：日志、测试断言（Reload 后 `Reloads`/`Generation` 递增、Close 后资源计数归零、`DroppedOps` 不异常增长）与 AI 修复循环；典型用法为 `inst.Diagnostics()` 后按 `protocol.CodeOf(diag.Error)` 分流。

### 6.4 错误卡片与“重新加载”

- 运行期错误（未捕获 JS 异常、超时、内存超限、渲染错误等）使实例进入 Error 态，并在实例区域显示由 Go 侧构建的**原生错误卡片**（不依赖 JS，其他 Instance 不受影响）。
- 卡片含错误摘要/消息、“重新加载”按钮、结构化上下文（类别、节点类型/ID、组件路径、属性、编译位置、超时/内存摘要、截断 JS 栈）及 Reload 世代/尝试与最近成功/失败摘要；DevMode 完整，Release 仅类别与紧凑 Reload 摘要。“重新加载”重载最近一次成功加载的源码（不改首次 `Load` 的 `MountOptions`）；不可用时进入错误态，由宿主 `Instance.Reload(ctx, src)` 修复。不要在 JS 回调中调 `Close()`/`Reload()`（`*protocol.BridgeError` 或死锁风险）。

### 6.5 开发期辅助

- **状态快照/注入**：`Instance.EnableDevState` + `DevStateHooks` 与 TSX `defineDevState`；仅在开发重载后恢复显式声明的粗粒度状态，不是完整 HMR（示例 `examples/dev-state`），见 [state-and-persistence.md](./state-and-persistence.md)。
- **示例数据覆盖**：`MYGO_TSX_UI=/path/to/ui.js` 可让示例加载指定产物；真实窗口示例自带 watchdog/超时环境变量，见各示例 README。

## 7. 开发脚本与提交约定

- **工具命令**：`cmd/build-core`、`cmd/mygotsx`、`cmd/verify`、`cmd/check-drift`、`cmd/mygotsx-bindings`、`cmd/mygopkg keygen|pack|verify` 的用法见上文与 [verification.md](./verification.md)；`mygopkg pack --module <ui.js> --out <pkg> --module-id <id> --key private.pem`，`verify --package <pkg> --key public.pem`。
- **提交约定**：小步提交，Conventional Commits（`feat:`/`fix:`/`docs:`/`refactor:`/`test:`/`chore:`）；依赖升级单独提交并跑完整契约测试；改核心源码时同步 `runtime/*_virtual.js`。

## 8. 常见问题排查

| 现象 | 可能原因与处理 |
| --- | --- |
| 示例 JSX 类型报错 / VS Code `TS2875` | 检查根 `tsconfig.json`（`jsxImportSource` 与 `paths`）；新宿主模块需要 ambient `.d.ts` 与 `/// <reference path>` |
| `host:xxx` import 编译/加载失败 | 未在宿主 `RegisterModule`/`RegisterService` 注册或 specifier 拼写不一致；链接期返回 `CompileError` |
| 点击/输入后界面未更新 | 检查属性是否为 getter/`Signal`；确认 UI 批次已应用（真实窗口需下一帧；无头 Tester 调 `Frame()`）；查看 `Instance.Err()` |
| 热重载后 JS 状态丢失 | 默认 `Reload` 整 Session 重建，JS 状态重置；跨重载数据放宿主状态/服务或持久化存储，或开发期用 `EnableDevState` + `defineDevState`（见 [state-and-persistence.md](./state-and-persistence.md)） |
| 热重载失败如何区分阶段 | 返回 `*protocol.ReloadError`；`protocol.ReloadStageOf(err)` 为 `source`/`archive`/`meta`/`module`/`compile`/`cancel`/`state`/`session`/`mount`/`swap` 之一；失败保留旧 Session（见 [hot-reload.md](./hot-reload.md)） |
| 真实窗口 smoke 被跳过 | 需设置 `MYGO_TSX_*_WINDOW=1` 并在桌面环境运行；默认 `go test ./...` 自动 skip |
