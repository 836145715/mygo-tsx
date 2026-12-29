# examples/custom-widget

Phase 2 自定义控件与数据面直通示例：

- `StreamProbe`：通过 `Engine.NewStream()` 分配整数 `streamId`，TSX 只传 `streamId`（以及动态 `label`）；Go 侧 `stream.PushString(...)` 直接推到控件的 `SubscribeStream` 回调（UI 线程），不经过 moejs；`label` 使用 `WidgetContext.PropSignal` 响应式绑定。已由无头测试验证。
- `Terminal`：挂接 MyGo `plugins/terminal` 的真实 API（`terminal.New(terminal.Options{})` + `terminal.View(term)`，`OnDispose` 调用 `Close`，可选 `SubscribeStream` 把 Go 数据 `Feed` 给终端）。运行期依赖 Ghostty `libghostty-vt` 原生库；当前无头环境未验证终端运行期，仅验证了编译/API 对接与 `hasTerminal=false` 路径。原生库可用时可设 `MYGO_TSX_TEST_TERMINAL=1` 运行可选测试。

## 运行

嵌入式 TSX 源码在启动时编译，`OnEngine` 创建 `Engine.NewStream()` 并通过 `MountProps` 把 `streamId` 传给 TSX，`OnClose` 停止 ticker；`MYGO_TSX_UI` 可覆盖为 Go CLI（`go run ./cmd/mygotsx build`）预编译产物：

```sh
go run ./examples/custom-widget
```

## 无头测试

```sh
CGO_ENABLED=0 go test ./examples/custom-widget -count=1 -v
```

测试构建真实 TSX，加载后断言 `probe:0:` → Go `PushString("alpha")` / `PushString("beta")` → `probe:2:beta` → 点击按钮更新 `label` prop → `renamed:2:beta`，并验证 `stream.Pushes()`、`Close`/`Done` 与无实例错误。终端的可选测试默认跳过（`t.Skip` 并在输出中说明原因），与已验证的 custom-widget + stream 直通区分记录在 `docs/notes/phase2-validation.md`。
