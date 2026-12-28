# 03 · 实施路线图与验收计划

| 项目 | 内容 |
| --- | --- |
| 产品 | mygo-tsx |
| 版本 | v0.3（Phase 3 已实施） |
| 日期 | 2026-12-28 |
| 关联文档 | [01-requirements.md](./01-requirements.md) · [02-architecture.md](./02-architecture.md) |

本文档按软件工程阶段组织工作：先做风险验证（Phase 0），再交付最小闭环（Phase 1），然后补齐复杂工作台与扩展生态（Phase 2），最后做视觉增强与分发（Phase 3）。每个阶段都有明确的交付物与退出标准（Exit Criteria），未满足不进入下一阶段。

---

## Phase 0 · 技术验证与契约确认

**目标**：在写大量代码前，用最小实验验证架构中依赖的关键假设，锁定依赖版本与真实 API。

### 工作项

| 编号 | 任务 | 产出 |
| --- | --- | --- |
| P0-1 | 锁定依赖：MyGo `v1.0.0-beta.17`、moejs `v0.1.1`、Go 1.27.3、esbuild 版本 | `go.mod` / `package.json` 草案，依赖说明 |
| P0-2 | 核对 MyGo 源码与 `ui/doc.go`：容器、`ui.Signal`、`s.Of`、`s.Palette`、`ui.NewTester`、`ui.NewCanvas`、`ui.Spring`、`Transition.Match`、`plugins/terminal` 等真实签名 | `docs/notes/mygo-api-check.md` |
| P0-3 | 最小实验：Go 宿主嵌入一个 MyGo 视图，moejs 在独立 goroutine 运行一个脚本，通过一个测试用 host 函数修改一个文本 Signal | 可运行的 spike 分支 / 结论记录 |
| P0-4 | 验证 moejs：`Compile → Link → Load`、Resolver 注入虚拟模块、`eventloop.Start/Stop/Interrupt`、`MemoryLimit` 触发、`Interrupt` 超时 | 实验记录 + 基准初值 |
| P0-5 | 验证线程模型：JS goroutine → UI 调度队列 → UI 线程应用批次；`Close()` 时序无死锁 | 时序验证记录 |
| P0-6 | 验证 `ui.NewTester` 能驱动嵌入实例的点击、输入、Show/For 变化 | 可行性结论 |
| P0-7 | 修正架构文档中的 API 名称与不实假设 | 更新 `02-architecture.md` 第 12 / 17 节 |

### 退出标准

- 上述 6 个假设逐项有「验证通过 / 修正方案 / 放弃」结论，并记录在 `docs/notes/`。
- 明确 MyGo 与 moejs 的最小依赖边界，确认 `CGO_ENABLED=0` 可构建。
- 若关键假设（尤其是 P0-3、P0-5）失败，先调整架构再进入 Phase 1。

> Phase 0 完成记录：结论、基准初值与遗留风险见 [docs/notes/phase0-validation.md](./notes/phase0-validation.md)，依赖锁定见 [docs/notes/dependencies.md](./notes/dependencies.md)，MyGo API 核对见 [docs/notes/mygo-api-check.md](./notes/mygo-api-check.md)。

---

## Phase 1 · 最小闭环（MVP）

**目标**：跑通「TSX → 编译 → 沙箱加载 → 原生渲染 → 交互更新 → 销毁回收」的完整链路，可用于真实宿主集成验证。

### 工作项

| 编号 | 模块 | 任务 |
| --- | --- | --- |
| P1-1 | 仓库 | Monorepo 骨架：`go.mod`、`protocol/`、`runtime/`、`reconciler/`、`adapter/mygo/`、`registry/`、`packages/{core,cli}`、`examples/counter` |
| P1-2 | protocol | 定义 `ProtocolVersion = 1`、Op 结构、Meta、错误类型；版本校验逻辑 |
| P1-3 | runtime | moejs 封装：Module 编译缓存、虚拟模块 Resolver、每 Session 事件循环、内存上限、执行超时与中断、错误映射、`context` 取消 |
| P1-4 | reconciler | Session 与 Handle 表、指令执行、op 缓冲 / `batchCommit`、锚点插入 / 子树移除、事件注册与派发、完整 `Close()` |
| P1-5 | adapter/mygo | NodeRecord 描述符渲染器（基于 P1-5a 实测结论）：递归 `buildNode`、每控件声明式映射表（builder + prop/event 映射）、属性 `func() T`/`*ui.Signal` 绑定、子节点列表 Signal + keyed `ui.For`、`s.Dynamic`/`s.When` 样式；第一批组件：`Box`、`Column`、`Row`、`Text`、`Button`、`Input`、`ScrollView`；核心样式映射（`s.Of` + `s.Palette` + 交互态）；原生错误降级卡片（最小版） |
| P1-5a | adapter/mygo | **渲染器 spike（P1-5 前置，`ui.NewTester`）**：验证递归 `buildNode` 在 view / `ui.For` row 上下文执行；子节点列表 Signal 的增删与锚点移动（key=NodeID 的复用/销毁）；属性绑定（文本、`disabled`、样式等）；`s.Dynamic(func() s.Attr)` 动态样式及重跑；`ui.OnCleanup` 清理时机；`ui.TextInput(*Signal[string])` 值托管与 `OnChange`；事件表在节点挂载后增删回调 | 实测记录与确定的 NodeRecord / `buildNode` 形态；不明确 API 名称与回退方案写入 `docs/notes/` |
| P1-6 | core | `jsx-runtime`（automatic）、`signal` / `memo` / `effect` / `batch`、`Show` / `For`、首批组件、`__mygo_tsx_meta__` |
| P1-7 | cli | `build` 命令：esbuild 打包 TSX → 单文件 ESM |
| P1-8 | 公开 API | `Engine` / `EngineOptions` / `Load` / `Instance.View/Reload/Close/Err`；`RegisterWidget` / `RegisterModule` 接口先行可空实现或基础实现 |
| P1-9 | 示例 | `examples/counter`：计数、条件显示、输入框（验证 IME 与事件） |
| P1-10 | 测试 | 协议单测、core 响应式单测、`ui.NewTester` 集成测试、反复 Load/Close 泄漏测试、错误与超时测试 |
| P1-11 | 文档 | 架构实施回填、README 构建与运行说明、API 注释 |

### 交付物

- 可构建运行的 `examples/counter`（Windows 优先，macOS 同步验证）。
- `@mygo-tsx/core`、`@mygo-tsx/cli` 最小可用版本。
- 测试套件与 CI 工作流草稿。

### 退出标准

- 满足 SRS 第 9 节全部 5 条整体验收标准中适用于 Phase 1 的部分：
  1. `examples/counter` 可用 `CGO_ENABLED=0` 构建运行，点击 / 条件显示 / 输入正常。
  2. `ui.NewTester` 测试通过；`Close()` 后 Handle 表归零、无 goroutine 泄漏（`-race` 通过）。
  3. 语法错误、协议版本错误、回调抛错、死循环、内存超限均返回结构化错误且不崩溃。
  4. 同一编译产物双实例状态隔离。
  5. NodeRecord 渲染器 spike（P1-5a）验收通过：递归 `buildNode`、子列表 Signal 的 key 复用/增删/移动、属性绑定、`s.Dynamic` 样式、`ui.OnCleanup`、`ui.TextInput` 值均经 `ui.NewTester` 验证，未匹配项与回退方案已记录。
- 性能基线记录：首次加载耗时、单次更新桥接延迟、单实例内存（回填 SRS 6.1 指标）。

> Phase 1 完成记录（2026-12-28）：全部 P1-1 ~ P1-11 及退出标准已满足并复跑验证；P1-5a 渲染器 spike 结论见 [docs/notes/p1-5a-renderer-spike.md](./notes/p1-5a-renderer-spike.md)，实施偏差、测试命令/结果与性能基线见 [docs/notes/phase1-validation.md](./notes/phase1-validation.md)。Phase 1 遗留边界：`Reload`/`cli dev`/`Dynamic` 响应式组件切换/自定义控件数据流/真实窗口 GPU-IME 冒烟留待 Phase 2 或人工平台验证。

---

## Phase 2 · 复杂工作台与扩展生态

**目标**：支撑启动器 / 模块化工作台的真实重型插件 UI，开放自定义控件与宿主模块。

### 工作项

| 编号 | 任务 | 说明 |
| --- | --- | --- |
| P2-1 | 复杂与虚拟化组件 | `Grid`、`Split`、`Tabs`、`Sidebar`、`List`、`Table`、`Tree`、`Select`、`Toggle`、`Icon`、`Image`、`Badge`、`Divider`、`Progress` |
| P2-2 | 叠加与反馈 | `Popover`、`Dialog`、`Menu`、`Toast`、`Shortcut` |
| P2-3 | 无样式原语 | `ButtonBase`、`TabsBase`、`ComboboxBase`、`PopoverBase`、`DialogBase`；`ThemeProvider` |
| P2-4 | 扩展机制 | `RegisterWidget` 完整实现；`RegisterModule` 按 Session 绑定；多 Engine 隔离 |
| P2-5 | 数据面直通 | `Widget` 的 `streamId` / `sourceId` 通道；`examples/custom-widget` 挂接 MyGo 终端控件验证 PTY 直通 |
| P2-6 | 热重载 | `cli dev` 文件监听 + 重载通知；`Instance.Reload` 完整实现（Session 重建、视图替换） |
| P2-7 | 错误与诊断 | 原生 ErrorBoundary 完整版、DevMode 严格校验（未知组件 / 属性 / Token）、结构化错误全面覆盖 |
| P2-8 | AI 契约 | `docs/AI_COMPONENT_SPEC.md`（组件数克制、语义 Token）+ 完整 `.d.ts` |
| P2-9 | 运行时编译（可选） | `compiler/` 子包：esbuild Go API `TransformTSX` / `LoadTSX`，虚拟 `@mygo-tsx/core`；编译错误结构化回传；体积增量测量 |
| P2-10 | 测试 | 新组件单测与 `ui.NewTester` 集成测试；热重载与扩展测试；性能回归 |
| P2-11（可选） | 控制流原生特化 | 在 NodeRecord 渲染器稳定后，将 `Show` / `For` / `Dynamic` 映射优化为 MyGo 原生 `ui.Show` / `ui.For` / `ui.DynamicOn`（按实测收益决定） |

### 退出标准

- 用 mygo-tsx 实现一个真实工作台界面（例如包含侧边栏、Tab、列表、弹窗与自定义控件的 demo），并通过交互测试。
- 外部开发者可按文档编写并热重载自己的插件 TSX。
- 自定义控件可接收 Go 侧数据流，JS 不参与高频路径。
- `compiler/` 可把 TSX 字符串直接编译并挂载；核心包不引入 esbuild。

> **Phase 2 后 CI 与 Launcher dogfooding（2026-12-28）**：已新增 Windows + macOS GitHub Actions workflow（[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)）并实测双平台绿；新增 [`examples/launcher`](../../examples/launcher/README.md) 最小启动器/插件宿主示例（双实例隔离、`RegisterModule`、`RegisterWidget` + stream 直通、`Reload`、真实窗口 automation smoke 与 opt-in 指标测试）。dogfooding 修复 `<For key>` JSX 传参丢失（`10b1e90`）与自定义控件 `label` prop 覆盖无障碍名（`381b9a1`），新增 `Instance.Stats()` 句柄快照（`5143aa0`）；实测完整 Session 内存、更新延迟 p95 与 100 次 Reload / 50 轮 Load-Close 长稳数据、剩余问题（含 MyGo 多实例全局 `Shortcut` 仅最后注册者生效的边界）见 [`docs/notes/dogfooding.md`](./notes/dogfooding.md)。

> Phase 2 完成记录（2026-12-28）：P2-1 ~ P2-10 已完成，P2-11 评估后留待 Phase 3；退出标准已由 `examples/workbench` 无头交互测试、`TestCLIDevWatchRebuildNotifyManifest` + `Reload` 测试、`examples/custom-widget` stream 测试与 `compiler/` 测试覆盖。完成项、命令证据、退出标准逐条核对、真实终端/GPU/IME 等未验证边界、性能与体积基线和偏差见 [docs/notes/phase2-validation.md](./notes/phase2-validation.md)。
>
> **Phase 3 前真实窗口验证（2026-12-28，Windows 10 amd64 桌面实机）**：已通过 `examples/smoke-window` + MyGo `plugins/automation` 在真实 `mygo.App.Run()` 窗口完成 GPU 截图、pointer/wheel/key/text 交互、`Context.Post` 批次、Reload（成功/失败/错误卡重新加载）、两条 Close 路径、真实 OS 中文键入（`SendInput`）与 Microsoft Pinyin 拼音上屏（`ceshi`→`测试`）；启动/空闲资源实测见 [docs/notes/real-window-smoke.md](./notes/real-window-smoke.md)。修复 1 个真实窗口/无障碍问题（错误卡片可访问名称）。macOS/Linux、终端运行期与长稳/深色/高 DPI 等仍留待 Phase 3 跨平台回归（P3-5）。

---

## Phase 3 · 视觉增强、开发者体验与分发

**目标**：补齐动效、图形能力与插件分发基础设施。

### 工作项

| 编号 | 任务 |
| --- | --- |
| P3-1 | 声明式动画：`enter` / `exit`、`animate`（spring / duration / easing）、`matchId` 共享元素过渡 |
| P3-2 | 图形逃生舱：`Svg`、`Canvas`（含离屏缓存）、受控 `ShaderBox` 预设与白名单 |
| P3-3 | 归档包与 Ed25519 签名校验模块（类似 `.nshpkg` 思路），为插件市场分发做准备 |
| P3-4 | 开发者体验：更好的错误叠加、性能指标、可选的调试工具 |
| P3-5 | 稳定化：升级 MyGo / moejs 到更稳定的版本，完成跨平台回归 |

### 退出标准

- 动画与图形组件在 Windows / macOS 实测帧率与内存达标。
- 签名归档包可校验通过 / 拒绝篡改产物。
- 发布 v0.3（或按语义化版本确定）并整理迁移说明。

> Phase 3 完成记录（2026-12-28）：P3-1 ~ P3-5 已完成并发布 v0.3.0（协议 v1 不变，`minEngineVersion` 默认 `0.3.0`，见 [`CHANGELOG.md`](../CHANGELOG.md)）。完成项、测试命令/结果、退出标准逐条核对、性能/内存影响、未验证边界与遗留问题见 [`docs/notes/phase3-validation.md`](./notes/phase3-validation.md)。Phase 3 落地摘要：
> - P3-1 声明式动画：`enter`/`exit`/`animate`/`matchId` → MyGo `ui.Animate`/`s.Enter`/`s.Exit`/`Transition.Match`（`ui.NewTester` 无头推进/Settle/清理/match 过渡验证；`examples/visuals` 真窗口 opt-in）。
> - P3-2 图形逃生舱：`Svg`/`Canvas`（离屏缓存与清理）/`ShaderBox`（白名单预设 + 安全 Uniforms + 受信任自定义源码开关）。
> - P3-3 归档与签名：`.mygopkg` + Ed25519（`archive` 包、`mygopkg` CLI、`ModuleSource.Archive`/`TrustedKeys`、`FromArchiveBytes`/`FromPackageFile`），篡改/缺签名/不受信任公钥拒绝加载。
> - P3-4 开发者体验：错误叠层诊断上下文、`Instance.Diagnostics()`、`Instance.Stats()` 扩展、完整 `.d.ts`/AI 规范更新。
> - P3-5 稳定化：MyGo/moejs 仍锁定 `v1.0.0-beta.17` / `v0.1.1`（上游无更新稳定版，证据见验证记录）；P2-11 原生控制流特化再次评估后继续延后（收益未证明、风险高）；Windows 真实窗口回归（smoke-window + visuals）通过；macOS 真实窗口帧率/内存数据仍受无显示 CI 限制，仅无头回归通过。

---

## 质量门禁与日常工程流程

1. **需求 / 设计变更**：先改文档（SRS / SAD / 本路线图），再写代码。
2. **分支与提交**：小步提交，提交信息遵循 Conventional Commits（`feat:`、`fix:`、`docs:`、`refactor:`、`test:`、`chore:`）。
3. **合并前检查**：
   - `gofmt` / `go vet`
   - 受影响模块的单测与集成测试
   - 涉及桥接协议时同步更新 TS 类型与 fixture
   - 涉及并发时运行 `go test -race`
4. **依赖升级单独提交**：升级 MyGo / moejs 必须通过完整 adapter 集成测试，并在 CHANGELOG 说明。
5. **文档同步**：每个 Phase 完成后更新 README 状态与架构 / 路线图中的偏差。

> Phase 3 依赖评估（2026-12-28）：`go list -m -versions` / `go list -m -u` / `git ls-remote --tags` 显示 MyGo 最新为 `v1.0.0-beta.17`（仍 beta，无更新版本可升），moejs 最新稳定为 `v0.1.1`、`v0.2.0` 仅 alpha 预发布；按不追 alpha/beta 原则保持锁定 `v1.0.0-beta.17` / `v0.1.1`，esbuild `0.28.2` 与 TypeScript `7.1.2` 亦无稳定升级需求。结论与命令记录见 [`docs/notes/phase3-validation.md`](./notes/phase3-validation.md) 与 [`docs/notes/dependencies.md`](./notes/dependencies.md)。

## mygoui-tsx 最小垂直切片（v0.4 前置验证，2026-12-28）

**目标**：用 mygo-tsx 的 TSX 方式重写 `Cyenoch/mygoui`（MIT）UIArc 风格的主题底座与最小基础组件，验证运行时并补齐/登记缺口。

- 已完成：workspace 包 [`packages/mygoui-tsx`](../packages/mygoui-tsx/README.md)（UIArc light/dark Appearance、8 accent、Oklch 中性色、明暗语义 Token、阴影/圆角/字号/动效预设、`ThemeProvider` + 原生 `palette` 覆盖；`Badge` / `Separator` / `Kbd` / `Spinner` / `Button` 5 个组件）；Gallery [`examples/mygoui-tsx-gallery`](../examples/mygoui-tsx-gallery/README.md)（真实 CLI 构建 + 无头 `ui.NewTester` 像素/交互/主题/清理测试 + 截图临时证据 + opt-in 真实窗口 smoke）。
- 补齐运行时缺口（已带回归测试）：`shadow`、`fontWeight`、长度关键字 `w/h:"fit"|"fill"|...`、`alignSelf`、`overflow`、`noWrap`、`focusVisible` 状态、核心原生 `Spinner`（持续旋转，`ui.Spinner`）、`ThemeProvider.palette` 语义色与焦点环覆盖、CLI 解析 `mygoui-tsx` workspace TSX 包。
- 延后：通用 JS 声明的 `loop/keyframes` 无限动画、`Appearance.reduceMotion` 接入 MyGo `MotionSystem`、嵌套 `ThemeScope`/JSX Context、通用 role/aria props、`compiler.LoadTSX` 解析 workspace TSX 包，以及 mygoui 其余组件（本切片范围外）。
- 验证记录与缺口逐条登记见 [`docs/notes/mygoui-tsx-slice-validation.md`](./notes/mygoui-tsx-slice-validation.md) 与 [`docs/notes/mygoui-tsx-gaps.md`](./notes/mygoui-tsx-gaps.md)。

## 里程碑总览

| 里程碑 | 对应 Phase | 标志 |
| --- | --- | --- |
| M0 · 假设验证 | Phase 0 | 关键 API 与线程模型实验通过，架构修订完成 |
| M1 · 最小闭环 | Phase 1 | `examples/counter` + 自动化测试通过，可嵌入宿主 |
| M2 · 可用工作台 | Phase 2 | 重型组件、扩展机制、热重载、自定义控件直通跑通 |
| M3 · 视觉与分发 | Phase 3 | 动画 / 图形 / 签名归档完成 |

## 风险检查点

- **Phase 0 结束**：若 MyGo 嵌入与线程调度实验不通过，暂停编码，重新评估 adapter 方案。
- **Phase 1 中期**：若单次更新桥接延迟显著高于 NFR-P3，优先优化批次合并与局部更新，不增加组件数量。
- **Phase 1 结束**：若内存回收测试不达标，不进入 Phase 2；先解决 Handle / goroutine 泄漏。
- **Phase 2 开始前**：用启动器真实需求复核组件优先级，避免过度实现。
