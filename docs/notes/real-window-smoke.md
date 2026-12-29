# 真实窗口 Smoke 验证记录（Windows 实机）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 环境 | Windows 10 专业版 22H2（`10.0.19045`，amd64），Console 桌面会话，1920×1080 100% 缩放；i5-12400（6C/12T）/ 31.7 GB RAM；Intel UHD Graphics 730（驱动 `32.0.101.7088`，D3D11）；输入语言 zh-CN（`0804`，Microsoft Pinyin）与 en-US（`0409`） |
| 工具链 | Go 1.27.3；Node v23.11.1；npm 10.9.2；MyGo `v1.0.0-beta.17`；moejs `v0.1.1`；esbuild `0.28.2` |
| 验证对象 | `examples/smoke-window`（真实 `mygo.App.Run()` 窗口 + GPU 渲染 + 真实主循环），TSX 由 `@mygo-tsx/cli` 构建；外部通过 MyGo 官方 automation 插件（`plugins/automation`）驱动 |
| 结论 | **真实窗口实际打开并运行通过**：GPU 截图、pointer/wheel/key/text 交互、`Context.Post` 批次、Reload（成功/失败/错误卡重新加载）、两条 Close 路径、真实 OS 中文键入与 Microsoft Pinyin 拼音上屏均验证；发现并修复 1 个真实窗口/无障碍问题（错误卡片可访问名称） |
| 关联 | [`examples/smoke-window`](../../examples/smoke-window/README.md)、`docs/03-roadmap.md`、`docs/notes/phase1-validation.md`、`docs/notes/phase2-validation.md`、`README.md` |

> 说明：Phase 0/1/2 的既有验证记录写于无显示器环境；当时环境标注为 Windows 11，本次实测 `Win32_OperatingSystem` 为 Windows 10 19045（两者均使用 Windows 桌面会话与同一 MyGo/Go 工具链）。本记录只针对本次实机结果，不回改历史记录中的原始数据。

## 1. 调研与方案选择

按任务要求先调研 MyGo v1.0.0-beta.17 源码/文档：

- `docs/ui/testing.md` 明确区分 `ui.NewTester`（进程内无头）与 **`plugins/automation`**：后者是 MyGo 官方提供的真实窗口自动化插件，读取真实 assistive 元素树、发送 pointer/wheel/key/text 输入、选择菜单、调用 `Window.CapturePage` 截图、等待窗口 settle，并跨 macOS/Linux/Windows（Windows 10 1803+ 的 Unix domain socket）提供 newline-delimited JSON 协议（`plugins/automation/protocol.go`、`automation.go`）。
- `docs/plugins/automation.md` 说明开发构建只需 `import _ "github.com/egoist/mygo/plugins/automation"` 并设置 `MYGO_AUTOMATION=<socket>`（或在桌面环境留空使用自动发现）；`mygo build` 发布构建与 `-tags mygo_noinspector` 会剥离插件。
- MyGo 的 `Window.Focus()`、`Window.CapturePage()`、`OnClosed`、`App.SetMenu` 均已在 Windows 桌面实现（`window.go`、`internal/windows/window.go`、`surface.go`）；`ui.Context.Post` 在真实窗口主线程队列中执行并驱动主循环（`ui/engine.go`）。

选择方案：**官方 automation 插件 + Go 标准库 UDS 客户端**。理由：

1. 直接用 MyGo 现有能力，不引入新依赖/截图工具；截图由 `Window.CapturePage` 完成。
2. 客户端只使用 Go 标准库（`net` + `encoding/json` + `image/png`），不需要安装 `mygo-automation` CLI 或 Node 依赖。
3. 测试 opt-in（`MYGO_TSX_SMOKE_WINDOW=1`），CI 无显示器时 `t.Skip`，不挂起；app 自身有 watchdog 超时自动退出。
4. Windows OS 级键入/IME 用 `user32!SendInput`（`KEYEVENTF_UNICODE` / 虚拟键 + 扫描码）与 `imm32` 查询，仍为 Go 标准库 `syscall` + `unsafe`，无新增模块依赖。

## 2. 运行方式

```sh
# 构建 + 单元/集成回归（默认跳过真实窗口测试）
npm run build:examples
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s

# 真实窗口 smoke（需要已登录桌面会话，Windows）
npm run build:smoke-window
CGO_ENABLED=0 go build -o bin/smoke-window.exe ./examples/smoke-window
$env:MYGO_TSX_SMOKE_WINDOW='1'
$env:MYGO_TSX_SMOKE_EVIDENCE_DIR='C:\Users\<you>\AppData\Local\Temp\mygo-tsx-smoke-evidence'
go test ./examples/smoke-window -run TestRealWindow -count=1 -v -timeout 180s
```

- 未设置 `MYGO_TSX_SMOKE_WINDOW=1` 时两个真实窗口测试 `t.Skip`；`go test ./...` 中该包约 1s 内完成（仅编译/skip）。
- 测试会调用 `node packages/cli/bin/mygo-tsx.mjs build` 把 `src/ui.tsx` 构建到临时 `ui.js`，再 `CGO_ENABLED=0 go build` 出真实二进制并以 `MYGO_AUTOMATION=<temp>/a.sock` 启动；app 默认 90s watchdog（测试传入 `MYGO_TSX_SMOKE_TIMEOUT_MS=90000`），手动运行默认 60s 自动退出，设 `0` 关闭 watchdog。
- `MYGO_TSX_SMOKE_EVIDENCE_DIR` 会保留 `report.json` 与 7 张 `CapturePage` PNG（实测合计约 253 KiB）；不设置时 PNG 仅在内存分析，报告以测试日志输出。

## 3. 自动验证项与结果

`go test ./examples/smoke-window -run TestRealWindow -count=1 -v` 本次实跑结果：`PASS`（总 13.1s，主 smoke 11.2s + 活动实例关窗场景 1.87s）。所有步骤在真实窗口上执行（窗口标题 `mygo-tsx Smoke Window`，kind `content`，窗口框 936×759，内容区 920×700）。

| 自动步骤 | 断言/观测 | 结果 |
| --- | --- | --- |
| 窗口发现 `windows` | 1 个 content 窗口，visible=true，窗口框包含内容区，内容区 ≥800×600（实测 920×700） | PASS |
| 初始渲染 + 截图 | 44 个 accessibility 节点；标题、`Count: 0`、`还没有点击`、`Rows: 1`、`item-0`、`Hello, world`、`Submitted: -`、`Flag: off`、`Shortcut: 0`、`Menu: none`、`Scroll list (20)`、`scroll-00`、`End of scroll` 均存在；PNG 920×700、267 种颜色、非空白 | PASS |
| 真实 pointer 点击 Increment | 点击按钮中心 → `Count: 1`、`条件显示: 计数大于 0（1）`、fallback 消失（证实 JS signal → `batchCommit` → `Context.Post` → 真实主线程批次 → 真实帧） | PASS |
| Reset / Show 分支回落 | 点击 Reset → `Count: 0` + `还没有点击` | PASS |
| Show/For 增删与面板显隐 | 两次 Add item → `Rows: 3` + `item-1/item-2`；Remove item → `Rows: 2`、`item-2` 卸载；Toggle panel → `面板已隐藏` 且行消失；再 Toggle → 恢复 | PASS |
| 焦点 + 中文文本输入 + 提交 | 点击聚焦 `Name input`（`tree.focus` 等于该节点 ID，placeholder `输入名字`）；automation `input text` 输入 `你好，世界` → input value 与 `Hello, 你好，世界` 回流；`Enter` → `Submitted: 你好，世界` | PASS |
| Checkbox 原生受控状态 | 点击 `Enable flag` → `Flag: on` 且 `checked` 状态；再点 → `Flag: off` 且状态清除 | PASS |
| Shortcut 快捷键 | `input key Ctrl+Shift+K` → `Shortcut: 1` | PASS |
| ScrollView 滚轮 | 在 scroll 区域中心发送 `wheel dy=100 precise=true` → `scroll-00` Y 从 50.3 变为 -49.7（上移 100 DIP），offscreen 由 false 变 true | PASS |
| Popover | 点击锚点 → `Popover content` 出现 + 截图与初始不同；点击 `Close popover` 关闭；重开 + `Escape` 关闭 | PASS |
| Dialog | 点击 `Open dialog` → `Dialog content` 出现、`Smoke dialog` dialog 节点存在、截图与初始不同（模态背景变暗）；点击 `Close dialog` 关闭；重开 + `Escape` 关闭 | PASS |
| Menu | 点击 `File menu` → `Menu Alpha/Menu Beta` 出现 + 截图变化；点击 `Menu Alpha` → 菜单关闭且 `Menu: a` | PASS |
| 真实 OS 键入（Windows SendInput Unicode） | 菜单 `Focus Window` 使窗口成为前台；点击聚焦输入框；`SendInput` 发送 4 个 Unicode 中文字符（8 个 INPUT）→ 输入框值与 JS `Hello, ...` 更新包含 `系统输入` | PASS（本机 `foreground=true`、`inputsSent=8`） |
| 真实中文 IME 拼音上屏（best-effort） | 窗口输入语言为 zh-CN `08040804`、`ImmIsIME=true`；`Ctrl+Space` 切到中文模式（必要时用 Backspace 清掉 Windows 为未处理 Ctrl+Space 额外产生的空格）；真实虚拟键输入 `ceshi` + Space → 由 Microsoft Pinyin 提交 `测试`，值 `你好，世界系统输入` → `你好，世界系统输入测试`；截图 `07-ime-composed.png` | PASS（本机 `composed=true`；无中文 IME 机器会记录 skipped/not-composed 而不使测试失败） |
| 菜单 Reload Good | 先在窗口装入非默认状态（Count: 1、Rows: 3），菜单 `Smoke > Reload Good` 重新读取 `ui.tsx` 并 `Instance.Reload` → UI 回到 Count: 0 / Rows: 1 / item-0 / fallback / Hello, world / Flag: off / Menu: none，旧状态不残留 | PASS（`reload-good ms=1.61 err=<nil>`） |
| 菜单 Reload Broken（编译错误） | 先设 Count: 1，再菜单 `Reload Broken`（带合法协议头但语法错误的 TSX）→ 日志 `compile error: broken.js:3:33: Unexpected token 'return'`，旧视图与 `Count: 1` 保持、无错误卡 | PASS |
| 运行期错误卡片 + 重新加载 | 点击 `Throw error`（JS 回调抛错）→ 真实窗口显示错误卡：`界面渲染错误`、`runtime error (js): real-window smoke boom`、`重新加载` 按钮，截图与初始不同；点击 `重新加载` → 恢复 smoke 界面且 Count: 0、错误卡消失 | PASS |
| 空闲内存/CPU 采样 | 稳态后采样 1.5s：工作集 91.5 MiB、私有提交 124.2 MiB、CPU 时间增量 0 ms（0.00%） | PASS |
| 菜单 Close Instance（窗口保留） | `Instance.Close()` 从 goroutine 发起并 `Wait(5s)` → 日志 `instance-closed err=<nil> wait=<nil>`（证明真实主循环 drain 了异步 UI cleanup）；根内容从 accessibility tree 移除；窗口仍 visible | PASS |
| 菜单 Close Window（实例已关） | 应用退出码 0；日志含 `window-closed`、`app-run-exit err=<nil>`、`post-run-close ... err=<nil>`；UDS socket 被移除 | PASS |
| 活动实例直接 Close Window（第二个测试） | 不先关实例，直接菜单 `Close Window` → 窗口销毁、`App.Run` 返回、`defer/后续 Instance.Close()` 不挂起；退出码 0；日志/报告 `postRunCloseErr=""`、`windowClosed=true`、`timedOut=false`；socket 移除 | PASS（启动约 191 ms，post-run close 约 0.5 ms） |

### 截图证据（保存在临时目录，未提交二进制进仓库）

本次证据目录：`C:\Users\admin\AppData\Local\Temp\opencode\mygo-tsx-smoke-evidence\`（`report.json` + 以下 PNG；尺寸均 920×700）：

| 文件 | 字节 | 颜色数 | SHA-256（前 16 位） | 内容描述 |
| --- | --- | --- | --- | --- |
| `01-initial.png` | 36,673 | 267 | `a0831ea8ad8c1659` | 初始 smoke 界面：按钮行、计数/Show、For 行、输入框与复选框、快捷键计数、Popover/Menu、红色 Throw error、右侧 20 行 Scroll 列表 |
| `02-popover.png` | 42,289 | 358 | `a2230812ef2666b3` | Popover 打开（锚在 Open popover 下方，Overlay 层渲染正常） |
| `03-dialog.png` | 45,505 | 385 | `26b7acdfac2047bc` | Dialog 打开（居中面板、背景模态变暗、Close dialog 按钮） |
| `04-menu.png` | 41,129 | 337 | `60a9ee9a12b916e8` | File menu 打开（Menu Alpha / Menu Beta 弹出层） |
| `05-after-reload.png` | 36,977 | 281 | `0c00e463b721dc1d` | Reload Good 后状态重置的界面（Scroll 位置也重置） |
| `06-error-card.png` | 16,624 | 60 | `8b6f4b4a116940af` | 运行期错误卡片：红色边框、标题“界面渲染错误”、`runtime error (js): real-window smoke boom`、全宽“重新加载”按钮 |
| `07-ime-composed.png` | 39,984 | 269 | `96f9aa4a10b86d4c` | 真实 OS 输入 + Microsoft Pinyin 上屏后的输入框（`你好，世界系统输入测试`）与 Hello 回流 |

> 截图仅放在临时目录供查看；仓库只记录尺寸/哈希/描述，避免提交大体积二进制。

## 4. 发现的问题、修复与边界说明

### 4.1 修复：错误卡片文本的可访问名称被内部 Label 覆盖（真实窗口自动化暴露）

- 现象：真实窗口点击 `Throw error` 后，窗口 visual 截图正常显示错误摘要与消息，但 automation/assistive tree 中两个文本节点只读到 `label: mygo-tsx-error-title` / `label: mygo-tsx-error-message`，读不到“界面渲染错误”和实际错误内容（`containsSubstring("real-window smoke boom")` 失败）。原因是 `adapter/mygo/renderer.go` 在错误卡 / inline error 的 `ui.Text` 上调用 `.Label(...)`，覆盖了文本本身作为 accessible name 的默认行为。
- 修复（commit `0805222`）：移除错误卡标题、错误消息与 inline error 文本上的内部 `.Label(...)`，保留容器 `Label("mygo-tsx-error-card")` 与“重新加载”按钮 Label；真实窗口 accessibility tree 与屏幕阅读器现在能读到“界面渲染错误”与具体错误消息。
- 回归：`phase2_reload_errors_test.go` 的 `TestErrorCardReloadButtonAndOtherInstanceUnaffected` 新增 `tt1.AccessAll()` 断言，要求存在可访问名称 `界面渲染错误`、包含 `boom-in-instance` 的消息文本和按钮 `重新加载`；真实窗口 smoke 的错误卡步骤同时验证树文本与截图。

### 4.2 观察/环境限制（非 mygo-tsx bug，未硬改上游）

1. **后台启动窗口初始 `focused=false`**：测试由后台测试进程启动二进制，Windows 前台锁使新窗口未自动成为 OS 前台（`windows.focused=false`）；通过 smoke app 的 `Smoke > Focus Window` 调用 MyGo `Window.Focus()` 后 `focused=true`，随后真实 `SendInput`/IME 才可达。真实用户从桌面/任务栏启动通常直接在前台；测试里保留显式 Focus 路径。
2. **未处理的 `Ctrl+Space` 额外产生空格**：Windows 在 `Ctrl+Space` 后会送一个 WM_CHAR 空格（MyGo 自身 `internal/e2e/key_typing_windows_test.go` 注释也记录此 Windows 行为）。smoke IME 步骤在切到中文模式后轮询输入值，若出现该空格则用 Backspace 删除再输入 `ceshi`，以验证干净的上屏结果；这不是 mygo-tsx 的适配 bug。
3. **`ImmGetOpenStatus` 在 TSF Microsoft Pinyin 下返回 `false` 但组合仍可工作**：本机 `imeInfo` 查询 `open=false`，然而在 `Ctrl+Space` 切换后真实 `ceshi` + Space 确实由 Pinyin 提交为“测试”，说明不能用该 API 作为 IME 是否可用的唯一判据；smoke 因此采用实际键入结果做 best-effort 验证，不将其他机器缺少中文 IME 视为失败。
4. **IMM/TSF 时序敏感**：真实 IME 候选窗口与键盘事件有异步延迟；smoke 在按键间等待、轮询字段值并对失败做 Escape 取消，保证后续空闲 CPU 测量与 Reload 步骤不受残留组合影响。
5. **自动化插件本次未进入生产构建验证**：smoke 用 `go build` 构建（包含 automation 插件）；未在本次运行 `mygo build` 发布构建并验证插件被剥离（文档说明会剥离）。

### 4.3 编写 smoke TSX 时观察到的相邻问题（非真实窗口特有，本次未扩大修复）

`@mygo-tsx/core` 的 `For` 组件从 `props.key` 读取 key 函数；但 automatic JSX 会把 `<For key={...}>` 的 `key` 作为 `jsx(type, props, key)` 第三参数传入且未合并到 `props`，因此 JSX 写法下 key 函数会丢失（默认按 index 做 key）。核心测试直接调用 `For({...})` 所以此前未暴露；`examples/smoke-window/src/ui.tsx` 为避免在真实窗口验证中引入无关变更，使用 `For({ each, key, children })` 描述符调用。建议后续单独修复 core `jsx`（仅对 `For`/组件合并 key）并补 JSX 编译产物回归测试。

> 后续更新（2026-12-28，`10b1e90` `fix(core): preserve JSX key function on For`）：已修复 `jsx` 对 `For` 合并 `key` 第三参数（显式 `props.key` 优先），补 core JSX 形态回归；`examples/launcher` 直接使用 `<For key={...}>` 并在无头/真实窗口 smoke 验证。相关 dogfooding 记录见 [`dogfooding.md`](./dogfooding.md)。

## 5. 手工 Checklist（仅能人工确认或本次未自动覆盖）

自动已验证项见第 3 节；以下留给人工/跨环境复核：

- [ ] 用真实键盘（非 `SendInput`）在 `Name input` 中输入中文拼音，确认候选窗口位置、preedit 下划线、候选选择翻页与提交后的光标位置符合预期（本次已自动验证 `ceshi`→`测试` 的实际上屏与截图，但候选窗口本身未截图/逐帧核对）。
- [ ] 鼠标 hover / pressed / focus / disabled 视觉状态与边框高亮（本次截图覆盖了初始、聚焦蓝框与按钮 pressed 后状态，但未逐状态悬停截图对比）。
- [ ] 鼠标拖拽选择文本、复制/粘贴/撤销/重做快捷键与编辑菜单角色。
- [ ] 窗口拖动、缩放、最大化/还原、多显示器不同 DPI 缩放（本次仅 1920×1080 @100% 单屏）、深色系统主题/深色切换、`TitleBarStyle`/无边框等窗口选项。
- [ ] Popover/Dialog 外部点击关闭、模态焦点陷阱、点击遮罩关闭、Tab 焦点遍历。
- [ ] 右键上下文菜单、系统菜单（automation 文档明确右键系统菜单不通过 `input` 驱动）、Toast 显示/自动消失、多窗口同时存在、屏幕阅读器（Narrator/VoiceOver）朗读。
- [ ] `examples/counter`、`examples/workbench`、`examples/custom-widget` 各自单独打开真实窗口走查（本次综合 smoke 覆盖了大部分同类路径；未逐一打开这三个示例窗口）。
- [ ] `examples/custom-widget` 的 `plugins/terminal` 运行期（仍需 `libghostty-vt` 原生库与人工终端交互；本任务不含 Phase 3 终端功能）。
- [ ] macOS / Linux 桌面运行与 IME（本机为 Windows 10 实机，未验证跨平台）。
- [ ] 长时间运行（小时级）内存/CPU 曲线、反复 Reload/Close 后的真实进程 goroutine/RSS 回收（本次仅做短时 1.5s 空闲 CPU/内存采样与两轮生命周期）。

## 6. 实测启动与资源数据

本次最终一次 `TestRealWindow` 运行（Windows 10 19045 / i5-12400 / 1920×1080 / CGO_ENABLED=0 未 strip）：

| 指标 | 实测值 | 口径/说明 |
| --- | --- | --- |
| smoke 二进制大小 | `31,391,232` bytes（约 29.94 MiB） | `CGO_ENABLED=0 go build ./examples/smoke-window`（含 MyGo UI/automation + moejs + 内联 core，未 strip） |
| TSX 产物大小 | `32,054` bytes | `@mygo-tsx/cli build src/ui.tsx`，protocol 1 |
| 进程启动 → automation socket 可连接 | `128.5 ms` | 测试从 `cmd.Start()` 到首次成功 dial UDS |
| 进程启动 → 首帧内容可用于 tree 查询 | `147.6 ms` | 含 TSX 加载、窗口与 D3D 初始化、首帧渲染；三次运行观测约 148–176 ms |
| `Instance.Load`（TSX 加载/挂载） | `11.1 ms` | smoke app 内部 `loadMs`（冷进程；多次 9–11.6 ms） |
| 窗口创建（进程启动算起） | `55.1 ms` | smoke app 内部 `windowMs`（多次 55–62 ms） |
| `Reload Good` | `1.61 ms` | 菜单重新读文件 + `Instance.Reload` 到返回（多次 1.55–2.6 ms） |
| `Reload Broken` | 约 `0.5 ms` | 立即返回 `compile error`，旧 Session 不动 |
| 空闲工作集（Working Set） | `95,952,896` bytes = **91.5 MiB** | 稳定后 1.5s 窗口采样（整个进程：MyGo/GPU/字体/JS runtime/automation） |
| 空闲私有提交（Private/PagefileUsage） | `130,269,184` bytes = **124.2 MiB** | 同上 |
| 空闲 CPU（1.5s 平均） | **0.00%** | `GetProcessTimes` CPU 时间增量 0 ms / 墙钟 1500.6 ms |
| 第二场景启动 / 关窗后 Close | 约 `191 ms` / 约 `0.5 ms` | 活动实例直接关窗；`App.Run` 返回后的 `Instance.Close()` 立即完成、退出码 0 |
| 截图总量/耗时 | 7 张 920×700 PNG，约 253 KiB | 每次 `CapturePage` + PNG 解码/颜色统计 |

> 数值随机器与负载波动，仅作基线参考；本次一次并发高负载下曾在空闲前有 IME 挂起（清理逻辑加入后 0%），最终复跑稳定在 0%。带 `-race` 的一次并发负载运行中既有 `TestCLIDevWatchRebuildNotifyManifest` 因 Node watcher 超时失败，单独重跑该测试与随后单独复跑完整 `-race` 均通过（见第 8 节命令记录）；非本次改动引入。

## 7. 未覆盖边界

1. **跨平台**：macOS、Linux（GTK 4/Vulkan）未在本机验证；本次仅在 Windows 10 amd64 真实桌面会话实测。
2. **显示与主题**：仅 100% 缩放单显示器、系统浅色主题；高 DPI、多显示器热插拔、深色主题、透明/毛玻璃（Vibrancy/Liquid Glass）等未验证。
3. **组件覆盖**：真实窗口 UI 覆盖基础布局/按钮/Input/Checkbox/Show/For/Scroll/Shortcut/Popover/Dialog/Menu/ErrorCard；`Toast`、`Table`/`Tree`/`Split`/`Grid`/`Tabs`/`Sidebar`/`Image`/`Icon`/`Progress` 等仅在无头测试覆盖或未在真实窗口逐项交互；终端运行期仍受原生库与人工交互限制。
4. **错误/恢复路径**：已验证 JS 回调抛错 → 错误卡 → 重新加载按钮恢复；未在真实窗口覆盖内存超限/死循环超时/DevMode 严格校验错误卡（无头测试已覆盖）。
5. **打包与发布**：`mygo build` 发布构建、`-tags mygo_noinspector`、安装包/签名/自动更新未验证；automation 插件仅用于开发/测试构建。
6. **持久化与长稳**：长时间运行、反复热重载/关闭循环的 RSS/goroutine 曲线、窗口隐藏/最小化/锁屏/休眠恢复未验证。
7. **输入法**：仅 Microsoft Pinyin（zh-CN 0804）成功组合；其他 IME（日语、五笔、第三方输入法）、preedit 视觉/候选窗口手选、macOS IME/Linux fcitx 等未验证。
8. **多实例/多窗口**：本次 smoke 单窗口单实例；无头测试覆盖的多实例并发与多 Engine 隔离未在真实窗口重复。

## 8. 回归命令与结果（最终提交前实测）

| 命令 | 结果 |
| --- | --- |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部包 `ok`（含 `examples/smoke-window` 默认 skip，0.97s） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 全部包 `ok`（首次与手动 smoke 并发运行时既有 CLI watcher 超时一次；单独重跑目标测试与随后完整 `-race` 均通过） |
| `CGO_ENABLED=0 go test ./examples/smoke-window`（无 env） | `TestRealWindow...` 全部 `SKIP`，`ok` |
| `CGO_ENABLED=0 go build -o bin/smoke-window.exe ./examples/smoke-window` | 成功（31,391,232 bytes） |
| `MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindow -count=1 -v -timeout 180s` | `PASS`：`TestRealWindowSmoke`（11.20s）+ `TestRealWindowCloseWindowWithLiveInstance`（1.87s） |
| `npm run test:core` | `core tests passed` |
| `npm run typecheck:examples` | `tsc --noEmit` 无错误（含 `examples/smoke-window/src/ui.tsx`） |
| `npm run build:examples` | 四个示例构建成功（counter 25338 / workbench 26371 / custom-widget 24563 / smoke-window 32054 bytes） |
| `go vet ./...` / `gofmt -l .` | 无问题 / 无输出 |
| 手动 `bin/smoke-window.exe`（`MYGO_TSX_SMOKE_TIMEOUT_MS=1500`，无 automation） | 真实窗口显示、watchdog 触发、日志 `window-closed`/`app-run-exit err=<nil>`/`post-run-close`，退出码 0 |

## 9. 后续建议

1. 将 `MYGO_TSX_SMOKE_WINDOW=1` 的真实窗口 smoke 接入有桌面会话的 Windows CI（或发布前手工门禁），把 `report.json`/截图作为测试 artifact，避免无声退化。
2. 继续补充真实窗口覆盖：暗色主题/缩放/窗口 resize、Toast、Table/Tree/Tabs 等组件的真实滚动与键盘导航、右键菜单与辅助功能朗读。
3. 修复 4.3 的 `<For key>` JSX 参数丢失并在 core 测试中覆盖 JSX 编译产物（属既有 core 小 bug，与真实窗口无关，但外部开发者按文档写 `<For>` 会踩到）。
4. 对 `plugins/terminal` 在具备 `libghostty-vt` 的环境做真实窗口运行期验证；跨 macOS/Linux 做同款 smoke（`osinput_windows.go` 已有非 Windows stub，截图为 `CapturePage` 跨平台，测试主体可复用）。
5. 若要验证 IME 候选窗口/复杂输入法，考虑在自动化层补充 MyGo 已有的真实窗口 IME 测试钩子或录屏/多帧截图；当前 smoke 的 IME 步骤保持 best-effort，避免无中文 IME 的机器 CI 误报。

## 9.1 Phase 5 M4 真实窗口 HMR smoke（2026-12-29）

- 命令：`MYGO_TSX_HMR_WINDOW=1 CGO_ENABLED=0 go test ./examples/smoke-window -run TestRealWindowHMRSmoke -count=1 -v -timeout 180s` → **PASS（4.77s）**。
- 长稳/内存：`MYGO_TSX_HMR_WINDOW=1 MYGO_TSX_HMR_METRICS=1 MYGO_TSX_HMR_LONG=20 ...` → **PASS（5.24s）**，20 轮真实窗口 HMR 平均约 127.8 ms/轮（含 CLI 去抖/重建、manifest 轮询、窗口渲染），进程工作集 80.9 → 83.0 MiB、私有 116.4 → 116.5 MiB。
- 覆盖：真实 `node packages/cli/bin/mygo-tsx.mjs dev --hmr` 进程 + `MYGO_TSX_HMR_MANIFEST` `devbridge.FileWatcher`/`Host.Apply`；成功 HMR 保持 top-level state cell (`count=1`)、输入值（中文文本 `你好`）、输入焦点与 ScrollView 偏移并断言 `hotUpdated=true` 无 fallback；top-level module factory 抛错触发 `HotUpdate` 事务回滚且 `Reload` fallback 失败，旧 UI/状态保持并记录错误；修复后 HMR 恢复；`Close Window` 干净退出。
- 边界：使用 automation 中文文本输入路径与焦点/滚动断言回归；OS 级 IME 组合窗口流程由既有 `TestRealWindowSmoke` 覆盖，本次未单独重复；macOS/Linux 真实窗口未本地验证。详见 [`phase5-m4-validation.md`](./phase5-m4-validation.md)。

## 10. 提交记录

- `0805222` `fix(adapter): keep error card text accessible to assistive tech`
- `2bb65d8` `feat(examples): add real-window smoke app and automation e2e test`
- 本文档及 README/路线图/Phase 验证边界更新见随后 `docs: record real-window smoke validation and update Phase status` 提交（最终哈希以 `git log --oneline` 为准）。
