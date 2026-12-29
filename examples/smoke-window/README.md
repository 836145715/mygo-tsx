# examples/smoke-window

真实 MyGo 窗口冒烟示例：用真实 `mygo.App.Run()` 主循环 / GPU 窗口加载 Go CLI（`cmd/mygotsx`）构建的 TSX，并通过 MyGo 官方 automation 插件（`github.com/egoist/mygo/plugins/automation`）从外部进程驱动、断言和截图。它不是 `ui.NewTester` 无头测试。

## 文件

- `src/ui.tsx` — 冒烟界面：计数/`Show` 条件分支/`For` 行、文本输入与提交、复选框、`Shortcut`、`ScrollView`、`Popover`、`Dialog`、`Menu`、故意抛错按钮。
- `main.go` — 真实窗口宿主：
  - 用 `mygo` + `mygotsx` 加载 TSX；窗口 `920×700` 内容尺寸；
  - 暴露 `Smoke` 菜单：`Reload Good` / `Reload Broken` / `Reload Fail Mount` / `Close Instance` / `Focus Window` / `Close Window` / `Quit`；
  - 默认 60 秒 watchdog 自动退出（`MYGO_TSX_SMOKE_TIMEOUT_MS` 可改，设 `0` 禁用）；可写 JSON 报告到 `MYGO_TSX_SMOKE_REPORT`；
  - 可选 `MYGO_TSX_HMR_MANIFEST=<path>`：启动 `devbridge.FileWatcher` + `Host.Apply`（HMR 更新优先 `Instance.HotUpdate`、失败回退 `Instance.Reload`）并记录 `hmr-apply` 事件日志，用于真实窗口 HMR smoke 与手工联调；
  - 导入 automation 插件后通过 `MYGO_AUTOMATION=<unix-socket>` 暴露到外部驱动（该插件在 `mygo build` 发布构建与 `-tags mygo_noinspector` 中被剥离）。
- `smoke_test.go` — 真实窗口端到端测试（opt-in，见下），覆盖 automation 协议客户端、真实 pointer/key/text/wheel 输入、Windows `SendInput` 中文文本与 Microsoft Pinyin 拼音上屏、截图/像素统计、进程启动耗时与空闲内存/CPU、两个 Close 路径。
- `hmr_smoke_test.go` — Phase 5 M4 真实窗口 HMR smoke（opt-in）：真实 Go CLI `mygotsx dev --hmr` 进程 + manifest watcher，覆盖成功 HMR（state cell/节点复用、焦点/滚动/中文输入保持）、top-level factory 失败回滚保留旧 UI、修复后恢复、Clean close 与可选长稳/内存指标。
- `osinput_windows.go` / `osinput_other.go` — Windows 真实键盘输入（`SendInput`）与 IME 状态查询；非 Windows 为 stub。
- `process_metrics_windows.go` / `process_metrics_other.go` — Windows 进程工作集/私有提交/CPU 时间采样（`psapi!GetProcessMemoryInfo` + `GetProcessTimes`）；非 Windows 返回不可用。

## 构建与手动运行

```sh
go run ./cmd/mygotsx build examples/smoke-window/src/ui.tsx --outfile examples/smoke-window/dist/ui.js
CGO_ENABLED=0 go build -o bin/smoke-window ./examples/smoke-window
./bin/smoke-window                  # 打开真实窗口；默认 60s 后 watchdog 自动退出
```

Go-only 工具链：无需 npm install / Node。

可用 `MYGO_TSX_UI=/path/to/ui.js` 指定其他编译产物；`MYGO_TSX_SMOKE_TIMEOUT_MS` 调整自动退出时间；`MYGO_TSX_SMOKE_REPORT=/path/report.json` 保存 app 侧事件/耗时报告。

## 真实窗口自动冒烟测试（需要桌面会话）

```sh
MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindow -count=1 -v -timeout 180s
```

PowerShell：

```powershell
$env:MYGO_TSX_SMOKE_WINDOW='1'
$env:MYGO_TSX_SMOKE_EVIDENCE_DIR='C:\Users\<you>\AppData\Local\Temp\mygo-tsx-smoke-evidence'
go test ./examples/smoke-window -run TestRealWindow -count=1 -v -timeout 180s
```

- 未设置 `MYGO_TSX_SMOKE_WINDOW=1` 时测试直接 `t.Skip`，`go test ./...` 在无显示器 CI 不会挂起或失败。
- 测试会用 Go CLI（`cmd/mygotsx`）重新构建 TSX 到临时文件，并用 `CGO_ENABLED=0 go build` 构建真实 `smoke-window` 二进制，再通过 `MYGO_AUTOMATION` Unix domain socket 用 Go 标准库客户端驱动。
- 设置 `MYGO_TSX_SMOKE_EVIDENCE_DIR` 会保留 `report.json` 与 7 张窗口 `CapturePage` PNG 截图（约 250 KB）；不设置则只在临时目录生成并在测试末尾输出 JSON 摘要。
- `TestRealWindowCloseWindowWithLiveInstance` 覆盖另一条 Close 路径：保留活动 `Instance` 直接关闭最后一个窗口，验证退出与 `App.Run` 返回后的 `Instance.Close()` 不挂起。

## 真实窗口 HMR smoke（Phase 5 M4，opt-in）

```sh
MYGO_TSX_HMR_WINDOW=1 CGO_ENABLED=0 go test ./examples/smoke-window -run TestRealWindowHMRSmoke -count=1 -v -timeout 180s

# 可选长稳/内存指标（默认 20 轮，可用 MYGO_TSX_HMR_LONG 调整）
MYGO_TSX_HMR_WINDOW=1 MYGO_TSX_HMR_METRICS=1 MYGO_TSX_HMR_LONG=20 CGO_ENABLED=0 go test ./examples/smoke-window -run TestRealWindowHMRSmoke -count=1 -v -timeout 240s
```

- 未设置 `MYGO_TSX_HMR_WINDOW=1` 时直接 `t.Skip`；测试使用临时目录中的独立 HMR TSX fixture，不修改仓库示例源码。
- 覆盖：成功 HMR（top-level state cell 保持、节点复用、焦点/滚动/中文文本输入回归）、失败回滚（top-level factory 抛错时保留旧 UI 与状态）、修复后恢复、Clean close 与可选长稳/内存记录；测试同时启动真实 Go CLI（`cmd/mygotsx` 二进制）`dev --hmr` 进程并通过 schema v1 manifest 驱动宿主 `devbridge.Host.Apply`。

自动断言与手工 checklist 分离记录见 [`docs/notes/real-window-smoke.md`](../../docs/notes/real-window-smoke.md) 与 [`docs/notes/phase5-m4-validation.md`](../../docs/notes/phase5-m4-validation.md)。
