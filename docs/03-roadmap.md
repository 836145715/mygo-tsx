# 03 · 实施路线图与验收计划

| 项目 | 内容 |
| --- | --- |
| 产品 | mygo-tsx |
| 当前版本 | v0.4.0（Phase 0–4 已完成；Phase 5 M1/M2/M3/M4 已实现，opt-in，记录于 CHANGELOG `[Unreleased]`） |
| 日期 | 2026-12-29 |
| 关联文档 | [01-requirements.md](./01-requirements.md) · [02-architecture.md](./02-architecture.md) · [hot-reload.md](./hot-reload.md) |

本文档描述平台主线阶段：历史阶段简要归档，当前主线聚焦“通用 UI 热重载开发闭环（Phase 4）”与“状态保持 HMR 与开发体验（Phase 5）”。每个阶段写明范围、交付物与退出标准（Exit Criteria）；参考组件库与参考应用的自身进度独立记录，不阻塞平台阶段。

> Phase 4（v0.4）已完成并通过 Windows 真实窗口与本地无头/竞态/长稳验证，逐项证据与未验证边界见 [`phase4-validation.md`](./notes/phase4-validation.md)。
>
> Phase 5 **M1（基础运行时与模块内核）、M2（状态边界与组件树复用）、M3（样式快刷、source map、DevTools 基础）与 M4（开发工作流、真机 smoke 与发布收尾）已完成**并通过本地无头/竞态/全量验证；范围、API、状态/失败规则、偏差、测试/性能初值与边界见 [`phase5-m1-validation.md`](./notes/phase5-m1-validation.md)、[`phase5-m2-validation.md`](./notes/phase5-m2-validation.md)、[`phase5-m3-validation.md`](./notes/phase5-m3-validation.md) 与 [`phase5-m4-validation.md`](./notes/phase5-m4-validation.md)。Phase 5 全部里程碑已完成；后续方向（原生 DevTools 面板/overlay、正式路由/storage 包、通用 Context、hook-slot 状态迁移等）见 Phase 6 / Backlog，不能视为已支持。

---

## 1. 已完成里程碑（Phase 0–3）

历史阶段的完整工作项、验证命令、偏差与证据保留在 `docs/notes/` 与 [`CHANGELOG.md`](../CHANGELOG.md)，本文件不再重复过程细节。

| 阶段 | 主题 | 关键成果 | 详细记录 |
| --- | --- | --- | --- |
| **Phase 0** | 技术验证与契约确认 | 锁定 MyGo `v1.0.0-beta.17` / moejs `v0.1.1` / Go 1.27.3 / esbuild 版本；核对真实 API、事件循环/内存限制/虚拟模块注入/`ui.NewTester`/静态元信息/异步关闭结论 | [`phase0-validation.md`](./notes/phase0-validation.md) · [`dependencies.md`](./notes/dependencies.md) · [`mygo-api-check.md`](./notes/mygo-api-check.md) |
| **Phase 1** | 最小闭环 MVP | `Engine`/`Instance` 公开 API、协议 v1、moejs 沙箱封装、Session/Handle 表、NodeRecord 渲染器、`@mygo-tsx/core` + TSX 构建 CLI（Node 时代的 `@mygo-tsx/cli` 已由 Go CLI `cmd/mygotsx` 取代）、最小示例与无头测试 | [`phase1-validation.md`](./notes/phase1-validation.md) |
| **Phase 2** | 组件体系、扩展与热重载基础 | 布局/表单/数据/叠加/反馈组件、`RegisterWidget`/`RegisterModule`、Stream 数据面、`compiler/` 可选内存编译、`Instance.Reload` 基础重建、`cli dev` 监听与 manifest/回调、DevMode/错误卡片 | [`phase2-validation.md`](./notes/phase2-validation.md) |
| **Phase 3** | 视觉增强、诊断与分发基线 | 声明式动画（`enter`/`exit`/`animate`/`matchId`）、`Svg`/`Canvas`/`ShaderBox`、`.mygopkg` 归档与 Ed25519 校验、结构化错误叠层、`Instance.Diagnostics()` / 扩展 `Stats()`、v0.3.0 发布 | [`phase3-validation.md`](./notes/phase3-validation.md) |
| **Phase 4** | UI 热重载开发闭环 | `Instance.Reload` 契约/失败矩阵/暂存回滚/取消与并发；通用 `devbridge`（Event/Bus/FileWatcher/Host）+ CLI `--on-build`；开发错误叠加层 Reload 世代/尝试与 DevMode/Release 分级；显式粗粒度状态快照/注入（`EnableDevState`/`defineDevState`）；Reload 指标与混合长稳泄漏测试；Windows 真实窗口 Reload/回滚/恢复验证；v0.4.0 | [`phase4-validation.md`](./notes/phase4-validation.md) |
| **v0.3 之后** | 绑定能力与质量/性能/开发验证整理 | Typed Go Service Bindings（`RegisterService` + `cmd/mygotsx-bindings`）与独立验证修复/严格类型门禁、参考组件库与参考示例扩展、性能优化轮次、简化清理、统一本地验证 `verify`/`check-drift` 与开发 Cookbook（均不改变协议 v1 与核心语义） | [`typed-bindings-validation.md`](./notes/typed-bindings-validation.md) · [`typed-bindings-independent-verification.md`](./notes/typed-bindings-independent-verification.md) · [`code-quality-performance-round2.md`](./notes/code-quality-performance-round2.md) · [`simplification-round3.md`](./notes/simplification-round3.md) · [`merge-typed-bindings.md`](./notes/merge-typed-bindings.md) · [`merge-dx-binding-verify.md`](./notes/merge-dx-binding-verify.md) |

当前已实现能力与边界见 [01-requirements.md](./01-requirements.md)、[02-architecture.md](./02-architecture.md) 与 [hot-reload.md](./hot-reload.md)。

---

## 2. 当前主线

### Phase 4（v0.4）· UI 热重载开发闭环（已完成）

**目标**：把现有 `Instance.Reload` 与 `mygotsx dev`（Go CLI `cmd/mygotsx dev`）整理为**通用、可验证、可接入任意构建器**的 UI 热重载开发闭环，补齐稳定性、开发错误叠加层与状态快照/注入能力。本阶段仍是整 Session/整视图级别的重载，不实现细粒度模块状态保持 HMR（属 Phase 5）。

#### 范围与交付物

| 工作项 | 内容 | 交付物 |
| --- | --- | --- |
| **热加载契约** | 明确并固化 `Instance.Reload` 契约：预校验/编译失败保留旧 Session；换装阶段失败的恢复策略；旧 Handle 失效时序、旧 UI cleanup 与新初始批次的顺序；Reload 与 Load/Close 的串行化与取消语义；开发期与发布期的错误策略 | [hot-reload.md](./hot-reload.md) 契约章节 + Go 文档注释与回归测试 |
| **通用 Dev Bridge** | 定义与具体构建器解耦的开发期桥接契约：构建结果通知（generation / ok / error / outfile / entry / moduleId / builtAt）、回调或订阅通道、宿主侧适配层（把通知转换为 `Instance.Reload`）；`mygotsx dev`（Go CLI）作为首个接入方，验证第二种构建器/脚本接入路径（例如自定义构建脚本或无 CLI 场景） | 协议/接口文档、宿主适配参考代码与无头/集成测试 |
| **Reload 稳定性与错误回滚** | 覆盖元信息错误、归档校验错误、编译错误、模块/服务构建错误、新 Session 创建失败、Mount 失败等失败矩阵；完善换装阶段错误回滚或隔离错误态后的可恢复性；重复 Reload、并发 Reload/Close 竞态与取消测试 | 失败矩阵测试、结构化错误诊断（含 Reload 阶段信息） |
| **开发错误叠加层** | 在现有原生错误卡片基础上增强开发期叠加层：错误类别、组件路径、编译位置、最近一次成功/失败 Reload 世代与尝试计数、可访问名称保持；区分 DevMode 详细诊断与 Release 降级 | 适配器实现、无头断言与真实窗口截图验证 |
| **状态快照/注入** | 提供开发期可选的粗粒度状态快照与注入契约：宿主可导出/注入显式声明的状态（例如宿主状态与明确的 JS 快照），用于重建后恢复部分开发状态；不承诺模块级热点保留、自动依赖图或细粒度信号保留 | 状态快照/注入 API 契约、示例与测试；与 [state-and-persistence.md](./state-and-persistence.md) 对齐 |
| **指标与泄漏测试** | `Instance.Stats()` / `Diagnostics()` 补充 Reload 成功率、失败/回滚计数、世代等可观测指标（按需增量扩展）；重复 Reload（成功/失败/取消混合）与长稳测试验证 Handle、goroutine、stream、Canvas/Shader/Widget disposer 无泄漏 | opt-in 指标命令/记录与长稳测试 |
| **真实窗口验证** | 真实 MyGo 窗口中验证 Reload 成功、编译失败保留、换装失败恢复/错误卡、错误卡重新加载、重复 Reload、Close 与 IME/交互不回归；Windows 实机验证，并明确 macOS/Linux 的真实窗口验证条件 | 真实窗口 smoke 测试与验证记录（`docs/notes/`） |

#### 退出标准

1. **契约可验证**：`Instance.Reload` 的失败矩阵（元信息/编译/模块/运行期创建与挂载）均有自动化测试覆盖，文档描述与实际行为一致；预校验/编译错误保留旧 Session 与 UI，换装后失败有明确且可恢复的隔离/回滚策略。
2. **通用接入**：Dev Bridge 契约不依赖单一 CLI 实现；至少验证 `mygotsx dev` 与另一条独立构建/通知路径，宿主可将通知稳定转换为 Reload 且能区分成功与失败产物。
3. **无泄漏与可观测**：混合 Reload 长稳（含成功与失败场景）后 Handle 表、goroutine、stream 订阅与图形/控件 disposer 无持续增长；开发期可观测 Reload 世代与失败计数。
4. **开发诊断清晰**：开发错误叠加层在无头与真实窗口测试中可展示结构化错误上下文并保留可访问名称；“重新加载”可恢复到最近成功源码。
5. **状态快照/注入有边界**：文档明确快照/注入是粗粒度、显式声明的开发期能力，并验证至少一组宿主状态与 JS 状态恢复；不将其描述为完整 HMR。
6. **真实窗口与文档**：Windows 真实窗口 Reload/错误恢复验证通过；相关示例、快速开始、热加载文档与验证记录同步更新；未验证的平台/边界明确标注。

---

### Phase 5（v0.4.0 之后 / Unreleased，opt-in）· 状态保持 HMR 与开发体验

**目标**：在 Phase 4 的整 Session Reload 之上引入**细粒度模块热替换（HMR）**与开发体验能力：只更新变化模块对应的界面，保留未受影响模块/实例的 JS 状态、store 与路由状态，提供样式快刷、source map 与基础 DevTools。本阶段明确需要新增运行时与工具链前置能力，未实现前不得在文档中写成已支持。

**当前进度（M1、M2、M3、M4 已完成）**：按 [`phase5-hmr-design.md`](./notes/phase5-hmr-design.md) §8 拆分，**M1 基础运行时与模块内核**、**M2 状态边界与组件树复用**、**M3 样式快刷/source map/DevTools 基础**与 **M4 工作流、真机 smoke 与文档发布**均已实现并验证：`--hmr` opt-in HMR bootstrap/模块注册表、`Script.RunClassicScript`、HMR kernel/稳定 proxy/事务回滚、`Session.ApplyHotUpdate`/`Instance.HotUpdate`、动态 children 标记、叶子模块状态保持/选择性重渲/增删 dispose/失败回滚/`DisableDynamicCode` 测试与指标（M1，见 [`phase5-m1-validation.md`](./notes/phase5-m1-validation.md)）；父子组件/节点树复用（proxy+key+props 浅比较、Show/For/Dynamic/Provider reconcile）、顶层 state cell（initHash+依赖签名保留/重置）、Instance store/Provider 与可序列化路由状态（Go `Instance.Store()` + TSX `createStore`/`StoreProvider`/`useStore`，版本/迁移/`resetOn`/宿主读取注入/Reload 暂存 overlay）、依赖图传播与 `hot.accept`/`hot.dispose`/`hot.data`、失败事务回滚与子组件渲染失败恢复、CLI state cell 对称与多实例隔离（M2，见 [`phase5-m2-validation.md`](./notes/phase5-m2-validation.md)）；静态内联样式提取/style site 绑定/`__hmr.styles` 样式快刷（不重跑组件、保留本地 signal/节点、动态/移除回退、非法 spec 预检回滚）、HMR esbuild 外部 source map + `sourcesContent` + 模块行偏移/VLQ 反查映射到 TSX `File:Line:Column`（`RuntimeError.Location`/`MappedStack`/错误卡片/`Diagnostics().Location`；Release 不映射/不泄露）、opt-in DevTools JSON 快照（`EnableDevTools`/`DevToolsSnapshot`/`DevToolsJSON`，仅 DevMode；Release 禁用；核心轻量 signal/effect/owner 计数）（M3，见 [`phase5-m3-validation.md`](./notes/phase5-m3-validation.md)）；CLI `dev --hmr` 增量监听（schema v1 manifest、update payload、source map 通知、bootstrap fallback）、DevBridge schema v1 与 `Host.Apply` 优先 `HotUpdate`/失败回退 `Reload`、manifest 删除重建/多 Instance 隔离、构建模式与发布剥离（默认/`--release` 无 HMR bootstrap/source map，`--hmr` 与 `--release` 互斥）、opt-in Windows 真实窗口 HMR smoke（成功/失败回滚/焦点滚动输入回归）与 opt-in 长稳/内存指标（M4，见 [`phase5-m4-validation.md`](./notes/phase5-m4-validation.md)）。后续方向（原生 DevTools 面板/overlay、正式路由/storage 包、通用 Context、hook-slot 状态迁移等）见 Phase 6 / Backlog；M1–M4 opt-in HMR 边界（state cell 仅顶层直接命名 `signal()`、样式仅内联静态 literal、无原生 DevTools 面板、不打包 `mygoui-tsx`、HMR 树 host 动态标记回退等）见各验证记录。

#### 前置依赖

- **Instance store / Provider**：M2 已实现（Go `Instance.Store()` + TSX `createStore`/`StoreProvider`/`useStore`，跨 HMR/Reload 保留、版本/迁移/`resetOn`/诊断/Close 清理）；`defineDevState` 兼容保留为独立粗粒度 Reload 快照；
- **模块依赖图与稳定模块标识**：M1 已实现稳定相对模块 ID/hash/initHash/组件元数据/本地 deps 与增量 factory payload；M2 已实现依赖图向上失效传播、`hot.accept`/`dispose`/`data` 边界与结果字段；
- **路由/导航抽象**：当前仍无正式路由包；M2 以 Instance store + `StoreProvider` 承载可序列化 `{page, stack}` 导航状态并在 HMR/Reload 后保留（测试覆盖）；独立路由包留 Phase 6/Backlog；
- **Dev Bridge 与 Reload 契约**：Phase 4 的整 Session Reload/DevBridge 行为作为回退保留；M4 已实现 `Host.Apply` 优先 `HotUpdate`/失败回退 `Reload`、CLI `dev --hmr` 增量通知与 schema v1；
- **source map 链路**：M3 已实现 HMR 构建 source map、模块注册携带 map/偏移与运行时 VLQ 反查；DevMode 错误卡片/`Instance.Err()` 可映射 TSX 位置，Release 不映射/不泄露；默认 legacy 构建仍不输出 source map；
- **Phase 5 预研**：同 Runtime 模块注册表 + 组件 proxy 的设计、moejs `v0.1.1` 能力证据与最小 Spike 见 [`notes/phase5-hmr-design.md`](./notes/phase5-hmr-design.md)；M2 已落地组件树复用/状态单元/store/依赖传播（见 [`notes/phase5-m2-validation.md`](./notes/phase5-m2-validation.md)）。

#### 范围与交付物

| 工作项 | 内容 |
| --- | --- |
| **细粒度模块热替换** | 模块依赖图；按模块边界执行 accept/dispose；仅替换受影响组件/模块；未受影响实例、节点与状态保留 |
| **状态与路由/store 保持** | 保留显式声明的 signal/store/Instance store 状态与可序列化路由状态；明确默认重置项与迁移/版本冲突处理规则；提供 opt-out/重置入口 |
| **样式快刷** | 仅样式/Token 变化时快速替换样式 bundle 与主题，不重建节点树与 JS 状态 |
| **DevTools（基础）** | 组件树/节点统计、signal 与 effect 概览、实例状态/错误/Reload 历史、性能与资源计数查看（开发期 opt-in，不默认进入发布构建） |
| **Source map** | 编译产物输出 source map；错误卡片与 `Instance.Err()` 栈支持映射回 TSX 文件/行列；IDE/调试工作流文档 |
| **开发工作流完善** | 开发服务器/构建器接入模板、HMR 失败回退、连接断开恢复、多实例热替换隔离、编辑器保存与快速刷新流程 |
| **测试与长稳** | HMR 循环（编辑-接受-清理）无泄漏；状态保持/重置边界回归；样式快刷与 DevTools 无头测试；真实窗口验证 |

#### 退出标准

1. **模块级更新生效**：修改叶子模块时仅替换受影响组件/界面子树，未受影响实例及显式声明的状态保持；accept/dispose 在替换前后各执行一次且无旧 effect/订阅残留。
2. **状态边界明确**：实例 store/Provider、signal/store、路由状态与样式快刷均有文档化保留/重置规则，并有自动化测试覆盖；默认重置项行为与 Phase 4 兼容。
3. **样式快刷**：仅样式变化不重建 JS 状态与节点树，主题/Token 变化可快速刷新。
4. **调试与定位**：source map 将至少 JS 运行时错误栈与编译错误/位置映射回 TSX 源文件；DevTools 基础面板可在开发模式打开并展示节点/状态/错误/性能摘要。
5. **稳定性**：连续 HMR 循环（含失败后回退）无 Handle、goroutine、订阅与图形资源泄漏；Windows 真实窗口验证通过，并明确 macOS/Linux 的验证条件。
6. **文档与发布**：HMR 与开发体验文档、迁移说明与 `CHANGELOG.md` 更新；明确哪些能力是稳定 API、哪些仍是开发期实验能力。

---

### Phase 6 与 Backlog（独立主题）

以下主题作为独立方向规划，不占用 Phase 4/5 核心主线，也不阻塞当前平台阶段：

| 主题 | 说明 |
| --- | --- |
| 可选路由与导航 | 页面/路由栈、历史与转场（可由核心之外的独立包提供） |
| 持久化与 storage 包 | 声明式设置/偏好持久化、状态快照序列化；运行时默认仍由宿主负责持久化 |
| DevTools 进阶 | 性能火焰图/时间线、节点树编辑、热重载时间线与误差分析 |
| 更多组件与生态 | 参考组件库覆盖扩展、第三方组件库接入约定、主题与国际化约定 |
| 分发生态增强 | 签名密钥轮换/吊销策略、多入口/依赖图归档、分发服务集成（核心保留格式与校验基线） |
| 类型绑定增强 | 事件订阅/回调、每调用级超时与并发上限、生成器配置化（首参 `context.Context` 异步 Promise 与生命周期取消已支持） |
| 可选运行时优化 | 原生控制流特化（`ui.Show`/`ui.For`/`ui.DynamicOn`）、动态绑定与内存进一步压缩（以可重复基准证明收益后实施） |
| 跨平台真实验证 | macOS/Linux 真实窗口、GPU 帧率与长稳自动化验证环境 |

---

## 3. 质量门禁与日常工程流程

1. **需求 / 设计变更**：先更新文档（需求 / 架构 / 路线图 / 相关指南），再改代码；不把规划能力写成已支持。
2. **分支与提交**：小步提交，提交信息遵循 Conventional Commits（`feat:`、`fix:`、`docs:`、`refactor:`、`test:`、`chore:`）。
3. **合并前本地检查**（全部 Go-only 工具链）：
   - `go run ./cmd/verify fast`（或按需 `go run ./cmd/verify full`）；
   - `gofmt` / `go vet`；
   - 受影响包的单测与集成测试；JS 单测用 `go test ./packages/core/test ./packages/mygoui-tsx/test -count=1`；涉及并发时运行 `go test -race`；
   - TSX 类型检查（`go tool tsgo -p tsconfig.json` / `tsconfig.typed-bindings.json`）与示例构建（`go build ./examples/...` 或 `go run ./cmd/mygotsx build ...`）；
   - 涉及桥接协议时同步更新 TS 类型、协议校验与文档；
   - 涉及文档时检查相对链接、命令/包名/版本与代码一致（`go run ./cmd/check-drift`）。
4. **依赖升级**：MyGo / moejs / esbuild Go module / `tsgo` tool 升级单独提交并通过完整契约测试，在 `CHANGELOG.md` 说明。
5. **CI 定位**：GitHub Actions CI 仅支持手动触发（`workflow_dispatch`），用于跨平台无头回归；日常开发与发布前按本地命令验证，不要求或等待 CI 自动运行。
6. **阶段收尾**：每个 Phase 完成后更新 README 状态、相关指南、路线图偏差与 `docs/notes/` 验证记录。

## 4. 风险检查点

- **Phase 4 开始前**：确认通用 Dev Bridge 契约与宿主接入方式不绑定特定构建器；完善失败矩阵测试基线。
- **Phase 4 中期**：若换装阶段失败回滚与并发/取消测试复杂度超出预期，优先保证“失败可恢复、不泄漏、诊断清晰”，不牺牲预校验安全。
- **Phase 4 结束前**：混合 Reload 长稳与真实窗口 reload/错误恢复未通过时，不进入 Phase 5。
- **Phase 5 开始前**：Instance store/Provider、模块依赖图、source map 与路由前置设计就绪；明确不兼容破坏性的状态保持边界。（M1 已按设计拆分先行落地模块依赖图/稳定标识/经典脚本/组件 proxy 基础；M2 已落地父子实例/节点树复用、顶层 state cell、Instance store/Provider 与依赖传播。）
- **Phase 5 中期**：若细粒度 HMR 导致生命周期/状态泄漏或语义不可控，回退到模块级整树替换 + 显式 store 保持，不承诺自动信号保留。（M1/M2 已保留默认 `Instance.Reload`、旧产物 capability 回退与 Instance store；M2 验证通过，无泄漏初值与边界见 [`phase5-m2-validation.md`](./notes/phase5-m2-validation.md)；M3 样式快刷/source map/DevTools 已通过无头/竞态/CLI 对称验证，边界见 [`phase5-m3-validation.md`](./notes/phase5-m3-validation.md)。）
- **持续**：大型参考界面的内存预算与性能基准需每次性能改动后复测；不把局部无头结果外推为所有场景保证。

---

## 5. 附录 · 参考实现与示例（独立演进）

以下内容用于验证与展示平台能力，**不属于平台核心路线图，不阻塞 Phase 4/5**；其组件覆盖、示例进度与缺口由各自 README 与 `docs/notes/` 记录。

- **参考组件库**：[`packages/mygoui-tsx`](../packages/mygoui-tsx/README.md)（独立版本与归属声明）：主题 Token / Appearance / `ThemeProvider`、基础展示组件、Headless 行为层与 UIArc 样式层；作为可选组件库独立演进。
- **参考展示示例**：[`examples/mygoui-tsx-gallery`](../examples/mygoui-tsx-gallery/README.md)：展示参考组件库的分区导航、Headless/UIArc 页面、响应式外壳、滚动与主题切换（页面覆盖为部分实现，剩余占位）。
- **宿主集成参考示例**：[`examples/launcher`](../examples/launcher/README.md)：多实例、宿主模块、自定义控件 + stream、Popover、Reload 与性能/长稳 dogfooding。
- **其他参考示例**：[`examples/counter`](../examples/counter/README.md)、[`examples/workbench`](../examples/workbench/README.md)、[`examples/custom-widget`](../examples/custom-widget/README.md)、[`examples/smoke-window`](../examples/smoke-window/README.md)、[`examples/visuals`](../examples/visuals/README.md)、[`examples/typed-bindings`](../examples/typed-bindings/README.md)。

这些参考实现发现的能力缺口记录在 `docs/notes/`（如缺口登记与验证记录）；平台主线优先补齐通用契约、稳定性与开发者体验，参考实现的页面覆盖与业务功能按其自身节奏推进。
