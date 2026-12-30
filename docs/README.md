# mygo-tsx 文档中心

mygo-tsx 是面向 MyGo 的通用 TSX 动态 UI 运行时与工具链，提供原生 TSX 界面开发、运行时 UI 加载与热加载。仓库为 Go-only 工具链（无需 npm / Node / `node_modules` / `tsc`；`@mygo-tsx/core` 等是虚拟模块 / tsconfig `paths` 说明符而非 npm 包）。

**当前状态一句话**：版本 `v0.5.0`（协议 v1，Go-only 工具链），Phase 0–5 已完成；Phase 5 M1–M4 为 **opt-in** 同 Session HMR 能力（`--hmr` / `dev --hmr`，默认与 `--release` 发布产物不携带 HMR/map），详见 [CHANGELOG.md](../CHANGELOG.md) 与 [hot-reload.md](./hot-reload.md)。

## 5 分钟路径

1. [getting-started.md](./getting-started.md)：写最小 TSX 页面 → Go CLI 或 `quickstart` 启动 → 嵌入 MyGo 窗口 → 错误/关闭 → 基础热重载。
2. [concepts.md](./concepts.md)：Engine / Instance / Session、生命周期、响应式、NodeRecord 渲染与扩展点。
3. [AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md)：组件清单、语义 Token 样式、动画/图形、受控值与禁止事项。
4. [development.md](./development.md) 与 [verification.md](./verification.md)：工程结构、Schema/代码生成强制流程、调试与本地验证命令。

## 按任务找文档

| 任务 | 文档 |
| --- | --- |
| 接入、嵌入窗口、quickstart Options、热重载入门 | [getting-started.md](./getting-started.md) |
| 理解对象、线程/生命周期、响应式与渲染模型 | [concepts.md](./concepts.md) · [02-architecture.md](./02-architecture.md) |
| Reload 契约、Dev Bridge、CLI dev/dev --hmr、opt-in HMR 边界 | [hot-reload.md](./hot-reload.md) |
| 状态保持、Instance store/Provider、持久化边界 | [state-and-persistence.md](./state-and-persistence.md) |
| 自定义控件、宿主模块、Stream、compiler、归档、安全 | [extensions.md](./extensions.md) · [security.md](./security.md) |
| Typed Go Service 与 `.d.ts` 生成 | [typed-bindings.md](./typed-bindings.md) |
| 组件/样式规范 | [AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md) |
| Schema 单一来源、生成器与生成物规则（禁止手改生成物） | [schema/README.md](../schema/README.md) · [development.md](./development.md)（§4） |
| 需求、架构、路线图 | [01-requirements.md](./01-requirements.md) · [02-architecture.md](./02-architecture.md) · [03-roadmap.md](./03-roadmap.md) |
| 设计取舍与常见问题 | [design-rationale.md](./design-rationale.md) |
| 本地开发、测试、性能与验证 | [development.md](./development.md) · [testing-and-performance.md](./testing-and-performance.md) · [verification.md](./verification.md) |
| 项目定位、快速开始与当前限制（根入口） | [README.md](../README.md) |
| TypeScript 类型契约与版本历史 | [packages/core/index.d.ts](../packages/core/index.d.ts) · [CHANGELOG.md](../CHANGELOG.md) |
| 参考组件库 | [packages/mygoui-tsx/README.md](../packages/mygoui-tsx/README.md) |

## 内部开发记录

[docs/notes/README.md](./notes/README.md) 是内部记录的唯一索引：包含活跃交接入口 `CURRENT.md`、活的参考库缺口登记 `mygoui-tsx-gaps.md`、每篇历史验证/合并/审计记录的摘要与 git 历史找回方式（历史原文已从工作区移除）。内部记录不构成对外契约。
