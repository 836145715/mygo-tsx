# mygo-tsx

[![CI](https://github.com/836145715/mygo-tsx/actions/workflows/ci.yml/badge.svg)](https://github.com/836145715/mygo-tsx/actions/workflows/ci.yml)

基于 MyGo 1.0（纯 Go GPU 自绘 UI）与 moejs（纯 Go JS 沙箱引擎）的跨平台原生 TSX 动态 UI 运行时与开发工具链。

目标：为 Go 桌面应用（类 uTools 启动器、模块化工作台、热更新插件宿主、AI 生成界面）提供无 WebView、零 CGO、支持 TSX 编写与热加载的动态原生界面能力。

## 核心原则

- 零浏览器内核、零 CGO
- 细粒度响应式直驱（无 Virtual DOM Diff）
- 控制面与数据面分离（高频交互、IME、大列表留在 Go 宿主侧）
- Session 级 Handle 表隔离与内存回收
- 微内核 + 可插拔注册表

## 当前状态

**Phase 0（技术验证）、Phase 1（最小闭环 MVP）与 Phase 2（复杂工作台与扩展生态）已完成**：

```text
TSX / 编译器子包 → 静态元信息校验 → moejs 沙箱加载 → NodeRecord 渲染器 → MyGo 原生渲染 → 交互更新 → Reload / Close 回收
```

- **Phase 2 组件与叠加**：`Grid`、`Split`、`Tabs`/`TabsBase`、`Sidebar`、`List`、`Table`、`Tree`、`Select`/`ComboboxBase`、`Toggle`/`Checkbox`/`Switch`、`Icon`、`Image`、`Badge`、`Divider`、`Progress`、`Popover`/`PopoverBase`、`Dialog`/`DialogBase`、`Menu`、`Toast`、`Shortcut`、`ButtonBase`、`ThemeProvider`，以及全部 props/样式类型（见 [`docs/AI_COMPONENT_SPEC.md`](./docs/AI_COMPONENT_SPEC.md) 与 [`packages/core/index.d.ts`](./packages/core/index.d.ts)）。
- **扩展机制**：`RegisterWidget` 完整生命周期（响应式 props、`Emit` 事件、`OnDispose`、多 Engine 隔离、TSX `widget("Name")`）；`RegisterModule` 按 Session 绑定 + `HostSession.OnCleanup`；`Engine.NewStream()` 高频数据面通道（`streamId`/`sourceId` 整数句柄，Go 直推控件，不经过 moejs）。
- **热重载**：`Instance.Reload(ctx, src)` 重建 Session 与视图（旧 Handle 立即失效、旧资源清理、可继续交互）；`mygo-tsx dev` 文件监听 + 重建 + manifest / `--on-reload` 回调通知。
- **错误与诊断**：原生 ErrorBoundary 错误卡片（错误摘要 + 重新加载按钮，实例错误不影响其他实例）；DevMode 严格校验未知组件/属性/Token（错误含组件路径与节点上下文），Release 合理降级。
- **可选编译器**：`compiler/` 子包用 esbuild Go API 在内存中编译 TSX（`TransformTSX` / `LoadTSX`），内置虚拟 `@mygo-tsx/core`，返回结构化 `CompileError` 诊断；核心包不依赖 esbuild。
- **示例**：`examples/counter`（MVP）、`examples/workbench`（Sidebar + Tabs + List + Dialog + 自定义控件的工作台 demo）、`examples/custom-widget`（自定义控件 + stream 直通 + MyGo terminal 插件挂接）、`examples/smoke-window`（真实窗口 + automation 端到端 smoke：GPU 截图/真实输入/中文 IME/Reload/Close/错误卡）、`examples/launcher`（最小启动器 / 插件宿主 dogfooding：双实例隔离、RegisterModule 宿主能力、Popover 详情、RegisterWidget + stream 直通、Reload 与无头/真实窗口/指标测试）。
- **CI**：GitHub Actions `ci.yml` 在 `windows-latest` 与 `macos-latest` 上执行 npm ci、core 构建同步检查、core 单测、示例 typecheck/build、gofmt、go vet 与 `CGO_ENABLED=0 go test ./...`（真实窗口测试默认 opt-in skip）。
- **验证记录**：Phase 1 见 [`docs/notes/phase1-validation.md`](./docs/notes/phase1-validation.md)；Phase 2 完成项、测试命令、退出标准核对、未验证边界与性能基线见 [`docs/notes/phase2-validation.md`](./docs/notes/phase2-validation.md)；Windows 实机真实窗口 smoke（含 GPU、系统中文 IME、Reload/Close/错误卡）见 [`docs/notes/real-window-smoke.md`](./docs/notes/real-window-smoke.md)；Launcher dogfooding（API 发现/修复、完整 Session 内存、更新延迟 p95 与 Reload/Load-Close 长稳）见 [`docs/notes/dogfooding.md`](./docs/notes/dogfooding.md)。
- **未实现（Phase 3）**：声明式动画 `enter/exit/animate/matchId`、`Svg`/`Canvas`/`ShaderBox`、签名归档包等；样式始终是原生语义 props + Token，不提供 CSS 字符串或工具类语法。

## 快速开始

前置：Go 1.27.3、Node 23 / npm（仅构建 TSX 产物或运行 CLI 时需要；运行时不需要 Node 或 `node_modules`）。

```sh
npm install                        # 安装 esbuild 0.28.2、typescript 7.1.2（node_modules 不提交）
npm run build:core                 # 构建 @mygo-tsx/core 并同步 runtime 内嵌虚拟模块源码
npm run build:examples             # 构建 counter / workbench / custom-widget / smoke-window / launcher 的 TSX 产物
npm run typecheck:examples         # 所有示例 TSX 类型检查
CGO_ENABLED=0 go build -o bin/counter.exe ./examples/counter
./bin/counter.exe                  # 需要图形显示环境；无头验证见下
```

> PowerShell 设置环境变量：`$env:CGO_ENABLED='0'`。示例的 Go 测试会自动调用 `@mygo-tsx/cli` 构建到临时文件并用 `ui.NewTester` 驱动交互，无需提前构建 `dist/`。
>
> 仓库根 `tsconfig.json` 固定 `jsx: react-jsx`、`jsxImportSource: @mygo-tsx/core` 并通过 `paths` 映射 `@mygo-tsx/core` / `@mygo-tsx/core/jsx-runtime` 到 `packages/core/*.d.ts`：VS Code TS Server 直接打开示例 TSX 即可正确解析 JSX 类型（无 `TS2875`），`npm run typecheck:examples` / `typecheck:example` 也直接使用该配置（无需命令行参数，无 `node_modules` 时 paths 仍可解析）。

### 无头测试与验收命令

```sh
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s        # 全部 Go 测试（含示例、compiler、CLI dev）
npm run test:core                                          # @mygo-tsx/core 响应式/组件单测
npm run typecheck:examples                                 # 示例 TSX 类型检查
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 360s   # 竞态检查（测试用 CGO）
go vet ./... && gofmt -l .

# 真实窗口 smoke（仅在有桌面显示环境手动开启；无 env 时默认 skip，不影响无头 CI）
npm run build:smoke-window
CGO_ENABLED=0 go build -o bin/smoke-window ./examples/smoke-window
# Windows PowerShell: $env:MYGO_TSX_SMOKE_WINDOW='1'
MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindow -count=1 -v -timeout 180s

# Launcher 示例（真实窗口 smoke 与性能/长稳测量同样 opt-in；无 env 时默认 skip）
npm run build:launcher
MYGO_TSX_LAUNCHER_WINDOW=1 go test ./examples/launcher -run TestRealWindowLauncher -count=1 -v -timeout 180s
MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v -timeout 180s
```

## 使用方式（Go 宿主）

```go
src, err := mygotsx.FromFile("dist/ui.js")
if err != nil { /* ... */ }

engine := mygotsx.NewEngine(mygotsx.EngineOptions{
    MaxMemoryBytes:  32 << 20,       // 单实例 JS 内存上限；0=默认 32 MiB，负值=不限
    ExecTimeout:     2 * time.Second, // 单次同步任务（load/mount/事件回调）超时
    DevMode:         false,          // true: 未知组件/属性/Token 返回含组件路径的 RenderError
    DisableEval:     false,
})
inst, err := engine.Load(ctx, src, mygotsx.MountOptions{
    ID:    "counter",
    Props: map[string]any{"streamId": float64(stream.ID())}, // 传给 __mygo_mount(props) / App(props)
})
if err != nil { /* 结构化错误：CompileError / ProtocolError / ... */ }
defer inst.Close()

mygo.NewWindow(mygo.WindowOptions{
    Title:   "Counter",
    Width:   480,
    Height:  420,
    Content: inst.Content(), // *ui.Content（内部 ui.View(func(){ inst.Render() })）
})
```

- 容器内嵌入：在 MyGo view 构建上下文（`ui.Current()` 有效）调用 `inst.Render()`，返回 `ui.Element` 包装器；`inst.Render()` 首次调用会捕获当前 `ui.Context` 作为 UI 线程调度入口（`Context.Post`）。
- `inst.Close()`：立即失效 Handle、终止并等待 JS eventloop、异步 `Post` UI 清理；`inst.Done()` / `inst.Wait(ctx)` 等待清理完成（Tester 中调用 `Frame()` 后完成）。禁止在 JS 回调中调用 `Close()`。
- `inst.Reload(ctx, newSrc)`：默认整棵重建（新 Session/根视图，旧 Handle 立即失效，旧 Session 清理先于新批次投递；旧视图被安全替换后新视图可继续交互）。编译/元信息错误时保留旧 Session 与 UI；运行期错误卡片上的“重新加载”按钮会重载最近一次成功加载的源码。
- `inst.Err()` 返回结构化错误；运行期错误（回调抛错、超时、内存超限、渲染错误）在实例区域显示原生错误卡片，其他实例不受影响。
- `inst.Stats()` 返回当前 Session 的 handles/计数快照（`Nodes`/`Styles`/`Callbacks`/`PendingOps`/`DroppedOps`/`Batches`；Close 后归零），供宿主诊断与长稳测试使用。

### 扩展注册表：Widget / Module / Stream

```go
// 1) 宿主业务模块（按 Session 绑定虚拟 JS 模块，无需 node_modules）
err := engine.RegisterModule("host:add", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
    sess.OnCleanup(func() { /* Session 关闭或 Reload 时清理 */ })
    return map[string]mygotsx.HostFunc{
        "add": func(args []any) (any, error) { /* 校验参数、返回 Go 值 */ },
    }, nil
})

// 2) 数据面流：Go 直接推送，不经过 moejs；流属于单个 Engine
stream := engine.NewStream() // ID() 为 1,2,... 整数句柄

// 3) 自定义原生控件（响应式 props / Emit 事件 / OnDispose / 流订阅）
err = engine.RegisterWidget("StreamProbe", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
    label := ctx.PropSignal("label") // *ui.Signal[any]，可绑定到原生属性
    ctx.OnProp("label", func(v any) { /* UI 线程属性更新 */ })
    ctx.OnDispose(func() { /* 卸载/Close 清理 */ })
    count := ui.NewSignal(0)
    ok := ctx.SubscribeStream(uint32(ctx.PropInt("streamId")), func(data []byte) {
        count.Update(func(n int) int { return n + 1 }) // 已在 UI 线程
    })
    return func() mygotsx.Element {
        if !ok { return ui.Text("no-stream") }
        return ui.Text(func() string { return fmt.Sprintf("%v:%d", label.Get(), count.Get()) })
    }, nil
})
```

TSX 侧：

```tsx
import { widget, Show, Column, Text, signal } from "@mygo-tsx/core";
import { add } from "host:add"; // 需宿主 RegisterModule("host:add", ...)

const StreamProbe = widget("StreamProbe"); // 自定义标签：Go RegisterWidget 的名字

export default function App(props: any) {
  const n = signal(add(20, 22)); // 22→42
  return (
    <Column>
      <Text>{"result: " + n.get()}</Text>
      <StreamProbe streamId={props.streamId} label="probe" onPing={(e) => console.log(e)} />
    </Column>
  );
}
```

- 数据面：`stream.Push([]byte)` / `stream.PushString(...)` 可从任意 goroutine 调用；控件通过 `SubscribeStream` 在 UI 线程接收；TSX 只传整数 `streamId`/`sourceId`。
- 自定义控件的 props（包括 `label`）是控件自己的数据，可用 `ctx.PropSignal("label")` 读取；适配器不会再把 `label` prop 当作无障碍名称覆盖控件返回元素的文本。若控件需要显式无障碍名称，在返回的 `ui.Element` 上调用 `.Label(...)`。
- 注册表归属 `Engine`：不同 Engine 的 Widget、Module、Stream 互相隔离；未注册模块在 Load 链接期返回 `CompileError`。
- 权限/线程约定：宿主函数只应做参数校验与权限限制；JS 回调中禁止调用 `Close`/`Reload`；`HostFunc` 返回值/参数必须是 JSON 兼容值。

### 错误与 DevMode

`DevMode: true` 时未知组件、未知/非法属性、非法样式 Token 返回 `*protocol.RenderError`（含 `NodeType`、`NodeID`、`Prop`、`Path` 如 `Column > Button` 与消息）。Release 模式未知组件降级为占位错误卡片、非法属性/样式忽略。所有结构化错误：`CompileError`、`ProtocolError`、`RuntimeError`、`TimeoutError`、`MemoryLimitError`、`BridgeError`、`RenderError`（`protocol.CodeOf(err)` 可分类）。

## TSX 编写（`@mygo-tsx/core`）

组件、props、语义 Token、受控值、事件、自定义控件/宿主模块约束、禁止事项的精简契约见 [`docs/AI_COMPONENT_SPEC.md`](./docs/AI_COMPONENT_SPEC.md)；完整 TypeScript 类型见 [`packages/core/index.d.ts`](./packages/core/index.d.ts)。

```tsx
import { signal, Show, Column, Row, Text, Button, Input } from "@mygo-tsx/core";

export default function App() {
  const count = signal(0);
  const name = signal("");
  return (
    <Column style={{ p: 16, gap: 12, bg: "background" }}>
      <Text style={{ fontSize: 20, fg: "fg" }}>mygo-tsx Counter</Text>
      <Row style={{ gap: 8 }}>
        <Button style={{ bg: "accent", fg: "accentText", p: 8, radius: 6, hover: { bg: "accentHover" } }} onClick={() => count.update((n) => n + 1)}>
          Increment
        </Button>
      </Row>
      <Text>Count: {() => count.get()}</Text>
      <Show when={() => count.get() > 0} fallback={<Text style={{ fg: "muted" }}>还没有点击</Text>}>
        <Text style={{ fg: "accent" }}>条件显示: 计数大于 0（{() => count.get()}）</Text>
      </Show>
      <Input value={() => name.get()} onChange={(e) => name.set(e.value || "")} placeholder="输入名字" />
      <Text>Hello, {() => name.get() || "world"}</Text>
    </Column>
  );
}
```

- 响应式原语：`signal(initial)` → `{ get, peek, set, update }`；`memo`、`effect`、`batch`、`onCleanup`。
- 组件函数只在挂载时执行一次；属性 getter（`{() => count.get()}`、`value={() => ...}`、`style={() => ...}`）自动订阅并只发对应 `setProp`；`Signal` 对象也会自动转成 getter。
- 受控组件：`Input(value)`、`Select(value)`、`Toggle/Checkbox/Switch(checked)`、`Tabs(selected)`、`Sidebar/List/Table/Tree(selected)`、`Split(size)`、`Popover/Dialog/Menu(open)` 在原生交互后触发 `onChange(e)`，JS 更新 signal 后回流到原生。
- 样式：逻辑像素与语义 Token；交互态 `hover/pressed/focused/disabled` 内仅常量样式；静态样式内容哈希去重。
- 布局组件：`Box/Column/Row/ScrollView/Grid/Split/Tabs/Sidebar`；数据组件：`List/Table/Tree`；表单元件：`Input/Select/ComboboxBase/Toggle/Checkbox/Switch`；视觉/反馈：`Icon/Image/Badge/Divider/Progress/Toast/Shortcut`；叠加：`Popover/PopoverBase/Dialog/DialogBase/Menu`；无样式原语：`ButtonBase/TabsBase/ComboboxBase/PopoverBase/DialogBase`；主题：`ThemeProvider`。

## CLI 与热重载

```sh
# 构建单文件 ESM（esbuild 0.28.2，jsx automatic，内联 core，静态协议头）
node packages/cli/bin/mygo-tsx.mjs build <entry.tsx> --outfile dist/ui.js [--module-id <id>]

# 开发监听：文件变化→重建→manifest / --on-reload 回调通知宿主
node packages/cli/bin/mygo-tsx.mjs dev <entry.tsx> --outfile dist/ui.js \
  [--manifest dist/manifest.json] [--on-reload "node scripts/reload.mjs"]
```

- `build` 产物源码首行写入静态协议元信息 magic comment：

```text
/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */
```

  `protocol.ValidateSource` 在任何 Compile/Link/Load 之前校验；`ModuleSource.Meta` 可作 sidecar（冲突报 `ProtocolError`）；产物同时导出 `__mygo_tsx_meta__` 仅作诊断。
- 裸说明符（不是相对/绝对路径、也不是 `@mygo-tsx/core*`）保持 external 交给运行时 Resolver，因此 `import { x } from "host:add"` 可由 `Engine.RegisterModule` 提供。
- `dev` 监听入口所在目录（支持递归时连同导入的本地模块），去抖重建，失败时保留上次成功产物并写 manifest `{ok:false, error}`；成功后更新 `{generation, ok:true, outfile, entry, moduleId, builtAt}` 并执行 `--on-reload <command>`，环境变量为 `MYGO_TSX_RELOAD_FILE`、`MYGO_TSX_RELOAD_GENERATION`、`MYGO_TSX_RELOAD_ENTRY`（及 `MYGO_TSX_RELOAD_MODULE_ID`）。宿主重读 outfile 后调用 `Instance.Reload(ctx, FromFile(...))`。最小自动化流程见 `TestCLIDevWatchRebuildNotifyManifest`。
- 产物导出：`__mygo_mount(props)`、`__mygo_dispatch(cbId, payloadJSON)`、`__mygo_tsx_meta__`、默认导出。

## 可选运行时编译器（`compiler/`）

```go
import (
    mygotsx "mygotsx"
    "mygotsx/compiler"
)

js, diags, err := compiler.TransformTSX("ui.tsx", tsxSource) // 内存编译（含静态协议头）
ins, err := compiler.LoadTSX(ctx, engine, "ui.tsx", tsxSource, mygotsx.MountOptions{})
```

- `TransformTSX` 使用 esbuild Go API（锁定 `v0.28.2`）把 `@mygo-tsx/core` 与 `@mygo-tsx/core/jsx-runtime` 作为内置虚拟模块打包，外部仅保留虚拟 `__mygo_bridge` 与宿主模块说明符；编译错误返回 `[]Diagnostic`（File/Line/Column/Text）与 `*protocol.CompileError`。
- `LoadTSX` 编译后交给 `Engine.Load`；TSX 字符串 → 编译 → 加载 → 渲染由 `compiler/compiler_test.go` 验证。
- **核心不依赖 esbuild**：`go list -deps . ./protocol ./runtime ./reconciler ./adapter/mygo ./registry` 不包含 esbuild/compiler；esbuild 仅在导入 `mygotsx/compiler` 时进入二进制。Phase 2 选择同模块 + 独立子包（未拆子模块）的理由与二进制体积增量见 `docs/notes/phase2-validation.md`。

## Go 包结构

- `protocol/` — 协议常量、Op/Meta、静态元信息解析校验、结构化错误（含 `RenderError.Path`）
- `runtime/` — moejs 封装：编译/link 缓存、虚拟模块 Resolver（`__mygo_bridge`、内嵌 `@mygo-tsx/core`、宿主注册模块）、独占 eventloop、内存/超时/中断、错误映射
- `reconciler/` — Session、Handle 表、指令校验、op 缓冲 + `batchCommit`、锚点插入/子树移除、事件表与异步派发、`Close`/`Done`/`Wait`、`InitialProps`
- `adapter/mygo/` — 唯一依赖 MyGo 的渲染适配层：NodeRecord 描述符、全部 Phase 2 组件映射、`s.Dynamic` 样式、`ui.For`/`DynamicOn`/`ui.OnCleanup`、ErrorBoundary 卡片、Widget 响应式上下文/流/事件、主题映射
- `registry/` — Engine 级 Widget/Module 注册表 + `Stream` 数据面通道（多 Engine 隔离）
- `compiler/` — 可选子包：esbuild Go API 内存 TSX 编译（`TransformTSX` / `LoadTSX`）
- `mygotsx.go` — 公开 API：`Engine`/`EngineOptions`、`RegisterWidget`/`RegisterModule`/`NewStream`、`Load`、`ModuleSource`、`MountOptions.Props`、`Instance`（`Content`/`Render`/`Reload`/`Close`/`Done`/`Wait`/`Err`）
- `packages/core` — `@mygo-tsx/core`（TSX 运行时、响应式原语、全部组件、类型声明）
- `packages/cli` — `@mygo-tsx/cli`（`build` / `dev`）
- `examples/counter` — Phase 1 MVP 示例
- `examples/workbench` — Phase 2 工作台 demo（Sidebar/Tabs/List/Dialog/自定义控件）
- `examples/custom-widget` — 自定义控件 + stream 数据面 + MyGo terminal 插件挂接示例（含无头测试）
- `examples/smoke-window` — 真实 MyGo 窗口 + automation 插件端到端 smoke（GPU 截图、真实输入、系统中文 IME、Reload/Close/错误卡；测试 opt-in）
- `examples/launcher` — 启动器 / 插件宿主 dogfooding（双实例、RegisterModule、Popover 详情、RegisterWidget + stream、无头/真实窗口/性能长稳测试）
- `scripts/` — `build-core.mjs`（同步 `runtime/*_virtual.js`）、`test-core.mjs`
- `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js` — 由 `npm run build:core` 生成并 `go:embed` 的虚拟模块源码（随仓库提交）

## 文档

- [需求规格说明书（SRS）](./docs/01-requirements.md)
- [架构设计说明书（SAD）](./docs/02-architecture.md)
- [实施路线图与验收计划](./docs/03-roadmap.md)
- [AI 组件规范](./docs/AI_COMPONENT_SPEC.md)
- [Phase 0 依赖锁定](./docs/notes/dependencies.md)
- [MyGo API 核对](./docs/notes/mygo-api-check.md)
- [Phase 0 技术验证记录](./docs/notes/phase0-validation.md)
- [P1-5a 渲染器 spike 实测](./docs/notes/p1-5a-renderer-spike.md)
- [Phase 1 验证记录与性能基线](./docs/notes/phase1-validation.md)
- [Phase 2 验证记录与性能/未验证边界](./docs/notes/phase2-validation.md)
- [真实窗口 Smoke 验证记录（Windows 实机）](./docs/notes/real-window-smoke.md)
- [Launcher Dogfooding、性能与长稳记录](./docs/notes/dogfooding.md)
- 示例说明：[counter](./examples/counter/README.md) · [workbench](./examples/workbench/README.md) · [custom-widget](./examples/custom-widget/README.md) · [smoke-window](./examples/smoke-window/README.md) · [launcher](./examples/launcher/README.md)

## 已知边界

- 真实窗口 / GPU / 系统中文 IME 已在 Windows 10 amd64 桌面实机验证（`examples/smoke-window`、`examples/launcher` 真实窗口 smoke 与 [`docs/notes/real-window-smoke.md`](./docs/notes/real-window-smoke.md)、[`docs/notes/dogfooding.md`](./docs/notes/dogfooding.md)）；macOS/Linux 真实窗口仍未在本机验证（GitHub Actions 上 macOS 运行无头测试）。真实窗口测试默认 opt-in（`MYGO_TSX_SMOKE_WINDOW=1` / `MYGO_TSX_LAUNCHER_WINDOW=1`），无显示器 CI 中自动 skip；`mygo build` 发布构建会剥离 automation 插件。
- MyGo 的全局 `Shortcut` 在同一窗口只触发最后注册的匹配快捷键：多个 Instance 同时注册相同 `Shortcut` 会互相遮蔽（launcher 改用原生 `List` 聚焦后的 Up/Down 键盘导航规避，详见 [`docs/notes/dogfooding.md`](./docs/notes/dogfooding.md)）。
- `examples/custom-widget` 的 **自定义控件 + stream 直通** 已由无头测试验证；`plugins/terminal` 依赖运行期加载 `libghostty-vt` 的原生库，当前环境未验证终端运行期（仅在 `MYGO_TSX_TEST_TERMINAL=1` 且原生库可用时运行可选测试；`main.go` 的 `terminal.New`/`terminal.View` 已通过编译与 API 对接）。未安装原生库时 `Terminal` 控件显示内联错误卡片。
- `Image` 只接受 `data:` URL 或原始 SVG 标记（不读取本地文件路径；大图需宿主自行缩放/解码后通过自定义控件提供）。
- `Sidebar` 的 `icon` 与 `Icon`/`Image` 的 SVG 在 UI 线程同步解析；`Table` 的列定义在挂载时确定（更新 items/selection 实时生效）。
- `Dynamic` 仍为最小静态实现；`Show`/`For`/`Dynamic` 未做 MyGo 原生 `ui.Show`/`ui.For`/`ui.DynamicOn` 特化（P2-11 评估后留待 Phase 3，理由见 Phase 2 验证记录）。
- 样式子集：逻辑像素 + 语义 Token + 已列原生 props；不支持任意 CSS 字符串、CSS class / 工具类写法、渐变/阴影等。
- Phase 3 功能（声明式动画、Canvas/Svg/ShaderBox、签名归档）未实现。
