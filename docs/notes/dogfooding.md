# Launcher Dogfooding、性能与长稳记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 环境 | Windows 10 专业版 22H2（`10.0.19045`，amd64），1920×1080，桌面会话；i5-12400 / 31.7 GB RAM；Go 1.27.3；Node v23.11.1；npm 10.9.2；MyGo `v1.0.0-beta.17`；moejs `v0.1.1`；esbuild `0.28.2` |
| 验证对象 | 新增 `examples/launcher`（Go 宿主 + 一份 TSX 插件产物 × 两个 Instance）+ `.github/workflows/ci.yml` |
| 结论 | **通过**：CI 在 Windows + macOS 实际运行并绿；launcher 的无头测试、真实窗口 automation smoke 与三组指标测试均通过；dogfooding 直接发现并修复 2 个库问题（`<For key>`、自定义控件 `label` 被当成无障碍标签覆盖），另记录 1 个上游 MyGo `Shortcut` 限制与若干 DX 观察；NFR-P3/P4 达标，长稳无 goroutine / handle / stream 订阅泄漏 |
| 关联 | [`examples/launcher`](../../examples/launcher/README.md)、[`real-window-smoke.md`](./real-window-smoke.md)、[`phase2-validation.md`](./phase2-validation.md)、[`README.md`](../../README.md) |

> 说明：本记录的数值来自同一台开发机的实测；CI macOS/Windows 上只运行无头测试，真实窗口 smoke 与指标测试均为 opt-in（默认 skip，不拖慢/挂起 CI）。

## 1. 交付内容

### 1.1 GitHub Actions CI

- `.github/workflows/ci.yml` **仅 `workflow_dispatch` 手动触发**（不随 `push main`/PR 自动运行），matrix `windows-latest` + `macos-latest`，无 secrets，`fail-fast: false`，`permissions: contents: read`；2026-12-28 之后仓库约定为只本地验证、不触发/不等待 CI，历史自动触发 run 记录仅作追溯。
- 步骤：`checkout@v4` → `setup-go@v5`（`go-version-file: go.mod` = Go 1.27.3，缓存 `go.sum`）→ `setup-node@v4`（Node 23，npm 缓存 `package-lock.json`）→ `npm ci` → `npm run build:core` 并 `git diff --exit-code runtime/core_virtual.js runtime/jsx_runtime_virtual.js` 验证生成物同步 → `npm run test:core` → `npm run typecheck:examples` → `npm run build:examples` → `gofmt -l .` 检查 → `go vet ./...` → `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s`。
- 第一次运行 Windows 上 `gofmt` 因 runner checkout 把 `.go` 转成 CRLF 而报未格式化（无代码逻辑问题）；新增 `.gitattributes`（`* text=auto eol=lf`）归一化行尾后重跑，Windows 与 macOS 均通过。
- 已实际验证的运行：
  - run `52235115350`（commit `61ae90e`）：`conclusion=success`，`windows-latest success`，`macos-latest success`（2m24s）。
  - 最新提交的最终结果见第 6 节；CI 的 Go 测试默认跳过 `MYGO_TSX_SMOKE_WINDOW` / `MYGO_TSX_LAUNCHER_WINDOW` / `MYGO_TSX_LAUNCHER_METRICS` 测试，不依赖显示环境。

### 1.2 `examples/launcher`

| 文件 | 作用 |
| --- | --- |
| `src/ui.tsx` + `src/host-launcher.d.ts` | TSX 插件：`Input` 搜索过滤、`List` 点击/原生键盘选择、`Popover` 详情、`Button` 触发 `host:launcher.openPath`、`StatusFeed` 自定义控件、`For key` 最近打开记录、无结果 fallback |
| `main.go` | Go 宿主：同一产物加载 `commands` / `files` 两个隔离 Instance；`RegisterModule` 按 `HostSession.ID()` 注入目录/宿主函数/清理钩子；`RegisterWidget("StatusFeed")` + `Engine.NewStream()` 数据面直通；真实 MyGo 窗口并排渲染，菜单 `Reload Commands/Files`、`Focus Window`、`Quit`，60s watchdog |
| `launcher_test.go` | 默认无头自动化（2.5s 包测试时间）：真实 CLI 构建 + `ui.NewTester` 同树渲染双实例；覆盖初始隔离、stream 独立推送、列表点击、搜索过滤、无结果 fallback、backspace 恢复、原生 List Up/Down、Input Enter 打开详情、Popover 内容与 Escape、`openPath` 返回值 + 状态流、最近打开 keyed `For`、分别 Reload 后状态/订阅/句柄/清理验证、Close |
| `smoke_test.go` | opt-in 真实窗口 smoke：自建二进制 + MyGo `plugins/automation` UDS 客户端；真实窗口标题/双实例初始树、`CapturePage`（1120×680，196 采样色，49,871 bytes PNG）、点击列表、真实输入过滤、List Down/Up、Popover、`RegisterModule`、stream 更新、菜单 Reload Commands、菜单 Quit 退出码 0 |
| `metrics_test.go` | opt-in 测量：完整 Session 内存、数据面/输入更新延迟分布、100 次 Reload + 50 轮双实例 Load/Close 长稳 |

实测真实窗口 smoke：`MYGO_TSX_LAUNCHER_WINDOW=1 go test ./examples/launcher -run TestRealWindowLauncher -count=1 -v -timeout 180s` → `PASS`（2.69s 测试主体，5.75s 含 CLI 构建 + `go build`），各步骤：
初始双实例渲染 746.1 ms；GPU 截图 27.4 ms；点击列表 + 宿主函数 + 流事件 12.0 ms；输入过滤 + 键盘 + Popover 183.2 ms；菜单 Reload Commands 35.1 ms（含 automation idle）；菜单 Quit 干净退出 30.8 ms。

## 2. API 易用性观察、修复与边界

### 2.1 已修复：`<For key={fn}>` 的 key 函数被 JSX 丢失（`10b1e90`）

- 现象（`real-window-smoke.md` §4.3 已知问题）：automatic JSX 把 `<For key={fn}>` 的 `key` 放到 `jsx(type, props, key)` 第三参数，不合并进 props；`For({ key })` 描述符写法正常，但 JSX 写法静默退回 index key，keyed 复用/移动失效。
- 修复：`packages/core/src/index.ts` 的 `jsx` 在 `type === For` 且 `props.key === undefined` 时把第三参数合并到 `props.key`（显式 `props.key` 优先）；重新 `npm run build:core` 同步 `runtime/*_virtual.js`。
- 回归：`packages/core/test/core.test.mjs` 新增加载 JSX 形态的 `jsx(For, {...}, keyFn)` 重排断言（不重建、不 cleanup、无 removeChild）以及显式 `props.key` 优先断言。launcher 的 Recent opens 使用 `<For key={(it) => it.key}>` 在无头 + 真实窗口 smoke 中验证。

### 2.2 已修复：自定义控件的 `label` prop 覆盖渲染文本的无障碍名称（`381b9a1`）

- 现象（launcher 真实窗口 smoke 暴露）：`StatusFeed` 用 `ctx.PropSignal("label")` 接收业务标签，返回动态 `ui.Text`；但 `adapter` 的 `common()` 对所有带 `label` prop 的节点调用 `.Label(rec.label)`，导致无障碍/automation 树里控件文本被静态 label 覆盖（修复前树中只有 `commands/open-docs`，看不到 `[N] tick-x` / `open:xxx` 的更新）；README 里自定义控件示例同样使用 `label` prop，属于真实的 prop 命名冲突。
- 修复：`adapter/mygo/renderer.go` 新增 `widgetCommon()`（`applyCommon(..., withLabel=false)`），只有内置组件继续把 `label` 当无障碍标签；自定义控件保留返回元素自身的 accessible name（需要显式无障碍名称时可自行 `Element.Label(...)`）。
- 回归：`phase2_components_test.go` 的 `TestWidgetReactivePropsEventsDisposeAndStreamIsolation` 断言 `tt.AccessAll()` 中存在 `RoleText` 名称 `probe-widget:v1`；launcher 真实窗口 smoke 树中现在能看到 `commands/open-docs [7] tick-7`、`files/ui-tsx [3] open:ui-tsx` 动态文本。
- 兼容性说明：之前若某自定义控件依赖 `label` prop 让适配器顺便设置无障碍标签，升级后需在返回元素上调用 `.Label(...)`（或另用公开 prop 传标签）；内置组件的 `label` 行为不变。

### 2.3 新增：`Instance.Stats()` 公开句柄/计数快照（`5143aa0`）

- 痛点：宿主/launcher 要对长稳做验收（Reload 前后节点/样式/回调句柄是否稳定、Close 后是否归零），但此前只有 `reconciler.Session` 内部方法（`NodeCount/StyleCount/CallbackCount/PendingOps`）和根包测试可用，外部示例只能靠 UI 文本或窥探不到内部。
- 修复：公开 `mygotsx.Instance.Stats() InstanceStats`，返回 `Nodes` / `Styles` / `Callbacks` / `PendingOps` / `DroppedOps` / `Batches` 快照；Close 后全部为零。launcher 长稳测试用它断言 100 次 Reload 前后 `{Nodes:22 Styles:11 Callbacks:7 PendingOps:0}` 不变、每轮 Load 后 >0、Close 后归零。

### 2.4 未改库、需注意的上游/环境限制

1. **MyGo 全局 `Shortcut` 只触发最后注册的匹配项**：最初两个插件实例都注册 `<Shortcut keyName="down/up">`，launcher 无头测试里 files（后加载）能响应，但 commands 完全不响应；查看 MyGo `ui.shortcutFor` 确认它倒序查找并只返回一个 `*shortcut`。真实并排窗口同时输入 Down 也只会落到一个实例。示例改为聚焦原生 `List` 后用 Up/Down（`OnChange -> selected` 受控回流），不注册跨实例冲突的全局快捷键；若产品需要“每个插件面板各自方向键”，建议库/宿主后续提供活动面板条件注册（`Show` 卸载 `Shortcut` 或 `Shortcut` 作用域），或让 MyGo 对所有匹配快捷键分发。已写入 README 已知边界。
2. **`host:*` 模块 TypeScript 类型**：`typecheck:examples` 显式列文件，bare specifier 需要额外 `.d.ts` + `/// <reference path>`；示例给出可复用模式（`src/host-launcher.d.ts`）。如果后续提供全局 ambient d.ts 约定可减少样板。
3. **`HostFunc` 仍是 JSON 兼容的 `[]any`**：`openPath(key, path)` 需手动类型断言/校验（示例在 Go 侧校验并返回结构化 `{ok,message,seq,plugin}`）；对 JS 结果中的 map/slice 转换工作正常（moejs `FromGo`），数值需同时兼容 `int64`/`float64`。可考虑未来加 typed helper，但当前保持稳定。
4. **多实例并排渲染**：`Instance.Content()` 只能直接给单窗口 Content；launcher 用 `ui.View + ui.Row().Children(func(){ a.Render(); b.Render() })` 并排嵌入两个实例，工作正常，建议文档/示例保持该写法。
5. **自定义控件 props**：`WidgetContext.PropSignal` 返回 `*ui.Signal[any]`，Go 侧仍需 `v.(string)` 断言；响应式 prop 更新、`SubscribeStream`、`OnDispose` 在 Reload/Close 行为均正确（见第 3 节）。
6. **Reload 语义**：默认整棵重建，JS 状态/查询/选中/最近记录重置；宿主模块登记的 `onCleanup` 与控件 `OnDispose` 在 Reload 旧 Session 时执行一次，宿主侧共享状态（打开计数）不重置；旧控件流订阅正确退订，新控件只收到一次后续推送。符合设计。

## 3. 性能与长稳实测

### 3.1 方法与环境

- 完整无头测试均在 `examples/launcher` 包内执行，TSX 由真实 `@mygo-tsx/cli` 构建；指标测试命令：
  `MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v -timeout 180s`
- **内存口径**：单进程 `runtime.MemStats.HeapAlloc`，加载并 `ui.NewTester` 渲染就绪后执行两次 `runtime.GC()` 读取；每次场景新建 `Engine`（含 compiler 缓存、模块 AST/链接缓存、JS runtime/eventloop、桥接、adapter NodeRecord、MyGo 节点树及 Tester 视图）；基线为同尺寸空 `Tester` 的 live heap（1,083,048 bytes / 1057.7 KiB）。用 N=1/2/4（launcher UI）与 N=1/4（40 行 `For` + 40 行 `List` 压力 UI）的差值回归出每实例边际内存与固定开销（Engine + 模块缓存 + Tester 差异）。**不含** GPU/系统字体/窗口进程 RSS（真实窗口整进程空闲内存见 `real-window-smoke.md`）。
- **延迟口径**：无头 `ui.NewTester` 中测量（不含 GPU 帧/真实合成），用自旋 `tt.Frame()` 直到可见文本更新；每项 200 个样本。Windows `time.Now` 计时粒度导致大量极短样本记为 0（p50=0 是粒度截断，不是未执行；均值/ p95/p99 仍有效，与 Phase 1 记录一致）。
- **长稳口径**：100 次 `commands.Instance.Reload(ctx, cachedSrc)`，同时 `files` 实例保持挂载并持有状态；每 20 次记录 GC 后 live heap、goroutine、`Instance.Stats()`、流订阅数、宿主清理/控件 dispose 计数。之后同一 Engine 做 50 轮双实例 Load → `ui.NewTester` 渲染 → Close → Done，记录同样指标并断言每轮 Close 后句柄/订阅归零。

### 3.2 完整 Session 常驻内存（对比 NFR-P4：单空闲 JS Session < 2 MB）

| 场景 | N | Live heap | 相对空 Tester 增量 | 折算 |
| --- | ---: | ---: | ---: | ---: |
| launcher UI（双插件完整界面） | 1 | 2,823,728 B | 1,740,680 B | 1699.9 KiB / 1.66 MiB |
| launcher UI | 2 | 3,422,160 B | 2,339,112 B | 2284.3 KiB / 2.23 MiB |
| launcher UI | 4 | 4,360,560 B | 3,277,512 B | 3200.7 KiB / 3.13 MiB |
| 压力 UI（40 行 `For` + 40 行 `List`） | 1 | 4,051,912 B | 2,968,864 B | 2899.3 KiB / 2.83 MiB |
| 压力 UI | 4 | 8,870,568 B | 7,787,520 B | 7605.0 KiB / 7.43 MiB |

线性回归结论：

| 场景 | 每实例边际内存 | 固定开销（Engine+模块缓存+差异） | NFR-P4 判定 |
| --- | ---: | ---: | --- |
| launcher UI | **512,277 B ≈ 500.3 KiB (0.49 MiB)** | 1,228,403 B ≈ 1.20 MiB | **PASS**（约为目标 1/4） |
| 压力 UI（40 行 For + List40） | **1,606,219 B ≈ 1568.6 KiB (1.53 MiB)** | 1,362,645 B ≈ 1.33 MiB | **PASS，但已达目标 ~78%** |

解读：完整 Session（含 eventloop/桥接/MyGo 节点树）在 launcher 真实界面上每实例约 0.5 MiB，远低于 2 MB；更重的 120+ 节点/虚拟列表界面约 1.53 MiB，仍达标但余量较窄。固定开销主要是单 Engine 的 JS 编译器/链接模块缓存与 Tester 视图基线，多实例共享。若要支持更重界面，建议关注每个 `For` 行/文本节点产生的 NodeRecord + MyGo 节点双重开销（后续可评估原生 `ui.For` 特化或节点描述符压缩）。

### 3.3 更新/桥接延迟分布（对比 NFR-P3：p95 < 5 ms）

场景：无头 headless launcher（双实例并排、完整 UI 树），200 个样本；`tt.Frame()` 自旋轮询直到目标文本可见，包含 UI 线程应用/布局，不含 GPU 合成。

| 路径 | 样本 | avg | p50* | p95 | p99 | max | 结论 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 数据面 `stream.PushString` → `StatusFeed` 控件 UI 文本（不经过 JS） | 200 | 36.08 µs | 0* | **506.8 µs** | 517.3 µs | 522.1 µs | PASS（p95 < 5 ms，约 10× 余量） |
| Input 键入 → onChange → JS `query/results` signals → bridge `batchCommit` → 过滤结果/List UI 更新 | 200 | 98.42 µs | 0* | **596.5 µs** | 1 ms | 1.0004 ms | PASS（p95 < 5 ms，约 8× 余量） |

\* Windows 计时粒度截断；分布主要由 0/≈0.5 ms 两档构成（自旋 Frame 通常首帧或次帧命中）。作为参考，100 次 Reload 的耗时 avg 1.173 ms / p95 2.002 ms（含 `Reload` 加等待新视图首帧）；真实窗口 smoke 中菜单 Reload Commands 含 automation idle 为 35.1 ms。均满足 NFR-P3 的目标量级；真实 GPU 帧耗时仍以 `smoke-window` 真实窗口数据为准。

### 3.4 长稳：100 次 Reload（单插件重建，另一实例保持）

基线（Reload 前）：goroutines=4，live heap=3,443,112 B，`Stats={Nodes:22 Styles:11 Callbacks:7 PendingOps:0 Batches:1}`，stream 订阅 commands/files=1/1。

| 轮次 | GC 后 live heap (B) | goroutines | Stats | 订阅 | hostCleanups (cmd/files) | widgetDisposals |
| ---: | ---: | ---: | --- | --- | --- | ---: |
| 20 | 3,755,616 | 4 | 22/11/7/0 | 1/1 | 20/0 | 20 |
| 40 | 4,018,464 | 4 | 22/11/7/0 | 1/1 | 40/0 | 40 |
| 60 | 4,018,960 | 4 | 22/11/7/0 | 1/1 | 60/0 | 60 |
| 80 | 4,351,824 | 4 | 22/11/7/0 | 1/1 | 80/0 | 80 |
| 100 | 4,352,640 | 4 | 22/11/7/0 | 1/1 | 100/0 | 100 |

- 结论：**无 goroutine / handle / stream 订阅 / 宿主模块或控件清理泄漏**；handle 数始终 22 节点/11 样式/7 回调（PendingOps=0），goroutines 4→4，每轮旧控件 `OnDispose` 与 host `OnCleanup` 恰好各 1 次，files 实例状态保持、100 轮后向 commands 流推送仍只让新控件计数 +1。
- 内存：GC 后 live heap 从 3.44 MB 到 4.35 MB（+909,528 B ≈ +0.87 MiB），呈**阶梯式**（40→60 仅 +0.5 KB、80→100 +0.8 KB；跳变发生在 ≤20/≤40/≤80 附近）而非每轮线性增长，符合 Go/MyGo/moejs 内部缓存或 GC 边界效应。未达到完全零增长，若要求长时间（小时级）严格平坦，建议继续做 500–1000 轮 soak 并对比 HeapProfile/RSS；就 100 轮证据看没有按 Session 累积的泄漏信号（句柄/订阅/清理计数严格线性且归零正确）。

### 3.5 长稳：50 轮双实例 Load/Close（同一 Engine，共 100 个 Instance）

基线：goroutines=2，live heap=2,286,944 B。

| 轮次 | GC 后 live heap (B) | goroutines | hostCleanups (cmd/files) | widgetDisposals |
| ---: | ---: | ---: | --- | ---: |
| 10 | 3,418,776 | 2 | 111/11 | 122 |
| 20 | 3,422,536 | 2 | 121/21 | 142 |
| 30 | 3,426,872 | 2 | 131/31 | 162 |
| 40 | 3,429,992 | 2 | 141/41 | 182 |
| 50 | 3,431,912 | 2 | 151/51 | 202 |

- 每轮都验证：Load 后两实例 `Stats().Nodes/Styles > 0` 且各自 stream `Subscribers()==1`；Close + Done 后 `Stats()` 全零、`Subscribers()==0`、`host.OnCleanup` 递增（含前 100 次 Reload 与初始两实例 Close 的累计，最终 151/51）。
- 结论：**无 goroutine / handle / stream / 清理泄漏**；cycles 10→50 live heap 仅 +13,136 B（约 0.33 KB/轮，基本平坦），goroutines 2→2。cycle 0→10 有约 +1.13 MB 一次性的缓存/分配器增长（并有部分在最终 GC 后回落到 2.83 MB，较基线 +538,744 B），从 10 轮后稳定不再增长；结合 goroutine/订阅/句柄计数，判断为 Go 运行时/库级缓存而非 per-Session 泄漏。

## 4. 剩余问题与建议

1. **多实例全局 `Shortcut` 冲突**（MyGo 上游语义，未改库）：同一窗口多个 Instance 注册相同按键时只有最后注册者触发；launcher 用原生 List 键盘规避。建议后续在 mygo-tsx 侧评估“实例焦点/活动条件注册 Shortcut”或宿主统一快捷键路由，并补多实例快捷键测试。
2. **自定义控件的 `label` 语义变更已说明**：`label` 现在是纯控件数据 prop，不再自动覆盖无障碍名；需要无障碍名的控件请在返回 `Element` 上 `.Label(...)`。
3. **内存仍有阶梯式增长**（100 次 Reload +0.87 MiB，Load/Close 前 10 轮 +1.13 MiB 后平坦）：未做 heap profile 归因；如需严格门槛建议做更长 soak 与 pprof 对比（区分 moejs 缓存、MyGo 无障碍/布局缓存与 Go runtime span）。
4. **延迟测量为无头自旋 `Tester.Frame`**：p50 受 Windows 计时粒度影响为 0，且不含真实 GPU 帧；真实窗口只做了端到端 smoke 与单项操作耗时（初始就绪 746 ms、Reload 菜单 35 ms、截图 27 ms），未测真实 GPU 帧耗时分布（由既有 smoke/后续 P3 跨平台回归覆盖）。
5. **跨平台**：CI 已验证 Windows+macOS 无头构建/测试；真实窗口 smoke 与指标测试只在本机 Windows 10 实测，macOS 真实桌面窗口仍未验证。
6. **Phase 3 未实现**：本工作未涉及动画/Canvas/Svg/ShaderBox/签名归档。

## 5. 回归命令

| 命令 | 结果 |
| --- | --- |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部包 ok（含 `examples/launcher` 默认无头测试；opt-in 测试 skip） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 全部包 ok |
| `npm run build:core` + `git diff --exit-code runtime/core_virtual.js runtime/jsx_runtime_virtual.js` | 同步无差异 |
| `npm run test:core` | `core tests passed`（含 JSX `<For key>` 回归） |
| `npm run typecheck:examples` | 无错误（含 `examples/launcher/src/ui.tsx` + `host-launcher.d.ts`） |
| `npm run build:examples` | 五个示例构建成功（launcher 29,903 bytes / protocol 1） |
| `go vet ./...` / `gofmt -l .` | 无问题 / 无输出 |
| `CGO_ENABLED=0 go test ./examples/launcher -count=1 -v -timeout 120s` | `TestLauncherHeadlessMultiInstanceInteractions` PASS（0.28s） |
| `MYGO_TSX_LAUNCHER_WINDOW=1 go test ./examples/launcher -run TestRealWindowLauncher -count=1 -v -timeout 180s` | PASS（真实窗口 smoke，2.69s） |
| `MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v -timeout 180s` | 3 个指标测试 PASS（3.5s） |

## 6. 提交记录与 CI 最终状态

- `126767b` `ci: add Windows and macOS GitHub Actions workflow`
- `61ae90e` `ci: normalize line endings for gofmt check on Windows`
- `10b1e90` `fix(core): preserve JSX key function on For`
- `381b9a1` `fix(adapter): keep widget content accessible when label is a data prop`
- `5143aa0` `feat(api): add Instance.Stats handle snapshot`
- `b515381` `feat(examples): add launcher plugin host dogfooding example`
- 随后文档提交（README、roadmap、本记录）哈希以 `git log --oneline` 为准；最终 `main` 提交触发 GitHub Actions CI，`gh run list/view` 核对 Windows + macOS 均 success（运行 URL/ID 见最终任务报告）。
