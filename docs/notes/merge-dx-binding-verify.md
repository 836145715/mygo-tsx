# 合并 dx-foundation 与 binding-verify 分支到 main 并对齐 v0.4

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 主工作区：`D:\mygo-tsx`（`main`，基线 `08c7272`，v0.4.0）
- 合并分支与提交：
  - `origin/836145715/dx-foundation`（`84b417a`，基线 `69c3f6d`）→ merge `9f6e276` `merge(dx): bring dx-foundation verification and cookbook into main`
  - `origin/836145715/binding-verify`（`a0ff351` + `9a4d65e`，基线 `69c3f6d`）→ merge `c438999` `merge(bindings): bring binding-verify fixes and strict type gate into main`
- 约束：未运行/等待/触发 GitHub Actions CI 或 `workflow_dispatch`；未提交 `node_modules`、构建产物、二进制或大体积证据；真实窗口 opt-in 未运行（当前无交互桌面会话，任务允许 skip）。

## 1. 合并与冲突处理

| 位置 | 冲突/差异 | 处理 |
| --- | --- | --- |
| `package.json` | main 已有 `0.4.0`、`build:dev-state` 与 `build:examples` 串联 9 个示例；dx-foundation 新增 `verify`/`verify:full`/`check:drift`/`test:drift` 并基于 `0.3.0`；binding-verify 新增 `typecheck:typed-bindings`；原有未提交 `packageManager` 行属于主工作区本地改动 | 合并前备份并在合并前还原 `package.json` 到已提交状态；两次 merge 自动合并后语义核对为 `0.4.0` + Phase 4 全部 scripts + dx-foundation 检查/验证 scripts + binding-verify 严格类型门禁；`package-lock.json` 根版本已是 `0.4.0`，无需改动；合并提交完成后把 `packageManager` 行原样恢复为工作区未提交改动（不纳入任何提交） |
| `docs/notes/CURRENT.md` | binding-verify 合并时唯一文本冲突：HEAD 为 Phase 0–4 / v0.4.0 / `phase4-validation.md` 口径；binding-verify 为 Phase 0–3 / v0.3.0 并新增 `typed-bindings-independent-verification.md` 链接 | 取 v0.4.0/Phase 0–4 口径，同时保留 `typed-bindings-independent-verification.md` 链接与历史验证记录，并加入本次 `merge-dx-binding-verify.md` 链接；合并提交 `c438999` |
| `docs/README.md`、`docs/extensions.md`、`docs/hot-reload.md`、`docs/state-and-persistence.md`、`README.md` 等 | 自动合并可能保留旧版本/旧 Reload 语义或缺少新验证入口 | 逐项对齐 v0.4.0：保留 Cookbook/verification 链接与 Phase 4 热加载内容；修正生命周期顺序为“新 Session 预构建先调用新 factory，随后旧 Session 清理”；补充 `verify`/`check:drift`/`typecheck:typed-bindings` 命令入口 |
| `scripts/check-drift.mjs` + 自测 | dx-foundation 的检查逻辑本身已动态读取版本/协议/package-lock/catalog；仅 `Blocks`/`Screens` 摘要硬编码为 0，自测 fixture 仍写 `0.3.0` | 保持动态读取：`versions` 读真实根/core/cli 版本 `0.4.0` 与协议 `1`；`gallery-catalog` 读当前 `39/86` Headless、`35/121` UIArc、`0/22` Blocks、`0/12` Screens 并与 `CURRENT`/两个 README 数字交叉校验；`typed-bindings` 运行生成器 `--check`；`Blocks`/`Screens` 摘要改读 catalog 的 `implemented`；自测版本 fixture 更新到 `0.4.0` 并验证不一致检测 |
| `scripts/verify.mjs` | dx-foundation 的 fast 缺少 typed-bindings 严格类型检查，full 未显式包含 `bindings-check` 且构建说明/opt-in 提示停留在 Phase 4 之前 | fast/full 都新增 `typed-bindings-typecheck`（`tsc -p tsconfig.typed-bindings.json`）与 `bindings-check`（`mygotsx-bindings --check`）；full 的 `build-examples` 覆盖含 `dev-state`/Gallery/typed-bindings 的全部 9 个示例；opt-in 提示补充 Phase 4 混合 Reload 指标与 `MYGO_TSX_PHASE4_METRICS=1` 命令；`docs/verification.md`/Cookbook 同步步骤表 |
| `phase4_devbridge_test.go` | 首次完整 `verify:full` 暴露 Phase 4 新增 `TestCLIDevGenericBuildNotificationsAndManifestSchema` 的时序竞态：测试要求 manifest 恰好 `generation==2`，而 watcher + 内容轮询兜底在某些时序下重复触发已递增到 gen 3，导致条件永远不满足而超时 | 与 `TestCLIDevWatchRebuildNotifyManifest` 的 Phase 4 稳定性增强一致：解析 `--on-build` marker 的成功/失败世代，初始/失败/修复后条件分别改为 `gen >= 1` / `gen >= 1` / `gen >= 2` 并等待对应 marker 记录；不要求观察到瞬时精确 gen 2；`-count=5` 与完整 `verify:full` 复跑通过 |
| `docs/cookbook/*` | dx-foundation 编写时基线为 v0.3/Phase 4 之前：热重载 Cookbook 写“换装失败不回滚/Phase 4 规划”，状态共享写“旧 Session 先清理/无状态快照”，错误诊断与测试缺 v0.4 字段/门禁，README 称当前 v0.3 | 全部按 v0.4.0 实现校正：`hot-reload.md` 改为暂存 Session/回滚/取消/Dev Bridge `--on-build`/`schema:1`/`EnableDevState`；`state-sharing.md` 更新生命周期顺序与显式粗粒度快照；`errors-diagnostics.md` 补 `ReloadError`/`ReloadStatus`/新 Stats 字段/错误叠加层分级；`testing.md` 补严格类型门禁/检查命令/Phase 4 指标；`typed-bindings.md` 补严格类型门禁、生命周期顺序与 BridgeError 边界；`host-modules.md` 同步预构建顺序 |
| `docs/faq.md`、`docs/development.md`、`docs/testing-and-performance.md`、`docs/03-roadmap.md`、`docs/notes/typed-bindings-validation.md` | 仍残留 v0.3 口径、缺少 verify/check-drift/typecheck:typed-bindings 命令、路线图未记独立验证/统一验证/Cookbook、绑定验证记录未体现独立验证修复 | 版本统一 v0.4.0；补充统一验证/严格类型门禁/Phase 4 指标命令与文档入口；验证记录注明独立验证修复（命名指针、`Record` 遮蔽、参数名冲突、严格门禁等）与合并后 9 个示例复验 |

## 2. 保留能力核对

- **Phase 4（v0.4.0）**：`Instance.Reload` 暂存 Session/回滚/取消/结构化 `ReloadError`、`mygotsx/devbridge`、CLI `--on-build`/`--on-reload`/`schema:1` manifest、开发错误叠加层分级、`EnableDevState`/`defineDevState`、Reload 指标与混合长稳、`examples/dev-state`、`TestCLIDevWatchRebuildNotifyManifest` 无固定 sleep 条件等待全部保留。
- **dx-foundation**：`scripts/verify.mjs`、`scripts/check-drift.mjs` + 自测、`docs/verification.md`、`docs/cookbook/` 8 篇 + 索引、`docs/README.md` 链接与新增 npm scripts 全部保留。
- **binding-verify**：10 项边界修复与回归（`bindinggen`/`registry/service.go`/`registry/registry.go`/`mygotsx_service_test.go`/`registry/service_test.go`）、`tsconfig.typed-bindings.json` + `typecheck:typed-bindings`、`docs/notes/typed-bindings-independent-verification.md`、文档修订全部保留，并已通过 v0.4 对齐复验。

## 3. 本地验证结果（未运行 CI）

| 命令 | 结果 |
| --- | --- |
| `npm ci` | 通过（added 7 packages，audited 11 packages，0 vulnerabilities） |
| `npm run check:drift` | 通过 5/5（core-virtual / typed-bindings / versions 0.4.0 + protocol 1 / gallery-catalog 39/86 + 35/121 / markdown-links 0 broken） |
| `npm run test:drift` | 通过 5/5 |
| `npm run verify`（fast） | 通过 9/9（15.18s）：typecheck、typed-bindings-typecheck、core-tests、mygoui-tests、drift-tests、bindings-check、go-vet、gofmt、go-core-tests |
| `npm run verify:full` | 通过 13/13（78.95s）：drift、typecheck、typed-bindings-typecheck、core/mygoui-tests、drift-tests、bindings-check、build-examples、go-vet、gofmt、go-test-all、gallery-headless、go-race（51.83s）；首次运行因上述 Phase 4 CLI dev 测试精确世代竞态失败，修复后复跑通过 |
| `npm run test:core` / `npm run test:mygoui` | 通过（`core tests passed`；theme + component tests passed） |
| `npm run typecheck:examples` / `npm run typecheck:typed-bindings` | 均通过（严格 `skipLibCheck: false` 门禁通过） |
| `go run ./cmd/mygotsx-bindings ... --check` | 通过（`host-bindings.d.ts is up to date`） |
| `npm run build:examples` | 9 个示例全部构建成功：counter 37151、workbench 38184、custom-widget 36376、smoke-window 43693、launcher 41409、visuals 41958、dev-state 36726、gallery 402487、typed-bindings 40699 bytes（protocol 1） |
| `npm run build:core` + `git diff --exit-code runtime/core_virtual.js runtime/jsx_runtime_virtual.js` | 通过，无同步漂移 |
| `CGO_ENABLED=0 go vet ./...` / `gofmt -l .` | 通过（无输出） |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部包通过（含根包、`devbridge`、`bindinggen`、`cmd/mygotsx-bindings`、`registry`、`examples/dev-state` 等） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 全部包通过，无数据竞争 |
| `CGO_ENABLED=0 go test . -run 'TestCLIDevWatchRebuildNotifyManifest\|TestCLIDevGenericBuildNotificationsAndManifestSchema' -count=5 -v` | 全部通过（各 5 次重复均稳定，约 0.43–0.46s / 0.64–0.70s） |
| `CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery ./examples/dev-state ./examples/typed-bindings -count=1` | 全部通过（Gallery 无头、dev-state、typed-bindings） |
| 真实窗口/指标 opt-in | 未运行（无交互桌面会话；默认全量测试中自动 skip） |

## 4. 遗留与说明

- 无冲突遗留；主工作区原有未提交 `package.json` `packageManager` 行按要求恢复为未提交状态。
- `docs/notes/typed-bindings-independent-verification.md` 中记录但未修复的 core 边界（JS 参数转换阶段 BridgeError 缺少 specifier/service 上下文、host 全局 `undefined` 残留、懒实例化等）仍作为后续 Backlog 保留；本次未改 core 语义。
- Phase 5（细粒度状态保持 HMR、模块依赖图/accept-dispose、Instance store/Provider、路由/store 保持、样式快刷、DevTools、source map）与 Phase 6/Backlog 仍维持规划表述，未写成已支持。
- 真实窗口 GPU/IME smoke 需在有桌面会话环境按 `docs/testing-and-performance.md` / `docs/hot-reload.md` 的 opt-in 命令补跑；macOS/Linux 真实窗口仍未在本机验证。
