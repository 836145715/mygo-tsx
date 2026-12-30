# 03 · 实施路线图与验收计划

| 项目 | 内容 |
| --- | --- |
| 产品 | mygo-tsx |
| 当前版本 | v0.5.0（Phase 0–5 已完成；Phase 5 M1/M2/M3/M4 为 opt-in 开发期能力，见 CHANGELOG `[0.5.0]`） |
| 日期 | 2026-12-30 |
| 关联文档 | [01-requirements.md](./01-requirements.md) · [02-architecture.md](./02-architecture.md) · [hot-reload.md](./hot-reload.md) |

本文档聚焦平台主线：已完成阶段以里程碑摘要保留；当前主线为 Phase 6/Backlog（Phase 5 M1–M4 已随 v0.5.0 作为 opt-in 能力交付）。逐项交付、验证记录与历史证据见 [CHANGELOG.md](../CHANGELOG.md) 与内部索引 [docs/notes/README.md](./notes/README.md)；参考组件库与参考示例独立演进，不阻塞平台阶段。

## 1. 已完成里程碑摘要（Phase 0–5）

当前基线 v0.5.0（协议 v1，Go-only 工具链）；Phase 5 M1–M4 为 opt-in 并记录于 CHANGELOG `[0.5.0]`。

| 阶段 | 主题 | 关键成果 |
| --- | --- | --- |
| **Phase 0** | 技术验证与契约确认 | 锁定 MyGo `v1.0.0-beta.17` / moejs `v0.1.1` / Go 1.27.3 / esbuild；核对真实 API、事件循环/内存限制、虚拟模块、`ui.NewTester`、静态元信息与异步关闭 |
| **Phase 1** | 最小闭环 MVP | `Engine`/`Instance` API、协议 v1、moejs 沙箱、Session/Handle、NodeRecord 渲染器、`@mygo-tsx/core` 与 Go CLI、最小示例与无头测试 |
| **Phase 2** | 组件、扩展与热重载基础 | 全套组件、`RegisterWidget`/`Module`、Stream、`compiler/` 内存编译、`Instance.Reload` 基础重建、`dev` 监听/manifest、DevMode/错误卡片 |
| **Phase 3** | 视觉、诊断与分发基线 | 声明式动画、`Svg`/`Canvas`/`ShaderBox`、`.mygopkg` + Ed25519、结构化错误叠层、`Diagnostics()`/扩展 `Stats()` |
| **Phase 4** | UI 热重载开发闭环（v0.4.0） | `Reload` 契约/失败矩阵/暂存回滚/取消并发；`devbridge` + CLI `--on-build`；开发错误叠加层；`EnableDevState`/`defineDevState` 状态快照；Reload 指标与长稳；Windows 真实窗口验证 |
| **Phase 5 M1–M4** | 状态保持 HMR 与开发体验（v0.5.0，opt-in） | M1：`--hmr` bootstrap/注册表、`RunClassicScript`、kernel/proxy/事务回滚、`ApplyHotUpdate`/`HotUpdate`；M2：树复用、state cell、Instance store/Provider、依赖传播；M3：样式快刷、source map、DevTools 快照；M4：`dev --hmr`、DevBridge `Host.Apply`、发布剥离、真实窗口 smoke/长稳 |
| **v0.3 之后** | 绑定能力与质量整理 | Typed Service（`RegisterService` + `mygotsx-bindings`）、参考库/示例扩展、性能/简化、统一 `verify`/`check-drift`（不改变协议 v1 与核心语义） |

当前已实现能力与边界见 [01-requirements.md](./01-requirements.md)、[02-architecture.md](./02-architecture.md)、[hot-reload.md](./hot-reload.md)、[state-and-persistence.md](./state-and-persistence.md) 与 [CHANGELOG.md](../CHANGELOG.md)；历史阶段验证/设计细节摘要见 [docs/notes/README.md](./notes/README.md)。

## 2. 当前主线与后续

### Phase 5（v0.5.0，opt-in）· 状态保持 HMR 与开发体验

**目标**：在 Phase 4 的整 Session Reload 之上提供细粒度模块热替换与开发体验能力，保留未受影响模块/实例的 JS 状态、store 与可序列化路由状态。

**状态**：M1–M4 已实现并验证，均需显式 opt-in；默认/`--release` 构建不包含 HMR bootstrap/source map，默认 `Instance.Reload` 仍是回退路径。能力与应用边界见 [hot-reload.md](./hot-reload.md)：

- 未变模块按 hash 跳过，变化模块重求值；支持 `hot.accept`/`dispose`/`data`、失败事务回滚与旧 UI 保留；
- 组件 proxy + 节点树 reconcile 复用未变节点；顶层 state cell 仅支持顶层直接命名 `signal()`；Instance store 支持版本/迁移/`resetOn`，可序列化路由状态由 store 承载；
- 静态样式快刷仅覆盖静态内联 literal；HMR source map 与 DevTools JSON 快照仅 DevMode 可用；
- 旧 ESM 产物调用 `HotUpdate` 返回 `stage=capability` 并继续走 `Reload`。

**后续方向**（属 Phase 6/Backlog，不视为已支持）：正式路由包、独立 storage 包、通用 Context、hook-slot 状态迁移、原生 DevTools 面板/overlay。工作区包 `mygoui-tsx` 源码已可通过 `TransformFSHMR` 的 `PackageSource` 打包进 HMR 产物（`dev` watcher 仍仅监听入口目录）。

### Phase 6 与 Backlog（独立主题）

以下主题不占用当前主线，也不阻塞平台阶段：

| 主题 | 说明 |
| --- | --- |
| 可选路由与导航 | 页面/路由栈、历史与转场（可由核心之外的独立包提供） |
| 持久化与 storage 包 | 声明式偏好持久化、状态快照序列化（默认仍由宿主负责） |
| DevTools 进阶 | 性能火焰图/时间线、节点树编辑、HMR 时间线与误差分析 |
| 更多组件与生态 | 参考库覆盖扩展、第三方组件库接入约定、主题与国际化 |
| 分发生态增强 | 密钥轮换/吊销、多入口/依赖图归档、分发服务集成 |
| 类型绑定增强 | 事件订阅/回调、每调用级超时与并发上限、生成器配置化 |
| 可选运行时优化 | 原生控制流特化（`ui.Show`/`ui.For`/`ui.DynamicOn`）、动态绑定与内存压缩（以基准证明收益） |
| 跨平台真实验证 | macOS/Linux 真实窗口、GPU 帧率与长稳自动化环境 |

## 3. 质量门禁与日常工程流程

1. **需求/设计变更**：先更新文档再改代码；不把规划能力写成已支持。
2. **分支与提交**：小步提交，遵循 Conventional Commits。
3. **合并前本地检查**（Go-only，详见 [verification.md](./verification.md) 与 [development.md](./development.md)）：`go run ./cmd/verify fast`（按需 `full`）；`gofmt`/`go vet`；受影响测试、JS 单测（`go test ./packages/core/test ./packages/mygoui-tsx/test -count=1`）与并发 `go test -race`；TSX 类型检查（`go tool tsgo`）与示例构建；协议变更同步类型/校验/文档；文档变更跑 `go run ./cmd/check-drift`。
4. **依赖升级**：MyGo/moejs/esbuild 升级单独提交并通过完整契约测试，在 `CHANGELOG.md` 说明。
5. **CI 定位**：GitHub Actions 仅手动触发（`workflow_dispatch`），日常与发布前以本地命令为准。
6. **阶段收尾**：更新 `CHANGELOG.md`、`docs/notes/CURRENT.md`、相关指南与路线图，并在 `docs/notes/README.md` 记录摘要。

## 4. 风险检查点

- **依赖升级**：MyGo beta / moejs alpha 变更单独提交并跑完整契约测试；adapter/runtime 保持薄封装。
- **HMR 语义与回退**：细粒度 HMR 若引入生命周期/状态泄漏或语义不可控，回退到模块级整树替换 + 显式 store 保持；默认 `Instance.Reload` 保持可用且行为兼容。
- **性能与内存**：大型界面内存预算与性能基准每次性能改动后复测；不把局部无头结果外推（口径见 [testing-and-performance.md](./testing-and-performance.md)）。
- **协议兼容**：桥接语义变更同步 `protocol/`、TS 类型与 `protocolVersion`/`minEngineVersion` 策略。

## 5. 附录 · 参考实现与示例（独立演进）

以下内容用于验证与展示平台能力，**不属于平台核心路线图**；进度与缺口按其自身 README 与内部索引推进。

- **参考组件库**：[`packages/mygoui-tsx`](../packages/mygoui-tsx/README.md)：主题 Token/Appearance/`ThemeProvider`、基础展示组件、Headless 行为层与 UIArc 样式层。
- **参考展示示例**：[`examples/mygoui-tsx-gallery`](../examples/mygoui-tsx-gallery/README.md)：分区导航、Headless/UIArc 页面、响应式外壳、滚动与主题切换。
- **宿主集成示例**：[`examples/launcher`](../examples/launcher/README.md)：多实例、宿主模块、自定义控件 + stream、Popover、Reload 与性能/长稳 dogfooding。
- **其他示例**：[`examples/counter`](../examples/counter/README.md)、[`examples/workbench`](../examples/workbench/README.md)、[`examples/custom-widget`](../examples/custom-widget/README.md)、[`examples/custom-theme`](../examples/custom-theme/README.md)、[`examples/smoke-window`](../examples/smoke-window/README.md)、[`examples/visuals`](../examples/visuals/README.md)、[`examples/typed-bindings`](../examples/typed-bindings/README.md)。

参考实现发现的缺口登记在 [docs/notes/README.md](./notes/README.md) 与缺口登记文档中；平台主线优先补齐通用契约、稳定性与开发者体验。
