# 测试与性能

本文说明 mygo-tsx 的测试分层（无头 Tester 与真实窗口 smoke 的边界）、性能基线摘要与测量口径、预算/回归建议及已知限制。原始数据与阶段验证记录保留在 `docs/notes/`。

## 1. 测试分层与边界

| 层级 | 运行方式 | 验证内容 | 不验证什么 |
| --- | --- | --- | --- |
| Go 单元测试 | `CGO_ENABLED=0 go test ./...` | protocol/元信息校验、runtime 限额与错误映射、reconciler Handle/批次/Close、registry/service/stream、adapter 映射、archive、bindinggen、Go 服务绑定 | 真实窗口与 GPU 合成 |
| Core / 参考组件库单测（Go+moejs） | `go test ./packages/core/test ./packages/mygoui-tsx/test -count=1` | JSX runtime、signal/memo/effect/batch、Show/For/Dynamic、受控事件、虚拟 bridge 行为、主题 Token；测试由 Go 编译打包并通过 moejs 执行，不需要 Node | MyGo 原生渲染、真实输入法 |
| 无头集成测试 | `CGO_ENABLED=0 go test ./...`（`ui.NewTester`） | 真实 Go CLI（`cmd/mygotsx`）构建 TSX → 加载 → 渲染断言 → 点击/输入/滚动/键盘 → 清理；动画 `Advance/Settle`；Canvas 像素/缓存/释放；ShaderBox 帧与 reduced-motion；Reload 契约/失败矩阵/回滚/取消/并发/错误叠加层/Dev Bridge schema v1（HotUpdate 优先/Reload fallback/断开重建/多实例）/显式状态快照/HMR CLI `dev --hmr`/发布剥离/多实例隔离 | 真实 GPU 帧率、OS 输入法、窗口合成、主线程循环、系统级内存 |
| 真实窗口 smoke（opt-in） | 设置 `MYGO_TSX_*_WINDOW=1` 运行指定测试 | 真实 `mygo.App.Run()` 窗口、GPU 截图、真实 pointer/wheel/key/text 输入、Windows `SendInput`/中文 IME、Reload/HMR/错误卡/Close 路径、窗口 resize/抽屉 | 所有平台（当前 Windows 实机验证为主）；默认 CI/本地全量测试中自动 skip |
| 性能/长稳指标（opt-in） | 设置 `MYGO_TSX_*_METRICS=1` 运行指定测试 | Session 内存、页面/主题切换延迟、流/输入延迟、Reload/HMR 长稳、Handle/goroutine 清理 | 不能替代真实窗口 GPU 帧耗时；不覆盖所有界面形态 |

### 1.1 无头 `ui.NewTester` 的定位

- `ui.NewTester(view func(), w, h)` 在 CPU 渲染器中构建界面，通过 `tt.Click` / `tt.Focus` / `tt.Type` / `tt.Advance` / `tt.Frame` / `tt.Resize` 等驱动交互并断言文本、可访问树与像素。
- 无头测试适合稳定的功能回归、交互逻辑、清理与内存/延迟估算；不需要显示器。
- 无头测试**不覆盖**真实窗口线程循环、GPU 合成、系统输入法与 OS 级窗口/焦点行为。

### 1.2 真实窗口 smoke 的定位

- 使用 MyGo 官方 `plugins/automation` 插件与真实 `mygo.App.Run()` 窗口，在本地 Windows 桌面实机上验证 GPU 截图、真实交互、IME、Reload/HMR/错误恢复、Close 与窗口尺寸变化。
- 所有真实窗口测试默认 opt-in：未设置对应环境变量时 `t.Skip`，不阻塞无头测试与手动 CI。
- 例如最小真实窗口冒烟示例的命令：

```sh
go run ./cmd/mygotsx build examples/smoke-window/src/ui.tsx --outfile examples/smoke-window/dist/ui.js
MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowSmoke -count=1 -v -timeout 180s

# Phase 5 M4 真实窗口 HMR smoke（成功/失败回滚/焦点滚动输入回归）
MYGO_TSX_HMR_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowHMRSmoke -count=1 -v -timeout 180s
```

其他参考示例的真实窗口/指标开关与环境变量见各示例 README 与根 [README.md](../README.md)。CI 工作流仅手动触发（`workflow_dispatch`），只运行无头回归，不运行真实窗口测试。

## 2. 性能基线摘要

口径说明：以下为开发机 Windows 无头/实机记录，单位与条件随条目注明；不同轮次之间存在硬件与系统负载波动，不将局部结果外推为所有场景保证。详见 `docs/notes/phase1-validation.md`、`docs/notes/phase2-validation.md`、`docs/notes/phase3-validation.md`、`docs/notes/real-window-smoke.md`、`docs/notes/code-quality-performance-round2.md`、`docs/notes/dogfooding.md`。

### 2.1 核心加载与更新（无头 fixture）

| 指标 | 实测 | 口径 |
| --- | --- | --- |
| 首次 Load（编译+链接+挂载） | 约 4–6 ms | 新建 Engine，fixture 模块（少量节点），不含 GPU 帧 |
| 缓存编译后 Load | 约 71–86 µs | 同 Engine 复用编译结果 |
| JS signal 更新 → `batchCommit` 投递 | 平均约 3.5 µs；p95 约 50 µs（20 次组均值，早期记录） | 无头 fixture，不含 UI 线程应用 |
| UI 批次应用 + 无头 layout/paint | 平均约 5 µs | `ui.NewTester` CPU 渲染器 |
| 完整单次更新往返（JS→UI） | 平均约 9–10 µs/round | 同一测试内墙钟；不含 GPU 帧 |
| 空闲已加载 Session Go heap 增量 | 约 20 KB/instance（Phase 1 口径） | 不含窗口/GPU/渲染引擎与 Tester 结构 |

### 2.2 较大参考界面（性能优化轮次 2 后）

| 指标 | 结果 | 目标/判断 |
| --- | --- | --- |
| 大型参考界面完整 Session 边际内存 | **3.26 MiB/instance**（优化前约 7.3 MiB） | 目标 2 MiB：**未达到**；已记录分项归因与预算 |
| 常规参考应用 UI Session 边际内存 | 约 **0.36 MiB**（356.2 KiB） | < 2 MiB：满足 |
| 压力界面（多行/列表）UI 边际内存 | 约 **0.69 MiB** | < 2 MiB：满足（特定压力场景） |
| 主题切换 p95 | **1.5–2.0 ms** | < 5 ms：满足 |
| accent 切换 p95 | **0.57–1.0 ms** | < 5 ms：满足 |
| 页面切换（Button↔Input）p95 | **3.1–3.75 ms**（偶发系统抖动有更高尾值） | 中位数远低于 5 ms；p95 满足目标 |
| 高频 Stream 推送 → 控件 UI 更新 p95 | 约 0.5 ms（200 次） | < 5 ms：满足 |
| Input `onChange` → JS → UI p95 | 约 0.5 ms（200 次） | < 5 ms：满足 |
| 100 次 Reload / 50 次 Load-Close | Handle 22/11/7 稳定、PendingOps=0；goroutine 稳定；无 stream/handle/goroutine 泄漏 | 长稳通过；heap 有 GC 边界波动需看趋势 |
| Phase 4 混合 Reload（200 轮：84 成功 / 120 失败 / 40 取消） | 5 cycles 节点稳定 5→5；Widget created/disposed 85/85；结束及 Close 后 Stream 订阅/Canvas/Shader/Handle 归零；goroutine 3→2 | `MYGO_TSX_PHASE4_METRICS=1 go test . -run TestPhase4MetricsOptIn`；取消计入失败，回滚 40；无持续资源增长 |
| Phase 5 M4 HMR 长稳（100 轮同 Session 更新，opt-in） | 见 [`docs/notes/phase5-m4-validation.md`](./notes/phase5-m4-validation.md)：节点/回调/goroutine 稳定、状态保持、heap 记录 | `MYGO_TSX_PHASE5_M4_METRICS=1 go test . -run TestHMRM4LongRunMetricsOptIn`；真实窗口 opt-in `MYGO_TSX_HMR_WINDOW=1`（可加 `MYGO_TSX_HMR_METRICS=1`） |

### 2.3 真实窗口记录（Windows 实机，opt-in smoke）

| 指标 | 实测 | 说明 |
| --- | --- | --- |
| 进程启动 → automation 可连接 | 约 128 ms | 包含 MyGo 窗口/引擎初始化与环境启动 |
| 启动 → 首帧可查询 | 约 148–176 ms | 首次加载/首帧渲染/首次查询累计 |
| `Instance.Load` | 约 9–12 ms | 真实窗口进程内日志，不含窗口创建/GPU 首帧 |
| Reload（成功） | 约 1.6–3.2 ms（菜单触发观测含 automation idle 等待） | 真实窗口内 `Instance.Reload` 计时；Phase 4 DevMode 暂存回滚 smoke 实测 3.24 ms |
| 空闲进程内存/CPU | 约 91.5–100.5 MiB（私有约 124–130 MiB）；1.5s 空闲 CPU 约 0–10.4% | 含 MyGo/GPU/OS 资源，不等于 Session 边际内存；系统负载会影响空闲 CPU 采样 |
| 未 strip 示例二进制 | 约 30 MiB | 含 MyGo UI + moejs + 内联 core；不含 esbuild 时显著更小 |

### 2.4 已知性能边界

- 大型参考界面（数百节点）边际内存仍约 3.2–3.3 MiB，超过 NFR-P4 的 2 MiB 目标；后续需结构性优化（减少常驻节点、原生控件/列表、适配器 NodeRecord 精简等），不以当前结果宣称所有界面达标。
- 真实窗口帧率（GPU FPS）尚无自动化基准探测；`ShaderBox` 受 `AnimationFrameRate(≤60)` 与 reduced-motion 约束，`Canvas` 仅命令/尺寸变化重绘，但未覆盖 GPU 负载下的长期帧时间统计。
- macOS/Linux 真实窗口 GPU 帧时间/内存未在本地验证，目前无头回归通过。
- 绝大多数据为 Windows 开发机实测；其他硬件/系统负载下数值会波动，评估回归需在同机同口径下对比。

## 3. 测量方法与命令

### 3.1 常规无头测试

```sh
go run ./cmd/verify fast   # 统一本地验证入口（fast）
go run ./cmd/verify full   # 发布前完整验证（full）
go test ./packages/core/test ./packages/mygoui-tsx/test -count=1
go tool tsgo -p tsconfig.json
go tool tsgo -p tsconfig.typed-bindings.json
go run ./cmd/mygotsx build examples/counter/src/ui.tsx --outfile examples/counter/dist/ui.js
go vet ./... && gofmt -l .
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s
```

详细说明见 [development.md](./development.md)；统一入口与漂移检查见 [verification.md](./verification.md)。

### 3.2 指标基准（opt-in）

- 性能/长稳测试默认 skip，仅在设置对应 `MYGO_TSX_*_METRICS=1` 时运行；具体测试名与命令见根 [README.md](../README.md) 与对应示例 README。
- Phase 4 混合 Reload 长稳指标：`MYGO_TSX_PHASE4_METRICS=1 CGO_ENABLED=0 go test . -run 'TestPhase4MetricsOptIn|TestPhase4MixedReloadStability' -count=1 -v`，输出 `PHASE4_MIXED_RELOAD` 行（成功/失败/取消、世代、回滚、Widget created/disposed、goroutine、节点数）；默认全量测试仍运行 30 轮无泄漏断言。
- 参考测试包括：Session 边际内存（N=1/2/4 差值）、内存分项归因（no-ui / no-tester-tree / full）、主题/页面切换延迟分布（多轮 p50/p95）、单页节点/样式/回调/内存成本、Reload 与 Load/Close 长稳（Handle/goroutine/订阅清理）。
- opt-in 选项支持 heap profile（如 `MYGO_TSX_*_PPROF=<文件>` 形式的示例级开关，详见示例 README/notes）；记录结果时应注明 N、GC 次数、测量前后是否同进程及是否有系统负载干扰。

### 3.3 真实窗口 smoke（opt-in）

- 必须设置示例对应的环境变量（例如最小窗口示例 `MYGO_TSX_SMOKE_WINDOW=1`），并在有桌面会话的 Windows 实机执行；测试内使用 MyGo automation UDS 客户端与真实截图/输入。
- 报告应区分 GPU 帧时间、加载耗时、内存（process metrics 为整进程口径，非 Session 边际内存）。

### 3.4 测量约定与误差

- 无头计时基于 `ui.NewTester` CPU 渲染器：通过 `tt.Click` + `tt.Frame()` 或 `tt.Advance()` 推进，延迟包含本测试内墙钟等待，**不含**真实 GPU 合成与 vsync。
- Windows 上 `time.Now` 粒度约 0.5–1 ms，延迟分布可能出现 p50=0 或低位数截断；因此应结合 avg/p95/p99/max 与多轮重复判断，或使用真实窗口 GPU 截图/交互作为定性补充。
- 内存口径通常为 `runtime.MemStats` 的 live heap（GC 后）减去同尺寸 Tester 等基线差值，不含 RSS/GPU/OS 缓存；不同轮次需注明口径，不直接与进程 RSS 比较。
- 真实窗口内存为 process metrics 私有/提交字节，包含 MyGo、GPU 驱动与系统库，不能与 Session 边际内存混用。

## 4. 预算与回归建议

| 维度 | 建议 | 说明 |
| --- | --- | --- |
| 单次更新延迟 | 无头场景目标 p95 < 5 ms（NFR-P3） | 以同机同口径的页面/主题/输入/流操作对照；避免把单次峰值或系统抖动当稳定回归 |
| Session 内存 | 常规界面目标 < 2 MiB（NFR-P4）；大型参考界面按当前预算记录趋势 | 优化后同时跑内存/延迟/功能回归，记录 N=1/4 边际值与归因 |
| 单页/新增组件成本 | 参考预算约 ≤0.8 MiB/页、≤30 nodes（大型展示页） | 减少冗余包装节点与动态 signal；新增组件页做成本测量 |
| 生命周期 | 重复 Reload/Close 后 Handle 计数稳定、goroutine 不增长、stream/Canvas/Shader/Widget disposer 清理；`LiveCanvases`/`LiveShaders` 归零 | 混合成功/失败/取消 Reload，覆盖 Phase 4 目标（`TestPhase4MixedReloadStability`/`TestPhase4MetricsOptIn`） |
| 资源上限 | 保证内存/超时/动态源码/归档/图形参数上限的负例回归 | 新增入口/渲染/导入能力时同步补安全负例 |
| 真实窗口 | 每次涉及窗口/输入/GPU/Reload 的改动在 Windows 实机跑 opt-in smoke；跨平台改动记录未验证边界 | 不要求/不等待 CI 自动执行 |

## 5. 相关记录

- [`phase1-validation.md`](./notes/phase1-validation.md)：MVP 验证、性能初值；
- [`phase2-validation.md`](./notes/phase2-validation.md)：组件/扩展/编译/热重载验证；
- [`phase3-validation.md`](./notes/phase3-validation.md)：动画/图形/归档/诊断与发布验证；
- [`real-window-smoke.md`](./notes/real-window-smoke.md)：Windows 实机真实窗口 smoke 与资源记录；
- [`dogfooding.md`](./notes/dogfooding.md)：宿主集成、多实例与长稳记录；
- [`code-quality-performance-round2.md`](./notes/code-quality-performance-round2.md)：内存分项、延迟优化与预算；
- [`simplification-round3.md`](./notes/simplification-round3.md) / [`merge-typed-bindings.md`](./notes/merge-typed-bindings.md)：简化与绑定合并后的验证证据。
