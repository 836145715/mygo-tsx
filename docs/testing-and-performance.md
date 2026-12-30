# 测试与性能

本文说明测试分层（无头 `ui.NewTester` 与真实窗口 smoke 边界）、opt-in 开关、性能基线、测量口径、预算/回归建议及已知限制。原始数据见 [内部开发记录索引](./notes/README.md)；验证入口见 [verification.md](./verification.md)，无头测试写法见 [development.md](./development.md)。

## 1. 测试分层与边界

| 层级 | 运行方式 | 验证内容 | 不验证什么 |
| --- | --- | --- | --- |
| Go 单元测试 | `CGO_ENABLED=0 go test ./...` | protocol/runtime/reconciler/registry/adapter/archive/bindinggen 等 Go 单测 | 真实窗口与 GPU 合成 |
| Core / 参考组件库单测 | `go test ./packages/core/test ./packages/mygoui-tsx/test -count=1` | JSX runtime、signal/memo/effect、控制流、受控事件、bridge、Token；Go 编译后由 moejs 执行（Go+moejs，无 Node） | MyGo 原生渲染、真实输入法 |
| 无头集成测试 | `CGO_ENABLED=0 go test ./...`（`ui.NewTester`） | 真实 Go CLI 构建 TSX → 加载 → 渲染/交互/滚动/键盘断言 → 清理；动画 `Advance/Settle`、Canvas、ShaderBox；Reload/DevBridge schema v1/HMR CLI/发布剥离/多实例隔离 | 真实 GPU 帧率、OS 输入法、窗口合成、主线程循环、系统级内存 |
| 真实窗口 smoke（opt-in） | `MYGO_TSX_*_WINDOW=1` 运行指定测试 | 真实 `mygo.App.Run()` 窗口、GPU 截图、pointer/wheel/key/text 输入、Windows `SendInput`/中文 IME、Reload/HMR/错误卡/Close、resize | 所有平台（目前以 Windows 实机为主）；默认自动 skip |
| 性能/长稳指标（opt-in） | `MYGO_TSX_*_METRICS=1` 运行指定测试 | Session 内存、页面/主题切换、流/输入延迟、Reload/HMR 长稳、Handle/goroutine 清理 | 不能替代真实 GPU 帧耗时；不覆盖所有界面 |

### 1.1 无头 `ui.NewTester` 的定位

- `ui.NewTester(view func(), w, h)` 在 CPU 渲染器中构建界面，通过 `tt.Click`/`Focus`/`Type`/`Advance`/`Frame`/`Resize` 驱动并断言文本、可访问树与像素；view 回调调 `ins.Render()`，每次 `Engine.Load` 用独立 `Instance`。
- 适合功能回归、交互、清理与内存/延迟估算，无需显示器；用条件等待（`tt.Frame()` + 截止时间 + `ins.Err()`），`Close()` 后先 `tt.Frame()` 再等 `ins.Done()`（见 [development.md](./development.md) §5.1）。
- **不覆盖**真实窗口线程循环、GPU 合成、系统输入法与 OS 级窗口/焦点行为。

### 1.2 真实窗口 smoke 与 Gallery

真实窗口测试用 MyGo `plugins/automation` 与 `mygo.App.Run()` 窗口，在本地 Windows 桌面实机验证 GPU 截图、交互、IME、Reload/HMR/错误恢复、Close 与 resize。默认 opt-in：未设环境变量时 `t.Skip`，`go test ./...` 不会挂起；PowerShell 用 `$env:MYGO_TSX_SMOKE_WINDOW='1'` 等。CI 仅手动触发，只跑无头回归。

```sh
# Gallery 无头（默认运行，不需显示器）；真实窗口测试需桌面会话且默认 skip
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run '^TestGalleryHeadless$' -count=1 -v
MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowSmoke -count=1 -v -timeout 180s
MYGO_TSX_HMR_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowHMRSmoke -count=1 -v -timeout 180s
```

其他示例的开关见各示例 README 与根 [README.md](../README.md)。

## 2. 性能基线摘要

口径：以下为开发机 Windows 无头/实机记录，单位与条件随条目注明；轮次间有硬件与负载波动，不将局部结果外推为所有场景保证。原始数据见 [内部开发记录索引](./notes/README.md)。

### 2.1 核心加载与更新（无头 fixture）

| 指标 | 实测 | 口径 |
| --- | --- | --- |
| 首次 Load / 缓存后 Load | 约 4–6 ms / 71–86 µs | 新建 Engine（fixture 模块）/ 同 Engine 复用编译结果；不含 GPU 帧 |
| JS signal 更新 → `batchCommit` 投递 | 平均约 3.5 µs；p95 约 50 µs（20 次组均值，早期记录） | 无头 fixture，不含 UI 线程应用 |
| UI 批次应用 + 无头 layout/paint | 平均约 5 µs | `ui.NewTester` CPU 渲染器 |
| 完整单次更新往返（JS→UI）/ 空闲 Session heap | 约 9–10 µs/round / 约 20 KB/instance | 测试内墙钟；heap 不含窗口/GPU/引擎与 Tester |

### 2.2 较大参考界面（性能优化轮次 2 后）

| 指标 | 结果 | 目标/判断 |
| --- | --- | --- |
| 大型参考界面完整 Session 边际内存 | **3.26 MiB/instance**（优化前约 7.3 MiB） | 目标 2 MiB：**未达到**，已记录归因与预算 |
| 常规参考应用 / 压力界面 UI 边际内存 | 约 **0.36 MiB**（356.2 KiB）/ **0.69 MiB** | 均 < 2 MiB：满足 |
| 主题 / accent 切换 p95 | **1.5–2.0 ms** / **0.57–1.0 ms** | < 5 ms：满足 |
| 页面切换（Button↔Input）p95 | **3.1–3.75 ms**（偶发抖动有更高尾值） | 中位数远低于 5 ms；p95 满足 |
| 高频 Stream 推送 / Input `onChange` → JS → UI p95 | 均约 0.5 ms（200 次） | < 5 ms：满足 |
| 100 次 Reload / 50 次 Load-Close | Handle 22/11/7 稳定、PendingOps=0；goroutine 稳定；无泄漏 | 长稳通过；heap 有 GC 边界波动 |
| Phase 4 混合 Reload（200 轮：84 成功/120 失败/40 取消） | 节点稳定 5→5；Widget created/disposed 85/85；结束时 Stream/Canvas/Shader/Handle 归零；goroutine 3→2 | 取消计入失败、回滚 40；无持续增长 |
| Phase 5 M4 HMR 长稳（100 轮同 Session 更新） | 节点/回调/goroutine 稳定、状态保持；heap 受 GC 边界波动 | opt-in；真实窗口 `MYGO_TSX_HMR_WINDOW=1`（可加 `MYGO_TSX_HMR_METRICS=1`） |

### 2.3 真实窗口记录（Windows 实机，opt-in smoke）

| 指标 | 实测 | 说明 |
| --- | --- | --- |
| 进程启动 → automation 可连接 / 首帧可查询 | 约 128 ms / 148–176 ms | 含 MyGo 窗口/引擎初始化；首次加载/首帧渲染/首次查询累计 |
| `Instance.Load` | 约 9–12 ms | 窗口进程内日志，不含窗口创建/GPU 首帧 |
| Reload（成功） | 约 1.6–3.2 ms（菜单触发含 automation idle 等待） | 窗口内 `Instance.Reload` 计时；Phase 4 暂存回滚 smoke 实测 3.24 ms |
| 空闲进程内存/CPU | 约 91.5–100.5 MiB（私有约 124–130 MiB）；1.5s 空闲 CPU 约 0–10.4% | 含 MyGo/GPU/OS 资源，不等于 Session 边际内存 |

### 2.4 已知性能边界

- 大型参考界面（数百节点）边际内存仍约 3.2–3.3 MiB，超过 NFR-P4 的 2 MiB 目标；后续需结构性优化（减少常驻节点、原生控件/列表、NodeRecord 精简）。
- 真实窗口 GPU FPS 尚无自动化基准；`ShaderBox` 受 `AnimationFrameRate(≤60)` 与 reduced-motion 约束，`Canvas` 仅命令/尺寸变化重绘；macOS/Linux 真实窗口 GPU 帧时间/内存未在本地验证。

## 3. 测量方法与命令

### 3.1 常规无头测试

统一入口与步骤见 [verification.md](./verification.md)（`go run ./cmd/verify fast` / `full`）；逐项 `go test`/`tsgo`/`gofmt`/示例构建命令见 [development.md](./development.md)。

### 3.2 指标基准（opt-in）

性能/长稳测试默认 skip，仅在设置 `MYGO_TSX_*_METRICS=1` 时运行；完整开关见各示例 README。

```sh
# Phase 4 混合 Reload 长稳（输出 PHASE4_MIXED_RELOAD 行）
MYGO_TSX_PHASE4_METRICS=1 CGO_ENABLED=0 go test . -run 'TestPhase4MetricsOptIn|TestPhase4MixedReloadStability' -count=1 -v -timeout 240s
# Phase 5 M4 HMR 长稳 / 参考示例指标
MYGO_TSX_PHASE5_M4_METRICS=1 CGO_ENABLED=0 go test . -run TestHMRM4LongRunMetricsOptIn -count=1 -v -timeout 240s
MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v -timeout 180s
MYGO_TSX_GALLERY_METRICS=1 go test ./examples/mygoui-tsx-gallery -run TestGalleryMetrics -count=1 -v -timeout 300s
```

- 默认全量测试仍运行 Phase 4 的 30 轮无泄漏断言；参考测试含 Session 边际内存（N=1/2/4 差值）、内存归因、切换延迟分布、单页成本、Reload 与 Load/Close 长稳。
- 示例级 heap profile 开关为 `MYGO_TSX_*_PPROF=<文件>`（见示例 README）；记录结果应注明 N、GC 次数、测量前后是否同进程及系统负载干扰。

### 3.3 真实窗口 smoke（opt-in）

- 必须设置环境变量（如 `MYGO_TSX_SMOKE_WINDOW=1`）在有桌面会话的 Windows 实机执行；使用 MyGo automation UDS 客户端与真实截图/输入。
- 报告应区分 GPU 帧时间、加载耗时与内存（process metrics 为整进程口径，非 Session 边际内存）。

### 3.4 测量约定与误差

- 无头计时基于 `ui.NewTester` CPU 渲染器：用 `tt.Click` + `tt.Frame()` 或 `tt.Advance()` 推进，延迟包含测试内墙钟等待，**不含**真实 GPU 合成与 vsync；Windows 上 `time.Now` 粒度约 0.5–1 ms，分布可能出现 p50=0 或低位数截断，应结合 avg/p95/p99/max 与多轮重复判断。
- 内存口径通常为 `runtime.MemStats` 的 live heap（GC 后）减去同尺寸 Tester 等基线差值，不含 RSS/GPU/OS 缓存，不直接与进程 RSS 比较；真实窗口内存为 process metrics 私有/提交字节（含 MyGo、GPU 驱动与系统库），不能与 Session 边际内存混用。

## 4. 预算与回归建议

| 维度 | 建议 | 说明 |
| --- | --- | --- |
| 单次更新延迟 | 无头场景目标 p95 < 5 ms（NFR-P3） | 同机同口径对照，避免单次峰值/系统抖动误判 |
| Session 内存 | 常规界面目标 < 2 MiB（NFR-P4）；大型界面按当前预算记录趋势 | 优化后同时跑内存/延迟/功能回归，记录 N=1/4 边际值与归因 |
| 单页/新增组件成本 | 参考预算约 ≤0.8 MiB/页、≤30 nodes（大型展示页） | 减少冗余包装节点与动态 signal；新增组件页做成本测量 |
| 生命周期 | Reload/Close 后 Handle 稳定、goroutine 不增长、disposer 清理；`LiveCanvases`/`LiveShaders` 归零 | 覆盖成功/失败/取消混合 Reload（`TestPhase4MixedReloadStability`/`TestPhase4MetricsOptIn`） |
| 资源上限 | 内存/超时/动态源码/归档/图形参数上限的负例回归 | 新增入口/渲染/导入能力时同步补安全负例 |
| 真实窗口 | 涉及窗口/输入/GPU/Reload 的改动在 Windows 实机跑 opt-in smoke；跨平台记录未验证边界 | 不等待 CI 自动执行 |

## 5. 已知限制与相关记录

- 无头 `ui.NewTester` 不覆盖真实窗口主循环、GPU 合成、OS 输入法/焦点与系统级资源；须用真实窗口 opt-in smoke 在有桌面环境验证（当前以 Windows 实机为主，macOS/Linux 需补充）。
- 指标依赖机器与负载，不要用单次无头计时替代真实 GPU 帧观测；真实窗口/指标测试默认跳过是预期行为，缺少对应环境时在交付记录中注明未验证。
- 历史验证、真实窗口 smoke、性能轮次与 dogfooding 原始数据已移出工作区，摘要见 [内部开发记录索引](./notes/README.md) 与 `CHANGELOG.md`。
