# Phase 1 · 最小闭环（MVP）验证记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 环境 | Windows 11 amd64；Go 1.27.3；Node v23.11.1；npm 10.9.2；MyGo `v1.0.0-beta.17`；moejs `v0.1.1`；esbuild `0.28.2` |
| 测试边界 | 无显示器；MyGo 交互均用 `ui.NewTester`；真实窗口/GPU/OS IME 冒烟未在本机执行 |
| 关联文档 | `docs/notes/p1-5a-renderer-spike.md`、`docs/02-architecture.md`、`README.md` |

## 1. 完成项（P1-1 ~ P1-11）

| 工作项 | 状态 | 交付位置 / 说明 |
| --- | --- | --- |
| P1-1 Monorepo 骨架 | 完成 | `protocol/`、`runtime/`、`reconciler/`、`adapter/mygo/`、`registry/`、根包 `mygotsx`、`packages/{core,cli}`、`examples/counter` |
| P1-2 protocol | 完成 | `ProtocolVersion=1`、`Op`（含 `registerStyles` 指令）、`Meta`、magic comment 静态校验、结构化错误类型；单测见 `protocol/protocol_test.go` |
| P1-3 runtime | 完成 | 模块编译/链接缓存、虚拟模块 Resolver（`__mygo_bridge`、内嵌 `@mygo-tsx/core` / `jsx-runtime`、宿主注册模块）、独占 eventloop goroutine、`SetGlobal` + 虚拟模块闭包捕获并删除全局、内存上限、单任务超时中断、context 取消、错误映射、`ReleaseCallData`/`ClearInterrupt`；测试见 `runtime/runtime_test.go` |
| P1-4 reconciler | 完成 | `Session`、NodeID/StyleID/CallbackID Handle 表、指令校验、op 缓冲 + `batchCommit` 批次、锚点插入/子树递归清理、事件注册与异步派发、`Close`/`Done`/`Wait`、禁止 JS 回调内 `Close`；测试见 `reconciler/session_test.go` |
| P1-5 adapter/mygo | 完成 | NodeRecord 描述符渲染器、递归 `buildNode`、`ui.For` keyed 复用/移动/清理、`s.Dynamic` 样式缓存、`ui.OnCleanup`、`Context.Post` 调度、原生错误降级卡片、MVP 组件 `Box/Column/Row/ScrollView/Text/Button/Input`、样式 Token/交互态映射 |
| P1-5a 渲染器 spike | 完成 | `experiments/phase1/renderer_spike_test.go` + `docs/notes/p1-5a-renderer-spike.md` |
| P1-6 core | 完成 | `packages/core`：`jsx-runtime`（automatic）、`signal/memo/effect/batch/onCleanup`、`Show/For/Dynamic`、`Fragment`/文本节点、首批组件、`__mygo_tsx_meta__`、`index.d.ts`/`jsx-runtime.d.ts`；测试 `packages/core/test/core.test.mjs` |
| P1-7 cli | 完成 | `packages/cli`：`build [entry] --outfile ...`，esbuild 单文件 ESM，内联 core，仅保留 `__mygo_bridge` import，注入 protocol header；`npm run build:example` 重复执行产物 SHA256 一致 |
| P1-8 公开 API | 完成 | `mygotsx.go`：`Engine`、`EngineOptions`、`NewEngine`、`RegisterWidget`、`RegisterModule`、`Load(ctx, src, opts)`、`ModuleSource`（bytes/file/Meta）、`Instance.Content/Render/Reload/Close/Done/Wait/Err` |
| P1-9 示例 | 完成 | `examples/counter`：Go 宿主 + `src/ui.tsx`（计数、`Show` 条件显示、`Input` 值/事件）+ `counter_test.go` 无头集成测试 |
| P1-10 测试 | 完成 | 协议、runtime、reconciler、core 单测；`ui.NewTester` 集成；重复 Load/Close Handle 归零与 goroutine 泄漏；死循环超时/内存超限/回调抛错/协议不匹配/双实例隔离 |
| P1-11 文档 | 完成 | README、architecture/requirements/roadmap 小幅回填、Phase 1 与 P1-5a notes |

## 2. 静态协议元信息最终格式

- CLI 在单文件 ESM 源码**首行**写入 magic comment：

```text
/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */
```

  `moduleId` 可选（`--module-id <id>`）。`protocol.ParseMeta` 只扫描文件开头、跳过 BOM/shebang/前导注释的注释区；不在代码执行后扫描 marker。
- `protocol.ValidateSource(source, override)` 在任何 Compile/Link/Load **之前** 校验：
  - `protocolVersion` 必须存在且等于 `protocol.ProtocolVersion`（当前 `1`）；
  - `minEngineVersion`（可选）不得高于 `protocol.EngineVersion`（当前 `0.1.0`），按语义化 major/minor/patch 比较；
  - 缺少 header 且无 `ModuleSource.Meta`、JSON 非法、字段缺失/冲突、版本不兼容均返回 `*protocol.ProtocolError`，不执行模块代码。
- 支持 sidecar：`ModuleSource.Meta` 在源码头缺失时使用；两者同时存在且不一致时返回 `ProtocolError`。
- 产物仍导出 `__mygo_tsx_meta__`，但只作诊断，不作为执行前校验依据（moejs 的 `Module.Exports()` 在 Load 前只有名字，Phase 0 已实证）。

## 3. 桥接协议与实现偏差记录

- `Op` 类型在架构 §7.3 基础上补入 `registerStyles`（SRS BR-02 要求最小指令集包含注册样式；原 §7.3 union 漏列），批次中按序应用；`Value` 由 bridge JS 用 JSON 序列化，Go 侧严格解析并限制嵌套深度（64）。
- `__mygo_bridge` 额外导出 `reportError(message, stack)`，用于 core 捕获组件/effect/事件回调异常并上报为结构化 `RuntimeError`；`__mygo_host` 全局在 bridge 模块顶层闭包捕获后立即 `delete`，Go 在 `Load` 后再次以 `undefined` 覆盖所有宿主全局作为第二道防线。
- `batchCommit(ops?)`：core 的 bridge 操作会先在 Session 缓冲，JS 微任务 flush 调用无参 `batchCommit()` 一次性提交；同时兼容协议中的显式 `batchCommit(ops[])` 参数形式（逐条校验/登记后并入当前缓冲）。
- 事件模型：`addEvent(node, event, cbId)` 在适配器中登记事件表，节点原生回调闭包在触发时查表（支持挂载后增/改/删）；`removeChild` 递归清理子树事件与本地回调表；UI 事件仅经 `Session.DispatchEvent -> Script.PostCall("__mygo_dispatch", ...)` 异步入队 JS loop，不阻塞 UI 线程。Phase 1 原生映射：`click`、`change`（`TextInput` 值托管，程序化 `Set` 不触发）、`submit`。
- `insertChild(parent, child, anchor)` 中 anchor 为 0 表示追加；把已属于同一父节点的 child 再次 `insertChild` 定义/实现为**移动**（adapter 更新有序子列表 Signal，MyGo `ui.For` 按 key 复用行而不重建），用于 JS 侧 keyed 控制流重排；跨父节点 reparent 在 Session 校验层拒绝，并检测自插入/锚点非法/成环。
- 根节点：Core 挂载时先创建一个隐式 `Box` 根包装节点并返回其 NodeID（`__mygo_mount` 返回整数）；`Instance.Render()` 返回外层包装元素，用 `ui.Show` 读取 `rootReady`/`errorText` Signal 来延迟构建根记录或切换到错误卡片。
- 错误降级卡片：使用自定义 builder（`ui.Column` + 文本 + `mygo-tsx-error-card` label），未用 `ui.Errored`；DevMode 未知组件/Prop/样式返回结构化 `RenderError`，Release 模式未知组件降级为占位卡片、未知 Prop 忽略。
- `RegisterWidget` 最小可用：工厂在 view 构建期调用，返回 `func() ui.Element`；支持 `WidgetContext.NodeID/Prop/OnDispose`，Prop 为构建期初始快照；未实现响应式自定义控件更新与 `streamId` 流（Phase 2）。
- `Reload` 与 `cli dev` 未实现：`Instance.Reload` 返回 `RuntimeError`（Phase `"reload"`，消息明确 Phase 1 不支持）；`mygo-tsx dev` 打印 Phase 2 提示并返回非零。
- `@mygo-tsx/core` 与 `@mygo-tsx/core/jsx-runtime` 作为内嵌虚拟模块保留在 runtime Resolver 中；其源码由 `scripts/build-core.mjs` 从 `packages/core` 同步到 `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js`（`go:embed` 需要，随仓库提交，非 `dist/` 产物）。CLI 产物本身内联 core，运行期只依赖虚拟 `__mygo_bridge`。
- 样式：实现 `s.Of` 常量 bundle + 内容哈希缓存 + `s.Dynamic` 读取 `styleID` Signal；Token 映射到 `s.Palette` 真实字段；交互态 `s.Hover/Pressed/Focused/Disabled` 仅接受常量属性，嵌套动态/状态返回 `RenderError`。支持原生语义 props 属性子集见 README/`packages/core/index.d.ts`，不支持 CSS class / 工具类语法、CSS 字符串样式或任意 CSS。
- 时序与关闭：`Close()` 若在 JS 回调/loop goroutine 调用会被检测（goroutine id）并返回 `*protocol.BridgeError`，不置 closed、不死锁；正常 Close 先原子置 closed 并立即清空逻辑 Handle 表，再 `Loop.Terminate()` + `ClearInterrupt` + `ReleaseCallData`，最后 `Dispatcher.Post` UI cleanup（adapter 清表/触发 `ui.Show` 卸载与 `ui.OnCleanup`，关闭 `Done()` channel）。`Wait(ctx)`/`Done()` 依赖 UI dispatcher drain（Tester 中调用 `Frame()`）。

## 4. 实际测试命令与结果

以下均在仓库根目录 `D:\mygo-tsx` 实际执行（最终提交前复跑）：

### CGO_ENABLED=0 全量 Go 测试

```sh
CGO_ENABLED=0 go test ./... -count=1 -timeout 180s
```

结果：全部通过。

```text
ok  	mygotsx
?   	mygotsx/adapter/mygo	[no test files]
ok  	mygotsx/examples/counter
ok  	mygotsx/experiments/phase0/moejs
ok  	mygotsx/experiments/phase0/mygo
?   	mygotsx/experiments/phase0/spike	[no test files]
ok  	mygotsx/experiments/phase0/threading
ok  	mygotsx/experiments/phase1
ok  	mygotsx/protocol
ok  	mygotsx/reconciler
?   	mygotsx/registry	[no test files]
ok  	mygotsx/runtime
```

### core 单元测试

```sh
npm run test:core
```

结果：`core tests passed`（signal/memo/effect/batch、组件仅执行一次、函数 getter 更新、Show 切换与清理、For keyed 复用/移动/删除、Input 值/事件、回调异常捕获）。

### -race（测试用途 CGO_ENABLED=1）

```sh
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 240s
```

结果：全部包 `ok`，无数据竞争报告。

### Go vet / gofmt

```sh
gofmt -l .            # 自写 Go 代码无输出
CGO_ENABLED=0 go vet ./...   # 无问题
```

### 示例构建与 CLI 可重复性

```sh
npm run build:example
# 第一次 SHA256: 328AF394558828DC83754766901F1A934FBD94E67334D895CE816773DA8E58B6
npm run build:example
# 第二次 SHA256: 同一哈希（逐字节一致），产物 25074 bytes，protocol 1
```

```sh
CGO_ENABLED=0 go build -o bin/counter.exe ./examples/counter
# 成功，产物 27,181,056 bytes（未 strip，含 MyGo UI + moejs + core 内联）
```

真实窗口 `bin/counter.exe` 未在无显示器环境运行；`examples/counter` 的 `ui.NewTester` 测试覆盖：CLI 临时构建产物加载 → 初始渲染 → 点击 Increment（计数 + `Show` 分支切换）→ 输入框 Focus/Type（值托管 + `OnChange` 回 JS）→ Reset → Close + Done；另测试同一产物双实例状态隔离（计数/输入均独立）。

### 逐项容错/边界测试证据

- `protocol/protocol_test.go`：缺失 header、版本不匹配、minEngine 过高、非法 JSON、marker 出现在代码后、sidecar 覆盖/冲突、protov1 字段。
- `runtime/runtime_test.go`：编译错误映射、虚拟 `__mygo_bridge`/宿主模块注入与全局删除、语法/异常/超时/context 取消/内存超限/多 Runtime 隔离、JS 回调内 Close 拒绝、自旋中外部 Close 无死锁、重复 Start/Close 无 goroutine 泄漏、Load 死循环超时清理、异步事件错误上报、内嵌 core/jsx-runtime 虚拟模块解析。
- `reconciler/session_test.go`：op 缓冲与批处理延迟应用、事件异步往返、非法 Handle 返回 BridgeError、Apply 错误上报、JS 回调 Close 拒绝、Close 立即归零 Handle + 异步 UI cleanup + Done。
- 根包测试：协议不匹配在语法错误之前返回 ProtocolError；语法错误返回 CompileError；回调抛错 → RuntimeError + 原生错误卡片；事件死循环 → TimeoutError；内存超限 → MemoryLimitError；`RegisterModule` 注入成功且未注册的第二个 Engine 返回 CompileError；`RegisterWidget` 最小可用与 OnDispose；`ScrollView` 渲染；重复 Load/Close 后 Handle 归零且 goroutine 数不增长；`Reload`/closed 错误。
- `examples/counter`：真实 CLI 构建 + `ui.NewTester` 集成 + 双实例隔离。

## 5. 性能基线（回填 SRS 6.1）

命令：`CGO_ENABLED=0 go test . -run TestPhase1Metrics -count=1 -v -timeout 60s`（同一开发机，未 strip；仅作初值，非门槛）：

| 指标 | Phase 1 实测初值 | 说明 |
| --- | --- | --- |
| 首次 Load（编译 + 链接 + 挂载） | 约 `4.0 ms`（3.99–4.12 ms） | 新建 Engine/冷编译缓存，fixture 模块（含 3 个节点/样式与 mount），不含 GPU 首帧 |
| 缓存编译后的 Load | 约 `71–80 µs`（多次平均） | 同一 Engine 编译器缓存复用；单次冷/热波动受系统计时粒度影响 |
| JS signal 更新 → `setProp` + `batchCommit` 投递 `Script.Call` | avg `3.5 µs`；p95（20 次一组的组均值）`~50 µs` | 在无头 fixture 上测量；Windows 计时粒度导致单次 p50 采样为 0，故按组均值记录 |
| UI 线程应用批次 + 无头 layout/paint（`Tester.Frame`） | avg `5.5 µs`；p95（20 帧一组）`~50 µs` | 同一 fixture 的 `count` 文本更新；远低于 NFR-P3 p95 < 5 ms |
| JS 更新 → UI 应用完整往返（`Call` + `Frame`） | 平均约 `9.0 µs/round`（2000 轮） | 含 JS 桥接提交、异步投递、UI 应用与绘制 |
| 空闲已加载 Session 的 Go heap 增量 | 约 `20 KB/instance`（16 实例 GC 后均值） | 仅 JS Runtime + eventloop + adapter NodeRecord/队列，不含 MyGo Tester/窗口引擎；远低于 NFR-P4 单空闲 JS Session < 2 MB 目标，但**完整 UI Session 含 MyGo 节点未作为严格门槛测量** |

> 备注：`moejs` / MyGo 的 Phase 0 初值仍见 `docs/notes/phase0-validation.md`；Phase 1 未对真实 GPU 帧耗时或完整窗口进程 RSS 做基准。

## 6. 未解决问题 / 临时妥协

1. **真实窗口 / GPU / 系统 IME 冒烟未执行**（无显示器环境）：`ui.NewTester` 验证了同一 `Context.Post` 队列语义与交互，但没有验证真实 `mygo.App.Run()` 主循环、GPU 绘制、系统焦点/中文 IME；按 Phase 0 边界留作人工/平台冒烟。**后续更新（2026-12-28）**：该缺口已在 Windows 10 amd64 桌面实机由 `examples/smoke-window` 补齐，见 [`real-window-smoke.md`](./real-window-smoke.md)；macOS/Linux 等跨平台仍未验证。
2. **`Reload` 与 `cli dev` 未实现**（Phase 2 P2-6 计划）：Phase 1 返回明确错误/提示；错误卡片暂无“重新加载”按钮。
3. **`Dynamic` 仅最小静态实现**，不响应 component 切换；`Show`/`For` 走 JS 侧子节点列表 + 锚点指令，未做 MyGo 原生 `ui.Show`/`ui.For`/`ui.DynamicOn` 特化（P2-11 评估）。
4. **自定义控件**：`RegisterWidget` 只支持构建期工厂 + 初始 Props + `OnDispose`；无响应式 Prop 边界更新、无 `streamId`/`sourceId` 高频流（Phase 2 P2-4/P2-5）。
5. **样式子集**：不支持 CSS class / 工具类语法、CSS 字符串样式、复杂 Grid/渐变/阴影/文本换行等；样式只用原生语义 props + Token，交互态只能包常量样式；逻辑像素数值与语义 Token 已覆盖 MVP。
6. **事件面**：原生只触发 `click`/`change`/`submit`；其他事件名可注册但不会由 adapter 产生；键盘高频输入/IME 组合留在原生 `TextInput`，不逐键穿越 JS。
7. **Bridge 显式 `batchCommit(ops[])` 路径**：支持对象数组协议形式与校验，但 core 运行时走逐个 bridge host 调用 + `batchCommit()` flush（仍同一协议/缓冲）；未做紧凑数组编码。
8. **`Done()`/`Wait()` 依赖 UI dispatcher**：若实例 Load 后从未 `Render()`/绑定 UI Context，异步 UI cleanup 会一直排队，`Wait` 不会完成（设计约定：UI cleanup 需要 UI 线程存在；文档已说明）。
9. **内存测量口径**：NFR-P4 的空闲 Session 数字只统计 Go heap 的 JS Runtime/eventloop/适配器，不包含 MyGo 字体/布局/窗口内存；完整实例 RSS 未测量。
10. **`runtime/core_virtual.js` 与 `runtime/jsx_runtime_virtual.js` 为生成文件**（由 `npm run build:core` 同步，随仓库提交以满足 `go:embed`）；修改 `packages/core` 后需重新运行该脚本，测试未自动校验二者同步（可后续加 CI diff 检查）。
11. **`For` 中同 key 但 item 引用变化时重建行**（不保留行状态），仅对 `Object.is(item)` 相同的 item 复用行；符合 Phase 1 计数器/列表需求，复杂列表更新策略留待 Phase 2。
12. **组件函数内直接创建、在 `Show` 分支里需惰性执行的组件**依赖 JSX runtime 的惰性 component descriptor（CLI 产物正常）；手写 descriptor 调用如 `Branch()` 会立即执行函数，属于内部约定，已写入 core 单测注释。

## 7. 提交记录（按阶段）

- `feat(phase1): add NodeRecord renderer spike tests and findings`
- `feat(protocol,runtime): add bridge protocol, metadata validation and moejs runtime wrapper`
- 后续提交：reconciler/adapter/root/registry、TS 工具链/示例、文档与最终验证（见 `git log`）。
