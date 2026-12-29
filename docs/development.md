# 开发指南

本文面向在 mygo-tsx 仓库中开发或接入 TSX 界面的开发者：工程结构、多文件编写约定、类型解析、本地验证、构建/热重载流程与调试方法。当前版本与路线图见 [README.md](../README.md) 与 [03-roadmap.md](./03-roadmap.md)。

## 1. 工程结构

```text
mygo-tsx/
├── go.mod / go.sum             # Go module mygotsx（唯一工具链与依赖版本源；含 tool 指令）
├── mygotsx.go                  # Go 公开 API：Engine / Instance / ModuleSource / MountOptions
├── protocol/                   # 协议常量、Meta、Op、静态元信息校验、结构化错误
├── runtime/                    # moejs 封装：编译缓存、虚拟模块 Resolver、事件循环、限额、错误映射
├── sourcemap/                  # Source Map v3 VLQ 解码与按脚本/模块行偏移反查 JS 栈（无外部依赖）
├── reconciler/                 # Session、Handle 表、指令校验与批次、事件派发、Close/Done/Wait
├── adapter/mygo/               # MyGo 渲染适配：NodeRecord 渲染器、样式/动画/图形/事件/错误卡片
├── registry/                   # Widget / Module / Service 注册表与 Stream 数据面
├── compiler/                   # 可选 Go 子包：esbuild Go API 内存编译
├── archive/                    # 可选 Go 子包：.mygopkg 归档与 Ed25519 校验
├── devbridge/                  # 可选 Go 子包：构建器无关 Dev Bridge（事件/Bus/文件监听/Host）
├── quickstart/                 # 可选 Go 子包：高层几行启动入口（RunSource/RunBytes/Run*E/Prepare*/Dev 监听）
├── bindinggen/ + cmd/mygotsx-bindings/  # typed service 的 .d.ts 生成器
├── cmd/
│   ├── mygotsx/                # Go CLI：build / dev（esbuild 打包、--hmr/--release、dev --hmr 增量监听）
│   ├── build-core/             # 从 packages/core/src 生成 runtime/*_virtual.js（-check 校验同步）
│   ├── verify/                 # 统一本地验证入口：go run ./cmd/verify fast|full
│   ├── check-drift/            # 只读契约/生成物/版本/文档链接检查：go run ./cmd/check-drift
│   ├── mygopkg/                # 归档 pack / verify / keygen
│   └── mygotsx-bindings/       # typed service .d.ts 生成器
├── internal/drift/             # 漂移检查实现与自测（go test ./internal/drift/...）
├── packages/
│   ├── core/                   # @mygo-tsx/core 运行时源码（src/）、类型声明（*.d.ts）与 Go+moejs 单测（test/）
│   ├── mygoui-tsx/             # 可选参考组件库（独立演进；Go+moejs 单测在 test/）
│   └── ...                     # 注意：这些目录不是 npm 包，没有 package.json/node_modules
├── examples/                   # 参考示例（counter / workbench / custom-widget / smoke-window / launcher / visuals / dev-state / mygoui-tsx-gallery / typed-bindings）
│   └── internal/demo/          # 示例共享小工具（MYGO_TSX_UI 覆盖、ReloadSource、产物定位）
└── docs/                       # 对外文档中心 docs/README.md 与内部记录 docs/notes/
```

- Runtime Core 与可选扩展的依赖规则见 [02-architecture.md](./02-architecture.md)。
- `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js` 由 `go run ./cmd/build-core` 从 `packages/core/src` 生成并 `go:embed`，**修改 core 源码后必须运行 `go run ./cmd/build-core` 并提交同步结果**；`go run ./cmd/build-core -check` 校验是否同步。
- `packages/core` 的源码入口是 `src/index.ts` / `src/jsx-runtime.ts`，类型入口是 `index.d.ts` / `jsx-runtime.d.ts`；`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`@mygo-tsx/core/hmr`、`mygoui-tsx` 是**虚拟模块 / tsconfig `paths` 类型别名说明符，不是 npm 包**。Go CLI 与 `compiler/` 打包时按虚拟模块/工作区包解析并内联对应源码；TSX 编译不依赖 `node_modules`。
- 示例默认把 `src/*.tsx` 嵌入 Go 二进制，由 `quickstart.RunSource` / `mygotsx/compiler` 在启动时编译；`examples/counter`、`workbench`、`custom-widget`、`visuals`、`dev-state`、`typed-bindings` 的 `main.go` 只有几行入口，fresh clone 不依赖 `dist/` 即可 `go build ./examples/...` / `go run`。`examples/launcher`、`mygoui-tsx-gallery`、`smoke-window` 因需要多实例/自定义菜单/automation 仍使用底层 API（可按需用 Go CLI 预编译产物）。
- 参考示例的 `dist/` 是构建产物（gitignored），按需用 `go run ./cmd/mygotsx build ... --outfile ...` 重新生成，仍可通过 `MYGO_TSX_UI` 或 `RunFile` 使用；仓库测试继续用真实 Go CLI 构建到临时文件。
- `quickstart/` 是独立的可选便利层（依赖 MyGo、`compiler` 与 `devbridge`），不反向进入 Runtime Core 依赖图；完整用法见 [quickstart.md](./quickstart.md)。

## 2. 多文件 TSX 编写约定

推荐按“组件/页面拆分”的方式组织多文件 TSX，Go CLI（`cmd/mygotsx`）与 `compiler/` 的 esbuild 会自动打包相对静态 import：

- 每个展示组件/控件/页面独立文件（如 `components/<name>.tsx`、`pages/<id>.tsx`），共享 hooks/工具/类型放独立模块；
- 内部统一使用**相对静态 import**（例如 `./components/Sidebar`、`../utils`），通过目录 `index.ts` barrel 汇总导出；
- 公共包入口统一 `src/index.ts`（类型入口同步维护 `.d.ts`）；保留兼容入口时只做 re-export；
- 构建时 Go CLI / `compiler/` 的 esbuild 会打包相对 import 的所有 `.ts`/`.tsx` 到单文件 `ui.js`，无需额外打包配置；
- 参考组件库与较复杂示例均采用这种“前端式”多文件组织，保持单文件可读性；
- 避免把组件、页面、示例数据与测试堆进单个大文件；类型检查覆盖 `tsconfig.json` include 的 `examples/**/*.tsx`、`packages/core/src/**/*.ts` 与参考组件库源码。

> 命名约定：TSX 中 `key` 仅用于列表 key；`Shortcut` 的按键名使用 `keyName` 或 `hotkey`，不要写 `key`。宿主模块说明符使用裸说明符（如 `host:xxx`），在 CLI/compiler 中保持 external。

## 3. tsconfig 与 VS Code 类型解析（TS2875）

根目录 `tsconfig.json` 固定：

- `jsx: "react-jsx"`、`jsxImportSource: "@mygo-tsx/core"`；
- `moduleResolution: "Bundler"`、`strict: true`、`noUnusedLocals` / `noUnusedParameters: true`、`noEmit: true`；
- `paths` 映射（**纯 TypeScript 类型别名，不是 npm 包解析**）：
  - `@mygo-tsx/core` → `./packages/core/index.d.ts`
  - `@mygo-tsx/core/jsx-runtime` → `./packages/core/jsx-runtime.d.ts`
  - `mygoui-tsx` → `./packages/mygoui-tsx/index.d.ts`（映射见根 `tsconfig.json`；`@mygo-tsx/core/hmr` 是 HMR 编译器内置模块，类型声明在 `packages/core/hmr.d.ts`）
- `include` 覆盖 `examples/**/*.tsx`、`examples/**/*.d.ts`、`packages/core/*.d.ts`、`packages/core/src/**/*.ts` 与参考组件库源码/类型。

效果：

- VS Code TS Server 直接打开示例 TSX 即可正确解析 JSX 类型，不会出现 `TS2875`（找不到 JSX 类型）错误；`paths` 解析不要求也不使用 `node_modules`；Go 编译器则把这些说明符解析为内嵌虚拟模块（`runtime/*_virtual.js`）或工作区包源码；
- 类型检查命令：`go tool tsgo -p tsconfig.json`（示例 + core/mygoui 源码）；`go tool tsgo` 工具版本由 `go.mod` 的 `tool` 指令锁定，无需 npm 安装 `typescript`/`tsc`；
- 宿主模块/服务（如 `host:calculator`）的类型通过 ambient `.d.ts` 提供：在入口 TSX 顶部加 `/// <reference path="./host-bindings.d.ts" />`，并确保 tsconfig include 覆盖该文件；生成命令见 [typed-bindings.md](./typed-bindings.md)；
- `tsconfig.json` 默认 `skipLibCheck: true`；`go tool tsgo -p tsconfig.typed-bindings.json`（`skipLibCheck: false`，覆盖 typed-bindings 示例、生成声明与 core 类型）严格校验生成的 `.d.ts`，已纳入 `go run ./cmd/verify fast|full`；
- 修改 `packages/core/src` 或参考组件库源码时，类型检查与 `go run ./cmd/build-core` 同步（`go run ./cmd/build-core -check`）是必要的本地步骤。

## 4. 本地验证命令

不要运行/等待/触发 GitHub Actions CI（`ci.yml` 仅 `workflow_dispatch` 手动触发）；以下本地验证是日常与提交前的依据。

```sh
# 统一入口（推荐；步骤与参数见 docs/verification.md）
go run ./cmd/verify fast           # typecheck、typed-bindings 严格门禁、JS/Go 单测、drift 自测、--check、vet/gofmt、Go 核心包
go run ./cmd/verify full           # 发布前完整验证：+ check-drift、示例构建检查、go test ./...、Gallery 无头、-race
go run ./cmd/check-drift           # 只读契约/生成物/版本/文档计数/相对链接检查
go test ./internal/drift/... -count=1  # 漂移检查辅助函数自测

# 工具链命令（全部 Go，无需 npm install / node_modules）
go run ./cmd/build-core            # 同步 runtime/*_virtual.js（修改 packages/core/src 后必须执行）
go run ./cmd/build-core -check     # 只校验同步状态，不写文件
go test ./packages/core/test ./packages/mygoui-tsx/test -count=1  # @mygo-tsx/core / mygoui-tsx JS 单测（Go+moejs）
go tool tsgo -p tsconfig.json      # 示例 + core/mygoui 源码类型检查
go tool tsgo -p tsconfig.typed-bindings.json  # 生成 .d.ts 的 skipLibCheck=false 严格类型检查

# 构建单个示例 / 全部示例（按需预编译 dist/ui.js；示例入口本身可嵌入式启动时编译）
go run ./cmd/mygotsx build examples/counter/src/ui.tsx --outfile examples/counter/dist/ui.js
go run ./cmd/mygotsx build examples/dev-state/src/ui.tsx --outfile examples/dev-state/dist/ui.js
go run ./cmd/mygotsx build examples/typed-bindings/src/ui.tsx --outfile examples/typed-bindings/dist/ui.js
go build ./examples/...            # fresh clone 无需预构建即可编译示例入口

# 同步漂移检查（Windows PowerShell 可用 git diff 对比）
go run ./cmd/build-core
git diff --exit-code runtime/core_virtual.js runtime/jsx_runtime_virtual.js

# Go 格式/静态检查
go vet ./...
gofmt -l .                        # 期望无输出

# 全部无头 Go 测试与竞态检查（PowerShell 用 $env:CGO_ENABLED='0'）
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s

# Typed Go service 绑定生成/门禁/示例（不触发 CI）
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check
CGO_ENABLED=0 go test ./bindinggen ./cmd/mygotsx-bindings ./examples/typed-bindings ./registry -count=1 -v

# 示例无头测试
CGO_ENABLED=0 go test ./examples/counter -count=1 -v
CGO_ENABLED=0 go test ./examples/typed-bindings -count=1 -v
CGO_ENABLED=0 go test ./quickstart ./compiler -count=1 -v

# Phase 5 M1–M4 HMR / CLI dev --hmr / 发布剥离 / 长稳指标
CGO_ENABLED=0 go test . -run 'TestHMR|TestCLIHMR|TestCLIDevHMR|TestCLIReleaseBuild|TestDevTools' -count=1 -v -timeout 240s
CGO_ENABLED=0 go test ./devbridge ./quickstart -count=1 -v
MYGO_TSX_PHASE5_M4_METRICS=1 CGO_ENABLED=0 go test . -run TestHMRM4LongRunMetricsOptIn -count=1 -v -timeout 240s
```

真实窗口 smoke 与指标基准默认 opt-in（需要桌面环境或显式环境变量），命令与边界见 [testing-and-performance.md](./testing-and-performance.md) 与各示例 README。

## 5. 构建与热重载流程

### 5.1 嵌入式 TSX 源码（示例默认）

```go
//go:embed src/*.tsx
var source embed.FS

func main() {
    quickstart.RunSource(source, "src/ui.tsx", quickstart.Options{Title: "Demo", Width: 480, Height: 420})
}
```

- `quickstart.RunSource` 调用 `mygotsx/compiler.TransformFS`：Go esbuild 在启动时编译 TSX；`@mygo-tsx/core`（及其 `jsx-runtime`/`hmr` 子路径）为内建虚拟模块（`@mygo-tsx/core` 与 `jsx-runtime` 源码来自 `packages/core/src`，经 `cmd/build-core` 生成 `runtime/*_virtual.js` 内嵌；HMR 子路径由 HMR 构建内置），相对 import 从传入的 `fs.FS` 读取（不访问任意宿主机路径），裸说明符如 `host:*` 与 `__mygo_bridge` 保持 external 交给运行时；`mygoui-tsx` 是工作区包说明符（`PackageSource`），同样不是 npm 包；
- 可选 `Options.Packages`（如 `map[string]fs.FS{"mygoui-tsx": os.DirFS("packages/mygoui-tsx")}`）打包工作区/本地 TSX 包；源码/文件上限 2 MiB；启动时编译无需 Node；
- 预编译产物（Go CLI build）或需要可控 production 分发时使用 `RunBytes` / `RunFile` / `RunFS`；`quickstart` 包会链接 compiler（esbuild），对体积敏感时使用底层 `mygotsx` API 或预编译工作流，取舍见 [quickstart.md](./quickstart.md)。

### 5.2 单次构建（Go CLI 预编译）

```sh
go run ./cmd/mygotsx build <entry.tsx> --outfile dist/ui.js [--module-id <id>]
```

- 使用 esbuild Go API（锁定 `0.28.2`）打包 TSX，`jsx: automatic`，`jsxImportSource: "@mygo-tsx/core"`；
- 内联 `@mygo-tsx/core`；`__mygo_bridge` 与裸说明符保持 external，运行时解析；
- 产物首行注入静态协议头 `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.4.0"} */`；
- 产物导出 `__mygo_mount` / `__mygo_dispatch` / `__mygo_tsx_meta__`、默认导出，以及可选的开发状态/store hook；默认与 `--release` 不包含 HMR bootstrap/source map，`--release` 另剥离 `__mygo_devtools_*` 开发期 helper 导出；`--hmr` 为开发期 HMR bootstrap（含内嵌 DevMode source map），与 `--release` 互斥。

### 5.3 开发监听

```sh
go run ./cmd/mygotsx dev <entry.tsx> --outfile dist/ui.js \
  [--module-id <id>] [--manifest dist/manifest.json] \
  [--on-reload "<command>"] [--on-build "<command>"]
go run ./cmd/mygotsx dev <entry.tsx> --hmr --outfile dist/ui.js \
  --manifest dist/manifest.json
```

- 默认 `dev` 监听入口所在目录（支持时递归包含本地模块），去抖重建；失败保留上次成功产物并写 manifest `{schema:1, mode:"reload", generation:N, ok:false, outfile, entry, moduleId, builtAt, error}`；成功写 `{schema:1, mode:"reload", generation:N, ok:true, outfile, entry, moduleId, builtAt, protocolVersion}`；
- `--on-build` 每次构建尝试都执行（成功/失败）并设置 `MYGO_TSX_RELOAD_SCHEMA`/`_OK`/`_ERROR`（失败）/`_FILE`/`_GENERATION`/`_ENTRY`/`_BUILT_AT`/可选 `_MODULE_ID`；`--on-reload` 仅成功后执行；
- `dev --hmr` 初始写 HMR bootstrap 与 schema v1 `mode:"hmr"` manifest（含 `sourceMaps` 通知）；后续构建写增量 update 负载 `<outfile>.update.<hmrGeneration>.js`、嵌入 `updateManifest`、更新 bootstrap fallback、`sourceMaps` 侧车 map，并设置 `MYGO_TSX_RELOAD_MODE=hmr`/`_HMR_GENERATION`/`_UPDATE_FILE`/`_UPDATE_MANIFEST`/`_SOURCE_MAPS` 等回调 env；失败写 `ok:false` 并保留上次成功产物/世代；
- 宿主可用 `devbridge.FileWatcher` / `devbridge.Host`（或 `quickstart.Options.Dev` 直接监听 manifest）：schema v1 HMR 更新事件优先 `Instance.HotUpdate`、失败/旧产物能力不支持时回退 `Instance.Reload(outfile)`；默认 `dev` 仍走 `Instance.Reload(ctx, src)`；任意自定义构建器可写同 schema manifest 或直接 `devbridge.Bus.Publish`，不依赖 CLI。完整契约见 [hot-reload.md](./hot-reload.md) 与 [quickstart.md](./quickstart.md)。

### 5.4 运行时内存编译

需要把 TSX 字符串在 Go 进程中编译加载时，导入可选子包 `mygotsx/compiler`（`TransformTSX` / `TransformTSXContext` / `TransformFS` / `LoadTSX`）；`TransformTSX` 不读取本地文件系统（源码上限 2 MiB），`TransformFS` 只在传入的 `fs.FS` 内解析相对模块与可选 `PackageSource`，编译诊断结构化。详见 [extensions.md](./extensions.md)、[quickstart.md](./quickstart.md) 与 [security.md](./security.md)。

## 6. 调试与脚本

- **DevMode**：`EngineOptions{DevMode: true}` 时未知组件/属性/Token/动画/图形配置返回 `*protocol.RenderError`（含组件路径）；Release 模式合理降级。
- **错误卡片/叠加层**：运行期错误会显示在实例区域（标题/消息/诊断上下文/Reload 世代与尝试/“重新加载”按钮）；DevMode 显示完整上下文（类别、组件路径、属性、编译位置、阶段/栈、最近成功/失败 Reload），Release 降级为类别与紧凑 Reload 摘要；卡片不依赖 JS 仍可工作。
- **诊断快照**：`Instance.Diagnostics()`（`ID`/`State`/`ErrCode`/`Error`/`Stats`/`Reload`）、`Instance.ReloadStatus()` 与 `Instance.Stats()`（Handle 计数、`AppliedOps`、`Builds`、`Cleanups`、`Reloads`、`CanvasDraws`、`LiveCanvases`、`LiveShaders`、`Generation`、`ReloadAttempts/Successes/Failures/Rollbacks`）适合日志与回归断言；`protocol.CodeOf(err)` 与 `protocol.ReloadStageOf(err)` 可分类结构化错误与 Reload 阶段。
- **状态快照/注入（开发期）**：`Instance.EnableDevState` + `DevStateHooks` 与 TSX `defineDevState`；仅在开发重载后恢复显式声明的粗粒度状态，不是完整 HMR（示例 `examples/dev-state`）。
- **参考示例数据文件**：示例支持 `MYGO_TSX_UI=/path/to/ui.js` 加载指定产物；真实窗口示例自带 watchdog/超时环境变量，具体见各示例 README。
- **Go 工具命令**（`cmd/`）：
  - `go run ./cmd/build-core`（`-check`）：从 `packages/core/src` 生成 `runtime/core_virtual.js`、`runtime/jsx_runtime_virtual.js` 并校验同步；
  - `go run ./cmd/mygotsx build|dev|--help|--version`：构建、开发监听（`--hmr`/`--release`/`--manifest`/`--on-build`/`--on-reload`）；
  - `go run ./cmd/verify fast|full` 与 `go run ./cmd/check-drift`（自测 `go test ./internal/drift/...`）：统一本地验证与只读漂移检查；
  - `go test ./packages/core/test ./packages/mygoui-tsx/test -count=1`：JS 单测通过 Go + moejs 执行（不需要 Node）；
  - `go tool tsgo -p tsconfig.json` / `go tool tsgo -p tsconfig.typed-bindings.json`：TypeScript 类型检查；
  - `go run ./cmd/mygotsx-bindings ...`：typed service 声明生成（`--check` 门禁）；
- **归档工具**：

```sh
go run ./cmd/mygopkg keygen --private private.pem --public public.pem
go run ./cmd/mygopkg pack --module examples/visuals/dist/ui.js --out visuals.mygopkg --module-id visuals --key private.pem
go run ./cmd/mygopkg verify --package visuals.mygopkg --key public.pem
```

- **提交约定**：小步提交，Conventional Commits（`feat:` / `fix:` / `docs:` / `refactor:` / `test:` / `chore:`）；依赖升级单独提交并跑完整契约测试；修改核心源码时同步 `runtime/*_virtual.js`。

## 7. 常见问题排查

| 现象 | 可能原因与处理 |
| --- | --- |
| 示例中 JSX 类型报错 / VS Code `TS2875` | 检查是否使用根 `tsconfig.json`（`jsxImportSource` 与 `paths`）；新宿主模块需要 ambient `.d.ts` 与 `/// <reference path>` |
| `host:xxx` import 编译/加载失败 | 未在宿主 `RegisterModule`/`RegisterService` 注册；或 specifier 拼写不一致；未注册说明符在链接期返回 `CompileError` |
| 修改 `packages/core/src` 后运行行为未变 | 未运行 `go run ./cmd/build-core` 同步内嵌虚拟模块（可用 `go run ./cmd/build-core -check` 校验） |
| 自定义控件 `label` 没有作为无障碍名称 | 控件 `label` prop 是控件自身数据；需要显式无障碍名时在返回元素上 `.Label(...)` |
| 点击/输入后界面未更新 | 检查属性是否为 getter/`Signal`；确认 UI 批次已应用（真实窗口需下一帧；无头 Tester 调用 `Frame()`）；查看 `Instance.Err()` |
| 热重载后 JS 状态丢失 | 默认 `Reload` 为整 Session 重建，JS 状态重置；把跨重载数据放宿主状态/服务或持久化存储，或开发期使用 `EnableDevState` + `defineDevState` 显式恢复；见 [state-and-persistence.md](./state-and-persistence.md) |
| 热重载失败如何区分阶段 | 失败返回 `*protocol.ReloadError`；`protocol.ReloadStageOf(err)` 为 `source`/`archive`/`meta`/`module`/`compile`/`cancel`/`state`/`session`/`mount`/`swap` 之一；提交前失败保留旧 Session，见 [hot-reload.md](./hot-reload.md) |
| 构建失败通知到了但界面没变 | `devbridge.Host` 对 `ok:false` 事件不调用 Reload/HotUpdate 并返回 `CompileError`；这是预期行为，旧界面保持 |
| `mygotsx dev --hmr` 更新失败会怎样 | `Host.Apply` 先尝试 `Instance.HotUpdate`；失败或旧 ESM 产物不支持时回退 `Instance.Reload(outfile)`（`Result.Fallback=true`、`HotUpdateErr` 保留原错误）；两者都失败时旧 UI 保持并返回错误；见 [hot-reload.md](./hot-reload.md) |
| 发布产物包含 HMR/source map | 使用默认 `build` 或 `build --release`（无 HMR bootstrap/source map，`--release` 另剥离 devtools helper）；`--hmr` 仅用于开发期，不能与 `--release` 同用 |
| 多个实例相同快捷键只有部分生效 | 同一窗口相同 `Shortcut` 由 MyGo 最后注册项匹配；改用聚焦控件键盘事件或条件挂载 `Shortcut` |
| 真实窗口 smoke 被跳过 | 需要设置对应 `MYGO_TSX_*_WINDOW=1` 并在有桌面显示环境运行；默认 `go test ./...` 会自动 skip |
