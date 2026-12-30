# mygo-tsx

**面向 MyGo 的通用 TSX 动态 UI 运行时与工具链**：基于 MyGo 1.0（纯 Go GPU 自绘 UI）与 moejs（纯 Go JS 沙箱引擎），为 MyGo 应用提供原生 TSX 界面开发能力、高开发效率、运行时 UI 加载与热加载。

当前版本 **v0.5.0**（协议 v1，`minEngineVersion: 0.5.0`，变更见 [`CHANGELOG.md`](./CHANGELOG.md)）。Phase 0–5 已完成，工具链完全 Go-only；Phase 5 **M1–M4** 为 **opt-in** 同 Session HMR 能力（模块注册表、组件树复用、state cell、Instance store/Provider、依赖传播、静态样式快刷、DevMode source map、opt-in DevTools 快照、CLI `dev --hmr`、DevBridge schema v1 HotUpdate/Reload 回退、发布剥离与真实窗口 smoke），默认与 `--release` 发布产物不携带 HMR/source map。路线图见 [`docs/03-roadmap.md`](./docs/03-roadmap.md)。

## 核心特性

- **原生性能与最小运行时**：零浏览器内核、零 CGO、无 WebView；细粒度响应式直驱（无 Virtual DOM Diff）；控制面与数据面分离（高频交互、IME、滚动与数据流留在原生/Go 侧）；Session 级 Handle 隔离与回收。
- **TSX 开发效率**：`@mygo-tsx/core` 提供 automatic JSX runtime、`signal`/`memo`/`effect`/`batch`/`onCleanup` 响应式原语、组件集合与完整 TypeScript 类型；Go CLI `cmd/mygotsx`（`go run ./cmd/mygotsx build/dev`）打包为单文件 ESM 并注入协议元信息；可选 `compiler/` 提供内存 TSX 编译。仓库完全 Go-only，不需要 npm / Node / `node_modules` / `tsc`：`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`mygoui-tsx` 是虚拟模块 / tsconfig `paths` 类型别名说明符，不是 npm 包。
- **可插拔扩展机制**：`RegisterModule`（宿主能力模块）、`RegisterService` + `cmd/mygotsx-bindings`（typed Go service 绑定与 `.d.ts` 生成）、`RegisterWidget`（自定义原生控件）、`NewStream`（高频数据面直通控件）。
- **UI 热加载与开发闭环**：`Instance.Reload` 暂存新 Session 后提交换装，各阶段失败回滚保留旧 Session 与 UI；支持串行化/`ctx` 取消、`*protocol.ReloadError` 阶段、开发错误叠加层、显式粗粒度状态快照/注入（`EnableDevState` + `defineDevState`）与 Reload 指标。`mygotsx dev` 提供文件监听、schema v1 manifest 与 `--on-build`/`--on-reload` 通知；`mygotsx devbridge` 定义构建器无关的 schema v1 事件、Bus、FileWatcher 与 `Host.Apply`（优先 `HotUpdate`/失败回退 `Reload`）。Phase 5 M1–M4 opt-in HMR 通过 `mygotsx build --hmr`/`compiler.TransformFSHMR`/`Instance.HotUpdate`/`dev --hmr` 使用；完整契约见 [`docs/hot-reload.md`](./docs/hot-reload.md)。
- **视觉与分发基础**：声明式动画（`enter`/`exit`/`animate`/`matchId`）、`Svg`/`Canvas`/`ShaderBox`、主题 Token、可选 `.mygopkg` Ed25519 签名归档与校验、结构化错误叠层与诊断快照。
- **边界**：仍无原生 DevTools 面板/overlay、正式路由包/storage 包/通用 Context 框架与 hook-slot 状态迁移（后续见 Phase 6/Backlog）；HMR 已可通过 `PackageSource` 打包工作区包（如 `mygoui-tsx`），但 `dev` watcher 仍只监听入口目录。

## 快速开始

前置：只需 Go 1.27.3（跟随 MyGo 要求）。不需要安装 Node、npm、`node_modules` 或 `tsc`；构建、类型检查、测试与验证全部由 Go 工具链完成。

> **关于 import 说明符**：`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`@mygo-tsx/core/hmr` 与 `mygoui-tsx` 是**虚拟模块 / tsconfig `paths` 别名说明符**，不是 npm 包，也不存在于 `node_modules`；Go 编译器把它们解析为内嵌虚拟模块（`runtime/*_virtual.js`，由 `cmd/build-core` 从 `packages/core/src` 生成；`hmr` 仅 HMR 构建内置）或工作区包源码，TypeScript/IDE 通过根 `tsconfig.json` 的 `paths` 映射到 `.d.ts`。裸说明符 `host:*` 保持 external，由运行时 Resolver 解析宿主注册的 Module/Service。

仓库示例使用 `mygotsx/quickstart` 高层入口（几行 Go + 嵌入式 TSX 源码）：

```go
package main

import (
    "embed"

    mygotsx "mygotsx"
    "mygotsx/quickstart"
)

//go:embed src/*.tsx
var source embed.FS

func main() {
    quickstart.RunSource(source, "src/ui.tsx", quickstart.Options{
        Title:  "Counter",
        Width:  480,
        Height: 420,
        Mount:  mygotsx.MountOptions{ID: "counter"},
    })
}
```

```sh
go run ./cmd/build-core            # 修改 packages/core/src 后同步 runtime/*_virtual.js
go run ./examples/counter          # fresh clone 可直接运行（启动时编译嵌入式 TSX）
# 或先用 Go CLI 预编译产物再运行：
go run ./cmd/mygotsx build examples/counter/src/ui.tsx --outfile examples/counter/dist/ui.js
CGO_ENABLED=0 go build -o bin/counter ./examples/counter
./bin/counter                      # 需要图形显示环境
```

`quickstart` 还提供 `RunBytes` / `RunFile` / `RunFS`（预编译产物）、`Run*E`（返回错误）、`Prepare*`（无窗口测试/自定义宿主）、`OnEngine` / `OnReady` / `WindowSetup` / `Dev`（Dev Bridge manifest 监听）等；完整说明见 [`docs/getting-started.md`](./docs/getting-started.md)。

需要多实例、自定义窗口/菜单或手动控制生命周期时使用底层 `mygotsx.Engine`/`Instance` API（`NewEngine` → `Load` → `inst.Content()`/`inst.Render()` → `Close`），完整宿主代码见 [`docs/getting-started.md`](./docs/getting-started.md)。
TSX 入口示例与完整说明见 [`docs/getting-started.md`](./docs/getting-started.md)（最小页面、`quickstart` Options、底层 API 与嵌入方式）。

构建与开发监听：

```sh
go run ./cmd/mygotsx build src/ui.tsx --outfile dist/ui.js --module-id demo
go run ./cmd/mygotsx dev src/ui.tsx --outfile dist/ui.js \
  --manifest dist/manifest.json --on-build "echo build event"

# opt-in HMR 开发构建与增量监听（Phase 5，opt-in）：
go run ./cmd/mygotsx build src/ui.tsx --outfile dist/ui.js --hmr
go run ./cmd/mygotsx dev src/ui.tsx --hmr --outfile dist/ui.js --manifest dist/manifest.json

# 发布构建：默认或 --release（无 HMR bootstrap/source map；--release 另剥离 devtools/HMR helper）
go run ./cmd/mygotsx build src/ui.tsx --outfile dist/ui.js --release
```

宿主可用 `mygotsx/devbridge`（`FileWatcher`/`Bus`/`Host.Apply`）消费 manifest/通知：默认 `dev` 调用 `Instance.Reload`，`dev --hmr` 的 update 事件优先 `Instance.HotUpdate`（校验 `baseGeneration`/`prevHashes` 基线，失败/不支持时回退 `Instance.Reload`），`Host.Apply` 串行化并跳过过期世代；`--on-reload` 保持成功后回调，`--on-build` 同时接收失败事件；`--release` 剥离 fail-closed。开发期可选 `Instance.EnableDevState` + TSX `defineDevState` 恢复显式声明的粗粒度状态，或使用 Instance store（`createStore`/`Instance.Store()`）实现跨 HMR/Reload 的显式键控状态。完整说明见 [`docs/hot-reload.md`](./docs/hot-reload.md)、[`docs/state-and-persistence.md`](./docs/state-and-persistence.md) 与 [`docs/getting-started.md`](./docs/getting-started.md)。

本地无头验证（完整命令与参数见 [`docs/verification.md`](./docs/verification.md)）：

```sh
go run ./cmd/verify fast           # 快速统一验证（12 步：drift/check-drift、typecheck/typed-bindings 门禁、单测、漂移自测、--check、vet/gofmt、示例 TSX 构建、Go 核心包含 iconcodegen；默认并行独立步骤）
go run ./cmd/verify full           # 发布前完整验证（9 步去重：check-drift、类型检查、示例构建、vet/gofmt、CLI 冒烟、go test ./... 含 Gallery/TSX 构建、全量 -race；可用 --skip=go-race 做快速预检）
go run ./cmd/check-drift           # 只读契约/生成物/版本/catalog 计数/解耦守卫/相对链接检查（11 项）
go test ./internal/drift/... -count=1  # 漂移检查辅助函数自测
```

真实窗口 smoke 默认 opt-in（需要桌面显示环境），详见 [`docs/testing-and-performance.md`](./docs/testing-and-performance.md) 与各示例 README。GitHub Actions `ci.yml` **仅支持手动触发**（`workflow_dispatch`），不随 push/PR 自动运行；日常验证以本地命令为准。

## 文档

完整文档中心见 [`docs/README.md`](./docs/README.md)（按任务/场景索引）。常用入口：

- [快速开始](./docs/getting-started.md) · [核心概念](./docs/concepts.md) · [AI 组件规范](./docs/AI_COMPONENT_SPEC.md)
- [热重载与开发工作流](./docs/hot-reload.md) · [状态与持久化](./docs/state-and-persistence.md) · [扩展机制](./docs/extensions.md) · [Typed Bindings](./docs/typed-bindings.md)
- [开发指南](./docs/development.md) · [验证与漂移检查](./docs/verification.md) · [测试与性能](./docs/testing-and-performance.md) · [安全模型](./docs/security.md)
- [需求](./docs/01-requirements.md) · [架构](./docs/02-architecture.md) · [路线图](./docs/03-roadmap.md) · [设计取舍与 FAQ](./docs/design-rationale.md)
- [变更日志](./CHANGELOG.md) · [内部记录索引](./docs/notes/README.md)

## 示例与参考组件库

以下均为独立演进的参考示例与参考组件库，用于验证与展示平台能力；具体结构、验证命令与已知边界见各自 README。

- [`examples/counter`](./examples/counter/README.md) — 最小宿主 + TSX 页面（计数、条件显示、输入）
- [`examples/workbench`](./examples/workbench/README.md) — 复杂布局、数据控件、叠加与自定义控件
- [`examples/custom-widget`](./examples/custom-widget/README.md) — 自定义原生控件 + Stream 数据面直通
- [`examples/custom-theme`](./examples/custom-theme/README.md) — 仅依赖 `@mygo-tsx/core` 的第三方主题/动效上下文示例
- [`examples/smoke-window`](./examples/smoke-window/README.md) — 真实窗口 + automation 端到端 smoke（opt-in）
- [`examples/launcher`](./examples/launcher/README.md) — 多实例宿主集成、宿主模块/控件/流、Reload 与性能长稳参考
- [`examples/visuals`](./examples/visuals/README.md) — 声明式动画、`Svg`、离屏 `Canvas`、`ShaderBox`
- [`examples/dev-state`](./examples/dev-state/README.md) — 显式粗粒度状态快照/注入（`EnableDevState` + `defineDevState`）与 Dev Bridge 宿主集成
- [`examples/mygoui-tsx-gallery`](./examples/mygoui-tsx-gallery/README.md) — 参考组件库展示（分区导航、响应式外壳、部分页面实装）
- [`examples/typed-bindings`](./examples/typed-bindings/README.md) — `RegisterService` + `mygotsx-bindings` 绑定示例
- [`packages/mygoui-tsx`](./packages/mygoui-tsx/README.md) — 可选参考组件库（主题 Token / Headless 行为层 / UIArc 样式层，独立版本，含归属声明）

## 当前状态与限制

- **版本与工具链**：`v0.5.0`，协议 v1，`minEngineVersion` 默认 `0.5.0`；Go-only 工具链（无 Node/npm）：Go 1.27.3、MyGo `v1.0.0-beta.17`、moejs `v0.1.1`、esbuild Go module `0.28.2`（仅 `compiler/`/CLI），TypeScript 类型检查通过 `go tool tsgo`（版本由 `go.mod` tool 指令锁定）。
- **热重载**：`Instance.Reload` 为整 Session 重建，失败回滚保留旧 UI，JS 局部状态默认重置（可用 `defineDevState` 粗粒度快照或 Instance store `createStore`/`Instance.Store()` 保留显式键控状态，Close 清空）。Phase 5 M1–M4 opt-in HMR 支持未变模块/state cell/组件树复用、`hot.accept/dispose/data`、样式快刷、DevMode source map 与 opt-in DevTools JSON 快照；发布用默认或 `--release` 构建。详见 [`docs/hot-reload.md`](./docs/hot-reload.md)。
- **类型绑定**：`RegisterService` 同步支持 JSON 形状方法；首参 `context.Context` 自动异步返回 Promise（Close/Reload 取消 ctx，Go error/panic reject）；事件订阅不支持。详见 [`docs/typed-bindings.md`](./docs/typed-bindings.md)。
- **样式与图形**：只支持原生语义 props + Token（逻辑像素 + 颜色 Token/hex），不支持 CSS 字符串/class/Tailwind；动画为声明式（无 JS 逐帧 rAF/关键帧编排/Draggable）；`Image` 只接受 `data:` URL 或 SVG 标记，不读取本地路径；`ShaderBox` 默认仅白名单预设，自定义 Kage 源码需宿主显式 `TrustCustomShaders`。
- **归档**：`.mygopkg` 签名校验以宿主显式提供的 Ed25519 公钥集合为准，不含信任库/证书链/吊销；私钥不入包。
- **平台**：Windows 真实窗口/GPU/系统中文 IME 已在实机验证；macOS/Linux 真实窗口未在本地验证，仅无头回归覆盖。真实窗口测试默认 opt-in，CI 仅手动触发。
- **已知 MyGo 边界**：同一窗口多个 Instance 注册相同 `Shortcut` 时只有最后注册的匹配项生效（可用原生聚焦控件键盘事件或条件挂载规避）。
- **参考实现**：`packages/mygoui-tsx` 与 `examples/mygoui-tsx-gallery` 为可选参考库/展示示例，页面覆盖部分实现；其进度与缺口不阻塞平台主线，详见各自 README 与 [`docs/notes/README.md`](./docs/notes/README.md)（内部记录索引）。
