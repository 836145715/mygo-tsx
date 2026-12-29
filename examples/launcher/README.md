# examples/launcher

最小但真实的启动器 / 插件宿主 dogfooding 示例：Go 宿主 + 一份 TSX 插件产物，验证 mygo-tsx 公开 API 的多实例、宿主能力注入、热重载与数据面直通，性能与长稳实测口径见 [`docs/testing-and-performance.md`](../../docs/testing-and-performance.md)，历史记录摘要见 [`docs/notes/README.md`](../../docs/notes/README.md)。

## 结构

- `src/ui.tsx` / `src/host-launcher.d.ts` — Launcher 插件界面：搜索输入框过滤 `List`、点击/键盘选择结果、`Popover` 详情、`Button` 通过 `host:launcher` 宿主函数模拟打开路径、`StatusFeed` 自定义控件接收数据面流、`For` 展示最近打开记录。
- `main.go` — Go 宿主：
  - 同一份 TSX 产物加载为两个相互隔离的 `Instance`：`commands` 与 `files`；
  - `Engine.RegisterModule("host:launcher", ...)` 按 `HostSession.ID()` 为每个插件注入独立的条目目录、`openPath(key, path)` 宿主函数与 `OnCleanup` 清理钩子；返回值（`{ok, message, seq, plugin}`）回传 JS，同时 `PushString` 到该实例的数据面流；
  - `Engine.RegisterWidget("StatusFeed", ...)` 订阅整数 `streamId` 流并绑定响应式 `label`，由 Go 直接更新 UI 线程信号，不经过 moejs；
  - 真实 MyGo 窗口并排渲染两个实例；`Launcher` 菜单提供 `Reload Commands` / `Reload Files`（`Instance.Reload`）/ `Focus Window` / `Quit`；默认 60s watchdog 可用 `MYGO_TSX_LAUNCHER_TIMEOUT_MS` 覆盖；预留 `MYGO_TSX_UI` 覆盖产物路径。
- `launcher_test.go` — 默认无头自动化：`ui.NewTester` + 真实 Go CLI（`cmd/mygotsx`）构建，覆盖双实例隔离、搜索过滤、无结果 fallback、Input Enter 提交打开详情、`Popover`、`List` 原生键盘 Up/Down、`RegisterModule` 返回值与 `OnCleanup`、`RegisterWidget` + stream 直通、双插件分别 `Reload` 后的状态/订阅/句柄稳定性与 `Close`。
- `smoke_test.go` — opt-in 真实窗口 smoke（`MYGO_TSX_LAUNCHER_WINDOW=1`）：自建 launcher 二进制并连接 MyGo `plugins/automation` Unix socket，验证真实窗口/GPU 截图、点击、真实输入过滤、键盘、Popover、宿主函数、stream 更新、菜单 Reload 与干净退出。
- `metrics_test.go` — opt-in 指标测量（`MYGO_TSX_LAUNCHER_METRICS=1`）：完整 Session 常驻内存（launcher 小界面 & 40 行 For+List 压力界面）、更新/桥接延迟 p95、100 次 Reload 与 50 轮多实例 Load/Close 长稳。

## 构建与运行

```sh
go run ./cmd/mygotsx build examples/launcher/src/ui.tsx --outfile examples/launcher/dist/ui.js
CGO_ENABLED=0 go run ./examples/launcher     # 真实桌面窗口（2 个实例并排），默认 60s watchdog
# 或：CGO_ENABLED=0 go build -o bin/launcher ./examples/launcher
```

仓库为 Go-only 工具链，不需要 npm install / Node；`@mygo-tsx/core` 等是虚拟模块说明符而非 npm 包。

真实窗口内可搜索/过滤（输入 `src`、`docs` 等）、点击或方向键选择结果、`Details <plugin>` 打开 Popover、`Open <plugin>` 调宿主 `openPath`，并用菜单 `Launcher > Reload Commands/Files` 热重载单个插件。

## 自动化验证

```sh
# 无头（默认 go test 会自动运行，不依赖显示环境）
CGO_ENABLED=0 go test ./examples/launcher -count=1 -v -timeout 120s

# 真实窗口 smoke（需要已登录桌面会话；默认 skip）
MYGO_TSX_LAUNCHER_WINDOW=1 go test ./examples/launcher -run TestRealWindowLauncher -count=1 -v -timeout 180s
# PowerShell: $env:MYGO_TSX_LAUNCHER_WINDOW='1'; go test ./examples/launcher ...

# 性能 / 长稳测量（默认 skip；测量口径见 docs/testing-and-performance.md）
MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v -timeout 180s
```

## 说明

- `host:launcher.openPath` 是**模拟**打开路径：只做参数校验、记录每个插件的打开计数、推一条状态流并返回结果，不启动系统程序或访问文件系统内容。
- `Popover` 的 `anchor`、按钮文本与输入框 placeholder/label 都带插件名（`Commands` / `Files`），保证两个实例并排时自动化定位唯一且可访问。
- 插件自定义控件的 `label` prop 是控件自己的数据（`WidgetContext.PropSignal("label")`），不会被适配器当作无障碍名称覆盖；控件返回元素的自身文本保留为 accessible name（历史 API 观察摘要见 `docs/notes/README.md`）。
