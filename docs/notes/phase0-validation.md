# Phase 0 · 技术验证记录（P0-1 ~ P0-7）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 环境 | Windows 11 amd64；`go1.27.3 windows/amd64`；Node `v23.11.1`；npm `10.9.2`；Go proxy `https://goproxy.cn,direct` |
| 核心依赖 | MyGo `v1.0.0-beta.17`；moejs `v0.1.1`；esbuild `0.28.2`（草案） |
| 代码位置 | `experiments/phase0/{moejs,mygo,threading,spike}` |
| 关联文档 | `docs/notes/dependencies.md`、`docs/notes/mygo-api-check.md`、`docs/02-architecture.md` |

> 说明：Phase 0 只做最小实验与文档，不实现 `runtime/`、`reconciler/`、`adapter/`、`compiler/` 或 TSX 工具链。实验代码均为可重复运行的 `go test` 或最小 `spike` 程序。

## 总览结论

| 工作项 | 结论 | 摘要 |
| --- | --- | --- |
| P0-1 依赖与版本核对 | **验证通过**（锁定版本，注意修正点） | MyGo `v1.0.0-beta.17`（要求 Go 1.27.3）、moejs `v0.1.1`（要求 Go 1.25，依赖 moego `0.1.0-alpha.3`）、esbuild `0.28.2`、TypeScript 草案 `7.1.2` 已写入 `go.mod` / `package.json` / `docs/notes/dependencies.md`。 |
| P0-2 MyGo 源码 / `ui/doc.go` 核对 | **验证通过，需修正架构多处条目** | 详见 `docs/notes/mygo-api-check.md`。关键被证伪/需改名假设：`Instance.View() ui.View`、`s.Palette` 字段名、Resolver 注入 Go 函数、执行前读取 JS meta 导出、Launcher API、部分组件名。 |
| P0-3 MyGo 嵌入 + 独立 goroutine JS 修改文本 Signal | **验证通过（修正嵌入 API 方案）** | 外部组件暴露 builder `Render()`，在 MyGo 当前 view/`Children` 上下文内构建元素；捕获 `ui.Current()`，`Context.Post` 从 JS goroutine 投递，`ui.NewTester` 的 `Frame()` 在“UI 线程”应用。**没有** `ui.View` 接口；整窗内容用 `ui.View(func(){ ins.Render() }) *ui.Content`。 |
| P0-4 moejs Compile/Link/Load、虚拟模块、eventloop、MemoryLimit、Interrupt | **验证通过（多项细节需改写）** | `Compile → Link(Resolver) → Runtime.Load` 稳定；Resolver 只返回 JS `*Module`，Go 函数经 `Runtime.SetGlobal` 注入并被虚拟模块包装；`eventloop.Start/Stop/Terminate/Interrupt/RunOnLoop` 实测通过；`MemoryLimit` 触发且 JS 不能 catch；超时中断后需 `ClearInterrupt`。**协议 meta 不能在执行前从导出值读取**（需改构建契约）。 |
| P0-5 JS goroutine → UI 调度队列 → UI 线程批次；Close 无死锁 | **验证通过（关闭语义修正）** | `TestJSQueueToUIThreadBatch`、`TestUIToJSAndBack`、`TestCloseWhileJSSpinningNoDeadlock` 通过；`-race`（CGO_ENABLED=1）通过。真实 MyGo 主线程需要 `Context.Post` / `Window.Update`；Tester 用 `Frame()` drain；`Close` 的 UI 清理是异步的，应失效 Handle 后投递清理，UI 线程回调里不能阻塞等待。 |
| P0-6 `ui.NewTester` 驱动点击、输入、Show/For 切换 | **验证通过（有边界）** | `TestTesterCoversClickInputShowFor`、`TestEmbeddedComponentInContainer`、`TestStyleAPIAndDynamicWidth`、`TestCanvasAnimationAndTransitionAPIs`、`TestMainThreadAccessContract` 通过。无头可覆盖核心交互/更新/清理；不能替代真实窗口/GPU/OS IME/主线程事件循环验证。 |
| P0-7 文档修正 | **完成** | 已新增 `docs/notes/{dependencies,mygo-api-check,phase0-validation}.md`，修正 `docs/02-architecture.md` 的 API / 线程 / 协议 / 组件条目；见下文“文档修正清单”。 |

## 运行命令与结果

所有命令在仓库根目录 `D:\mygo-tsx` 执行。

### 全量测试（CGO_ENABLED=0）

```sh
CGO_ENABLED=0 go test ./experiments/phase0/... -count=1 -timeout 120s
```

结果（通过；`spike` 只有 `main` 包，无测试文件）：

```text
ok   mygotsx/experiments/phase0/moejs      ...
ok   mygotsx/experiments/phase0/mygo       ...
?    mygotsx/experiments/phase0/spike      [no test files]
ok   mygotsx/experiments/phase0/threading  ...
```

（第二次使用缓存后约 0.1s / 0.07s / 0.03s；冷构建耗时主要在 MyGo UI 包编译与测试链接，约 7–14s。）

### 逐包详细测试名（均通过）

- `experiments/phase0/moejs`：`TestCompileLinkLoadVirtualModules`、`TestMetaNeedsEvaluation`、`TestInvalidResolverError`、`TestEventLoopStartStopOnDedicatedGoroutine`、`TestEventLoopInterruptTimeout`、`TestRunContextTimeout`、`TestMemoryLimitTriggered`、`TestEventLoopMemoryLimit`、`TestIndependentRuntimes`、`TestConcurrentLoadSameModule`。
- `experiments/phase0/mygo`：`TestEmbeddedComponentInContainer`、`TestBuildingElementOutsideViewPanics`、`TestTesterCoversClickInputShowFor`、`TestStyleAPIAndDynamicWidth`、`TestCanvasAnimationAndTransitionAPIs`、`TestMainThreadAccessContract`。
- `experiments/phase0/threading`：`TestJSQueueToUIThreadBatch`、`TestUIToJSAndBack`、`TestCloseWhileJSSpinningNoDeadlock`。

### 竞态检查（测试用途，CGO_ENABLED=1）

```sh
CGO_ENABLED=1 go test -race ./experiments/phase0/mygo ./experiments/phase0/moejs ./experiments/phase0/threading -count=1 -timeout 180s
```

结果：三个包均 `ok`（无数据竞争报告）。注意：这是测试工具链需要 CGO；**交付构建仍使用 `CGO_ENABLED=0`**。

### CGO_ENABLED=0 构建验证

```sh
CGO_ENABLED=0 go build -o "$TEMP/mygo-tsx-phase0-spike.exe" ./experiments/phase0/spike
CGO_ENABLED=0 go build github.com/egoist/mygo
CGO_ENABLED=0 go build github.com/egoist/mygo/plugins/terminal
```

结果：

- 三个构建命令均成功；`spike` 运行输出 `phase0 spike ok`。
- `spike` 同时验证了 `ui.View(func()) *ui.Content` 可赋给 `mygo.Content`、`ui.NewTester` 点击更新文本、moejs `Compile → Hook → NewRuntime → SetGlobal/Load → Call`。
- `mygo-tsx-phase0-spike.exe`（未 strip，含 `github.com/egoist/mygo` 根包与 `ui`）大小 `24,763,904` bytes；不含根包时早期测量为 `22,961,664` bytes。仅作初值，非最终产品体积。
- `github.com/egoist/mygo/plugins/terminal` 在 `CGO_ENABLED=0` 下可编译（运行期加载 libghostty-vt 的资源行为未在 Phase 0 验证）。

### 基准与初值

命令：

```sh
CGO_ENABLED=0 go test ./experiments/phase0/moejs -run TestInitialMetrics -v -count=1
CGO_ENABLED=0 go test ./experiments/phase0/moejs -bench . -benchmem -benchtime=300ms -run '^$'
CGO_ENABLED=0 go test ./experiments/phase0/mygo -bench . -benchmem -benchtime=300ms -run '^$'
CGO_ENABLED=0 go test ./experiments/phase0/threading -bench . -benchmem -benchtime=300ms -run '^$'
```

一次运行结果（i5-12400 / Windows amd64；数字随机器和缓存波动，仅作 Phase 1 校准起点）：

| 指标 | 初值 |
| --- | --- |
| `BenchmarkCompile`（单次 Compile 简单模块） | `10,966 ns/op`，`9,120 B/op`，`160 allocs/op` |
| `BenchmarkLink`（Compile+Link 一个含虚拟 import 的模块图） | `11,542 ns/op`，`12,560 B/op`，`191 allocs/op` |
| `BenchmarkRuntimeCreateLoad`（NewRuntime + Load 已 link 简单模块） | `4,056 ns/op`，`4,296 B/op`，`27 allocs/op` |
| `BenchmarkCallSimple`（`Runtime.Call add(20,22)`） | `33.43 ns/op`，`0 B/op`，`0 allocs/op` |
| `TestInitialMetrics`：Compile+Link 新建模块图 | 约 `15.5 µs/round` |
| `TestInitialMetrics`：64 个闲置 Runtime（简单模块）GC 后 HeapAlloc 增量 | 约 `7,548–7,628` bytes / Runtime（Go heap delta，非 RSS；不是完整 eventloop/MyGo Session） |
| `TestInitialMetrics`：`Call add(1,2)` 200k 次平均 | `5.6758 ms` 总计，约 `28 ns/call` |
| `BenchmarkTesterSignalFrame`（信号 Set + 一帧无头 Tester Frame） | `4,469 ns/op`，`0 B/op`，`0 allocs/op` |
| `BenchmarkTesterClick`（无头点击 + 帧） | `30,215 ns/op`，`968 B/op`，`4 allocs/op` |
| `BenchmarkJSBridgeRoundTrip`（Go→JS 一次批量 3 ops commit + Tester Frame，含 Go→JS 等待与整帧绘制） | `12,588 ns/op`，`975 B/op`，`19 allocs/op` |
| MemoryLimit 触发统计（limit=524,288） | `allocated=699,536`，`requestAllocated=173,536`，`live=449,580`，`MemoryLimitHits=1` |

说明：

- moejs 的 `Stats` 只有在设置 `MemoryLimit` 时才累计内存计数字段；无 limit 时 `AllocatedBytes=0`（实测 `TestInitialMetrics`）。
- NFR-P4 目标（单个空闲 JS Session < 2 MB）在仅创建 Runtime、未加载 eventloop/完整桥接和 MyGo 视图时远低于 2 MB；**完整 Session（含 eventloop、模块行为、MyGo 信号/节点）尚未测量**，不能据此宣布达标。
- NFR-P3 目标（p95 < 5 ms）尚未做 p95 统计；上述 `BenchmarkJSBridgeRoundTrip` 12.6 µs/op 是简单视图的整条往返（含 Go→JS 同步等待与无头帧），可作为乐观初值，Phase 1 需要专门测 batchCommit 延迟分布。

## P0-1 ~ P0-7 逐项结论与证据

### P0-1 依赖与版本核对 — 验证通过

- 命令与结果见 `docs/notes/dependencies.md`。
- `go.mod` 模块 `mygotsx`，`go 1.27.3`；直接依赖 `github.com/egoist/mygo v1.0.0-beta.17`、`github.com/MoeForge/moejs v0.1.1`。
- moejs 真实仓库是 `MoeForge/moejs`，不是 `egoist/moejs`；moejs `v0.1.1` 要求 Go 1.25，与 MyGo 的 Go 1.27.3 兼容，但项目 go 版本由 MyGo 主导。
- esbuild 最新 npm/Go module 版本均为 `0.28.2`；`package.json` 仅草案（workspaces + esbuild/typescript 版本），未安装 `node_modules`、未引入 esbuild 到核心 `go.mod`（保持可选 `compiler/` 边界）。
- 修正点：架构文档 `17.1` 中“当前锁定…”的表述以 `docs/notes/dependencies.md` 为准；`moejs` 版本说明从“v0.1.x”精确到 `v0.1.1`。

### P0-2 MyGo API 核对 — 验证通过，架构需修正

Evidence：`docs/notes/mygo-api-check.md`；源码位置 `$GOMODCACHE/github.com/egoist/mygo@v1.0.0-beta.17/`；实验测试见 P0-3/P0-6。

核心发现：

1. **嵌入**：`ui.View` 是 `func View(view func()) *Content`，不是接口；`mygo.Content` 是内部接口（`AttachContent(*surface.Conn)`，外部包无法实现）。整窗用 `ui.View(func(){ ins.Render() })`；容器用 `Children(func(){ ins.Render() })` / builder `func() ui.Element`。元素必须在 view 上下文创建（外部构造 panic）。UI 调度入口 `ui.Current().Post(fn)`、`mygo.Window.Update(fn)`；没有同步主线程调用 API。
2. **`ui.Signal`**：`type Signal[T any] = reactive.Signal[T]`，`NewSignal[T comparable]` / `NewSignalFunc`；`Get/Peek/Set/Update/Notify/Any/Format/OwnedWrite`；可用作 `StringValue`/`BoolValue`/`NumberValue`/`LengthValue` 等属性绑定；没有通用任意 `Element.SetProp`，需在构造时按控件绑定；写入必须在 UI 线程 / `Context.Post`。
3. **样式**：包为 `github.com/egoist/mygo/style`（`s`）；`s.Of(...Attr) Attr`；`s.Hover/Pressed/Focused/Disabled/...` 签名均为 `func(...Attr) Attr` 且内部必须是常量；`s.Palette` 字段为 `Background/Surface/SurfaceHover/SurfacePressed/Border/Text/TextMuted/Accent/...`，没有 `bg/fg/muted`；`s.Dynamic`/`s.When` 做动态样式。
4. **Tester**：`ui.NewTester(view func(), width, height float32) *Tester`；无头 UI 测试能力真实可用（点击、Type/Focus、Show/For、Image、Frame/Advance）；不能覆盖真实 OS/GPU/主线程调度。
5. **其他**：`ui.NewCanvas(w,h int) *Canvas`、`ui.Spring`/`ui.AnimateTo`、`ui.Animate(&ui.Transition{...})`、`Transition.Match any` 字段、`ui.Errored`、`ui.Themed`、`ui/shader`、`ui.SVG`/`ParseSVG`、`ui.Path`/`ParsePath`、`plugins/terminal`（`terminal.New`、`terminal.View`）均存在；**没有** `ui.Launcher` API、`ui.Progress`、`ui.Input`、`ui.Svg`、`ui.ShaderBox`。

结论：**验证通过**，但 `docs/02-architecture.md` 多条目已按实际 API 改写（见 P0-7）。

### P0-3 最小实验：Go 宿主嵌入 MyGo 视图 + 独立 goroutine moejs 修改文本 Signal — 验证通过（修正嵌入方案）

Evidence：

- `experiments/phase0/mygo/view_test.go:TestEmbeddedComponentInContainer`：宿主 `ui.Column().Children(func(){ embedded.Render() })` 嵌入外部组件；`text.Set` 后 `tt.Frame()` 文本更新；点击更新 `clicks` 信号；`ui.Current()` 可用。
- `experiments/phase0/threading/threading_test.go:TestJSQueueToUIThreadBatch`：JS 在独立 goroutine 的 eventloop 中运行，通过 `__mygo_bridge` 包装的 `NativeFunc` 调用把 `setText`/`increment`/`commit` 入队；`commit` 只调用 `Dispatcher.Post`（由 `ui.Context.Post` 实现），**不直接改 Signal**；测试 goroutine 调 `tt.Frame()` 后才应用批次（`text` 从 `initial`→`second`，`count=1`，`batches=1`、`applied=3`）。
- `experiments/phase0/spike/main.go`：`ui.View` 赋值给 `mygo.Content` 编译通过；moejs 模块计算文本并驱动 Tester 视图；`CGO_ENABLED=0` 构建并运行输出 `phase0 spike ok`。

**结论：验证通过**，但架构原假设“Embed 返回 `ui.View` 接口并挂到任意容器”不成立：

- 修正方案：`Instance` 对外提供整窗 `Content() *ui.Content`（内部 `ui.View(func(){ ins.Render() })`）与容器构建 `Render() ui.Element`（在 MyGo `ui.Current()` 上下文调用，返回根元素）；宿主可用 `WindowOptions.Content = ins.Content()` 或 `ui.Column().Children(func(){ ins.Render() })`。
- 真实接入点 UI 线程：捕获 view 构建时的 `ui.Current()`，用 `Context.Post`（或 `Window.Update`）投递批次；Tester 中由 `Frame()` drain。真实窗口主循环下需在 Phase 1 做真窗口冒烟确认（Phase 0 无显示器测试已覆盖同一 `Context.Post` 路径的队列语义）。
- 风险：`Render()` 每次调用会创建/挂载节点，Reload 需在 UI 线程重建；`Instance.Close` 需要在 UI 线程清理节点（见 P0-5）。

### P0-4 验证 moejs（Compile→Link→Load、Resolver 虚拟模块、eventloop、MemoryLimit、Interrupt） — 验证通过（细节修正）

Evidence（`experiments/phase0/moejs/moejs_test.go`）：

- `TestCompileLinkLoadVirtualModules`：
  - `moejs.Compile` 编译入口与两个虚拟模块 `__mygo_bridge`、`@mygo-tsx/core`；`moejs.Link(entry, Resolver)` 解析虚拟 specifier；同一 linked `*Module` 可被两个独立 `Runtime.Load`，每个 Runtime 状态隔离；同一 Runtime 重复 `Load` 返回错误。
  - 入口模块导出 `__mygo_tsx_meta__`，Load 后可用 `rt.Export`/`ToGo` 读取。
  - 顺序验证 host 调用：`setText → commit → increment → commit`（JS 侧 `setText` 自身调用 commit）。
- `TestInvalidResolverError`：解析失败返回 `*moejs.ResolveError`，且 `errors.Is` 可追到 resolver 原始 error。
- `TestMetaNeedsEvaluation`：**关键发现**：`Module.Exports()` 在 `Runtime.Load` 前只提供名字列表，读取导出值必须在顶层代码执行之后。
- `TestEventLoopStartStopOnDedicatedGoroutine`：`eventloop.New` → `Start()`；Start 运行期间通过 `Loop.RunOnLoop(func(rt *moejs.Runtime){ rt.Call(...) })` 使用 Runtime；`Stop()` 正常返回；`Start` 重启；`Terminate` 后 `Start` 返回 `eventloop.ErrTerminated`。
- `TestEventLoopInterruptTimeout`：JS 无限 `for(;;){}` 中调用 `Loop.Interrupt(timeoutCause)`，`rt.Call` 返回 `*moejs.InterruptedError` 且 `errors.Is(err, timeoutCause)`；`Stop` 返回同一 cause；未 `ClearInterrupt` 时 Runtime 不能直接复用；`ClearInterrupt` 后 `Call("ping")` 恢复。
- `TestRunContextTimeout`：直接 Runtime 场景 `RunContext(ctx, fn)` 在 20ms 超时返回 `*InterruptedError` 且 `errors.Is(err, context.DeadlineExceeded)`。
- `TestMemoryLimitTriggered`：`Options{MemoryLimit: 512<<10}` 下 `for(;;) keep.push(...)` 触发；错误 unwrap `moejs.ErrMemoryLimit`，`errors.As(*MemoryLimitError)` 且 `Limit` 精确；JS `try/catch` 无法捕获（`wasCaught()=="false"`）；`Stats.MemoryLimitHits==1`；`ClearInterrupt` 后仍可调用模块。
- `TestEventLoopMemoryLimit`：eventloop.Run 中内存超限返回 `errors.Is(err, moejs.ErrMemoryLimit)`。
- `TestIndependentRuntimes` / `TestConcurrentLoadSameModule`：同一 Module 多 Runtime 隔离并发 Load/Call 正常，无 goroutine 增长。

关键行为与修正：

1. **Resolver 只管 JS 模块**：签名 `func(referrer moejs.Referrer, specifier string) (*moejs.Module, error)`；Go 宿主函数不能直接放进 Resolver 返回的模块；实际注入方式是 `rt.SetGlobal("__mygo_host", map[string]any{"fn": moejs.NativeFunc(...)})`，再由虚拟 `__mygo_bridge` JS 模块包装 `globalThis.__mygo_host`。需在架构 §6.5/§7.2 写明，并注意全局对象对同 Runtime 内所有代码可见（权限隔离由宿主函数参数校验/模块封装负责）。
2. **协议元信息执行前校验**：`__mygo_tsx_meta__` 导出对象在 `Load` 前不可读；要在执行不可信代码前校验，CLI 必须额外产出可静态扫描的元信息（源码头 magic comment 或 sidecar/`ModuleSource.Meta`），在 `Compile/Link/Load` 之前校验；`Module.Exports()` 只能用于检查导出名存在。已写回架构 §7.1。
3. **eventloop API 修正**：`New`、`Run`、`Start`、`Stop`、`StopNoWait`、`Terminate`、`Interrupt(v any)`、`RunOnLoop`、`Hold`、`NewPromise`；`Stop/Terminate` 不能从 loop 自身调用；`Stop` 等待当前回调结束，`Terminate` 中断并丢弃排队任务；`Interrupt` 需配 `ClearInterrupt`；`Runtime` 在 Start 运行中只能通过 `RunOnLoop`（或 `eventloop.Post` 任务）访问；`Runtime.RunContext` 用于直接 Runtime 调用，睡眠中的 loop 要用 `Loop.Interrupt` 唤醒。已写回架构 §6.2/§8.2。
4. **MemoryLimit 语义**：`moejs.Options.MemoryLimit`（0 为无限制）；错误是 `*InterruptedError{Value:*MemoryLimitError}`；内存预算默认跨 run 保留量 + 分配量，eventloop 每任务前 rebase 而不是重置；`ResetMemoryPerTask` 恢复旧语义；超限后需 `ClearInterrupt`/`ReleaseCallData`，状态不可信时丢弃 Runtime（架构建议错误态后 Recreate）。
5. `CompileTS`（剥离 TypeScript 类型）存在，但 TSX/JSX 仍需 esbuild；`Importer`（`import()`/`import.meta`）与动态模块需要时单独配置 `moejs.Options.Importer`，Phase 0 只测了静态 `Link`。

**结论：验证通过**（Compile→Link→Load、虚拟模块、eventloop、MemoryLimit、Interrupt 均实测）；**修正方案**已写入架构与 API 核对；无放弃项。

### P0-5 线程模型与关闭时序 — 验证通过（调度抽象验证；真实主循环待 Phase 1 窗口冒烟）

Evidence：

- `experiments/phase0/threading/threading_test.go`：
  - 抽象 `Dispatcher{ Post(func()) }`，实现为 `contextDispatcher{c *ui.Context}` 调用 `c.Post`；通过 `ui.NewTester` 捕获 view 构建时的 `ui.Current()`。
  - `TestJSQueueToUIThreadBatch`：JS goroutine 的 `commit` 只入队 `c.Post`，不触碰 Signal；断言 `tt.Frame()` 前 `text.Peek()=="initial"`，`Frame()` 后 `second`/`count=1`；无同步等待 UI 完成。
  - `TestUIToJSAndBack`：UI 侧 `SendEvent` 只调用 `loop.RunOnLoop` 投递事件；JS 在事件回调里 `increment`+`commit`，再投递 UI 队列；`Frame()` 后计数更新。验证往返不阻塞 UI。
  - `TestCloseWhileJSSpinningNoDeadlock`：JS 在 eventloop goroutine 中执行无限循环并 `enterSpin` 通知；外部 goroutine 调用 `Close()`（`closed.CompareAndSwap` → `loop.Terminate()` 带 2s 超时 → 投递 UI cleanup）；`Close` 在超时内返回；`tt.Frame()` 执行 UI cleanup，`pending` 清空；无死锁。
  - `-race` 通过（CGO_ENABLED=1）。
- 真实窗口接入点：捕获 `ui.Current()` 调 `Context.Post`；或 `Window.Update`。Phase 0 不依赖显示器，未在真实窗口测试；MyGo `Tester.Frame` 的 `testHost.post` 与真实 `host.post` 都走同一异步投递接口。

关键修正：

1. `Close()` 不能承诺“调用方在 UI 线程时同步清理”：`Context.Post` / `Window.Update` 都是异步投递，且 MyGo 没有公开同步主线程调度或 `isMainThread`。正确语义：先原子/互斥标记 closed 并立即失效 Session Handle（新 op/事件丢弃）；停止并等待 JS loop（`Terminate` 或带超时策略）；把 UI cleanup（移节点、执行 disposer）`Post` 到 UI 线程；`Close()` 可立即返回（若需要等待 UI 清理，应提供额外 `Done()`/`Wait`，且**禁止在 UI 线程回调中阻塞等待 `Post`**，否则可能死锁）。Phase 0 测试中验证了 `Frame()` 后清理完成。
2. JS 回调中禁止调用 `Close`：`Stop`/`Terminate` 会等待 loop 自身结束导致死锁。
3. 事件与批次投递方向正确：UI→JS 用 `Loop.RunOnLoop`（只入队）；JS→UI 用 `Context.Post`/`Window.Update`（只入队，不等待）。所有 MyGo 信号写入只在 UI 线程批次中发生。

**结论：验证通过**（线程模型可行），**修正方案**（`Close` 异步清理、禁止 JS 回调 Close、明确排队协议）已写回 `docs/02-architecture.md` §8；遗留真窗口主循环冒烟测试添加到 Phase 1 验收。

### P0-6 `ui.NewTester` 驱动嵌入实例的点击、输入、Show/For — 验证通过（边界已记录）

Evidence：

- `TestTesterCoversClickInputShowFor`：点击 `Increment` 更新计数文本；`Focus("Your name")` + `Type("Ada")` 更新 `TextInput` 信号并在 `Texts()` 显示 `Ada`；点击切换 `Show`（`hidden-panel` ↔ `shown-panel`）；`For` 增删 `alpha`/`beta`，`OnCleanup` 触发（`rowCleanups==1`）。
- `TestEmbeddedComponentInContainer`：嵌入组件 builder 在 Tester 中工作，`Signal.Set` + `Frame` 更新；`Click` 更新嵌入信号。
- `TestStyleAPIAndDynamicWidth`：共享 `s.Of` bundle、`s.Palette` 字段、`Hover/Pressed/Focused/Disabled` 状态 + `signal` 驱动 `s.Width(func...)` 动态宽度；点击/Hover/Disabled 无 panic；`Find` 返回宽度从 60 到 120。
- `TestCanvasAnimationAndTransitionAPIs`：`ui.NewCanvas` 绘制并 `tt.Image()` 读像素；`ui.Spring` 收敛到 100（`Settled`）；`ui.AnimateTo` 收敛到 50；`ui.Transition{Match:...}` + `ui.Animate(...)` 可用。
- `TestMainThreadAccessContract`：`ui.Current()` 捕获后跨 goroutine `ctx.Post`；`Frame` 前未变、`Frame` 后文本更新。

边界：Tester 不验证真实窗口/GPU/DPI/系统 IME/真实主循环线程；没有按 Handle/任意节点属性的直接查询，需用 Label/文本/Find 尺寸/Image 像素或 Go 信号断言；`Context.Post` 在 Tester 中只入队，必须 `Frame()` 驱动。**结论：验证通过**；真实窗口/GPU 冒烟保留为 Phase 1/CI 补充证据。

### P0-7 文档修正 — 完成

- 新增 `docs/notes/dependencies.md`（P0-1 锁定版本与命令）。
- 新增 `docs/notes/mygo-api-check.md`（P0-2 逐项真实签名/位置 + 16 条不一致）。
- 新增本文 `docs/notes/phase0-validation.md`（P0-1~P0-7 结论、证据、基准、风险）。
- 修正 `docs/02-architecture.md`（见下节）与 `package.json` / `go.mod` 草案。
- 保持 `docs/01-requirements.md` 的产品级需求名称不变；其组件名（`Progress`、`Input`、`Svg` 等）是产品抽象，实际 MyGo 映射已在架构 §12 与 `mygo-api-check.md` 中给出。

#### `docs/02-architecture.md` 文档修正清单

1. §2.2 / §3 / §8.3 / §13.1：移除 `Instance.View() ui.View` 写法；改为整窗 `Content() *ui.Content` + 容器内 `Render() ui.Element`；注明必须在 MyGo view 上下文调用，`ui.Current()` 捕获后 `Context.Post`/`Window.Update` 投递。
2. §5 D1 / §6.4 / §12：删除“Launcher 能力/API”，改为 MyGo 原生 UI + 面板等基础能力，Launcher 为示例模式。
3. §6.2 / §7.2：`Resolver` 只解析 JS 虚拟模块；Go `NativeFunc` 经 `Runtime.SetGlobal` 注入并由 bridge 虚拟模块包装；补 `CompileTS`/`Importer` 说明、真实 eventloop API（`Start/Stop/Terminate/Interrupt/RunOnLoop/ClearInterrupt`）、`MemoryLimit` 语义与真实错误类型。
4. §7.1：写明 `Module.Exports()` 只有名字，执行前校验必须依赖静态 header/sidecar 元信息，导出 `__mygo_tsx_meta__` 仅供诊断。
5. §6.3 / §8.2 / §9.2：修正 `batchCommit` flush 说明；`Close()` 采用 Handle 立即失效 + JS loop 终止 + UI cleanup 异步投递；禁止 JS 回调中调用 Close，避免阻塞 UI 线程等待 Post。
6. §6.4 / §10.1：修正 `s.Of`/`s.Palette`/状态属性名称与签名、路径 `github.com/egoist/mygo/style`；补充 `s.Dynamic`/`s.When`、`ui.Themed`/`ThemeKey`；属性写入改为“构造期绑定 MyGo Signal + 支持的方法”，不假设通用反射 SetProp。
7. §6.4 / §11.3：`ErrorBoundary` 改为 `ui.Errored` 或 adapter 自定义降级卡片；`TextInput/TextArea.OnChange` 取代 `Input/onInput` 表述。
8. §6.5 / §13.3：`WidgetFactory` 改为 view 构建期 builder（返回 `ui.Element` 或在当前上下文构建）；terminal 示例改为 `terminal.View(term)` + `ui.OnCleanup`。
9. §10.2 / §10.3：动画名称/签名更正（`ui.Spring`/`ui.AnimateTo`/`ui.Animate(&ui.Transition{})`，`Transition.Match any` 字段）；图形能力`ui.NewCanvas`/`ui.Path`/`ui.ParseSVG`/`ui/shader`；删除不存在的 `ui.ShaderBox`/`ui.Svg` 控件。
10. §12：按真实名称重写组件映射（`ProgressBar`、`TextInput/TextArea`、`MenuButton/PopoverMenuButton/ContextMenu/MenuBase`、`Context.Toast/ToastViewport`、`Shortcut/OnShortcut`、`GridView`、`Select` 字符串选项、`ImageSource` 类型等），并保留产品组件名到真实原语的对照。
11. §17.1 / §17.2：更新参考版本（MyGo `v1.0.0-beta.17`、moejs `v0.1.1`、esbuild `0.28.2`）与假设状态表，链接 Phase 0 记录。

## 未解决问题与遗留风险

1. **协议 meta 执行前校验方案尚未实现**：需要在 Phase 1 确定 CLI 产物静态元信息格式（magic comment 或 sidecar）并让 `protocol` 解析器在 `Compile/Link/Load` 前校验；当前仅验证了 moejs 导出值不能提前读取。
2. **`Close()` 与 UI 清理的异步语义**：RT-03 的“Close 后 Handle 归零”需在 Phase 1 明确：Session 逻辑 Handle 表在 JS 侧关闭时立即归零，UI 节点清理异步但通过 `Done()`/UI 队列追踪；避免在 UI 线程回调内同步等待导致死锁。
3. **真实窗口主循环验证缺失**：Phase 0 用 `ui.Context.Post` + Tester 队列验证了协议，但未运行真实 `mygo.App.Run()` 主循环（无显示器约束）；需在 Phase 1 增加真窗口冒烟（Windows/macOS）。
4. **完整 Session 内存与延迟未达标验证**：当前初值只覆盖简单 Runtime（~7.5–7.6 KB Go heap delta）和简单 Tester 视图；含 eventloop、桥接、MyGo 节点的完整 Session 内存与 p95 桥接延迟需在 Phase 1 测量并回填 SRS 6.1。
5. **moejs 错误/超时策略**：`eventloop.Options.OnError` 默认停循环、`Stop` 返回错误；内存超限后 Runtime 状态可能半更新，架构已建议错误态丢弃/重建，但“溢出后是否复用 Runtime”未做完整循环复用测试。
6. **动态 `import()` / `import.meta`**：仅验证静态 `Link(Resolver)`；如 Phase 1 允许动态 import 需配置 `moejs.Importer` 并限制加载数量（Importer 生命周期会保留已加载模块图）。
7. **MyGo API 变动风险**：本次实测已发现多处 beta API 与初稿假设不一致；adapter 必须薄封装并建立契约测试；升级 MyGo 需单独提交。
8. **moejs 版本漂移**：上游已有 `v0.2.0-alpha.*`，`v0.1.1` 为锁定基线；runtime 必须封装 moejs 类型。
9. **esbuild/TS 工具链未实测**：只核对并锁定版本 `0.28.2` / `7.1.2`，未实际打包 TSX；Phase 1 需验证 esbuild JSX automatic + TS 7.x 兼容性和二进制体积（C-04 的 5–8 MB 估算未在本阶段测量）。
10. **Terminal/Ghostty 运行时资源**：仅验证了包在 `CGO_ENABLED=0` 下可编译；Phase 2 使用 `plugins/terminal` 时需验证 `libghostty-vt` 运行期加载与 Windows/macOS 资源分发。
11. **Tester 覆盖边界**：无头测试无法覆盖真实 OS 窗口、GPU 着色器、系统 IME 和真实鼠标焦点；不能把 Phase 0 实验当作产品完整验收证据。
