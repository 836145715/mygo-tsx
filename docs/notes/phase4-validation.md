# Phase 4 · UI 热重载开发闭环验证记录（v0.4.0）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-29 |
| 环境 | Windows 11 amd64 桌面实机；Go 1.27.3；Node v23.11.1；npm 10.9.2；MyGo `v1.0.0-beta.17`；moejs `v0.1.1`；esbuild `0.28.2`；TypeScript `7.1.2` |
| 版本 | v0.4.0（协议 v1；`protocol.EngineVersion` / CLI `minEngineVersion` / `@mygo-tsx/core` meta 统一 `0.4.0`） |
| 关联文档 | [`03-roadmap.md`](../03-roadmap.md)、[`hot-reload.md`](../hot-reload.md)、[`state-and-persistence.md`](../state-and-persistence.md)、[`extensions.md`](../extensions.md)、[`testing-and-performance.md`](../testing-and-performance.md)、[`merge-dx-binding-verify.md`](./merge-dx-binding-verify.md) |
| 边界 | 本地无头/竞态/长稳与 Windows 真实窗口 smoke 已执行；**未运行/等待 GitHub Actions CI**；macOS/Linux 真实窗口未在本机验证 |

## 1. 工作项完成核对

| 工作项 | 状态 | 交付位置与说明 |
| --- | --- | --- |
| **热加载契约** | 完成 | `mygotsx.go` `Instance.Reload` 两阶段换装：预校验/归档/元信息/模块/编译/取消/状态/暂存新 Session/Mount 失败均回滚保留旧 Session 与 UI；旧 UI cleanup 仍先于新初始批次入队；`Reload/Close` 生命周期锁支持 `ctx` 取消；提交后新 Session `SetOnError` 切回实例 live error handler。`protocol/errors.go` 新增 `ReloadError`（Stage/Attempt/Generation/Err）、阶段常量与 `ReloadStageOf`；`docs/hot-reload.md` 第 2 节与 Go doc 注释一致。 |
| **通用 Dev Bridge** | 完成 | 新增 `mygotsx/devbridge` 包：`Event` schema v1（`schema`/`generation`/`ok`/`outfile`/`entry`/`moduleId`/`builtAt`/`error`）、`Event.Validate`/`Decode`/`Encode`/`WriteManifest`、`Bus`（`OnBuild` 回调 + `Subscribe` 缓冲通道）、`FileWatcher`、`Host.Apply`（`ok:false` 不调用 Reload 并返回结构化 `CompileError`）。`mygo-tsx dev` 为首个接入方（manifest `schema:1` + `--on-build` 双态通知 + `--on-reload` 成功通知）；`TestDevBridgeCustomBuilderWithoutCLI` 验证无 CLI 自定义构建器 → `FileWatcher` → `Bus` → `Host.Apply` → `Instance.Reload` 第二路径。 |
| **Reload 稳定性与错误回滚** | 完成 | `phase4_reload_contract_test.go` 失败矩阵覆盖源码读取、归档校验篡改、meta 错误、模块工厂构建错误、编译错误、取消（前置/暂存阶段）、新 Session 创建失败（顶层抛错）、Mount 失败、宿主状态导出/导入失败、重复成功/失败混合与恢复、并发 Reload 与 Reload/Close 竞态；错误均含结构化 `ReloadError.Stage`/原始错误类型/`CodeOf` 透传。 |
| **开发错误叠加层** | 完成 | `adapter/mygo` 原生错误卡片保留标题/消息/“重新加载”可访问名称；DevMode 显示错误类别、节点/组件路径/属性、编译位置、阶段/栈、超时/内存、`重载: 世代 N · 尝试 A（成功/失败/回滚）`、最近成功/失败 Reload；Release 降级为类别与紧凑 Reload 摘要。无头测试 `TestReloadErrorOverlayDevAndReleaseModes`；真实窗口 `TestRealWindowSmoke` 在 DevMode 失败卡片断言上下文与按钮并通过截图采集。 |
| **状态快照/注入** | 完成（粗粒度、可选） | Go API：`DevStateSnapshot`、`DevStateHooks`、`Instance.EnableDevState`/`DisableDevState`/`ExportDevState`/`RestoreDevState`；core `defineDevState({snapshot, restore})` 与内部 hook（CLI/compiler 产物导出 `__mygo_export_dev_state`/`__mygo_restore_dev_state`）；示例 `examples/dev-state` + 无头测试；`phase4_state_snapshot_test.go` 验证宿主状态 + JS 状态跨 Reload 恢复、手动导出/注入、`DisableDevState` 重置、导出/导入失败回滚。文档明确边界与不承诺项，与 `state-and-persistence.md` 对齐。 |
| **指标与泄漏测试** | 完成 | `InstanceStats` 增补 `Generation`/`ReloadAttempts`/`ReloadSuccesses`/`ReloadFailures`/`ReloadRollbacks`/`LiveShaders`；`InstanceDiagnostics.Reload` 与 `Instance.ReloadStatus()`；`phase4_metrics_test.go` 混合成功/失败/取消长稳测试验证 Handle、goroutine、Stream 订阅、Widget disposer、Canvas/Shader 资源；提供 `MYGO_TSX_PHASE4_METRICS=1` 可重复 opt-in 记录。 |
| **真实窗口验证** | 完成（Windows） | `examples/smoke-window` 新增 `Reload Fail Mount` 回滚、连续 3 次重复 Reload、DevMode 错误叠加层上下文断言；既有 Reload Good/Broken、错误卡“重新加载”、IME/输入/交互、Close Instance/Wait、Close Window 不回归。Windows 实机 `MYGO_TSX_SMOKE_WINDOW=1` 通过；macOS/Linux 需有桌面会话时按同一命令验证。 |
| **文档/示例/版本** | 完成 | 更新 `docs/hot-reload.md`、`getting-started.md`、`development.md`、`state-and-persistence.md`、`extensions.md`、`02-architecture.md`、`testing-and-performance.md`、`03-roadmap.md`、`01-requirements.md`、`docs/README.md`、`README.md`、`docs/notes/CURRENT.md`、`CHANGELOG.md`；新增 `examples/dev-state`；版本统一 `0.4.0`（未打 tag/未发布）。 |

## 2. 退出标准逐条核对（`docs/03-roadmap.md` Phase 4）

| 退出标准 | 证据 | 结论 |
| --- | --- | --- |
| 1. 契约可验证：失败矩阵均有自动化测试，文档与行为一致；预校验/编译保留旧 Session/UI，换装后失败有可恢复隔离/回滚 | `TestReloadFailureMatrixPreservesOldSessionAndUI`（10 子场景）、`TestReloadConcurrentWithCloseAndOtherReloads`、`TestReloadRuntimeErrorAfterSwapUsesLiveErrorHandler`、`TestDevStateFailureStagesPreserveOldSession`；已修复暂存 Session 错误回调未切回 live handler 的缺陷；`docs/hot-reload.md` 第 2 节与 Go doc 对齐 | 满足 |
| 2. 通用接入：Dev Bridge 不依赖单一 CLI；验证 `mygo-tsx dev` 与独立构建/通知路径，区分成功/失败产物 | `devbridge/` 包单测 4 项；`TestCLIDevWatchRebuildNotifyManifest`（成功重建/回调）、`TestCLIDevGenericBuildNotificationsAndManifestSchema`（`--on-build` 成功/失败/schema/上次产物保留）、`TestDevBridgeCustomBuilderWithoutCLI`（无 CLI 构建器 + FileWatcher + Bus + Host.Apply，成功/失败/再次成功） | 满足 |
| 3. 无泄漏与可观测：混合 Reload 长稳后 Handle/goroutine/stream/图形/控件 disposer 无持续增长；可观测 Reload 世代与失败计数 | `TestPhase4MixedReloadStability`、`TestPhase4MetricsOptIn`（见第 4 节数据）；`Stats`/`Diagnostics().Reload`/`ReloadStatus()`/错误卡片 Reload 历史；`TestReloadDiagnosticsJSONShape` | 满足 |
| 4. 开发诊断清晰：开发错误叠加层无头与真实窗口展示结构化上下文并保留可访问名称；“重新加载”恢复最近成功源码 | `TestReloadErrorOverlayDevAndReleaseModes`（DevMode 类别/路径/属性/Reload 历史 + 可访问名称 + 重新加载恢复；Release 降级不泄露内部细节）、`TestReloadRuntimeErrorAfterSwapUsesLiveErrorHandler`、`TestErrorCardReloadButtonAndOtherInstanceUnaffected`、真实窗口 smoke 错误卡步骤 + `06-error-card.png` 截图采集 | 满足 |
| 5. 状态快照/注入有边界：文档明确粗粒度/显式声明，验证至少一组宿主状态与 JS 状态恢复，不描述为完整 HMR | `docs/hot-reload.md` 第 3 节、`docs/state-and-persistence.md` 3.3/4 节、`examples/dev-state`；`TestDevStateSnapshotRestoresDeclaredJSAndHostState`（宿主状态 + JS 信号恢复/手动导出注入/opt-out）、`TestDevStateFailureStagesPreserveOldSession`、core 单测 `defineDevState`；文档与 CHANGELOG 明确不是模块级 HMR | 满足 |
| 6. 真实窗口与文档：Windows 真实窗口 Reload/错误恢复验证通过；示例、快速开始、热加载文档与验证记录同步；未验证平台/边界标注 | `TestRealWindowSmoke` Windows 实机通过（见第 5 节）；文档与示例清单见第 1 节；macOS/Linux 真机与 GPU 帧率、自动 IME 组合限制见第 6 节 | 满足（Windows；其他平台标注未验证） |

## 3. 失败矩阵与结构化错误证据

| 场景 | `ReloadError.Stage` | 内层错误 | 旧 Session/UI | 回滚计数 | 测试 |
| --- | --- | --- | --- | --- | --- |
| 空源码/读取失败 | `source` | `*CompileError` | 保留 | 否 | `matrix/source_read_error` |
| 归档篡改/校验失败 | `archive` | `*archive.Error` | 保留 | 否 | `matrix/archive_verification_error` |
| 缺元信息/协议错误 | `meta` | `*ProtocolError` | 保留 | 否 | `matrix/meta_error` |
| 模块工厂失败 | `module` | `*RuntimeError` | 保留；新宿主 Session 清理执行 | 否 | `matrix/module_build_error` |
| 编译/语法错误 | `compile` | `*CompileError` | 保留 | 否 | `matrix/compile_error` / overlay |
| 提前取消 | `cancel` | `*TimeoutError` | 保留 | 否 | `matrix/canceled_before_start` |
| 暂存阶段取消 | `cancel`/`session` | `*TimeoutError`/`*ReloadError` | 保留 | 视阶段 | `matrix/canceled_during_session_staging_rolls_back` |
| 新 Session 创建失败（顶层抛错） | `session` | `*RuntimeError` | 保留 | 是 | `matrix/new_session_creation_error_rolls_back` |
| Mount 失败 | `mount` | `*RuntimeError` | 保留且可继续交互 | 是 | `matrix/mount_error_rolls_back` |
| 状态导出来源失败 | `state` | 原始错误 | 保留 | 否 | `state/host_export_error` |
| 状态导入失败 | `state` | 原始错误 | 保留 | 是 | `state/host_import_error` |
| 提交后运行期错误 | —（运行期） | `*RuntimeError` | 新 Session 错误卡片；“重新加载”恢复 | — | `TestReloadRuntimeErrorAfterSwapUsesLiveErrorHandler` |

错误包装验证：`errors.As(err, *ReloadError)`、`ReloadStageOf(err)`、`errors.As` 到内层类型、`protocol.CodeOf(err)` 保持原始类别；`Reload` 失败不会改变旧 `Instance.Err()` 或旧 UI。并发：8 个并发 Reload 串行全部成功（Generation 1→9）；12 轮 Reload/Close 竞态无死锁/竞态（允许先 Close 后 Reload 返回 `ErrClosed`）。

## 4. 指标与长稳实测（无头 `ui.NewTester`）

命令：`MYGO_TSX_PHASE4_METRICS=1 CGO_ENABLED=0 go test . -run 'TestPhase4MetricsOptIn|TestPhase4MixedReloadStability' -count=1 -v -timeout 240s`

| 轮次 | 成功/失败（含取消） | Generation | 回滚 | 节点 before→end | Widget created/disposed | goroutine before→after | 结束状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 30（默认全量） | 16 / 18（取消 6） | 17 | 6 | 5→5 | 17/17 | 3→2 | 通过 |
| 120（opt-in） | 52 / 72（取消 24） | 53 | 24 | 5→5 | 53/53 | 3→2 | 通过 |
| 200（opt-in） | 84 / 120（取消 40） | 85 | 40 | 5→5 | 85/85 | 3→2 | 通过 |

每轮循环包含成功 Reload（切换 `mix-A`/`mix-B`）、编译失败、Mount 失败、`ctx` 取消；断言活动视图始终只有 1 个 Widget 订阅、1 个 Canvas、1 个 ShaderBox，Stream 订阅数 ≤1 且最终归零，`LiveCanvases`/`LiveShaders` 仅保留当前视图并在 Close 后归零，`Stats()`/`Diagnostics()` 计数一致；本机 200 轮实测约 0.11s。测试日志行前缀 `PHASE4_MIXED_RELOAD` 可供重复记录。

## 5. 真实窗口验证（Windows 实机）

命令：`MYGO_TSX_SMOKE_WINDOW=1 CGO_ENABLED=0 go test ./examples/smoke-window -run TestRealWindowSmoke -count=1 -v -timeout 180s`

结果：**PASS**（全部步骤通过 / 12.34s，证据输出到临时目录 `.../smoke-phase4/report.json` + 6 PNG captures，未提交大体积证据）。关键结果：

- 窗口创建/初始渲染 44 nodes，启动到可见 `155 ms`（内部 Load `11.54 ms`，window created `59.3 ms`）。
- 成功 Reload（菜单触发）`3.24 ms`，状态重置正确；编译失败 Reload 返回 `reload failed (compile): ...` 且旧 UI/Count 保留；新增 **Reload Fail Mount** 返回含 `mount` 的错误并回滚，旧 Session 仍可 Reset/Increment 交互。
- 连续 3 次重复 Reload 每次成功重置并可继续交互。
- DevMode 错误卡片显示 `界面渲染错误`、消息、`错误类型: runtime`、`重载: 世代 ...`、`最近成功重载:`、`最近失败重载:` 与可访问的 `重新加载` 按钮；点击后恢复到最近成功源码且 `Err()` 清空；`06-error-card.png` 已采集。
- 既有真实输入（Windows SendInput 中文文本）、焦点/键盘/滚动/Popover/Dialog/Menu、Close Instance（`Wait` 排空）、Close Window 与 app report 断言全部通过。
- 空闲采样：working set `100.5 MiB`，private `130.4 MiB`，`10.41% CPU`（1.5s 采样；仍低于测试 25% 上限，本机桌面负载可能影响）。
- 自动中文 IME 组合仍为“尽力验证”：本次 pinyin+Space 未自动合成（`composed=false`），但真实中文文本输入与 Reload 后输入路径通过；限制与 Phase 2 一致。

macOS/Linux 验证条件：需在有桌面会话与 GPU 的实机（或带显示环境的 CI runner）设置 `MYGO_TSX_SMOKE_WINDOW=1` 运行同一命令；跨平台真实窗口、GPU 帧率与系统级 IME 尚未在本机验证。

## 6. 本地验证命令与结果汇总（未运行/等待 CI）

| 命令 | 结果 |
| --- | --- |
| `npm run build:core`（同步 `runtime/*_virtual.js`） | 通过；0.4.0 meta 已同步，无漂移 |
| `npm run test:core` | `core tests passed`（含 `defineDevState` 快照/注入单测） |
| `npm run test:mygoui` | 主题 + 组件测试通过 |
| `npm run typecheck:examples` | `tsc -p tsconfig.json` 通过（含 `examples/dev-state`） |
| `npm run build:examples` | 全部示例构建成功（含 `examples/dev-state/dist/ui.js` 36,726 bytes；`examples/gallery` 402,487 bytes） |
| `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check` | `is up to date` |
| `go vet ./...` / `gofmt -l .` | 无输出 |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部通过（新增 `devbridge`、`examples/dev-state` 等） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 全部通过，无数据竞争（含 CLI dev 通知与 Reload 并发/状态测试） |
| `MYGO_TSX_PHASE4_METRICS=1 CGO_ENABLED=0 go test . -run 'TestPhase4MetricsOptIn|TestPhase4MixedReloadStability' -count=1 -v` | 120/200 轮混合长稳通过（见第 4 节） |
| `MYGO_TSX_SMOKE_WINDOW=1 CGO_ENABLED=0 go test ./examples/smoke-window -run TestRealWindowSmoke -count=1 -v -timeout 180s` | Windows 实机 PASS（见第 5 节） |

未重复运行 `gallery` 真实窗口 smoke（本轮 Phase 4 改动不涉及 Gallery 页面；且桌面输入测试会干扰当前桌面使用）；Gallery 无头/竞态测试在全量测试中通过。未运行/等待 GitHub Actions CI。

## 7. 已知限制与未验证边界

1. **平台**：Windows 11 实机已验证；macOS/Linux 仅无头/竞态回归，无真实窗口验证；GPU 帧时间/长稳未测量。
2. **IME**：真实窗口 smoke 的自动拼音+Space 组合仍可能无法自动上屏（本次 `composed=false`）；真实中文文本 SendInput、焦点、键盘、Reload 后输入路径已验证。
3. **状态快照边界**：`EnableDevState` + `defineDevState` 只恢复显式声明的粗粒度宿主/JS 状态；不保留未声明 signal/模块变量/原生焦点滚动/输入法/路由/store；不承诺自动依赖图或细粒度 HMR。
4. **Dev Bridge 范围**：Bus 通道采用 newest-wins（慢消费者丢弃旧事件）；FileWatcher 采用轮询（默认 50ms）并忽略半写入/非法 JSON；Host 不负责构建器进程管理、去重策略（除 watcher 原始内容去重）或网络传输。
5. **`ReloadError` 兼容性**：Reload 失败错误现在被 `ReloadError` 包装；使用 `errors.As`/`errors.Is`/`protocol.CodeOf`/`ReloadStageOf` 可取得内层结构化错误；`ErrClosed` 仍直接返回。
6. **Release 叠加层**：按 Phase 4 目标降级为类别与紧凑 Reload 摘要，不再显示组件路径/属性/阶段/JS 栈；需要完整诊断时使用 `DevMode: true`。
7. **Phase 5 未实现**：细粒度模块 HMR、模块依赖图、accept/dispose、Instance store/Provider、路由/store 保持、样式快刷、DevTools、source map。
8. **既有 CLI dev 时序**：`TestCLIDevWatchRebuildNotifyManifest` 已去掉固定 200ms sleep，改为等待初始/第 2 代回调标记并放宽超时（30s），修复 `-race` 慢机偶发超时；CLI 监听仍为目录 watcher + 内容轮询兜底，不是增量构建。
9. **工作区保护**：根 `package.json` 原有未提交的 `packageManager` 行保持在工作区未纳入提交；提交中的 `package.json` 只包含版本/示例脚本变更。

## 8. 分阶段提交记录

Phase 4 按 Conventional Commits 分阶段提交并推送 `origin/main`：

- `dcab68a` `feat(reload): harden Instance.Reload with staged swap rollback and dev overlay metrics`
- `326df72` `feat(devbridge,cli): add builder-agnostic dev bridge and build notifications`
- `0fb0794` `feat(state): add explicit coarse-grained dev state snapshot and injection`
- `a9ce42a` `feat(reload): add shader live metric and mixed reload leak stability tests`
- `da8d957` `fix(reload): route post-swap errors to live handler and stabilize dev smoke`
- 后续版本/示例/文档提交见 `git log --oneline`（含 v0.4.0 版本、`examples/dev-state`、文档与本验证记录）。
