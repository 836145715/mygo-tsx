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

## 4. Schema 单一来源与代码生成（强制）

> **生成物一律禁止手改**：先改 schema/源文件，再运行对应生成器并提交同步结果。`go run ./cmd/verify fast` 已包含 `drift`（`check-drift`）与 `./internal/iconcodegen` 测试，生成物过期或手改会在快速验证即失败。本节是代码生成流程的唯一权威说明；字段级说明见 [schema/components/README.md](../schema/components/README.md)，入口索引见 [schema/README.md](../schema/README.md)，验证命令见 [verification.md](./verification.md)。

### 4.1 生成域清单

| 领域 | 单一来源 | 生成命令 | 生成物（DO NOT EDIT） | 手写/自定义 | 校验 |
| --- | --- | --- | --- | --- | --- |
| Bridge 契约 | `schema/bridge.json` | `go run ./cmd/bridgegen` | `packages/core/src/bridge.d.ts`、`packages/core/test/bridge-stub.generated.mjs`、`reconciler/bridge_contract.generated.go`、`reconciler/bridge_contract.generated_test.go` | `runtime/bridge.js` 导出封装、`reconciler/bridge.go` 的 `bridgeHost`/`bridgeAsyncHost` 方法 | `bridgegen -check`；`check-drift` 的 `bridge` |
| 组件/Gallery 清单 | `schema/components/*.json`（`headless`/`uiarc`/`blocks`/`screens`/`icons`） | `go run ./cmd/componentgen`（文档计数用 `-update-docs`） | `packages/mygoui-tsx/src/{uiarc,headless,blocks,screens}/index.ts`、`packages/mygoui-tsx/index.d.ts`、`examples/mygoui-tsx-gallery/src/catalog.ts`、`examples/mygoui-tsx-gallery/src/pages/{controls,uiarc,blocks,screens}/index.ts` | 组件实现 `.tsx`、`packages/mygoui-tsx/types.d.ts`、`src/exports.ts`、Gallery 页面文件/`registry.ts`/壳层/页面元数据 | `componentgen -check`；`check-drift` 的 `componentgen`/`gallery-catalog` |
| 原生样式 | `schema/native/styles.json` | `go run ./cmd/stylegen` | `adapter/mygo/style_generated.go`、`adapter/mygo/style_generated_test.go`、`packages/core/src/style.generated.d.ts` | custom/prepass/meta/motion 编码器（`adapter/mygo/style_encoders.go`、`style.go`、`style_values.go`）与 `packages/core/index.d.ts` 手写 helper 类型 | `stylegen -check`；`check-drift` 的 `stylegen` |
| 原生 props/events/ARIA | `schema/native/{props,events,aria}.json` | `go run ./cmd/nativegen` | `adapter/mygo/{props,events,aria}_generated.go`、`adapter/mygo/{props,events,aria}_generated_test.go`、`packages/core/src/{props,events,aria}.generated.d.ts` | 自定义 handler/encoder（`adapter/mygo/props*.go`、`aria.go`、`renderer*.go` 等）与 `packages/core/index.d.ts` 组件专属接口；`index.d.ts` 保留生成的 `CommonProps`/`EventPayload` 接线行 | `nativegen -check`；`check-drift` 的 `nativegen` |
| 图标 | `internal/iconcodegen/testdata/lucide-icons.json` + `LUCIDE-LICENSE` + `SourceVersion`（固定快照，非 schema JSON） | `go run ./cmd/iconcodegen` | `packages/mygoui-tsx/src/uiarc/icons.generated.ts`；`packages/mygoui-tsx/types.d.ts` 中仅 `UIArcIconName` union 由生成器重写 | `types.d.ts` 其余声明、UIArc 图标组件/渲染逻辑 | `iconcodegen -check`；`go test ./internal/iconcodegen -count=1`（不在 `check-drift` 11 项内；`verify fast` 的 `go-core-tests` 与 `full` 的 `go-test-all` 都覆盖） |
| Core 虚拟模块 | `packages/core/src/**`（入口 `index.ts`/`jsx-runtime.ts`）+ 手写声明 `packages/core/{index,jsx-runtime,hmr}.d.ts` | `go run ./cmd/build-core` | `runtime/core_virtual.js`、`runtime/jsx_runtime_virtual.js`（esbuild bundle，无 `DO NOT EDIT` banner，按字节精确校验） | core JS/TS 源码、声明与单测 | `build-core -check`；`check-drift` 的 `core-virtual`/`export-parity` |
| Typed bindings | Go service 包 `examples/typed-bindings/bindings`（`// mygotsx:service host:<name>` 或 `--bind`） | `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts` | `examples/typed-bindings/src/host-bindings.d.ts` | Go service 实现、TSX 消费方与 `/// <reference path>` | `fast` 的 `bindings-check` 步骤（`--check`）与 `typed-bindings-typecheck`；`full` 由 `drift` 的 `typed-bindings` 子检查与 `typed-bindings-typecheck` 覆盖 |

### 4.2 硬规则（不可绕过）

- **绝不手改生成物**：包括所有 `**/*.generated.*`、`**/*_generated.go`、`**/*_generated_test.go`，以及上表列出的生成路径（含 `runtime/*_virtual.js`、`packages/mygoui-tsx/src/uiarc/icons.generated.ts`、`packages/mygoui-tsx/types.d.ts` 的 `UIArcIconName` union、`examples/typed-bindings/src/host-bindings.d.ts`）。`-check` 失败说明 schema/源、生成器与产物不一致，不是手改产物的理由。
- **改行为先改源**：需要改变生成行为时，修改生成器（`internal/bridgegen`、`internal/codegen/componentgen`、`internal/stylegen`、`internal/nativegen`、`internal/iconcodegen`、`internal/corebuild`、`bindinggen`/`cmd/mygotsx-bindings`），或新增/调整手写 custom encoder/handler，再重新生成；绝不直接 patch 输出。
- **成对提交**：schema/源改动与重新生成的产物放在同一逻辑提交；不要提交陈旧生成物，也不要把 schema 改动与生成物分开提交到不同分支。
- **生成后校验**：运行对应生成器 `-check` 与 `go run ./cmd/check-drift`（11/11）；`verify fast` 已运行 `drift`（check-drift）与 `./internal/iconcodegen` 同步测试，`verify full`（9 步去重，可 `--skip=go-race` 快速预检）另有 `drift`、`go-test-all`（含 iconcodegen 等一次）。
- **合并/并行冲突**：生成物冲突不得手工解决；先合并双方的 schema/源改动，再重新运行全部受影响生成器（不确定时全部生成器都跑），只提交重新生成的结果。
- **保留 header**：带 banner 的生成物首行必须保留 `Code generated ... DO NOT EDIT.`（由 `internal/drift` 生成物 header 测试守卫）；`runtime/*_virtual.js` 由 `build-core -check` 按字节校验。
- **评审重点**：评审 schema/源与生成器/手写扩展改动，再核对重新生成的产物；生成物 diff 中不应出现无法由 schema/生成器解释的手改。

### 4.3 常见变更 recipes

- **新增/修改 bridge 方法**：在 `schema/bridge.json` 添加/修改 method（`name`/`goHandler`/`async`/`params`/`returns`/`category` 等）与所需 type；运行 `go run ./cmd/bridgegen`；在 `runtime/bridge.js` 添加对应导出封装、在 `reconciler/bridge.go` 实现 `bridgeHost` 或 `bridgeAsyncHost` 方法；运行 `go run ./cmd/bridgegen -check` 与相关测试。生成的 `.d.ts`/stub/Go contract/test 四件套不手改。
- **新增/修改 style key 或 state**：编辑 `schema/native/styles.json` 的 property（`mode=generated/custom/prepass/meta/motion/reject`、`adapterEncoder`、`goTarget`、validation、tests）或 states/enterExit；`generated` 模式由 stylegen 直接生成 dispatch，`custom`/`prepass`/`meta`/`motion` 模式需在 `adapter/mygo/style_encoders.go`/`style.go`/`style_values.go` 实现或复用 `adapterEncoder` 指定函数；运行 `go run ./cmd/stylegen` 再 `stylegen -check`。不要改 `style_generated.go`/`style_generated_test.go`/`style.generated.d.ts`；TS helper 类型在 `packages/core/index.d.ts` 手写维护。
- **新增/修改 native prop/event/ARIA 映射**：编辑 `schema/native/{props,events,aria}.json`（prop 的 `kind`/`encoder`/`handler`/`binding`/`go`/`mygoAPI`、event 的 `transport`/`consumption`/`payloadType`、ARIA role/orientation/encoder 等）；所需自定义 handler/encoder 在 `adapter/mygo/props*.go`/`aria.go`/`renderer*.go` 与 core host/reconciler 手写实现（或复用已支持 encoder）；运行 `go run ./cmd/nativegen` 再 `-check`。组件专属 TS prop/event 签名在 `packages/core/index.d.ts` 手写，但保留生成的 `CommonProps`/`EventPayload` 导入/导出接线行。
- **新增/修改 component/page/catalog/count**：编辑 `schema/components/<section>.json` 的 `groups`/`pages`/`package`；新增组件实现 `.tsx` 与（如已实现）Gallery 页面文件 `pages/<section>/<id>.tsx` 及手写页面元数据；运行 `go run ./cmd/componentgen`（文档计数 token 变化用 `-update-docs`，不要手改 token）；运行 `componentgen -check` 与 `gallery-catalog` 检查。字段与覆盖规则见 [schema/components/README.md](../schema/components/README.md)；`packages/mygoui-tsx/types.d.ts` 声明手写，`index.d.ts` 声明壳、barrels、catalog 与页面 index.ts 由生成器维护。
- **新增/修改 icon**：更新 `internal/iconcodegen/testdata/lucide-icons.json`、`LUCIDE-LICENSE` 与 `internal/iconcodegen` 的 `SourceVersion`；运行 `go run ./cmd/iconcodegen`（重写 `icons.generated.ts` 与 `types.d.ts` 的 `UIArcIconName` union）；运行 `iconcodegen -check` 与 `go test ./internal/iconcodegen -count=1`。不要手改生成表或 union。
- **修改 core API/虚拟模块**：修改 `packages/core/src/**` 并同步手写声明 `packages/core/index.d.ts`/`jsx-runtime.d.ts`/`hmr.d.ts`（保持导出面 parity）；运行 `go run ./cmd/build-core`，提交 `runtime/core_virtual.js` 与 `runtime/jsx_runtime_virtual.js`；运行 `build-core -check` 与 `check-drift`（`core-virtual`/`export-parity`）。
- **修改 typed bindings**：修改 Go service 结构/方法/`// mygotsx:service host:<name>` 注释；运行 `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts`，提交生成的 `.d.ts`；运行 `--check`、`typed-bindings-typecheck` 与 `check-drift`。
- **仍然手写的内容**：组件行为/布局/动画与 TSX 实现、Gallery 页面元数据/壳层/`registry.ts`、adapter custom encoders/handlers（`style*.go`/`props*.go`/`aria.go`/`renderer*.go`）、主题 Token/Appearance、手写公共声明面（`packages/core/index.d.ts` 组件专属接口、`packages/mygoui-tsx/types.d.ts`）、文档叙述与示例、runtime/HMR/security/compiler/reconciler 核心逻辑，以及生成器实现与 fixture（`internal/**/testdata`）。

### 4.4 命令与计数口径

```sh
# 重新生成（按改动域执行；全部执行也幂等）
go run ./cmd/bridgegen
go run ./cmd/componentgen          # 文档计数 token 改动时加 -update-docs
go run ./cmd/stylegen
go run ./cmd/nativegen
go run ./cmd/iconcodegen
go run ./cmd/build-core
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts

# 逐个校验
go run ./cmd/bridgegen -check
go run ./cmd/componentgen -check
go run ./cmd/stylegen -check
go run ./cmd/nativegen -check
go run ./cmd/iconcodegen -check
go run ./cmd/build-core -check
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check

# 聚合与快速验证
go run ./cmd/check-drift            # 11 项只读漂移检查（含 4 个生成器、core-virtual、typed-bindings）
go run ./cmd/verify fast            # 12 步：drift（check-drift）+ ... + go-core-tests（含 internal/iconcodegen）；默认并行独立步骤
go run ./cmd/verify full            # 9 步去重：drift + go-test-all（含 iconcodegen/Gallery/TSX 构建等一次）+ 全量 -race
```

- 计数不要在多篇文档硬编码：各生成器 `-check` 会打印当前计数摘要（stylegen 的 StyleSpec/ConstantStyleSpec keys、properties、states；nativegen 的 props/components/events/ARIA props/roles；bridge methods；iconcodegen 的 canonical/aliases/exported/sha256；componentgen 校验文档计数 token），以命令输出与 `check-drift` 为准；schema 变更后按 `-check` 输出与 `componentgen -update-docs` 更新文档计数 token。

## 5. 本地验证与测试

不要运行/等待/触发 GitHub Actions CI（`ci.yml` 仅 `workflow_dispatch` 手动触发）。完整步骤/参数/漂移检查见 [verification.md](./verification.md)；最常用：

```sh
go run ./cmd/verify fast    # 日常快速反馈（默认；12 步，首步 drift 即 check-drift）
go run ./cmd/verify full    # 发布前完整验证（9 步去重；可用 --skip=go-race 做快速预检）
go run ./cmd/check-drift    # 只读漂移检查（契约/版本/文档计数/解耦守卫/链接，11 项）
go run ./cmd/build-core     # 同步 runtime/*_virtual.js（其余生成器见 §4）
```

真实窗口 smoke 与性能/长稳指标默认 opt-in，测试分层、开关与口径见 [testing-and-performance.md](./testing-and-performance.md)。

### 5.1 无头集成测试要点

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

## 6. 构建与热重载流程

### 6.1 嵌入式 TSX 源码（示例默认）

```go
//go:embed src/*.tsx
var source embed.FS

// main 中：quickstart.RunSource(source, "src/ui.tsx", quickstart.Options{Title: "Demo", Width: 480, Height: 420})
```

- `quickstart.RunSource` 调 `compiler.TransformFS`：Go esbuild 启动时编译；`@mygo-tsx/core` 及子路径为内建虚拟模块，相对 import 只从传入 `fs.FS` 读取，`host:*` 与 `__mygo_bridge` 保持 external；`mygoui-tsx` 是工作区包说明符；`Options.Packages` 可打包工作区/本地包；源码/文件上限 2 MiB。
- 预编译/可控 production 分发用 `RunBytes`/`RunFile`/`RunFS`；`quickstart` 链接 compiler（esbuild），对体积敏感时用底层 `mygotsx` API 或预编译工作流（见 [getting-started.md](./getting-started.md)）。

### 6.2 单次构建（Go CLI 预编译）

```sh
go run ./cmd/mygotsx build <entry.tsx> --outfile dist/ui.js [--module-id <id>]
```

- esbuild Go API（锁定 `0.28.2`）打包 TSX（`jsx: automatic`，`jsxImportSource: "@mygo-tsx/core"`）；内联 `@mygo-tsx/core`，`__mygo_bridge` 与裸说明符保持 external。
- **显式项目根**：CLI 选择入口最近的含 `tsconfig.json`/`jsconfig.json` 的祖先目录；否则为包含入口的当前工作目录；否则为入口自身目录。根之上的 import 被拒绝；绝对路径入口不再以卷根为 import 根；模块 ID 相对所选根（`--help` 的 `Import root:` 有说明）。
- 产物首行注入 `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.5.0"} */`，导出 `__mygo_mount`/`__mygo_dispatch`/`__mygo_tsx_meta__`、默认导出及可选状态/store hook。
- 默认与 `--release` 无 HMR bootstrap/source map，`--release` 另剥离 `__mygo_devtools_*` helper（剥离 fail-closed：尾部导出块或预期 devtools 导出缺失/不完整时报错）；`--hmr` 为开发期 HMR bootstrap（含 DevMode source map），与 `--release` 互斥；`--hmr` 会通过 `TransformFSHMR` 打包工作区包源码（如 `mygoui-tsx`）。

### 6.3 开发监听

```sh
go run ./cmd/mygotsx dev <entry.tsx> --outfile dist/ui.js \
  [--module-id <id>] [--manifest dist/manifest.json] \
  [--on-reload "<command>"] [--on-build "<command>"]
go run ./cmd/mygotsx dev <entry.tsx> --hmr --outfile dist/ui.js --manifest dist/manifest.json
```

- 默认 `dev` 监听入口目录并去抖重建，仅排除生成的精确产物（`outfile`、manifest、`--outfile.update.<n>.js`、`.map` 侧车）与严格位于监听根下的 `outDir`，不忽略 outfile 同目录内的其他源文件；失败保留旧产物并写 schema v1 manifest（`mode:"reload"`）；`--on-build` 每次尝试都执行并注入 `MYGO_TSX_RELOAD_*` 回调 env（`MYGO_TSX_RELOAD_MODE=reload` 成功/失败均设置），`--on-reload` 仅成功后执行。
- `dev --hmr` 写 `mode:"hmr"` manifest、增量 update 负载与 source map 侧车（更新 manifest 含 `baseGeneration`/`prevHashes` 基线并在写出事件前校验），并注入 `MYGO_TSX_RELOAD_MODE=hmr`/`_HMR_GENERATION`/`_UPDATE_*`/`_SOURCE_MAPS`；失败写 `ok:false` 保留旧产物/世代。
- 宿主用 `devbridge.FileWatcher`/`Host`（或 `quickstart.Options.Dev`）：HMR 优先 `Instance.HotUpdate`，基线不匹配/失败或旧产物不支持时回退 `Instance.Reload(outfile)`；`Host.Apply` 串行化并按单调世代过滤过期/重复事件（`ErrStaleEvent`）；默认 `dev` 走 `Instance.Reload(ctx, src)`；完整契约见 [hot-reload.md](./hot-reload.md)。

### 6.4 运行时内存编译

需要 Go 进程内编译 TSX 时导入可选子包 `mygotsx/compiler`（`TransformTSX`/`TransformTSXContext`/`TransformFS`/`TransformFSHMR`/`LoadTSX`）；`TransformTSX` 不读本地文件（上限 2 MiB），`TransformFS` 与 `TransformFSHMR` 只在传入 `fs.FS` 内解析相对模块与可选 `PackageSource`（HMR 会打包工作区包模块并写入基线世代/上一代 hash），诊断结构化。详见 [extensions.md](./extensions.md) 与 [security.md](./security.md)。

## 7. 调试、诊断与错误

### 7.1 结构化错误与错误码

`protocol.CodeOf(err)` 分类（非结构化错误返回空串；`ErrClosed` 返回 `closed`）；权威类型见 `protocol/errors.go`、`protocol/meta.go`：

| 错误码 | 典型类型 / 场景 |
| --- | --- |
| `compile` | `CompileError`：读模块/语法/链接错误、未注册 `host:*`（含 `File`/`Line`/`Column`/`Message`） |
| `protocol`/`runtime` | `ProtocolError`（协议头/版本、`Meta` 与归档清单冲突）；`RuntimeError`（顶层/回调异常、factory、绑定校验） |
| `timeout`/`memory_limit` | `TimeoutError`（执行/Load 超时）；`MemoryLimitError`（超 `MaxMemoryBytes`，默认 32 MiB，JS 吞不掉） |
| `bridge`/`render` | `BridgeError`（非法 Handle/参数或 JS 回调中调 `Close`/`Reload`）；`RenderError`（渲染失败或 DevMode 未知/非法组件、属性、Token、动画/图形） |
| `archive`/`closed` | `archive.Error`（签名/公钥/清单与资源哈希/ZIP 结构）；`protocol.ErrClosed` |

`Load`/`Reload` 的 `error` 可直接传 `CodeOf`；Reload 失败通常包装为 `*protocol.ReloadError`（`Stage`/`Attempt`/`Generation`），用 `ReloadStageOf(err)` 取阶段。`Instance.Err()` 返回最近结构化错误，成功 `Reload` 后清空；宿主模块/Service 的 Go `error` 在 TSX 中均可 `catch`（见 [typed-bindings.md](./typed-bindings.md)）。

### 7.2 DevMode 与 Release

- `DevMode: true`（推荐开发期）：未知组件、未知/非法属性、非法 Token、非法动画/图形配置返回 `*protocol.RenderError`，带组件路径（如 `Column > Row > Button`）与 `NodeType`/`NodeID`/`Prop`/`Path`。Release（默认）：未知组件显示占位卡片，其余非法配置忽略并尽量降级，不要依赖降级行为。内存/超时后状态不应假设可信，恢复优先 `Reload`/重建（限制属于同进程隔离，见 [security.md](./security.md)）。
- DevMode HMR 产物用 source map 把运行期栈映射回 TSX `File:Line:Column`（`RuntimeError.Location`/`MappedStack`、卡片与 `Diagnostics().Location`）；Release 不注册/不映射/不泄露源路径与 `sourcesContent`；默认 `build`/`TransformFS` 无 source map。

### 7.3 `Instance.Diagnostics()` 与 `Stats()`

- `Diagnostics()` 快照：`ID`、`State`（`active`/`error`/`closed`/`idle`）、`ErrCode`、`Error`、`Stats`、`Reload`（`Generation`/`Attempts`/`Successes`/`Failures`/`Rollbacks`/最近阶段）、`Location`；`ReloadStatus()` 可单独取同一快照（Close 后仍可读）。
- `Stats()` 含节点/样式/回调计数、`PendingOps`/`DroppedOps`/`Batches`/`AppliedOps`、`Builds`/`Cleanups`/`Reloads`、`CanvasDraws`/`LiveCanvases`/`LiveShaders`、`Generation` 及 `ReloadAttempts`/`Successes`/`Failures`/`Rollbacks`，`Close` 后归零/实例为 `closed`（字段见 `mygotsx.go`）。用途：日志、测试断言（Reload 后 `Reloads`/`Generation` 递增、Close 后资源计数归零、`DroppedOps` 不异常增长）与 AI 修复循环；典型用法为 `inst.Diagnostics()` 后按 `protocol.CodeOf(diag.Error)` 分流。

### 7.4 错误卡片与“重新加载”

- 运行期错误（未捕获 JS 异常、超时、内存超限、渲染错误等）使实例进入 Error 态，并在实例区域显示由 Go 侧构建的**原生错误卡片**（不依赖 JS，其他 Instance 不受影响）。
- 卡片含错误摘要/消息、“重新加载”按钮、结构化上下文（类别、节点类型/ID、组件路径、属性、编译位置、超时/内存摘要、截断 JS 栈）及 Reload 世代/尝试与最近成功/失败摘要；DevMode 完整，Release 仅类别与紧凑 Reload 摘要。“重新加载”重载最近一次成功加载的源码（不改首次 `Load` 的 `MountOptions`）；不可用时进入错误态，由宿主 `Instance.Reload(ctx, src)` 修复。不要在 JS 回调中调 `Close()`/`Reload()`（`*protocol.BridgeError` 或死锁风险）。

### 7.5 开发期辅助

- **状态快照/注入**：`Instance.EnableDevState` + `DevStateHooks` 与 TSX `defineDevState`；仅在开发重载后恢复显式声明的粗粒度状态，不是完整 HMR（示例 `examples/dev-state`），见 [state-and-persistence.md](./state-and-persistence.md)。
- **示例数据覆盖**：`MYGO_TSX_UI=/path/to/ui.js` 可让示例加载指定产物；真实窗口示例自带 watchdog/超时环境变量，见各示例 README。

## 8. 开发脚本与提交约定

- **工具命令**：`cmd/build-core`、`cmd/mygotsx`、`cmd/verify`、`cmd/check-drift`、`cmd/mygotsx-bindings`、`cmd/mygopkg keygen|pack|verify` 与 §4 各生成器的用法见上文与 [verification.md](./verification.md)；`mygopkg pack --module <ui.js> --out <pkg> --module-id <id> --key private.pem`，`verify --package <pkg> --key public.pem`。
- **提交约定**：小步提交，Conventional Commits（`feat:`/`fix:`/`docs:`/`refactor:`/`test:`/`chore:`）；依赖升级单独提交并跑完整契约测试；改核心源码时同步 `runtime/*_virtual.js`；任何生成物必须按 §4 从 schema/源重新生成并同提交，禁止手改或手工解决生成物冲突。

## 9. 常见问题排查

| 现象 | 可能原因与处理 |
| --- | --- |
| 示例 JSX 类型报错 / VS Code `TS2875` | 检查根 `tsconfig.json`（`jsxImportSource` 与 `paths`）；新宿主模块需要 ambient `.d.ts` 与 `/// <reference path>` |
| `host:xxx` import 编译/加载失败 | 未在宿主 `RegisterModule`/`RegisterService` 注册或 specifier 拼写不一致；链接期返回 `CompileError` |
| 点击/输入后界面未更新 | 检查属性是否为 getter/`Signal`；确认 UI 批次已应用（真实窗口需下一帧；无头 Tester 调 `Frame()`）；查看 `Instance.Err()` |
| 热重载后 JS 状态丢失 | 默认 `Reload` 整 Session 重建，JS 状态重置；跨重载数据放宿主状态/服务或持久化存储，或开发期用 `EnableDevState` + `defineDevState`（见 [state-and-persistence.md](./state-and-persistence.md)） |
| 热重载失败如何区分阶段 | 返回 `*protocol.ReloadError`；`protocol.ReloadStageOf(err)` 为 `source`/`archive`/`meta`/`module`/`compile`/`cancel`/`state`/`session`/`mount`/`swap` 之一；失败保留旧 Session（见 [hot-reload.md](./hot-reload.md)） |
| 真实窗口 smoke 被跳过 | 需设置 `MYGO_TSX_*_WINDOW=1` 并在桌面环境运行；默认 `go test ./...` 自动 skip |
