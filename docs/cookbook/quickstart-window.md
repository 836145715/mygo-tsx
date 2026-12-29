# 几行代码打开 TSX 窗口

完整说明、Options 字段与源码/预编译取舍见 [`docs/quickstart.md`](../quickstart.md)；这里是最短可用配方。

## 最小可用示例

`src/ui.tsx`：

```tsx
import { signal, Column, Row, Text, Button } from "@mygo-tsx/core";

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
    </Column>
  );
}
```

`main.go`（嵌入式源码，启动时编译）：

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

或者加载 Go CLI 预编译产物（`go run ./cmd/mygotsx build examples/counter/src/ui.tsx --outfile examples/counter/dist/ui.js` 后）：

```go
//go:embed dist/ui.js
var ui []byte

func main() {
	quickstart.RunBytes(ui, quickstart.Options{Title: "Counter", Width: 480, Height: 420})
}
```

## 需要额外能力时

| 需求 | 写法 |
| --- | --- |
| 注册自定义控件 / 服务 / 创建工作流 | `OnEngine: func(e *mygotsx.Engine) error { ... }` |
| 初始 props 依赖 `OnEngine` 创建的对象（如 `streamId`） | `MountProps: func(e *mygotsx.Engine) map[string]any { ... }` |
| 菜单、`EnableDevState`、保存实例 | `OnReady: func(inst *mygotsx.Instance) { ... }` |
| 挂窗口关闭回调 / 聚焦 | `WindowSetup: func(w *mygo.Window) { w.OnClosed(...) }` |
| 停止 ticker 或自定义流 | `OnClose: func() { ... }` |
| 盯 `go run ./cmd/mygotsx dev` 的 manifest 自动 Reload | `Dev: &quickstart.DevOptions{Manifest: "dist/manifest.json"}` |
| 无窗口测试、自定义宿主 | `PrepareSource` / `PrepareBytes` 等返回 `*quickstart.App`（`App.Instance` + `ui.NewTester`）；`Run*E` 返回错误不退出 |
| 嵌入式源码 Reload | `quickstart.ReloadSource(ctx, inst, source, "src/ui.tsx")` |

## 限制与注意

- 启动时编译让 fresh clone 的示例无需预先构建产物即可运行，但会把 `mygotsx/compiler`（esbuild）链接进二进制；对体积敏感的生产宿主可预编译（`go run ./cmd/mygotsx build ...`）并用底层 `mygotsx` API，或继续使用 `quickstart`（详见 [`docs/quickstart.md`](../quickstart.md)）。
- `Run*` 非 `E` 版本出错时通过 `OnError`（或 stderr）报告并以状态码 1 退出；`*E` 版本不退出，便于测试和自定义错误处理。加载失败仍保留 `*protocol.CompileError` 等结构化错误。
- `quickstart` 只封装单窗口常见生命周期；多实例、菜单较多、automation、指标或自定义事件循环请使用底层 `mygotsx` + MyGo API（参考 [`examples/launcher`](../../examples/launcher/main.go)）。
- 真实示例：[`examples/counter`](../../examples/counter/main.go)、[`examples/workbench`](../../examples/workbench/main.go)、[`examples/custom-widget`](../../examples/custom-widget/main.go)、[`examples/visuals`](../../examples/visuals/main.go)、[`examples/dev-state`](../../examples/dev-state/main.go)、[`examples/typed-bindings`](../../examples/typed-bindings/main.go)。
