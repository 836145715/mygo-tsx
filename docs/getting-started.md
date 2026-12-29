# 快速开始：从零接入 mygo-tsx

本文带你完成一个最小可运行界面：Go 宿主加载 Go CLI `cmd/mygotsx` 构建的 TSX 页面（或由 `mygotsx/quickstart` 在启动时编译嵌入式 TSX 源码），嵌入 MyGo 窗口，并了解 `Render` / `Content` 与基础热重载用法。高层几行启动入口见 [quickstart.md](./quickstart.md)，完整 API 见 [02-architecture.md](./02-architecture.md) 与 [AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md)。

## 1. 前置条件

- Go 1.27.3（跟随 MyGo 要求）；
- 无需 npm / Node / `node_modules` / `tsc`：构建、开发监听、类型检查、测试与验证全部由 Go 工具链完成；
- 平台：Windows / macOS 为首要目标，Linux 尽力支持；需要图形环境才能打开真实窗口。

在仓库根目录无需安装 Node 依赖；首次使用 Go 会按 `go.mod` 拉取 Go module。仓库锁定 MyGo `v1.0.0-beta.17`、moejs `v0.1.1`、esbuild Go module `0.28.2`；TypeScript 类型检查通过 `go tool tsgo`（由 `go.mod` tool 指令锁定）。

> **模块说明符说明**：TSX 中的 `@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`@mygo-tsx/core/hmr` 与 `mygoui-tsx` 是**虚拟模块 / tsconfig `paths` 类型别名说明符**，不是 npm 包。Go 编译器把它们解析为内嵌虚拟模块（`runtime/core_virtual.js`、`runtime/jsx_runtime_virtual.js`；`@mygo-tsx/core/hmr` 仅 HMR 构建内置）或工作区包源码（`packages/mygoui-tsx`）；TypeScript / VS Code 通过根 `tsconfig.json` 的 `paths` 映射到对应 `.d.ts`（`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`mygoui-tsx`）。裸说明符 `host:*` 保持 external，由运行时 Resolver 解析宿主注册的 Module/Service。

## 2. 写一个 TSX 页面

在 `src/ui.tsx` 中：

```tsx
import { signal, Show, Column, Row, Text, Button, Input } from "@mygo-tsx/core";

export default function App() {
  const count = signal(0);
  const name = signal("");
  return (
    <Column style={{ p: 16, gap: 12, bg: "background" }}>
      <Text style={{ fontSize: 20, fg: "fg" }}>My TSX UI</Text>
      <Row style={{ gap: 8 }}>
        <Button
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
          onClick={() => count.update((n) => n + 1)}
        >
          Increment
        </Button>
      </Row>
      <Text>Count: {() => count.get()}</Text>
      <Show when={() => count.get() > 0}>
        <Text style={{ fg: "accent" }}>count > 0</Text>
      </Show>
      <Input
        value={() => name.get()}
        onChange={(e) => name.set(e.value || "")}
        placeholder="Name"
      />
      <Text>Hello, {() => name.get() || "world"}</Text>
    </Column>
  );
}
```

要点：

- 入口固定为默认导出组件 `App`；`props` 来自 `MountOptions.Props`。
- 组件函数只在挂载时执行一次；状态用 `signal`，动态属性用函数 getter（如 `() => count.get()`）或 `Signal`。
- 样式使用原生语义 props + Token + 逻辑像素（`p: 16`、`radius: 6`），不使用 CSS 字符串/class。
- 受控组件（如 `Input`）在原生交互后收到 `onChange`，更新 signal 后回流原生。

仓库中的可运行参考示例：[`examples/counter`](../examples/counter/README.md)、[`examples/workbench`](../examples/workbench/README.md)、[`examples/typed-bindings`](../examples/typed-bindings/README.md)。最小示例 `examples/counter` 对应的源码在 `examples/counter/src/ui.tsx`。

## 3. 用 Go CLI 构建单文件 ESM

```sh
go run ./cmd/mygotsx build src/ui.tsx --outfile dist/ui.js --module-id demo
```

`go run ./cmd/mygotsx --help` / `--version` 可查看用法与版本；需要重复调用时可先 `go build -o bin/mygotsx ./cmd/mygotsx` 再执行 `./bin/mygotsx build ...`。也可以构建参考示例：

```sh
go run ./cmd/build-core      # 修改 packages/core/src 后同步 runtime/*_virtual.js
go run ./cmd/mygotsx build examples/counter/src/ui.tsx --outfile examples/counter/dist/ui.js
```

示例测试与大部分示例入口直接嵌入 TSX 源码并在启动时由 Go 侧编译，fresh clone 不需要预先生成 `dist/ui.js`。

构建产物：

- 单个 ESM 文件（通常 `dist/ui.js`），`@mygo-tsx/core` 已内联，运行期不依赖 `node_modules`；
- 首行写入静态协议元信息：

```text
/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.4.0"} */
```

- 导出 `__mygo_mount(props)`、`__mygo_dispatch(cbId, payloadJSON)`、`__mygo_tsx_meta__` 与默认导出；
- 裸说明符（如 `host:add`）保留给运行时解析，由宿主 `RegisterModule` / `RegisterService` 提供；
- 修改 `packages/core/src/` 下的核心运行时代码后，需运行 `go run ./cmd/build-core` 同步内嵌虚拟模块（`go run ./cmd/build-core -check` 校验同步）。

也可以不产出 `dist/ui.js`，直接把 TSX 源码 `//go:embed` 进二进制，启动时由 `mygotsx/quickstart`（复用 `mygotsx/compiler` 的 Go esbuild）编译：这样 fresh clone 可直接 `go run` / `go build`，运行期同样不需要 Node/npm。参考仓库内示例的 `main.go`，或见 [quickstart.md](./quickstart.md)。

## 4. Go 宿主：quickstart 高层入口与底层 API

最常见的单窗口应用只需几行（与 `examples/counter/main.go` 的 quickstart 形态一致，完整说明见 [quickstart.md](./quickstart.md)）：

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
        Title:  "my TSX UI",
        Width:  480,
        Height: 420,
        Mount:  mygotsx.MountOptions{ID: "demo", Props: map[string]any{"name": "demo"}},
    })
}
```

`RunSource` 内部完成编译、`NewEngine`、`Load`、`Close` 清理、`mygo.App.WhenReady`、`NewWindow(Instance.Content())` 与 `mygo.App.Run()`。预编译产物使用 `quickstart.RunBytes` / `RunFile` / `RunFS`；需要 `RegisterWidget` / `RegisterService`、菜单、`EnableDevState`、自定义窗口回调或 Dev Bridge manifest 监听时，通过 `quickstart.Options` 的 `OnEngine` / `OnReady` / `WindowSetup` / `Dev` 等字段配置。需要错误处理或不退出进程时使用 `Run*E`，需要无窗口测试/自定义宿主时使用 `Prepare*` 返回的 `*quickstart.App`。

需要完全控制生命周期（多实例、自定义容器布局、手动 Reload）时使用底层 API。最小宿主（底层写法；仓库中 [`examples/launcher`](../examples/launcher/main.go) / [`examples/smoke-window`](../examples/smoke-window/main.go) 保留这种形态）：

```go
package main

import (
    "context"
    "log"

    "github.com/egoist/mygo"

    mygotsx "mygotsx"
)

func main() {
    src, err := mygotsx.FromFile("dist/ui.js")
    if err != nil {
        log.Fatal(err)
    }

    engine := mygotsx.NewEngine(mygotsx.EngineOptions{
        // MaxMemoryBytes 默认 32 MiB；ExecTimeout 默认 2s
        DevMode: true, // 开发期：未知组件/属性/Token 返回含组件路径的 RenderError
    })
    inst, err := engine.Load(context.Background(), src, mygotsx.MountOptions{
        ID:    "demo",
        Props: map[string]any{"name": "demo"},
    })
    if err != nil {
        log.Fatal(err) // 结构化错误：CompileError / ProtocolError / ...
    }
    defer func() { _ = inst.Close() }()

    mygo.App.WhenReady(func() {
        mygo.NewWindow(mygo.WindowOptions{
            Title:   "My TSX UI",
            Width:   480,
            Height:  420,
            Content: inst.Content(), // 整窗内容
        })
    })
    if err := mygo.App.Run(); err != nil {
        log.Fatal(err)
    }
}
```

两种嵌入方式：

- **整窗嵌入**：`inst.Content()` 返回 `*ui.Content`（内部包装 `ui.View(func(){ inst.Render() })`），赋给 `mygo.WindowOptions.Content`。
- **容器嵌入**：在 MyGo view 构建上下文（主线程、`ui.Current()` 有效）中调用 `inst.Render()`，返回 `ui.Element` 并在当前父节点添加子元素；不要在异步回调或普通 goroutine 中调用 `Render()`。

运行参考示例（示例嵌入 `src/*.tsx`，启动时编译；无需先构建 `dist/ui.js`）：

```sh
go run ./examples/counter
# 或预编译二进制：
CGO_ENABLED=0 go build -o bin/counter ./examples/counter
./bin/counter
```

如需指定其他预编译产物路径，设置 `MYGO_TSX_UI`；Go CLI 构建命令（例如 `go run ./cmd/mygotsx build examples/counter/src/ui.tsx --outfile examples/counter/dist/ui.js`）仍可用于生成 `dist/ui.js` 供 `RunFile` / `MYGO_TSX_UI` 或生产分发使用。

无头验证（无需显示器）：

```sh
CGO_ENABLED=0 go test ./examples/counter -count=1 -v
```

测试会用真实 CLI 构建到临时文件，并通过 MyGo `ui.NewTester` 驱动点击、`Show` 切换、输入与 `Close`。

## 5. 错误、关闭与诊断

- `inst.Err()` 返回最近一次结构化错误；`protocol.CodeOf(err)` 可分类（`compile` / `protocol` / `runtime` / `timeout` / `memory_limit` / `bridge` / `render` / `archive` / `closed`）。Reload 失败会返回 `*protocol.ReloadError`，`Stage` 标明阶段且 `errors.As`/`protocol.CodeOf` 可取出原始结构化错误。
- 运行期错误（回调抛错、超时、内存超限、渲染错误）在实例区域显示原生错误卡片（标题/消息 + 结构化诊断上下文 + Reload 世代/尝试 + “重新加载”按钮），其他实例不受影响；DevMode 显示完整上下文，Release 降级省略路径/栈等内部细节。
- `inst.Close()`：立即失效该实例的 Handle、终止 JS 事件循环，并异步投递 UI 清理；在无头 Tester 中调用 `tt.Frame()` 后 `Done()` 完成；宿主可用 `inst.Wait(ctx)` 等待 UI 清理完成。不要在 JS 回调中调用 `Close()`/`Reload()`。
- `inst.Stats()` / `inst.Diagnostics()` / `inst.ReloadStatus()`：获取节点/样式/回调计数、批次/应用 op、Builds/Cleanups/Reloads/Canvas/Shader 统计、Reload 成功/失败/回滚次数与世代，以及状态/错误码快照。

## 6. 热重载的基本用法（v0.4）

开发期由 CLI 或任意自定义构建器产生构建通知，宿主将其转换为 `Instance.Reload(ctx, src)`。

### 6.1 使用 `mygotsx dev`（Go CLI 接入）

```sh
go run ./cmd/mygotsx dev examples/counter/src/ui.tsx \
  --outfile examples/counter/dist/ui.js \
  --manifest examples/counter/dist/manifest.json \
  --on-build "echo build event" \
  --on-reload "echo rebuilt"
```

Go CLI dev：

- 监听入口所在目录（支持递归时包含本地模块），去抖后重建；
- 构建失败时保留上次成功产物，并向 manifest 写入 `{"schema":1,"generation":N,"ok":false,"error":"...","outfile":...,"entry":...,"builtAt":...}`；
- 构建成功后写入 `{"schema":1,"generation":N,"ok":true,"outfile":...,"entry":...,"moduleId":...,"builtAt":...}`；
- `--on-build` 每次构建尝试后执行并设置 `MYGO_TSX_RELOAD_SCHEMA`/`MYGO_TSX_RELOAD_OK`（`1`/`0`）、`MYGO_TSX_RELOAD_ERROR`（失败时）、`MYGO_TSX_RELOAD_FILE`、`MYGO_TSX_RELOAD_GENERATION`、`MYGO_TSX_RELOAD_ENTRY`、`MYGO_TSX_RELOAD_BUILT_AT`（以及可选 `MYGO_TSX_RELOAD_MODULE_ID`）；`--on-reload` 仅在成功重建后执行且带同样的成功环境变量。

### 6.2 通用 Dev Bridge 与自定义构建器

`mygotsx/devbridge` 定义与构建器解耦的通知契约（`Event` 单一 schema v1、`Bus`、`FileWatcher`、`Host`）：

```go
host := &devbridge.Host{Instance: inst} // LoadSource 默认 mygotsx.FromFile
watcher := &devbridge.FileWatcher{
    Path: "dist/manifest.json",
    OnEvent: func(ev devbridge.Event) {
        _ = host.Apply(ctx, ev) // ok=false 不更新，返回 CompileError；HMR 更新优先 HotUpdate/回退 Reload
    },
}
go func() { _ = watcher.Run(ctx) }()
```

自定义构建脚本只需写出与 CLI 相同 schema 的 artifact + manifest（或直接 `Bus.Publish(Event)`），不依赖 CLI 即可驱动 Reload（或 `mode:"hmr"` 的 HMR 更新事件）；失败事件会被 `Host` 区分且保留旧界面。`mygotsx dev --hmr` 写同一 schema v1 的 `mode:"hmr"` 事件（`updateFile`、内嵌 `updateManifest`、`sourceMaps` 通知），见 [hot-reload.md](./hot-reload.md)。

### 6.3 Reload 契约与可选状态恢复

`Instance.Reload` 的当前语义：

- **整 Session 重建**：旧 Handle 立即失效、旧 UI cleanup 先于新初始批次入队、新视图替换旧视图；
- **失败回滚**：源码/归档/元信息/模块/编译/状态/新 Session 创建/Mount 失败均保留旧 Session 与旧 UI（返回 `*protocol.ReloadError` 含阶段）；只有成功提交后才关闭旧 Session；
- **串行化/取消**：与 Close/其他 Reload 串行，等待锁和阶段尊重 `ctx` 取消/超时；
- **运行期失败**：提交后的 JS 回调错误进入可恢复错误态并显示错误卡片，“重新加载”或新的 Reload 可恢复；
- **JS 局部状态默认重置**；宿主状态保留。需要开发期保留显式声明的粗粒度状态时，可启用：

```go
inst.EnableDevState(mygotsx.DevStateHooks{
    ExportHost: func() (map[string]any, error) { return hostState, nil },
    ImportHost: func(state map[string]any) error { hostState = state; return nil },
})
```

并在 TSX 中用 `defineDevState({ snapshot, restore })` 声明 JS 快照；也可手动 `inst.ExportDevState(ctx)` / `inst.RestoreDevState(ctx, snap)`。这只是显式、粗粒度的开发期能力，不等同于 Phase 5 的模块级 HMR。

需要跨 HMR/Reload 保留显式结构化状态时使用 Instance store：TSX `createStore(key, initial, { version, migrate, resetOn })` + `StoreProvider`/`useStore`，Go `inst.Store()` 读取/注入 JSON 形状值（跨 Reload 保留、Close 清空、版本冲突重置/迁移并记录诊断）。Phase 5 M1–M4 还提供 opt-in 同 Session HMR（`mygotsx build --hmr` + `Instance.HotUpdate` + `mygotsx dev --hmr`：组件树复用、顶层 state cell、`hot.accept/dispose/data` 依赖传播与失败回滚、静态样式快刷、DevMode source map 反查、opt-in DevTools 快照、DevBridge `Host.Apply` 优先 HotUpdate/回退 Reload、发布剥离与真实窗口 HMR smoke）。完整契约见 [hot-reload.md](./hot-reload.md) 与 [state-and-persistence.md](./state-and-persistence.md)，示例见 [`examples/dev-state`](../examples/dev-state/README.md)。

## 7. 下一步

- 高层 quickstart 入口（源码嵌入 / 预编译 / `Options` / Dev manifest / 无窗口测试）：[quickstart.md](./quickstart.md)；
- 概念与线程/生命周期模型：[concepts.md](./concepts.md)；
- 扩展能力（自定义控件、宿主模块、typed service、数据面流、Dev Bridge、状态快照）：[extensions.md](./extensions.md) 与 [typed-bindings.md](./typed-bindings.md)；
- 组件与样式契约：[AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md)；
- 开发与验证命令：[development.md](./development.md)、[testing-and-performance.md](./testing-and-performance.md)；
- 状态与持久化：[state-and-persistence.md](./state-and-persistence.md)；
- 安全边界：[security.md](./security.md)。
