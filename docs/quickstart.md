# 高层入口 quickstart：几行代码启动 TSX 窗口

`mygotsx/quickstart` 是面向单窗口应用的便利层：它把 `NewEngine` → `Load` → `defer Close` → `mygo.App.WhenReady` → `NewWindow(Instance.Content())` → `mygo.App.Run()` 收拢成一个入口，同时保留底层 `mygotsx.Engine` / `Instance` API 给需要菜单、多实例、自定义布局或手动 Reload 的宿主。

包位于独立子包 `quickstart/`，Runtime Core（根包与 `protocol` / `runtime` / `reconciler` 等）的依赖边界不变；`quickstart` 自己依赖 MyGo、`mygotsx/compiler`（启动时编译 TSX）与 `mygotsx/devbridge`（可选 manifest 监听）。需要菜单、多实例、automation 或自定义事件循环的示例（`launcher`、`gallery`、`smoke-window`）继续使用底层 API。

## 1. 最短完整示例

`src/ui.tsx`：

```tsx
import { signal, Show, Column, Row, Text, Button } from "@mygo-tsx/core";

export default function App() {
  const count = signal(0);
  return (
    <Column style={{ p: 16, gap: 12, bg: "background" }}>
      <Text style={{ fontSize: 20, fg: "fg" }}>Counter</Text>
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
        <Text style={{ fg: "accent" }}>大于 0</Text>
      </Show>
    </Column>
  );
}
```

`main.go`：把源码嵌入二进制，启动时由 Go 侧 esbuild 编译并打开窗口：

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
go run .
```

这条路径不需要预先构建 TSX 产物，也不需要 npm / Node / `node_modules` 才能启动示例；新克隆的仓库可以直接 `go build` / `go test`。仓库中的 `examples/counter`、`workbench`、`custom-widget`、`visuals`、`dev-state`、`typed-bindings` 都使用嵌入式 TSX 源码；同时继续支持 `MYGO_TSX_UI=/path/to/ui.js` 覆盖为 Go CLI 预编译产物。

## 2. 预编译产物入口

生产或已有构建流水线时，直接加载 Go CLI（`go run ./cmd/mygotsx build`）生成的 `dist/ui.js`：

```go
//go:embed dist/ui.js
var ui []byte

func main() {
	quickstart.RunBytes(ui, quickstart.Options{
		Title:  "Counter",
		Width:  480,
		Height: 420,
		Mount:  mygotsx.MountOptions{ID: "counter"},
	})
}
```

其他来源使用同名规则：

| 入口 | 输入 | 说明 |
| --- | --- | --- |
| `RunSource(fsys, entry, Options)` / `RunSourceE` | `fs.FS` 中的 TSX 入口 | 启动时编译；相对 import 只在 `fsys` 内解析，`@mygo-tsx/core` 内建虚拟模块，`Options.Packages` 可提供 `mygoui-tsx` 等包 |
| `RunBytes(src, Options)` / `RunBytesE` | 预编译 ESM 字节 | 等价于 `FromBytes` + 生命周期包装 |
| `RunFile(path, Options)` / `RunFileE` | 磁盘上的 `ui.js` | 等价于 `FromFile` + 生命周期包装 |
| `RunFS(fsys, path, Options)` / `RunFSE` | `fs.FS` 中的预编译产物 | 例如 `//go:embed dist/ui.js` 到 `embed.FS` |

`*E` 版本返回 `error`，不调用 `os.Exit`；非 `E` 版本在出错时调用 `Options.OnError`（若未设置则写入 stderr）并以状态码 1 退出。启动/加载错误保留结构化类型：编译失败仍是 `*protocol.CompileError`（`protocol.CodeOf(err) == "compile"`），协议/运行时错误仍可用 `errors.As` 与 `protocol.CodeOf` 判断。

## 3. Options

```go
type Options struct {
	Title          string
	Width          int
	Height         int
	MinWidth       int
	MinHeight      int
	MaxWidth       int
	MaxHeight      int
	UseContentSize bool

	Engine   mygotsx.EngineOptions
	Mount    mygotsx.MountOptions
	OnEngine func(*mygotsx.Engine) error
	MountProps func(*mygotsx.Engine) map[string]any
	OnReady  func(*mygotsx.Instance)
	WindowSetup func(*mygo.Window)
	OnClose  func()

	Dev      *DevOptions
	Packages map[string]fs.FS
	Context  context.Context
	OnError  func(error)
}
```

- **窗口**：`Title`/`Width`/`Height`/`MinWidth`/`MinHeight`/`MaxWidth`/`MaxHeight`/`UseContentSize` 直接映射到 `mygo.WindowOptions`；负数或 `Min* > Max*` 在加载前返回清晰错误。`WindowSetup` 在 `mygo.NewWindow` 之后调用，可挂 `OnClosed`、设置焦点等；菜单可在 `OnReady` 中通过 `mygo.App.SetMenu` 配置。
- **Engine 与挂载**：`Engine` 传给 `NewEngine`；`Mount` 传给 `Load`（默认 `Mount.ID` 为空时由引擎生成）。`OnEngine` 在 `Load` 前运行，用于 `RegisterWidget` / `RegisterModule` / `RegisterService` 与 `NewStream`；`MountProps` 在 `OnEngine` 之后计算 `Mount.Props`，适合把 `OnEngine` 创建的 `streamId` 传给 TSX。
- **生命周期**：`OnReady(inst)` 在实例加载成功后、创建窗口前调用（可保存实例、启用 `EnableDevState`、配置菜单）；`OnClose()` 在实例关闭后调用一次（正常退出、`Run` 返回错误或 `OnEngine` 之后的启动失败都会触发），用于停止后台 goroutine/流。
- **错误**：`Run*E` 返回错误；`Run*` 通过 `OnError` 上报后非 0 退出；`OnError` 也会收到 Dev Bridge 失败事件（与 `Dev.OnResult` 并存）。`WindowSetup` 或用户回调中的 panic 按 Go 语义向上传播，不会被吞掉。
- **上下文**：`Context` 用于启动编译/加载与 Dev watcher 的取消；取消后不会打开窗口。
- **资源清理**：包装入口在 `App.Run` 返回或报错后停止 Dev watcher、关闭实例并调用 `OnClose`；`Close` 幂等。

### 3.1 可测试/可嵌入的 `Prepare*` 与 `App`

不打开窗口、只准备实例时使用 `Prepare*`，它返回 `*quickstart.App`（公开 `Engine` 与 `Instance` 字段）：

```go
app, err := quickstart.PrepareSource(source, "src/ui.tsx", quickstart.Options{
	Mount: mygotsx.MountOptions{ID: "demo"},
	OnEngine: func(*mygotsx.Engine) error { return nil },
	OnReady: func(inst *mygotsx.Instance) { /* ... */ },
})
if err != nil { /* ... */ }
defer app.Close()

tt := ui.NewTester(func() { app.Instance.Render() }, 480, 420)
defer tt.Close()
// 驱动交互并断言：tt.HasExactText / tt.Click / tt.Frame ...
```

`PrepareBytes` / `PrepareFile` / `PrepareFS` / `PrepareSource` 对应上面的四种来源；`App.Run()` 使用同一实例打开窗口并运行事件循环，`App.Close()` 关闭并触发 `OnClose`。宿主自定义窗口、多实例或菜单时可继续使用底层 `mygotsx` API + `ui.NewTester`（见 [`examples/launcher`](../examples/launcher/main.go)）。

## 4. 源码编译与开发工作流

### 4.1 启动时编译（嵌入式源码）

- 示例入口使用 `//go:embed src/*.tsx` + `quickstart.RunSource`；`go run ./examples/counter` 即可运行，无需预先构建产物，也不依赖 Node/npm。
- `RunSource` 复用 `mygotsx/compiler` 的 Go esbuild：内建 `@mygo-tsx/core` 虚拟模块，相对 import 从传入的 `fs.FS` 读取（不读取宿主机任意路径），裸说明符（如 `host:calculator`）保持 external 交给运行时。`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`@mygo-tsx/core/hmr` 与 `mygoui-tsx` 是虚拟模块/工作区包说明符而不是 npm 包。`Options.Packages` 可显式提供工作区包，例如：
  ```go
  Packages: map[string]fs.FS{"mygoui-tsx": os.DirFS("packages/mygoui-tsx")},
  ```
- 取舍：启动时编译让仓库示例 fresh clone 可编译/运行，不需要提交 `dist/`；代价是二进制包含 esbuild（约 +5–8 MB）且每次启动有一小段编译时间。`quickstart` 包本身链接了 `compiler`，因此即便使用 `RunBytes`/`RunFile` 也会带入同样的依赖；对体积/启动时间敏感的生产宿主可在构建阶段用 `go run ./cmd/mygotsx build` 预编译，并直接使用底层 `mygotsx` API，或继续用 `quickstart` 接受该体积。
- 源码编译只在启动时执行一次；`mygotsx/compiler` 的导入限制（不读本地任意路径、源码上限 2 MiB）同样适用于 FS 模式，只在提供的 `fsys` 内解析相对模块。

### 4.2 预编译 + 开发监听（v0.4 Dev Bridge）

需要文件监听热重载时，用 CLI dev 生成产物与 manifest，`quickstart` 可在 `Dev` 中直接消费 manifest：

```sh
go run ./cmd/mygotsx dev src/ui.tsx \
  --outfile dist/ui.js --manifest dist/manifest.json
```

```go
quickstart.RunFile("dist/ui.js", quickstart.Options{
	Title: "Demo",
	Width: 720, Height: 480,
	Dev: &quickstart.DevOptions{
		Manifest: "dist/manifest.json",
		ReloadTimeout: 5 * time.Second,
		OnResult: func(res devbridge.Result) { /* res.Reloaded / res.Err */ },
	},
})
```

- `Dev` 启动 `devbridge.FileWatcher` + `devbridge.Host.Apply`：默认 `dev`/初始 HMR bootstrap 事件读取 `outfile` 并调用 `Instance.Reload`；`dev --hmr` 的 schema v1 HMR 更新事件（带 `updateFile`/`updateManifest`）优先 `Instance.HotUpdate`，失败/能力不支持时回退 `Instance.Reload(outfile)`（结果中 `HotUpdated`/`Reloaded`/`Fallback`/`HotUpdateErr` 可区分）；`ok:false` 事件不更新，旧界面保持，结果通过 `Dev.OnResult` 与 `Options.OnError` 暴露。
- `Dev.Manifest` 必填；`Dev.Interval` 默认 50ms；`App.Run` 结束/出错时停止 watcher。
- 如需从嵌入式源码触发重载（例如示例中的 Reload 菜单），使用 `quickstart.ReloadSource(ctx, inst, source, "src/ui.tsx")`；示例通过 `examples/internal/demo` 在 `MYGO_TSX_UI` 存在时改为重读 CLI 产物。
- 完整的 Reload 契约、失败回滚、错误叠加层与 `EnableDevState` + `defineDevState` 见 [`hot-reload.md`](./hot-reload.md) 与 [`state-and-persistence.md`](./state-and-persistence.md)。

## 5. 参考示例

- [`examples/counter`](../examples/counter/README.md)：最小 `RunSource` 入口与无头测试。
- [`examples/workbench`](../examples/workbench/README.md)：`OnEngine` 注册自定义控件。
- [`examples/custom-widget`](../examples/custom-widget/README.md)：`OnEngine` + `MountProps` 传入 `streamId`，`OnClose` 停止 ticker。
- [`examples/visuals`](../examples/visuals/README.md)：`OnReady` 配置应用菜单与 watchdog 环境变量。
- [`examples/dev-state`](../examples/dev-state/README.md)：`OnReady` 启用状态 hook，菜单通过 `ReloadSource` 重载嵌入式源码。
- [`examples/typed-bindings`](../examples/typed-bindings/README.md)：`OnEngine` + `RegisterService`。

## 6. 边界

- `quickstart` 只覆盖单窗口常见生命周期；多实例、自定义容器布局、automation/菜单/指标循环继续使用底层 `mygotsx` + `mygo` API。
- `quickstart` 不提供新的运行时能力：默认 Reload 仍是整 Session 重建；状态保持依赖显式 `EnableDevState` / `defineDevState`、Instance store/Provider 或 opt-in HMR（`--hmr`/`dev --hmr` + `Host.Apply` 优先 HotUpdate/回退 Reload）。
- `Run*` 非 `E` 版本的失败语义是报告错误后以 1 退出；需要自定义退出码、测试断言或嵌入其他事件循环时使用 `Run*E` / `Prepare*`。
