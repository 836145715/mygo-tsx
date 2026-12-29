# 对外文档重构记录（docs-reorg）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 仓库：`D:\mygo-tsx`（`main` 主工作区）
- 性质：**内部开发记录**（非对外契约）
- 范围：仅修改/新增 `README.md` 与 `docs/` 下文档；**未修改代码、测试或配置**；主工作区原有未提交的 `package.json` `packageManager` 改动未触碰、未提交。
- 约束：未运行/等待/触发 GitHub Actions CI，未 `workflow_dispatch`。

## 1. 提交

| 阶段 | 提交 | 说明 |
| --- | --- | --- |
| 1 | `1512b87` `docs(core): rewrite platform positioning and core documents` | `README.md`、`docs/01-requirements.md`、`docs/02-architecture.md`、`docs/03-roadmap.md` |
| 2 | `f4b96ed` `docs(guide): add docs center and developer guides` | `docs/README.md` 与 10 篇新增对外文档 |
| 3 | `docs(notes): update CURRENT and record docs reorganization`（本记录所在提交） | `docs/notes/CURRENT.md`、`docs/notes/docs-reorg.md` |
| 4 | `docs: polish quick start and package map details` | `README.md` 示例补 `ctx`、`docs/getting-started.md` 措辞、`docs/02-architecture.md` 包地图补 `examples/typed-bindings/bindings/` |

## 2. 文件映射与改动摘要

### 2.1 改写

| 文件 | 定位 | 主要改动 |
| --- | --- | --- |
| `README.md` | 项目精简入口 | 重写为通用平台定位（MyGo 通用 TSX 动态 UI 运行时与工具链）；核心特性、快速开始、文档索引、示例与参考组件库入口、当前状态/版本/限制；删除重复旧/新切片叙述与过期数字；明确 CI 仅手动 `workflow_dispatch`；限制区分已支持与 Phase 4/5 规划 |
| `docs/01-requirements.md` | 需求规格 | 重写目的/场景/目标用户；需求重组为运行时/渲染/响应式、TSX 工具链、扩展、热加载、状态生命周期、组件/样式/动画/图形、分发、安全、DX；非功能指标对齐实测并标注未达标项；明确当前 vs 规划（无细粒度 HMR/路由/Instance store/storage/DevTools/source map/异步 typed bindings）；术语表去具体组件库名称 |
| `docs/02-architecture.md` | 架构设计 | 新增“分层与依赖规则”（Runtime Core / Official Extensions / Examples & Reference Libraries，正向依赖描述）；架构总览改为通用 Host Application；更新模块/包地图（含 `bindings/` 对应的 `bindinggen/` + `cmd/mygotsx-bindings`、`compiler/`、`archive/`、`packages/mygoui-tsx` 可选参考组件库、`examples`）；保留并校正协议 v1（含 `registerStyles`/`dynamic`/`rev`/`windowSize` 相关桥接）、线程模型、NodeRecord 渲染器、样式/动画/图形/归档、安全、测试、版本策略、API 摘要与 Phase 0 验证结论；去除防御式句子与具体应用名（`packages/mygoui-tsx` 仅作为可选组件库路径出现） |
| `docs/03-roadmap.md` | 路线图 | Phase 0–3 改为简短“已完成里程碑”摘要并链接历史 notes/CHANGELOG；新增 Phase 4（v0.4）热加载开发闭环与 Phase 5（v0.5）状态保持 HMR 的范围、前置依赖与退出标准；Phase 6/Backlog 独立主题；参考组件库/参考示例（`packages/mygoui-tsx`、`examples/mygoui-tsx-gallery`、`examples/launcher` 等）移至“参考实现与示例”附录并明确不阻塞平台阶段 |
| `docs/notes/CURRENT.md` | 内部交接入口 | 更新为精简当前状态：新文档索引、当前能力/阶段、Phase 4 规划入口；删除两组重复进度快照；保留本地验证命令、开发约定与历史/缺口链接；明确本文件与 notes 为内部记录 |

### 2.2 新增（`docs/` 根目录）

| 文件 | 分类 | 内容 |
| --- | --- | --- |
| `docs/README.md` | 文档中心 | 按 Getting Started / Concepts / Guides / Architecture / Reference / Development / Design Notes 分类索引；notes 内部定位；当前能力与规划速览 |
| `docs/getting-started.md` | Getting Started | Go 宿主 + TSX 页面 + CLI 构建 + `Engine.Load`/`Content`/`Render` + 错误/关闭/诊断 + CLI dev 基本热重载与当前 Reload 语义 |
| `docs/concepts.md` | Concepts | Engine/Instance/Session、生命周期 Reload/Close、响应式 signal/memo/effect、受控值、NodeRecord 渲染与线程边界、扩展点与状态隔离概览 |
| `docs/hot-reload.md` | Guides | 当前 Reload 成功/失败矩阵与回滚边界、宿主与 JS 状态策略、通用 Dev Bridge 概念（规划）、CLI dev 命令/manifest/环境变量/宿主接入、错误叠加层、Phase 4/5 边界、验证清单 |
| `docs/extensions.md` | Concepts | `RegisterModule`、`RegisterService`/typed bindings 与生成器链接、`RegisterWidget`、Stream、可选 `compiler/` 与 `archive/`、安全边界与命名约定 |
| `docs/state-and-persistence.md` | Concepts | 四层状态模型、Instance 隔离与 Engine/宿主共享、Reload/Close 状态矩阵、持久化由宿主负责、Phase 4/5/6 规划与边界 |
| `docs/development.md` | Development | 工程结构、多文件约定、tsconfig 与 VS Code `TS2875` 说明、本地验证命令、构建/热重载流程、调试/脚本、常见排查 |
| `docs/testing-and-performance.md` | Development | 无头 Tester 与真实窗口 smoke 边界、性能基线摘要/测量口径（含未达 2 MiB 目标项）、预算与回归建议、已知限制 |
| `docs/security.md` | Guides | 威胁模型、默认沙箱、资源限制、宿主能力权限边界、compiler 导入限制、图形/Shader 信任、归档签名与限制 |
| `docs/design-rationale.md` | Design Notes | MyGo+moejs、响应式非直接 SolidJS、不用 Tailwind、Goja 取舍、无 WebView、Reload 重建、typed service 同步、compiler 可选、归档信任、规划取舍、参考库独立演进 |
| `docs/faq.md` | Design Notes | 定位、接入/加载、状态/热重载、样式/组件/类型、扩展/后端调用、安全/图形/归档、开发验证常见问答 |
| `docs/notes/docs-reorg.md` | 内部记录 | 本记录 |

保留：`docs/notes/` 原有历史/验证/缺口/性能/审查记录全部保留且链接未删除；`docs/AI_COMPONENT_SPEC.md`、`docs/typed-bindings.md`、`CHANGELOG.md` 未改写（本次未纳入重构范围，内容保持现状）。

## 3. 关键口径校正

- 热重载：当前 `Instance.Reload` 整 Session 重建；**预校验/归档/编译/模块构建失败保留旧 Session**；进入换装后的运行期失败进入错误态、当前不回滚旧视图（避免误写为“任何失败都保留旧界面”）。
- 规划能力明确未实现：通用 Dev Bridge、换装阶段完整回滚、状态快照/注入（Phase 4）；细粒度模块热替换、Instance store/Provider、路由/store 状态保持、样式快刷、DevTools、source map（Phase 5）；路由/持久化/storage 包/异步 typed bindings 等（Backlog）。
- 类型绑定仅同步 JSON 形状；归档无信任库/吊销；样式无 CSS/Tailwind；`Image` 不读本地路径；Shader 自定义源码需显式信任；CI 仅手动触发。
- 参考组件库/参考示例独立演进，不进入核心路线图；对外核心正文不写内部缺口代号/审查编号或具体应用名。

## 4. 检查结果

| 检查 | 命令/方式 | 结果 |
| --- | --- | --- |
| Markdown 相对链接 | 临时 Node 脚本解析所有新增/修改文档中的 Markdown 链接语法相对路径并检查文件存在（含锚点剥离、外链跳过） | 通过：**0 broken**（覆盖 `README.md`、`docs/` 15 篇公开文档、`docs/notes/CURRENT.md` 与本文件，共约 200+ 链接） |
| 禁用关键词/内部代号 | `rg -ni "gallery\|mygoui-tsx\|launcher\|AI 聊天\|插件市场\|不能依赖\|G1[0-9]\|G2[0-9]\|G3[0-9]\|P[0-9]-[0-9]"`（覆盖全部新增/修改公开文档） | 通过：核心正文无命中；仅保留在允许位置——`README.md` 文档索引/示例链接/参考实现、`docs/README.md` 参考组件库入口、`docs/03-roadmap.md` 参考实现附录、`docs/02-architecture.md` 必需的 `packages/mygoui-tsx` 包地图路径；无“不能依赖”类防御句、无 G 系列缺口代号/任务代号 |
| 防御性/应用绑定表述 | 逐篇检查场景与分层表述 | 通用平台定位贯穿；场景只作通用例子；分层规则采用 Runtime Core / Official Extensions / Examples & Reference Libraries 正向表述 |
| 命令/脚本/包名/版本/API 一致性 | 对照 `mygotsx.go`、`protocol/protocol.go`、`archive/archive.go`、`compiler/compiler.go`、`packages/core/index.d.ts`、`packages/*/package.json`、`tsconfig.json`、`package.json`、`docs/notes/CURRENT.md`、`typed-bindings.md` | 已核对：Go API/字段、CLI 选项/env/manifest 字段（含 `MYGO_TSX_RELOAD_MODULE_ID`）、绑定生成器参数、归档 API/错误码、协议版本 `1` / 引擎与 `minEngineVersion` `0.3.0`、依赖版本锁定（MyGo `v1.0.0-beta.17`、moejs `v0.1.1`、esbuild `0.28.2`、TypeScript `7.1.2`、Go 1.27.3、Node 23） |
| 规划/已实现区分 | 检查 Phase 4/5 与已知缺口表述 | 已明确 `Reload` 重建、失败边界、无 HMR/路由/store/storage/DevTools/source map/Promise typed bindings；路线图与指南一致 |
| 代码/配置未改动 | `git status` / 提交范围检查 | 仅 `README.md` 与 `docs/**` 变更；`package.json` 原有未提交 `packageManager` 改动保持工作区未提交状态，未纳入任何提交 |
| CI | 未执行 `workflow_dispatch`、未等待/触发 Actions | 符合约束 |
