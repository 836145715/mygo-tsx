# docs/notes 历史记录索引

> **内部索引**：`docs/notes/` 只保留交接入口 [`CURRENT.md`](./CURRENT.md)、活缺口登记 [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md) 与本索引。下列 **48 篇历史记录已从工作区移除**以精简文档树（另有本次合并的 2 篇代码分支新记录摘要见 §9，同样已移出工作区，共 50 篇）；原文多为一次性阶段/验证/合并/审计过程（含 Node 时代旧命令），**完整保留在 git 历史，未改写历史**。当前结论以活文档与 [`CHANGELOG.md`](../../CHANGELOG.md) 为准。

## 如何找回删除的记录

删除提交：`0149207`（`docs: slim notes index and remove historical records`）。

对任意文件名 `<name>`（如 `phase5-m2-validation.md`）：

```sh
git log --follow -- docs/notes/<name>.md          # 删除前最后一次内容提交
git show <commit>^:docs/notes/<name>.md           # 完整原文
git log --all --full-history -- docs/notes/<name>.md
```

旧记录中的 npm/Node/tsc/`scripts/*.mjs` 命令属当时环境，已由 Go-only 工具链取代；现用命令见 `verification.md` 与 `development.md`。

## 1. 阶段验证 / 设计（13）

| 记录 | 阶段/日期 | 结论与现承载 |
| --- | --- | --- |
| `phase0-validation.md` | Phase 0 · 2026-12-28 | 依赖、MyGo/moejs API、嵌入/线程/调度与无头 Tester 验证；见 `02-architecture.md`。 |
| `phase1-validation.md` | Phase 1 · 2026-12-28 | MVP 闭环（protocol/runtime/reconciler/adapter/core/CLI）完成；见 [`03-roadmap.md`](../03-roadmap.md)。 |
| `phase2-validation.md` | Phase 2 · 2026-12-28 | 复杂组件、叠加/反馈、无样式原语、扩展、Stream、Reload、错误诊断与 compiler 验证。 |
| `phase3-validation.md` | Phase 3 · 2026-12-28 | 动画、图形逃生舱、归档/Ed25519、DX 诊断与 0.3.0 验证；见 [`CHANGELOG.md`](../../CHANGELOG.md)。 |
| `phase4-validation.md` | Phase 4 · 2026-12-29 | v0.4.0 Reload 回滚、DevBridge v1、错误叠加层、开发状态、指标与真机 smoke；见 `hot-reload.md`。 |
| `phase5-hmr-design.md` | Phase 5 预研 · 2026-12-29 | HMR 方案 A（ESM bootstrap + classic-script + 稳定 proxy）Spike 与 M1–M4 拆分；见 `hot-reload.md`。 |
| `phase5-m1-validation.md` | Phase 5 M1 · 2026-12-29 | 同 Runtime 模块热替换、`--hmr` 产物、kernel/facade、失败回滚；边界见 M2 与 `hot-reload.md`。 |
| `phase5-m2-validation.md` | Phase 5 M2 · 2026-12-29 | 组件/节点树复用、state cell、Instance store/Provider、依赖传播与 hot API、路由状态；见 `hot-reload.md`。 |
| `phase5-m3-validation.md` | Phase 5 M3 · 2026-12-29 | 静态内联样式快刷、DevMode source map 反查、opt-in DevTools JSON 快照；见 `hot-reload.md`。 |
| `phase5-m4-validation.md` | Phase 5 M4 · 2026-12-29 | `dev --hmr` 增量链路、DevBridge v1 + `Host.Apply` 优先 HotUpdate/回退 Reload、发布剥离与真机 smoke；见 `hot-reload.md`。 |
| `phase5-validation.md` | Phase 5 总览 · 2026-12-29 | M1–M4 退出标准对照与摘要，HMR 仍协议 v1、开发期 opt-in；见 [`CHANGELOG.md`](../../CHANGELOG.md)。 |
| `phase5-p0-runtime.md` | Phase 5 P0 · 2026-12-29 | Go 修复：state-cell 注入边界、批次/HotUpdate 原子性、fatal 错误上报；见回归测试。 |
| `phase5-p0-ts-store.md` | Phase 5 P0 · 2026-12-29 | TS 修复：kernel 提交后隔离、store 删除/重置边界、reconcile 异常安全、DevTools 快照；见回归测试。 |

## 2. 合并记录（5）

| 记录 | 日期 | 结论与现承载 |
| --- | --- | --- |
| `merge-dx-binding-verify.md` | 2026-12-29 | `dx-foundation`/`binding-verify` 合并对齐 v0.4，含严格类型门禁；见 `verification.md`。 |
| `merge-p0-refactors.md` | 2026-12-29 | `adapter-split`、`core-split` 无冲突合并；结构见 `02-architecture.md`。 |
| `merge-p1-cli-tests.md` | 2026-12-29 | `cli-tests-cleanup` 合并与 CLI dev marker 超时稳定化；见 `development.md`。 |
| `merge-quickstart-hmr-audit.md` | 2026-12-29 | `hmr-spike`→`code-audit`→`quickstart-api` 合并；见 HMR、[`quickstart/`](../../quickstart/)。 |
| `merge-typed-bindings.md` | 2026-12-29 | typed Go service bindings 实现/生成器/示例/文档合并；见 `typed-bindings.md`。 |

## 3. 重构 / parity / 清理（7）

| 记录 | 日期 | 结论与现承载 |
| --- | --- | --- |
| `p0-1-dts-parity.md` | 2026-12-29 | 补齐 `.d.ts` 可达导出并加导出面 parity 检查；现并入 `cmd/check-drift`，见 `verification.md`。 |
| `p0-2-adapter-split.md` | 2026-12-29 | `adapter/mygo` 按职责拆分，导出/行为不变；见 `02-architecture.md`。 |
| `p0-3-core-split.md` | 2026-12-29 | `packages/core/src/index.ts` 拆为 barrel + 职责模块，行为不变；见 `02-architecture.md`。 |
| `p1-1-mygoui-normalization.md` | 2026-12-29 | `mygoui-tsx` 共享 helpers/hooks 与 uiarc checkbox/toggle 拆分；见 `packages/mygoui-tsx/README.md`。 |
| `p1-2-p1-4-cleanup.md` | 2026-12-29 | CLI/scripts 模块化与 Go/Gallery 测试整理；见 `development.md`。 |
| `p1-3-mygotsx-session-split.md` | 2026-12-29 | `mygotsx.go` 与 `reconciler/session.go` 拆分，导出/测试不变；见 `02-architecture.md`。 |
| `p1-5a-renderer-spike.md` | Phase 1 · 2026-12-28 | 渲染器 NodeRecord 描述符方案 6 项测试通过；已落地 `adapter/mygo`，见 `02-architecture.md`。 |

## 4. 质量 / 性能 / 组织审计（5）

| 记录 | 日期 | 结论与现承载 |
| --- | --- | --- |
| `code-organization-audit.md` | 2026-12-29 | 分层骨架清晰，`adapter/mygo`、core `index.ts`、`.d.ts` 漂移与混放测试为主要结构债；见 [`AGENTS.md`](../../AGENTS.md)。 |
| `code-quality-review.md` | 2026-12-28 | 质量/冗余/性能审查：输入同步竞态、类型/文档不一致、Host 与编译器边界；见 `testing-and-performance.md`。 |
| `code-quality-fixes-round1.md` | 2026-12-29 | 修复 High H-1~H-5、M-1/M-2 与文档/CI 漂移并补回归；见 [`security.md`](../security.md)。 |
| `code-quality-performance-round2.md` | 2026-12-29 | Gallery 边际内存 7.33→3.26 MiB，主题/accent/页面延迟达 NFR-P3；见 `testing-and-performance.md`。 |
| `simplification-round3.md` | 2026-12-29 | 死代码清理、core 源码纳入类型检查、UIArc/Gallery 去重与测试 helper 集中；见 `development.md`。 |

## 5. Typed bindings 验证（3）

| 记录 | 日期 | 结论与现承载 |
| --- | --- | --- |
| `typed-bindings-validation.md` | 2026-12-29 | 运行时注册、静态签名/解码校验、生成器、示例与测试初验；见 `typed-bindings.md`。 |
| `typed-bindings-independent-verification.md` | 2026-12-29 | 独立对抗验证与边界修复（命名指针、`Record` 遮蔽、参数名冲突、非 ASCII 方法名、严格门禁）；见 `typed-bindings.md`。 |
| `typed-bindings-v2-validation.md` | 2026-12-29 | 首参 `context.Context` 异步 Promise、生成器 `Promise<R>` 与取消语义验证；见 `typed-bindings.md`。 |

## 6. Go-only 迁移（5）

| 记录 | 日期 | 结论与现承载 |
| --- | --- | --- |
| `go-only-build-core.md` | 2026-12-29 | `cmd/build-core` 纯 Go esbuild 打包与 moejs 单测运行器取代 Node；见 `development.md`。 |
| `go-only-docs.md` | 2026-12-29 | 删除 npm 元数据、文档/示例 README 改写为 Go-only；见 [`CURRENT.md`](./CURRENT.md)、[`CHANGELOG.md`](../../CHANGELOG.md)。 |
| `go-only-node-removal.md` | 2026-12-29 | 删除 Node CLI，`cmd/mygotsx` 成唯一 CLI，新增 `internal/testcli`；见 `development.md`。 |
| `go-only-verify.md` | 2026-12-29 | `cmd/verify`、drift 检查、`go tool tsgo` 门禁取代 `scripts/**`；见 `verification.md`。 |
| `go-cli-stage1.md` | Go CLI 阶段 1 | `cmd/mygotsx` 按职责实现 build/dev/--hmr/--release/manifest/回调；见 `development.md`。 |

## 7. mygoui-tsx / Gallery 历史验证（5）

| 记录 | 日期 | 结论与现承载 |
| --- | --- | --- |
| `mygoui-tsx-slice-validation.md` | 2026-12-28 | 主题底座 + 5 基础组件 + Gallery 最小切片与运行时缺口修复；见 [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)。 |
| `mygoui-tsx-controls-parity.md` | 2026-12-28 | Headless Controls 组 9 示例行为对齐、差异与测试证据；结论进活缺口登记。 |
| `mygoui-tsx-uiarc-controls-alignment.md` | 2026-12-28 | Headless/UIArc 双层拆分、Token/图标、Gallery 外壳与 Controls 视觉对齐；见 `packages/mygoui-tsx/README.md`。 |
| `mygoui-tsx-gallery-nav-responsive.md` | 2026-12-28 | Gallery Tab 联动侧栏与 `windowSize()` 响应式、定位/zIndex 补齐；见 `examples/mygoui-tsx-gallery/README.md`。 |
| `mygoui-tsx-components-expansion.md` | 2026-12-28 | 滚动条修复（G29）+ 30 新 Headless/UIArc 组件与页映射（39/86、35/121）；见 [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)。 |

## 8. 其他（5）

| 记录 | 日期 | 结论与现承载 |
| --- | --- | --- |
| `dependencies.md` | Phase 0 · 2026-12-28 | 依赖锁定依据（Go 1.27.3、MyGo beta.17、moejs 0.1.1、esbuild 0.28.2）；见 [`CURRENT.md`](./CURRENT.md)。 |
| `docs-reorg.md` | 2026-12-29 | 对外文档中心与指南重构提交记录；见 [`docs/README.md`](../README.md)。 |
| `dogfooding.md` | 2026-12-28 | Launcher dogfooding、性能与长稳验证，修复 2 个库问题；见 `testing-and-performance.md`。 |
| `mygo-api-check.md` | Phase 0 · 2026-12-28 | MyGo beta.17 API 核对与架构初稿修正；见 `02-architecture.md`。 |
| `real-window-smoke.md` | 2026-12-28 | Windows 实机 smoke：GPU 截图、输入/IME、Reload、Close 与错误卡无障碍；见 `testing-and-performance.md`。 |

## 9. 本次合并的代码分支记录摘要（2026-12-30）

三支合并入 `main`：`p1-hardening`（merge `599e9d0`）→ `audit-fixes`（merge `b50d153`）→ `docs-consolidate`（merge `967bfea`，保留精简文档树）。两条代码分支新增的 `phase5-p1-hardening.md` 与 `go-only-audit-fixes.md` 已从工作区移除，摘要如下；原文可从 git 历史找回（整合删除提交见本节末尾）。

| 原记录 | 分支/合并 | 关键结论与现承载 |
| --- | --- | --- |
| `phase5-p1-hardening.md` | `p1-hardening` · merge `599e9d0` | HMR 基线校验：`BuildHMRUpdate` 在 manifest/脚本写入 `baseGeneration`/`prevHashes`，CLI 与核心 kernel 在事务前校验 `baseGeneration == committed`、`generation == base+1`、`prevHashes` 精确匹配，缺失/不匹配/跳代失败并触发 `Host.Apply` 回退 `Reload`；`Instance.HotUpdate`/`ApplyHotUpdateForGeneration` 强制世代账本并校验 kernel 返回世代；`Host.Apply` 互斥串行化、按单调 `Generation` 跳过重放/过期事件（`ErrStaleEvent`）、`FormatResult` 非 nil 错误一律 `ok=false`；`Show`/`For` effect 显式 dispose 并摘除 owner cleanup；`RenderFailures` 覆盖普通组件/`Show`/`For`/HMR proxy 渲染失败；`bridge.d.ts` 对齐与 bridge host parity 测试；`@mygo-tsx/core/hmr` 纳入导出面 parity（3/3）；bridge 19/19。验证证据：`build-core -check`、`check-drift` 6/6、compiler/devbridge/reconciler/drift/core/mygoui/root 定向 tests、分支 `verify full` 14/14（合并后最终 15 步见 §4 验证记录）。现承载：[hot-reload.md](../hot-reload.md)、[verification.md](../verification.md)。 |
| `go-only-audit-fixes.md` | `audit-fixes` · merge `b50d153` | H1 `TransformFSHMR` 接受 `PackageSource`，工作区包模块编译为 `__mygo_pkg__/...` HMR factory 并重写 require；CLI `build --hmr`/`dev --hmr` 传入 `workspacePackages(cwd)`，Gallery/工作区包 HMR 产物可加载渲染。M1 CLI 显式项目根（最近 tsconfig/jsconfig 祖先 → 含入口 cwd → 入口目录）。M2 watcher 仅排除精确 outfile/manifest/`update.<n>.js`/`.map` 及严格位于监听根下的 outDir。M3 assert shim 深比较 Map/Set/Error/symbol/typed array 等、拒绝不支持方法/异步 `doesNotThrow`，测试运行器捕获未处理/挂起 Promise。M4 `verify fast/full` 增加 `go-build-examples-tsx`（Go CLI 构建全部示例 TSX 含 smoke-window）。L1 gallery drift 通过 esbuild Go transform + moejs 实际求值 `catalog.ts` 校验 `TOTAL_*`/映射；L2 `--release` 剥离 fail-closed；L3 Reload 回调成功/失败均设 `MYGO_TSX_RELOAD_MODE=reload`；L4 launcher 文案。边界：`dev` watcher 仍只监听入口目录（`packages/mygoui-tsx` 源码改动仅在入口树重建时带入，不单独监听）；L5 Ubuntu 运行时/CI 验证仍待手动 `workflow_dispatch`。现承载：[hot-reload.md](../hot-reload.md)、[development.md](../development.md)、[verification.md](../verification.md)、[security.md](../security.md)、[extensions.md](../extensions.md)。 |

整合验证（本地，未触发 CI）：`go run ./cmd/build-core -check`、`go run ./cmd/check-drift` 6/6（markdown-links 0 broken）、`go test ./internal/drift/... -count=1`、`go tool tsgo -p tsconfig.json` / `tsconfig.typed-bindings.json`、`go run ./cmd/verify fast` 11/11、`go run ./cmd/verify full` 15/15、`gofmt -l .` 为空、`go vet ./...` 通过。

删除提交：`__INTEGRATION_DELETE_COMMIT__`（`docs: summarize merged branch notes and refresh behavior docs`；移除本次两篇新 note 并补充上述摘要）。

相关活文档：[`CURRENT.md`](./CURRENT.md) · [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md) · [`CHANGELOG.md`](../../CHANGELOG.md) · `hot-reload.md` · `typed-bindings.md` · `verification.md`
