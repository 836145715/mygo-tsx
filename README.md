# mygo-tsx

**面向 MyGo 的通用 TSX 动态 UI 运行时与工具链**：基于 MyGo 1.0（纯 Go GPU 自绘 UI）与 moejs（纯 Go JS 沙箱引擎），为 MyGo 应用提供原生 TSX 界面开发能力、高开发效率、运行时 UI 加载与热加载。

当前版本 **v0.4.0**（协议 v1，`minEngineVersion: 0.4.0`，变更见 [`CHANGELOG.md`](./CHANGELOG.md)）。Phase 0–4 已完成；Phase 5 **M1**（基础运行时与模块内核）、**M2**（状态边界与组件树复用）、**M3**（样式快刷、source map、DevTools 基础）与 **M4**（CLI `dev --hmr` 增量链路、DevBridge schema v1/HotUpdate 适配、真实窗口 HMR smoke 与发布剥离）均已实现并通过本地无头/竞态/全量验证（见 [`docs/notes/phase5-m1-validation.md`](./docs/notes/phase5-m1-validation.md)、[`docs/notes/phase5-m2-validation.md`](./docs/notes/phase5-m2-validation.md)、[`docs/notes/phase5-m3-validation.md`](./docs/notes/phase5-m3-validation.md)、[`docs/notes/phase5-m4-validation.md`](./docs/notes/phase5-m4-validation.md)）；Phase 5 里程碑与后续方向见 [`docs/03-roadmap.md`](./docs/03-roadmap.md)。

## 核心特性

- **原生性能与最小运行时**：零浏览器内核、零 CGO、无 WebView；细粒度响应式直驱（无 Virtual DOM Diff）；控制面与数据面分离（高频交互、IME、滚动与数据流留在原生/Go 侧）；Session 级 Handle 隔离与回收。
- **TSX 开发效率**：`@mygo-tsx/core` 提供 automatic JSX runtime、`signal`/`memo`/`effect`/`batch`/`onCleanup` 响应式原语、组件集合与完整 TypeScript 类型；Go CLI `cmd/mygotsx`（`go run ./cmd/mygotsx build/dev`）打包为单文件 ESM 并注入协议元信息；可选 `compiler/` 提供内存 TSX 编译。仓库完全 Go-only，不需要 npm / Node / `node_modules` / `tsc`：`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`mygoui-tsx` 是虚拟模块 / tsconfig `paths` 类型别名说明符，不是 npm 包。
- **可插拔扩展机制**：`RegisterModule`（宿主能力模块）、`RegisterService` + `cmd/mygotsx-bindings`（typed Go service 绑定与 `.d.ts` 生成）、`RegisterWidget`（自定义原生控件）、`NewStream`（高频数据面直通控件）。
- **UI 热加载与开发闭环（v0.4）**：`Instance.Reload` 暂存新 Session 后提交换装，预校验/归档/元信息/模块/编译/状态/新 Session/Mount 失败均回滚保留旧 Session 与 UI；支持串行化与 `ctx` 取消、结构化 `ReloadError` 阶段、开发错误叠加层（错误类别/组件路径/编译位置/Reload 世代与尝试；DevMode 详细诊断、Release 降级）、显式粗粒度状态快照/注入（`EnableDevState` + `defineDevState`）与 Reload 指标/混合长稳测试。`mygotsx dev` 提供文件监听、`schema:1` manifest 与 `--on-build`/`--on-reload` 通知；`mygotsx dev --hmr` 提供增量 HMR manifest（update payload/source map 通知）；`mygotsx/devbridge` 定义构建器无关事件（单一 schema v1）、Bus、文件监听与 `Host.Apply` 适配（优先 `HotUpdate`/失败回退 `Reload`），任意自定义构建器可接入。
- **同 Session 模块 HMR（Phase 5 M1–M4，opt-in）**：`mygotsx build --hmr` / `compiler.TransformFSHMR` 输出带模块注册表的 HMR bootstrap（meta `format:"mygo-tsx-hmr"`, `hmrSchema:1`）；`compiler.BuildHMRUpdate` 生成增量 classic-script 负载与 manifest；`Instance.HotUpdate` / `Session.ApplyHotUpdate` 在同一 Session 内更新：未变模块 store/顶层 `signal()` state cell 状态保持、仅变化组件 proxy 重渲（旧 effect/`onCleanup`/节点清理）、父子组件/节点树复用（proxy+key+props 浅比较、`Show`/`For`/`Dynamic`/`StoreProvider` reconcile、节点 ID/事件 callback ID 保留）、模块增删与 `hot.accept`/`hot.dispose`/`hot.data`/`__hmr_dispose`、依赖图向上失效传播、模块求值失败事务回滚保留旧 UI、`DisableDynamicCode` 可用；`Instance.Store()` + `createStore`/`StoreProvider`/`useStore` 提供跨 HMR/Reload 的键控存储（版本/迁移/`resetOn`/诊断/宿主读取注入），路由/页面栈用可序列化 store 承载；`Script.RunClassicScript` 使用 Go 编译经典脚本（无 `eval`/`new Function`）；旧 ESM 产物返回 capability 失败并继续使用 `Reload`；`Stats()`/`Diagnostics().HotUpdate` 提供 HMR 世代/计数。M3 新增：组件内联静态 `style={{...}}` literal 提取为 style site，样式-only 更新通过 `__hmr.styles` 只更新绑定节点 style（不重跑组件/不重建节点/保留本地 signal），动态/变量/移除样式回退组件重渲，非法样式 spec 事务内预检回滚；HMR esbuild 外部 source map（含 `sourcesContent`）+ 模块 `SourceName`/`sourceMap`/`lineOffset` 注册与 Go `sourcemap` VLQ 反查，DevMode 将组件渲染/事件回调/热脚本 factory 错误映射回 TSX `File:Line:Column`（`RuntimeError.Location`/`MappedStack`/`Diagnostics().Location`/错误卡片），Release 不注册/不映射/不泄露；opt-in DevTools JSON 快照（`EnableDevTools`/`DevToolsSnapshot`/`DevToolsJSON`，仅 DevMode；模块图/组件实例签名渲染次数与 props 摘要/signal-effect-owner 轻量计数/Stats/错误与历史；Release 禁用）。M4 新增：`mygotsx dev --hmr` 增量监听（schema v1 HMR manifest、更新脚本负载、内嵌 `updateManifest`、source map 通知、bootstrap fallback 与回调 env），DevBridge schema v1 与 `Host.Apply` 优先 `HotUpdate`/失败回退 `Reload`（manifest 断开重建与多 Instance 隔离测试），构建模式与发布剥离（默认 `build` 无 HMR bootstrap/source map、`--release` 剥离 devtools/HMR helper 导出、`--hmr` 仅开发期并与 `--release` 互斥），opt-in 真实窗口 HMR smoke（成功/失败回滚/焦点滚动输入回归）与 opt-in 长稳/内存指标。边界：state cell 仅顶层直接命名 `signal()`，样式仅内联静态 literal（变量/动态/Theme bundle 未提取），source map 仅 HMR 且 DevMode 映射（发布用默认/`--release`，不携带 HMR/map），HMR 树 host 新增未标记 prop/children 时回退替换子树，无原生 DevTools 面板/overlay、hook-slot 状态迁移/通用 Context/正式路由包/参考包打包进 HMR。
- **视觉与分发基础**：声明式动画（`enter`/`exit`/`animate`/`matchId`）、`Svg`/`Canvas`/`ShaderBox`、主题 Token、可选 `.mygopkg` Ed25519 签名归档与校验、结构化错误叠层与诊断快照。
- **边界**：已完成 Phase 5 M1–M4 opt-in HMR（模块内核、组件树复用、state cell、Instance store/Provider、依赖传播、路由状态验证、静态样式快刷、DevMode source map、opt-in DevTools 快照、CLI `dev --hmr`/DevBridge HotUpdate 适配/发布剥离/真实窗口 HMR smoke）；仍无原生 DevTools 面板/overlay、正式路由包/storage 包/通用 Context 框架、hook-slot 状态迁移与 `mygoui-tsx` 参考包打包进 HMR（后续见 Phase 6/Backlog）。

## 快速开始

前置：只需 Go 1.27.3（跟随 MyGo 要求）。不需要安装 Node、npm、`node_modules` 或 `tsc`；构建、类型检查、测试与验证全部由 Go 工具链完成。

> **关于 import 说明符**：`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`@mygo-tsx/core/hmr` 与 `mygoui-tsx` 是**虚拟模块 / TypeScript `paths` 别名说明符**，不是 npm 包，也不存在于 `node_modules`。Go 编译器（`cmd/mygotsx` / `compiler.TransformFS`）把它们解析为内嵌虚拟模块（`runtime/core_virtual.js`、`runtime/jsx_runtime_virtual.js` 由 `cmd/build-core` 从 `packages/core/src` 生成；`@mygo-tsx/core/hmr` 仅 HMR 构建内置）或工作区包源码（`mygoui-tsx`）；TypeScript/IDE 通过根 `tsconfig.json` 的 `paths` 映射到对应 `.d.ts` 类型声明（`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`mygoui-tsx`）。裸说明符 `host:*` 保持 external，由运行时 Resolver 解析宿主注册的 Module/Service。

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

`quickstart` 还提供 `RunBytes` / `RunFile` / `RunFS`（预编译产物）、`Run*E`（返回错误）、`Prepare*`（无窗口测试/自定义宿主）、`OnEngine` / `OnReady` / `WindowSetup` / `Dev`（Dev Bridge manifest 监听）等；完整说明见 [`docs/quickstart.md`](./docs/quickstart.md)。

底层 Go 宿主 API（多实例、自定义窗口/菜单或需要手动控制生命周期时）：

```go
ctx := context.Background()
src, err := mygotsx.FromFile("dist/ui.js")
if err != nil { /* ... */ }

engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
inst, err := engine.Load(ctx, src, mygotsx.MountOptions{ID: "main"})
if err != nil { /* 结构化错误 */ }
defer inst.Close()

mygo.NewWindow(mygo.WindowOptions{
    Title:   "My App",
    Width:   960,
    Height:  640,
    Content: inst.Content(), // 或容器内调用 inst.Render()
})
```

TSX 入口（`src/ui.tsx`）：

```tsx
import { signal, Show, Column, Row, Text, Button, Input } from "@mygo-tsx/core";

export default function App() {
  const count = signal(0);
  const name = signal("");
  return (
    <Column style={{ p: 16, gap: 12, bg: "background" }}>
      <Text style={{ fontSize: 20, fg: "fg" }}>mygo-tsx Counter</Text>
      <Row style={{ gap: 8 }}>
        <Button style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
          onClick={() => count.update((n) => n + 1)}>Increment</Button>
      </Row>
      <Text>Count: {() => count.get()}</Text>
      <Show when={() => count.get() > 0}>
        <Text style={{ fg: "accent" }}>大于 0</Text>
      </Show>
      <Input value={() => name.get()} onChange={(e) => name.set(e.value || "")} placeholder="Name" />
      <Text>Hello, {() => name.get() || "world"}</Text>
    </Column>
  );
}
```

构建与开发监听：

```sh
go run ./cmd/mygotsx build src/ui.tsx --outfile dist/ui.js --module-id demo
go run ./cmd/mygotsx dev src/ui.tsx --outfile dist/ui.js \
  --manifest dist/manifest.json --on-build "echo build event"

# Phase 5 opt-in：HMR bootstrap 产物（加载后可用 Instance.HotUpdate 应用增量 script/manifest）
go run ./cmd/mygotsx build src/ui.tsx --outfile dist/ui.js --hmr

# Phase 5 M4：增量 HMR 开发监听（schema v1 manifest + update payload + source map 通知）
go run ./cmd/mygotsx dev src/ui.tsx --hmr --outfile dist/ui.js \
  --manifest dist/manifest.json

# 发布构建：默认或 --release（无 HMR bootstrap/source map；--release 另剥离 devtools/HMR helper）
go run ./cmd/mygotsx build src/ui.tsx --outfile dist/ui.js --release

# 也可先构建独立二进制后重复使用：go build -o bin/mygotsx ./cmd/mygotsx && ./bin/mygotsx build ...
# 查看帮助与版本：go run ./cmd/mygotsx --help / --version
```

宿主可用 `mygotsx/devbridge`（`FileWatcher`/`Bus`/`Host.Apply`）消费 manifest/通知：默认 `dev` 调用 `Instance.Reload`，`dev --hmr` 的 update 事件优先 `Instance.HotUpdate` 并在失败/不支持时回退 `Instance.Reload`；`--on-reload` 保持成功后回调，`--on-build` 同时接收失败事件。开发期可选 `Instance.EnableDevState` + TSX `defineDevState` 恢复显式声明的粗粒度状态（非完整 HMR）。M1–M4 同 Session HMR 为 opt-in：`mygotsx build --hmr` + `compiler.TransformFSHMR` / `compiler.BuildHMRUpdate` + `Instance.HotUpdate` 与 `dev --hmr`/DevBridge 全链路。完整说明见 [`docs/hot-reload.md`](./docs/hot-reload.md) 与 [`docs/state-and-persistence.md`](./docs/state-and-persistence.md)，M1/M2/M3/M4 边界与证据见 [`docs/notes/phase5-m1-validation.md`](./docs/notes/phase5-m1-validation.md)、[`docs/notes/phase5-m2-validation.md`](./docs/notes/phase5-m2-validation.md)、[`docs/notes/phase5-m3-validation.md`](./docs/notes/phase5-m3-validation.md)、[`docs/notes/phase5-m4-validation.md`](./docs/notes/phase5-m4-validation.md)，示例见 [`examples/dev-state`](./examples/dev-state/README.md) 与 [`examples/smoke-window`](./examples/smoke-window/README.md)。

更多接入细节见 [`docs/getting-started.md`](./docs/getting-started.md) 与 [`docs/quickstart.md`](./docs/quickstart.md)，全部文档见 [`docs/README.md`](./docs/README.md)。

本地无头验证：

```sh
go run ./cmd/verify fast           # 快速统一验证（typecheck/typed-bindings 门禁/单测/漂移自测/--check/vet/gofmt/Go 核心包）
go run ./cmd/verify full           # 发布前完整验证（含 check-drift、示例构建检查、go test ./...、Gallery、-race）
go run ./cmd/check-drift           # 只读契约/生成物/版本/catalog 计数/相对链接检查
go test ./internal/drift/... -count=1  # 漂移检查辅助函数自测
go tool tsgo -p tsconfig.typed-bindings.json  # 生成 .d.ts 的 skipLibCheck=false 严格类型门禁
go run ./cmd/build-core -check     # 校验 runtime/*_virtual.js 与 packages/core/src 同步
go test ./packages/core/test ./packages/mygoui-tsx/test -count=1  # core/mygoui JS 单测（Go + moejs）
go test ./... -count=1             # 全部 Go 无头测试
```

也可单独运行 `go tool tsgo -p tsconfig.json`（类型检查）、`go run ./cmd/build-core`（同步虚拟模块）、`go run ./cmd/mygotsx-bindings ...`（生成绑定）、`go vet ./... && gofmt -l .`、`CGO_ENABLED=0 go test ./examples/...`。真实窗口 smoke 默认 opt-in（需要桌面显示环境），详见 [`docs/testing-and-performance.md`](./docs/testing-and-performance.md) 与各示例 README；统一验证入口与参数见 [`docs/verification.md`](./docs/verification.md)。GitHub Actions `ci.yml` **仅支持手动触发**（`workflow_dispatch`），不随 push/PR 自动运行；日常验证以本地命令为准。

## 文档目录

文档中心：[`docs/README.md`](./docs/README.md)（按 Getting Started / Concepts / Guides / Cookbook / Architecture / Reference / Development / Design Notes 分类）。

| 分类 | 文档 |
| --- | --- |
| Getting Started | [`docs/getting-started.md`](./docs/getting-started.md) · [`docs/quickstart.md`](./docs/quickstart.md) |
| Concepts | [`docs/concepts.md`](./docs/concepts.md) · [`docs/extensions.md`](./docs/extensions.md) · [`docs/state-and-persistence.md`](./docs/state-and-persistence.md) |
| Guides | [`docs/hot-reload.md`](./docs/hot-reload.md) · [`docs/development.md`](./docs/development.md) · [`docs/verification.md`](./docs/verification.md) · [`docs/testing-and-performance.md`](./docs/testing-and-performance.md) · [`docs/security.md`](./docs/security.md) |
| Cookbook | [`docs/cookbook/README.md`](./docs/cookbook/README.md)（高层入口 quickstart、宿主模块、typed bindings、自定义控件与 Stream、状态共享、热重载、样式主题、测试、错误诊断） |
| Architecture | [`docs/01-requirements.md`](./docs/01-requirements.md) · [`docs/02-architecture.md`](./docs/02-architecture.md) · [`docs/03-roadmap.md`](./docs/03-roadmap.md) |
| Reference | [`docs/AI_COMPONENT_SPEC.md`](./docs/AI_COMPONENT_SPEC.md) · [`docs/typed-bindings.md`](./docs/typed-bindings.md) · [`packages/core/index.d.ts`](./packages/core/index.d.ts) · [`CHANGELOG.md`](./CHANGELOG.md) |
| Design Notes | [`docs/design-rationale.md`](./docs/design-rationale.md) · [`docs/faq.md`](./docs/faq.md) |
| 内部记录 | [`docs/notes/CURRENT.md`](./docs/notes/CURRENT.md)（交接入口）· [`docs/notes/`](./docs/notes/)（历史验证、性能、审查、缺口与本次文档重构记录，非对外契约） |

## 示例与参考组件库

以下均为独立演进的参考示例与参考组件库，用于验证与展示平台能力；具体结构、验证命令与已知边界见各自 README。

- [`examples/counter`](./examples/counter/README.md) — 最小宿主 + TSX 页面（计数、条件显示、输入）
- [`examples/workbench`](./examples/workbench/README.md) — 复杂布局、数据控件、叠加与自定义控件
- [`examples/custom-widget`](./examples/custom-widget/README.md) — 自定义原生控件 + Stream 数据面直通
- [`examples/smoke-window`](./examples/smoke-window/README.md) — 真实窗口 + automation 端到端 smoke（opt-in）
- [`examples/launcher`](./examples/launcher/README.md) — 多实例宿主集成、宿主模块/控件/流、Reload 与性能长稳参考
- [`examples/visuals`](./examples/visuals/README.md) — 声明式动画、`Svg`、离屏 `Canvas`、`ShaderBox`
- [`examples/dev-state`](./examples/dev-state/README.md) — 显式粗粒度状态快照/注入（`EnableDevState` + `defineDevState`）与 Dev Bridge 宿主集成
- [`examples/mygoui-tsx-gallery`](./examples/mygoui-tsx-gallery/README.md) — 参考组件库展示（分区导航、响应式外壳、部分页面实装）
- [`examples/typed-bindings`](./examples/typed-bindings/README.md) — `RegisterService` + `mygotsx-bindings` 绑定示例
- [`packages/mygoui-tsx`](./packages/mygoui-tsx/README.md) — 可选参考组件库（主题 Token / Headless 行为层 / UIArc 样式层，独立版本，含归属声明）

## 当前状态与限制

- **版本与工具链**：`v0.4.0`，协议 v1，`minEngineVersion` 默认 `0.4.0`；Go-only 工具链（无 Node/npm）：Go 1.27.3、MyGo `v1.0.0-beta.17`、moejs `v0.1.1`、esbuild Go module `0.28.2`（仅 `compiler/`/CLI），TypeScript 类型检查通过 `go tool tsgo`（版本由 `go.mod` tool 指令锁定）。
- **热重载**：`Instance.Reload` 为整 Session 重建；提交前失败（源码/归档/元信息/模块/编译/状态/新 Session/Mount）保留旧 Session 与旧 UI，提交后运行期失败进入可恢复错误态；JS 局部状态默认重置，可选 `EnableDevState` + `defineDevState` 恢复显式声明的粗粒度状态，或使用 `createStore`/`Instance.Store()` 实现跨 HMR/Reload 的显式键控状态（版本/迁移/`resetOn`/宿主读取注入，Close 清空）；通用 Dev Bridge 支持 CLI 与自定义构建器。Phase 5 M1–M4 提供 opt-in 同 Session HMR（`--hmr` + `Instance.HotUpdate` + `dev --hmr`）：未变模块/state cell/父子未变实例与节点状态保持、组件 proxy 选择性重渲、组件树复用、依赖传播与 `hot.accept`/`hot.dispose`/`hot.data`、模块增删 dispose、失败事务回滚与 `DisableDynamicCode` 场景、静态内联样式快刷（不重跑组件/保留本地 signal，动态/变量/移除回退）、DevMode HMR source map（`RuntimeError.Location`/`MappedStack`/错误卡片/`Diagnostics().Location`，Release 不映射/不泄露）、opt-in DevTools JSON 快照（仅 DevMode、`EnableDevTools`/`DevToolsSnapshot`/`DevToolsJSON`，Release 禁用）；路由/页面栈可用可序列化 store 承载；`dev --hmr`/DevBridge schema v1 优先 HotUpdate/回退 Reload、发布剥离与真实窗口 HMR smoke 已支持；发布产物使用默认或 `--release` 构建（不含 HMR bootstrap/source map）。原生 DevTools 面板/overlay、正式路由包/storage 包仍属后续方向。
- **类型绑定**：`RegisterService` 默认支持同步 JSON 形状方法；首个参数为 `context.Context` 的方法自动异步返回 Promise（独立 goroutine 在 Session JS goroutine 安全 settle，Close/Reload 取消 ctx，Go error/panic reject）；事件订阅仍不支持；不支持签名在 Load/Reload 明确报错。详见 [`docs/typed-bindings.md`](./docs/typed-bindings.md)。
- **样式与图形**：只支持原生语义 props + Token（逻辑像素 + 颜色 Token/hex），不支持 CSS 字符串/class/Tailwind；动画为声明式（无 JS 逐帧 rAF/关键帧编排/Draggable）；`Image` 只接受 `data:` URL 或 SVG 标记，不读取本地路径；`ShaderBox` 默认仅白名单预设，自定义 Kage 源码需宿主显式 `TrustCustomShaders`。
- **归档**：`.mygopkg` 签名校验以宿主显式提供的 Ed25519 公钥集合为准，不含信任库/证书链/吊销；私钥不入包。
- **平台**：Windows 真实窗口/GPU/系统中文 IME 已在实机验证；macOS/Linux 真实窗口未在本地验证，仅无头回归覆盖。真实窗口测试默认 opt-in，CI 仅手动触发。
- **已知 MyGo 边界**：同一窗口多个 Instance 注册相同 `Shortcut` 时只有最后注册的匹配项生效（可用原生聚焦控件键盘事件或条件挂载规避）。
- **参考实现**：`packages/mygoui-tsx` 与 `examples/mygoui-tsx-gallery` 为可选参考库/展示示例，页面覆盖部分实现；其进度与缺口不阻塞平台主线，详见各自 README 与 [`docs/notes/CURRENT.md`](./docs/notes/CURRENT.md)。
