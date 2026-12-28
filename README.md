# mygo-tsx

基于 MyGo 1.0（纯 Go GPU 自绘 UI）与 moejs（纯 Go JS 沙箱引擎）的跨平台原生 TSX 动态 UI 运行时与开发工具链。

目标：为 Go 桌面应用（类 uTools 启动器、模块化工作台、热更新插件宿主、AI 生成界面）提供无 WebView、零 CGO、支持 TSX 编写与热加载的动态原生界面能力。

## 核心原则

- 零浏览器内核、零 CGO
- 细粒度响应式直驱（无 Virtual DOM Diff）
- 控制面与数据面分离（高频交互、IME、大列表留在 Go 宿主侧）
- Session 级 Handle 表隔离与内存回收
- 微内核 + 可插拔注册表

## 当前状态

**Phase 0（技术验证与契约确认）与 Phase 1（最小闭环 MVP）已完成**：

`TSX → @mygo-tsx/cli 编译 → 静态元信息校验 → moejs 沙箱加载 → NodeRecord 渲染器 → MyGo 原生渲染 → 交互更新 → Close 回收`

- 最小示例：`examples/counter`（计数、`Show` 条件显示、输入框 `Input` 值与事件）
- Go 核心：`protocol/`、`runtime/`、`reconciler/`、`adapter/mygo/`、`registry/`、根包 `mygotsx`
- TS 工具链：`packages/core`（`@mygo-tsx/core`）与 `packages/cli`（`@mygo-tsx/cli`）
- Phase 1 验证记录与实测数据：[docs/notes/phase1-validation.md](./docs/notes/phase1-validation.md)
- P1-5a 渲染器 spike：[docs/notes/p1-5a-renderer-spike.md](./docs/notes/p1-5a-renderer-spike.md)
- Phase 2/3 功能（复杂组件、热重载 dev 监听、自定义控件完整数据流、签名归档等）未在本阶段实现。

## 快速开始

前置：Go 1.27.3、Node 23 / npm（仅构建 TSX 产物时需要；运行时不需要 Node 或 `node_modules`）。

```sh
npm install                      # 安装 esbuild 0.28.2 等构建依赖（node_modules 不提交）
npm run build:core               # 构建 @mygo-tsx/core 并同步 runtime 内嵌虚拟模块源码
npm run build:example            # @mygo-tsx/cli build -> examples/counter/dist/ui.js
CGO_ENABLED=0 go build -o bin/counter.exe ./examples/counter
./bin/counter.exe                # 需要图形显示环境；无头验证见下
```

> 在 PowerShell 中设置环境变量：`$env:CGO_ENABLED='0'; go build ...`。
> 也可以在 `examples/counter` 目录下 `npm run build:example` 后直接 `go run ./examples/counter`（默认从 `dist/ui.js` 或 `examples/counter/dist/ui.js` 查找产物，或用 `MYGO_TSX_UI` 指定路径）。

### 无头测试与验收命令

```sh
CGO_ENABLED=0 go test ./... -count=1 -timeout 180s   # 全部 Go 测试（含示例真实 CLI 构建 + ui.NewTester 集成）
npm run test:core                                    # @mygo-tsx/core 响应式/组件单测（esbuild 打包后 Node 运行）
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 240s  # 竞态检查（测试用 CGO）
CGO_ENABLED=0 go build -o bin/counter.exe ./examples/counter
```

示例 `examples/counter` 的测试会重新调用 `@mygo-tsx/cli` 构建到临时文件，然后经 `mygotsx` 加载并用 `ui.NewTester` 驱动点击、`Show` 切换、输入与 `Close()`。`npm install` 后即可重复运行。若未安装 `node_modules`，示例测试会给出明确的构建失败信息。

## 使用方式（Go 宿主）

```go
src, err := mygotsx.FromFile("dist/ui.js")
if err != nil { /* ... */ }

engine := mygotsx.NewEngine(mygotsx.EngineOptions{
    MaxMemoryBytes: 32 << 20,       // 单实例 JS 内存上限；0=默认 32 MiB，负值=不限
    ExecTimeout:    2 * time.Second, // 单次同步任务（load/mount/事件回调）超时
    DevMode:        false,
})
inst, err := engine.Load(ctx, src, mygotsx.MountOptions{ID: "counter"})
if err != nil { /* 结构化错误：CompileError / ProtocolError / ... */ }
defer inst.Close()

// 接入 MyGo：
mygo.NewWindow(mygo.WindowOptions{
    Title:   "Counter",
    Width:   480,
    Height:  420,
    Content: inst.Content(), // *ui.Content（内部 ui.View(func(){ inst.Render() })）
})
```

- 容器内嵌入：在 MyGo view 构建上下文（`ui.Current()` 有效）调用 `inst.Render()`，返回 `ui.Element` 包装器。
- `inst.Render()` 首次调用会捕获当前 `ui.Context` 作为 UI 线程调度入口（`Context.Post`）；`Engine.Load` 期间产生的初始批次会先排队，绑定后按序投递并在下一帧应用（`ui.NewTester` 中由 `Frame()` drain）。
- `inst.Close()`：立即失效 Handle、终止并等待 JS eventloop、异步 `Post` UI 清理；`inst.Done()` / `inst.Wait(ctx)` 等待清理完成（Tester 中调用 `Frame()` 后完成）。禁止在 JS 回调中调用 `Close()`，会返回 `*protocol.BridgeError` 而不是死锁。
- `inst.Err()` 返回最近结构化错误；运行期错误（回调抛错、超时、内存超限）会记录错误并在实例区域显示原生错误降级卡片。
- `inst.Reload(ctx, src)` 在 Phase 1 返回明确的“不支持”结构化错误（Phase 2 实现）。

### 扩展注册表

```go
// 宿主业务模块（按 Session 注入，虚拟 JS 模块，无需磁盘 node_modules）
err := engine.RegisterModule("host:add", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
    return map[string]mygotsx.HostFunc{
        "add": func(args []any) (any, error) { /* 校验参数、返回 Go 值 */ },
    }, nil
})

// 自定义 MyGo 原生控件（Phase 1 最小可用：构建期工厂 + 初始 Prop + OnDispose）
err = engine.RegisterWidget("Badge", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
    text, _ := ctx.Prop("text").(string)
    ctx.OnDispose(func() { /* 释放资源 */ })
    return func() mygotsx.Element { return ui.Text("badge:" + text) }, nil
})
```

TSX 侧：

```ts
import { add } from "host:add";          // 宿主模块导出的受限函数
const node = <Badge text="ok" />;         // 使用 Engine 注册的自定义控件
```

注册表归属 `Engine`，不同 Engine 相互隔离（未注册的模块在加载/链接期返回 `CompileError`）。`RegisterWidget` 的初始 Prop 在构建期读取；动态 Prop 更新/流式数据通道属于 Phase 2。

## TSX 编写（`@mygo-tsx/core`）

```tsx
import { signal, Show, Column, Row, Text, Button, Input } from "@mygo-tsx/core";

export default function App() {
  const count = signal(0);
  const name = signal("");
  return (
    <Column style={{ p: 16, gap: 12, bg: "background" }}>
      <Text>Count: {() => count.get()}</Text>
      <Row style={{ gap: 8 }}>
        <Button
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6, hover: { bg: "accentHover" } }}
          onClick={() => count.update((n) => n + 1)}
        >
          Increment
        </Button>
      </Row>
      <Show when={() => count.get() > 0} fallback={<Text>还没有点击</Text>}>
        <Text>计数大于 0（{() => count.get()}）</Text>
      </Show>
      <Input
        value={() => name.get()}
        onChange={(e) => name.set(e.value || "")}
        placeholder="输入名字"
      />
      <Text>Hello, {() => name.get() || "world"}</Text>
    </Column>
  );
}
```

- 响应式原语：`signal(initial)` 返回 `{ get, peek, set, update }`；`memo`、`effect`、`batch`、`onCleanup`。
- 组件函数只在挂载时执行一次；状态更新通过函数 getter 属性（如 `{() => count.get()}`、`value={() => ...}`、`style={() => ...}`）自动订阅并只发对应 `setProp`；事件 `onClick`/`onChange`/`onSubmit` 注册为 `callbackId`。
- 控制流：`Show`（`when` + `fallback`/`otherwise`）、`For`（`each` + `key` + 返回元素的函数子节点）、`Dynamic`（Phase 1 最小静态实现）、`Fragment`（`<>...</>` / 数组 / 文本节点）。
- MVP 组件：`Box`、`Column`、`Row`、`ScrollView`、`Text`、`Button`、`Input`（映射 MyGo `ui.TextInput(*Signal[string])` 原生值托管）。
- 样式：逻辑像素数值（`w/h/minW/minH/maxW/maxH/gap/p/px/py/pt/pr/pb/pl/radius/opacity/fontSize/borderWidth`）、语义 Token（`bg/surface/surfaceHover/surfacePressed/border/fg/muted/accent/accentHover/accentPressed/accentText/danger/warning/success/selection/focus/scrollbar/borderStrong/inverse/inverseText/menuHighlight/menuHighlightText`，也接受 hex 字符串）、`align/justify/direction` 与交互态 `hover/pressed/focused/disabled`（状态内仅常量属性）。静态样式经内容哈希去重注册；动态样式通过 `style={() => ({...})}` 或 getter 属性更新。
- `Text`/`Button` 的 children 可为字符串、数字或 getter（如 `Count: {() => count.get()}`），自动合并为响应式 `text` 属性。
- 类型声明：`packages/core/index.d.ts`、`packages/core/jsx-runtime.d.ts`（`jsxImportSource: "@mygo-tsx/core"`）。

## CLI 与协议元信息格式

```sh
node packages/cli/bin/mygo-tsx.mjs build <entry.tsx> --outfile dist/ui.js [--module-id <id>]
```

- 使用 esbuild `0.28.2`，`jsx: automatic`、`jsxImportSource: "@mygo-tsx/core"`，打包为单文件 ESM；核心运行时内联进产物，只保留虚拟模块 `__mygo_bridge` 的 import，运行时不依赖磁盘 `node_modules`。
- 产物在源码头部注入**静态协议元信息 magic comment**（可重复构建逐字节一致）：

```text
/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */
```

  - Go 侧 `protocol.ValidateSource` 在 `Compile/Link/Load` **执行前**校验：`protocolVersion` 必须等于引擎协议主版本 `1`；`minEngineVersion` 不得高于引擎版本 `0.1.0`；缺失/非法/不兼容均返回 `*protocol.ProtocolError` 且不执行模块代码。
  - 也可通过 `ModuleSource.Meta` 提供 sidecar 元信息（源码头缺失时使用；两者同时存在必须一致）。
  - 产物同时导出 `__mygo_tsx_meta__` 仅供诊断，**不作为执行前校验依据**（moejs 需执行顶层后才能读导出值，Phase 0 已实证）。
  - 产物导出：`__mygo_mount()`（挂载默认导出组件，返回根 NodeID）、`__mygo_dispatch(cbId, payloadJSON)`（事件派发入口）、`__mygo_tsx_meta__`、默认导出。

桥接指令（`__mygo_bridge`，协议 v1）：`registerStyles`、`createNode`、`createText`、`setProp`、`insertChild`（支持锚点；已有子节点再次插入即移动）、`removeChild`（递归清理）、`addEvent`、`removeEvent`、`batchCommit`；另含内部 `reportError` 用于 JS 错误捕获上报。所有实体使用 uint32 Handle（NodeID/StyleID/CallbackID），单调递增，Session 关闭后全部失效；非法 Handle/指令返回 `*protocol.BridgeError`。JS 侧微任务合并为一次 `batchCommit`，Session 校验后经 `UIDispatcher.Post` 在 UI 线程按序应用；UI 事件通过 `Loop.RunOnLoop` 异步投递到 JS，不阻塞 UI 线程。

## Go 包结构

- `protocol/` — 协议常量、Op/Meta、静态元信息解析校验、结构化错误（`CompileError`、`ProtocolError`、`RuntimeError`、`TimeoutError`、`MemoryLimitError`、`BridgeError`、`RenderError`）
- `runtime/` — moejs 封装：模块编译/链接缓存、虚拟模块 Resolver（`__mygo_bridge`、内嵌 `@mygo-tsx/core` 与 `jsx-runtime`、宿主注册模块）、独占 eventloop goroutine、`SetGlobal` 注入与全局清理、内存上限、任务超时/context 取消/中断、错误映射、`ReleaseCallData`/`ClearInterrupt`
- `reconciler/` — Session、Handle 表、指令校验、op 缓冲 + `batchCommit` 批次、锚点插入/子树移除、事件表与异步派发、完整 `Close`/`Done`/`Wait`
- `adapter/mygo/` — 唯一依赖 MyGo 的渲染适配层：NodeRecord 描述符、递归 `buildNode`、keyed `ui.For`、`s.Dynamic` 样式缓存、`ui.OnCleanup`、`Context.Post` 调度、错误降级卡片
- `registry/` — Engine 级 Widget/Module 注册表（多 Engine 隔离）
- `mygotsx.go` — 公开 API：`Engine`、`EngineOptions`、`NewEngine`、`RegisterWidget`、`RegisterModule`、`Load`、`ModuleSource`、`Instance`（`Content`/`Render`/`Reload`/`Close`/`Done`/`Wait`/`Err`）
- `packages/core` — `@mygo-tsx/core`（TSX 运行时、响应式原语、组件、类型声明）
- `packages/cli` — `@mygo-tsx/cli`（esbuild 打包、协议元信息注入）
- `examples/counter` — MVP 示例（Go 宿主 + TSX + 无头测试）
- `scripts/` — `build-core.mjs`（同步 runtime 内嵌虚拟模块源码）、`test-core.mjs`
- `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js` — 由 `npm run build:core` 从 `packages/core` 生成并 `go:embed` 的虚拟模块源码（Go 编译所需，非 `dist/` 产物）

## 文档

- [需求规格说明书（SRS）](./docs/01-requirements.md)
- [架构设计说明书（SAD）](./docs/02-architecture.md)
- [实施路线图与验收计划](./docs/03-roadmap.md)
- [Phase 0 依赖锁定](./docs/notes/dependencies.md)
- [MyGo API 核对](./docs/notes/mygo-api-check.md)
- [Phase 0 技术验证记录](./docs/notes/phase0-validation.md)
- [P1-5a 渲染器 spike 实测](./docs/notes/p1-5a-renderer-spike.md)
- [Phase 1 验证记录与性能基线](./docs/notes/phase1-validation.md)
- [示例说明](./examples/counter/README.md)

## Phase 1 已知边界与临时妥协

- 真实窗口 / GPU / 系统 IME 冒烟未在无显示器环境执行；渲染与交互验证据 `ui.NewTester`（与 Phase 0 边界一致）。
- `Instance.Reload` 与 `cli dev` 未实现（返回明确不支持 / Phase 2 计划）；错误卡片的“重新加载”按钮在 Phase 1 不显示。
- `Dynamic` 为最小静态实现（不响应组件切换）；`Show`/`For` 在 JS 侧通过子节点列表 + 锚点指令映射到 NodeRecord 渲染器（原生 `ui.Show`/`ui.For` 特化留到 Phase 2 评估）。
- 样式仅覆盖上述 Phase 1 子集，不支持任意 CSS/Tailwind；交互态内只能放常量样式。
- 自定义控件 `RegisterWidget` 为最小可用：仅构建期初始 Props + `OnDispose`，无响应式 Prop 更新或 `streamId` 数据面直通（Phase 2）。
- `Input` 事件映射 `change` / `submit`；高频键盘/IME preedit 不逐次穿越 JS（原生 `TextInput` 托管值）。其他事件名可注册但原生未触发。
- 性能基线数字为特定 Windows 开发机上的初值（见 Phase 1 验证记录），非硬性门槛；完整 Session 含 MyGo UI 节点的内存占用未作为严格验收门槛。
