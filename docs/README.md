# mygo-tsx 文档中心

**mygo-tsx 是面向 MyGo 的通用 TSX 动态 UI 运行时与工具链**：为 MyGo 应用提供原生 TSX 界面开发能力、高开发效率、运行时 UI 加载与热加载。当前版本 v0.4.0（协议 v1，Go-only 工具链：无需 npm/Node/`node_modules`/`tsc`，`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`mygoui-tsx` 是虚拟模块/tsconfig `paths` 说明符而非 npm 包；Phase 0–4 已完成；Phase 5 M1–M4 为 **Unreleased / opt-in** HMR 能力（未随版本号发布，详见 [CHANGELOG.md](../CHANGELOG.md)）：模块 HMR/组件树复用/state cell/Instance store、静态样式快刷、DevMode source map、opt-in DevTools 快照、Go CLI `dev --hmr` 增量链路、DevBridge schema v1 `Host.Apply` 优先 HotUpdate/回退 Reload、发布剥离与真实窗口 HMR smoke），Phase 6 等后续方向在路线图与各指南中明确区分。

> 文档约定：对外正文以通用平台视角描述；`docs/notes/` 是内部开发记录（历史验证、性能/审查记录、缺口登记与任务记录），用于追溯，不构成对外契约。

## Getting Started

- [快速开始 / 从零接入](./getting-started.md)：Go 宿主 + TSX 页面 + Go CLI（`go run ./cmd/mygotsx`）构建 + `Engine.Load` / `Render` / `Content` + 基础热重载流程。
- [高层入口 quickstart](./quickstart.md)：`mygotsx/quickstart` 的几行启动入口（嵌入式 TSX 源码或预编译产物）、Options、无窗口测试、Dev manifest 监听与源码/预编译取舍。
- [README](../README.md)：项目定位、核心特性、快速命令、示例与参考组件库入口、当前状态与限制。

## Concepts

- [核心概念](./concepts.md)：Engine / Instance / Session、生命周期与 Reload / Close、响应式 signal / memo / effect、NodeRecord 渲染与原生绑定、扩展点概览。
- [扩展机制](./extensions.md)：`RegisterModule`、`RegisterService` / typed bindings、`RegisterWidget`、Stream 数据面、可选 compiler / archive / `devbridge`、显式状态快照与安全边界。
- [状态与持久化](./state-and-persistence.md)：四层状态模型、Instance 隔离与跨 Instance/宿主共享、Reload / Close 状态行为、显式粗粒度状态快照/注入契约、M2 Instance store/Provider 与 HMR 状态边界、M4 工作流/发布状态规则与后续规划。

## Guides

- [UI 热加载与开发工作流](./hot-reload.md)：v0.4 Reload 契约/失败矩阵/回滚/取消、Phase 5 M1–M4 opt-in 同 Session HMR（`--hmr` / `Instance.HotUpdate` / `dev --hmr` / 组件树复用 / state cell / Instance store/Provider / `hot.accept/dispose/data` 依赖传播 / 静态样式快刷 / DevMode source map / opt-in DevTools 快照 / 状态与失败边界）、通用 Dev Bridge schema v1（Event/Bus/FileWatcher/Host.Apply 优先 HotUpdate/回退 Reload）、CLI dev 通知、构建模式与发布剥离、开发错误叠加层、显式状态快照/注入、指标/长稳、真机 smoke 与验证清单。
- [开发指南](./development.md)：Go-only 工程结构、多文件编写约定、虚拟模块/tsconfig 与 VS Code 类型解析、本地验证命令、构建/热重载流程与调试。
- [本地验证入口与漂移检查](./verification.md)：`go run ./cmd/verify fast|full` 统一验证、`go run ./cmd/check-drift` 只读契约/生成物/版本/文档计数/相对链接检查与参数说明。
- [测试与性能](./testing-and-performance.md)：无头 Tester 与真实窗口 smoke 的边界、性能基线摘要与测量口径、预算/回归建议、已知限制。
- [安全模型](./security.md)：威胁模型、沙箱默认权限、内存/超时、宿主能力暴露与校验、compiler 导入限制、Shader 信任、归档签名与限制。

## Cookbook

- [开发 Cookbook 索引](./cookbook/README.md)：按“我要做什么”组织的短配方（最小可用示例、真实 API/示例入口与当前版本限制）。
- 配方：[高层入口 quickstart](./cookbook/quickstart-window.md) · [宿主模块](./cookbook/host-modules.md) · [Typed bindings](./cookbook/typed-bindings.md) · [自定义控件与 Stream](./cookbook/custom-widget-streams.md) · [状态共享](./cookbook/state-sharing.md) · [热重载](./cookbook/hot-reload.md) · [样式与主题](./cookbook/styling-theming.md) · [测试](./cookbook/testing.md) · [错误与诊断](./cookbook/errors-diagnostics.md)

## Architecture

- [需求规格说明书（SRS）](./01-requirements.md)：平台定位、目标用户、平台能力需求、非功能指标、约束与验收标准。
- [架构设计说明书（SAD）](./02-architecture.md)：分层与依赖规则、模块/包地图、线程模型、NodeRecord 渲染器、协议 v1、安全、版本策略与 Phase 0 验证结论。
- [实施路线图](./03-roadmap.md)：已完成里程碑摘要、Phase 4（热重载开发闭环）、Phase 5（状态保持 HMR 与开发体验）、Backlog 与参考实现附录。

## Reference

- [AI 组件规范（组件与用法精简契约）](./AI_COMPONENT_SPEC.md)：组件清单、样式 Token、动画/图形、受控值、扩展约束与禁止事项。
- [Typed Go Service Bindings](./typed-bindings.md)：`RegisterService` 用法、类型映射、生成器 `cmd/mygotsx-bindings`、限制与后续。
- [TypeScript 类型契约](../packages/core/index.d.ts)：`@mygo-tsx/core` 的完整类型声明。
- [变更日志](../CHANGELOG.md)：版本记录与迁移说明。
- [参考组件库](../packages/mygoui-tsx/README.md)：可选独立组件库（主题 Token、Headless 行为层、UIArc 样式层）。

## Development

- [开发指南](./development.md)：Go 工具链构建同步、示例构建、tsgo 类型检查、Go+moejs 单测、竞态与 smoke 开关、常见问题排查。
- [测试与性能](./testing-and-performance.md)：测试分层、命令与性能测量方法。
- [内部开发记录（notes）](./notes/CURRENT.md)：当前交接入口；历史验证、性能/质量记录、缺口与本次文档重构映射见 [`docs/notes/`](./notes/)。

## Design Notes

- [设计取舍与技术选型](./design-rationale.md)：MyGo + moejs、响应式模型、为何不用 Tailwind、Goja 取舍、无 WebView、Reload 默认重建、typed service 同步/异步边界等。
- [常见问题（FAQ）](./faq.md)：接入、状态、热重载、样式、类型、安全与平台相关的常见问答。

## 当前能力与规划速览

| 能力 | 当前状态（v0.4） | 规划 |
| --- | --- | --- |
| TSX 组件、响应式、控制流、动画、图形 | 已支持 | 更多组件/生态见 Phase 6 |
| 预编译产物 / 内存编译 / 签名归档 | 已支持 | 密钥/分发增强见 Backlog |
| Widget / Module / Service / Stream 扩展 | 已支持（typed service 首参 `context.Context` 自动异步 Promise） | 事件订阅/超时策略见 Backlog |
| `Instance.Reload` 整 Session 重建 + 暂存回滚/取消/指标 + 通用 Dev Bridge + 显式粗粒度状态快照/注入 | 已支持（v0.4） | Instance store/Provider 与迁移策略已随 Phase 5 M2 落地（opt-in HMR 配套，见下行与 [state-and-persistence.md](./state-and-persistence.md)）；后续增强见 Phase 6/Backlog |
| 同 Session 模块 HMR、组件树复用、state cell、Instance store/Provider、依赖传播 accept/dispose/data、可序列化路由状态、静态样式快刷、DevMode source map、opt-in DevTools 快照、CLI `dev --hmr` 全链路、DevBridge HotUpdate/Reload fallback、发布剥离、真实窗口 HMR smoke | 已支持（Phase 5 M1–M4，opt-in） | HMR 走 `--hmr`/`dev --hmr` 开发期产物；发布用默认/`--release`（无 HMR/map）；路由由 store 承载（无正式路由包）；值需 JSON 形状，Close 清空；真实窗口 smoke 默认 skip |
| 原生 DevTools 面板/overlay、正式路由包、storage 包、通用 Context、hook-slot 状态迁移、参考包打包进 HMR | 未实现 | Phase 6 / Backlog |
