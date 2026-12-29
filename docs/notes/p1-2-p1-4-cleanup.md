# P1-2 + P1-4 清理记录（CLI/scripts 拆分与 Go/Gallery 测试整理）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 分支：`836145715/cli-tests-cleanup`（从 `main` 起点 `71ba4f5` 新建；已由合并提交 `86dc0ed` 合并入 `main`，合并/验证记录见 [`merge-p1-cli-tests.md`](./merge-p1-cli-tests.md)）
- 范围：`packages/cli/src/**`、`scripts/**`、Go 根测试与 `examples/mygoui-tsx-gallery` 测试、`internal/testutil`、本记录与对应文档小改。
- 约束：纯模块化/测试整理，不改变 CLI 公共行为、构建产物约定、测试名称/断言/覆盖或运行时功能；不新增依赖；不运行/不等待/触发 CI（未运行 `workflow_dispatch` 或 GitHub Actions）。

## 1. P1-2：CLI 与 scripts 模块拆分

### 1.1 CLI 模块结构（`packages/cli/src/`）

| 文件 | 职责 |
| --- | --- |
| `cli.mjs` | 入口与命令路由（help/`--version`/build/dev/未知命令）、`main` 导出、直接执行保护；`bin/mygo-tsx.mjs` 仍只调用 `main` |
| `args.mjs` | `usage()` 帮助文本与 `parseArgs()` 参数解析（选项、默认值、错误文案原样保留） |
| `build.mjs` | workspace 路径解析（`@mygo-tsx/core`、`jsx-runtime`、`mygoui-tsx`）、esbuild 插件与 `mygo-entry` 虚拟入口包装、`formatBuildError`、`buildOnce`、`runBuild`、协议/元信息头 |
| `dev.mjs` | `runDev`：watch/内容轮询、去抖重建、`--manifest` 原子写入、`--on-reload`/`--on-build` 回调与环境变量、信号清理 |
| `constants.mjs` | `PROTOCOL_VERSION = 1`、`MIN_ENGINE_VERSION = "0.4.0"`、`DEV_BRIDGE_SCHEMA = 1` |
| `bin/mygo-tsx.mjs` | 未改动，入口契约不变 |

- 行为保持：所有命令（`build`/`dev`/`--help`/`--version`/未知命令）、参数（`-o/--outfile/--module-id/--manifest/--on-reload/--on-build` 及 `=` 形式）、环境变量（`MYGO_TSX_ON_RELOAD`/`MYGO_TSX_ON_BUILD`/`MYGO_TSX_RELOAD_*`）、stdout/stderr 文案、manifest `schema:1` 字段与退出码不变。
- 生成物一致性：拆分前后 `mygo-tsx build examples/counter/src/ui.tsx` 产物逐行一致（字节数相同；协议头 `{"protocolVersion":1,"minEngineVersion":"0.4.0"}`）。
- `check:drift` 的 `versions` 检查同步读取拆分后的位置：`packages/cli/src/constants.mjs` 的 `MIN_ENGINE_VERSION`/`PROTOCOL_VERSION` 与 `packages/cli/src/cli.mjs` 的 `--version` 字面量输出；检查项与输出摘要不变。`docs/verification.md` 同步指向新位置。

### 1.2 scripts 模块结构（`scripts/`）

- `check-drift.mjs`：保留 CLI runner（`runDriftChecks`）与全部既有导出函数（经 re-export 兼容 `scripts/check-drift.test.mjs` 及其他调用方），检查实现按职责拆至 `scripts/lib/`：
  - `lib/markdown-links.mjs`：`maskMarkdownCode`/`scanMarkdownLinks`/`resolveMarkdownTarget`/`pathExistsExact`/`collectMarkdownFiles`/`findBrokenMarkdownLinks`。
  - `lib/versions.mjs`：`validateVersionSet`/`collectVersionInfo`（含 CLI 常量与新路径读取）。
  - `lib/gallery-catalog.mjs`：`checkCountPattern`/`checkGalleryCatalog`。
  - `lib/core-virtual.mjs`：`checkCoreVirtual`。
  - `lib/typed-bindings.mjs`：`checkTypedBindings`。
  - `lib/export-parity.mjs`：既有 P0-1 导出面检查保持不变。
  - `lib/repo-root.mjs`：脚本共用仓库根定位。
- `verify.mjs`：保留入口与 `--list`/`--help`/参数错误处理/`parseVerifyArgs` 导出；拆分至：
  - `lib/verify-steps.mjs`：fast/full 步骤表、`usage()`、`gofmt` 检查；步骤顺序、名称、命令文本、超时与环境变量保持原样。
  - `lib/verify-args.mjs`：`parseVerifyArgs`/`selectSteps`。
  - `lib/verify-runner.mjs`：`runStep`/`runVerify`（npm script 执行、输出截断、进度与汇总、`--fail-fast`、full 的 opt-in 提示）。
- `build-core.mjs`：保持原样（生成物同步逻辑未改）。
- `test-core.mjs`/`test-mygoui.mjs`：共用 `lib/bundle-run-test.mjs`（esbuild 打包到临时 ESM、Node 继承 stdio 执行、清理临时文件），保留原有入口/插件/退出码与输出。
- 兼容性：`package.json` scripts 无需改动；`node scripts/verify.mjs --list`（fast/full）输出与拆分前一致；`node scripts/check-drift.mjs` 6 项检查输出与拆分前一致；`node --test scripts/check-drift.test.mjs` 9/9 通过（测试文件未改，经 `check-drift.mjs` re-export 覆盖兼容）。

## 2. P1-4：Go / Gallery 测试整理

### 2.1 文件移动

| 移动内容 | 原位置 | 新位置 | 说明 |
| --- | --- | --- | --- |
| `TestCLIDevWatchRebuildNotifyManifest` | `phase2_reload_errors_test.go` | `cli_dev_test.go`（`package mygotsx`） | 测试名、步骤、30s 条件等待、回调重试、Windows `taskkill` 清理与断言均保持；仅将诊断读取改为共享 helper |
| `galleryClient`/`galleryTree`/`galleryWindow`/`galleryNode`/`galleryLogs`/`galleryEnv` 及 automation 协议方法 | `examples/mygoui-tsx-gallery/smoke_test.go` | `examples/mygoui-tsx-gallery/automation_client_test.go`（`package main`） | `TestRealWindowGallery` 仍在 `smoke_test.go`，`MYGO_TSX_GALLERY_WINDOW=1` opt-in skip 行为不变 |

### 2.2 helper 去重/归并

| 原 helper | 处理 |
| --- | --- |
| `readFileMaybe`（`phase2_reload_errors_test.go`）与 `p4ReadFileMaybe`（`phase4_devbridge_test.go`） | 统一为 `internal/testutil.ReadFileMaybe`，由 `cli_dev_test.go` 与 `phase4_devbridge_test.go` 共用；删除两份本地实现 |
| `rewriteArchiveEntry`（`phase3_archive_test.go`）与 `rewriteZipEntry`（`phase4_reload_contract_test.go`） | 归并为 `test_helpers_test.go` 的 `rewriteZipEntry`，两处调用统一使用；删除重复实现与对应未使用导入 |
| `waitFrameUntil`（`mygotsx_integration_test.go`） | 删除，调用点改用既有 `waitCond`（经 `internal/testwait.Wait`，同样 3s 预算） |
| `waitText`（`mygotsx_lifecycle_test.go`） | 删除手写轮询循环，保留薄封装并委托 `waitCondInternal`（经 `internal/testwait.Wait`，3s 预算/错误语义一致） |
| `waitRenderError`/`waitFind`（`phase3_graphics_test.go`） | 集中到 `test_helpers_test.go`；`waitFind` 复用 `waitCond`；`waitRenderError` 因需要等待并断言 `*protocol.RenderError`（不能使用遇错即失败的 `testwait.Wait`）保留自定义循环并注明原因 |

- 覆盖核对：整理前后 Go `func Test...` 名称集合一致（208 个测试函数，无缺失/新增）；未改动任何断言与测试逻辑。
- 连接/清理：新 helper 文件均带 `package` 与必要导入，Go 根测试、Gallery 测试、`go vet ./...`、`gofmt -l .` 通过。

## 3. 验证结果（本地执行，未触发 CI）

- `npm ci`：已执行（安装/校验 7 个包，无漏洞）。
- `npm run verify`（fast）：**10/10 通过**（总耗时 22.46s；typecheck、typed-bindings-typecheck、core-tests、mygoui-tests、drift-tests、bindings-check、go-vet、gofmt、go-build-examples、go-core-tests）。
- `npm run verify:full`：**14/14 通过**（最终复跑总耗时 90.17s；drift、typecheck、typed-bindings-typecheck、core-tests、mygoui-tests、drift-tests、bindings-check、go-build-examples、build-examples、go-vet、gofmt、go-test-all、gallery-headless、go-race）。
  - 首次运行在补本记录前因 `CURRENT.md` 临时链接缺失导致 `drift` 失败（随后已创建本文件修复）；同次全量并行下 `TestCLIDevGenericBuildNotificationsAndManifestSchema` 偶发 15s marker 等待超时（见 §4）。修复链接后单独 `-count=3` 复跑 `TestCLIDevGenericBuildNotificationsAndManifestSchema` 与 `TestCLIDevWatchRebuildNotifyManifest` 均 3/3 通过，再跑 `verify:full` 14/14 通过。
- `npm run check:drift`：6/6 通过（core-virtual、typed-bindings、versions、gallery-catalog、export-parity、markdown-links；64 个 Markdown 文件 0 broken）。
- `npm run test:drift`：`node --test scripts/check-drift.test.mjs` 9/9 通过。
- `npm run build:examples`：通过（含 9 个示例及 typed-bindings；作为 `verify:full` 步骤通过）。
- `npm run test:core` / `npm run test:mygoui` / `npm run typecheck:examples` / `npm run typecheck:typed-bindings`：通过（另作为 `verify` / `verify:full` 步骤通过）。
- `go test ./... -count=1 -timeout 300s`（`CGO_ENABLED=0`）：通过（作为 `verify:full` 的 `go-test-all` 步骤，16.55s）。
- `go test -race ./... -count=1 -timeout 480s`（`CGO_ENABLED=1`）：通过（作为 `verify:full` 的 `go-race` 步骤，49.96s）。
- `go vet ./...` / `gofmt -l .`：通过（无输出）。
- Gallery 无头：`CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1` 通过（`gallery-headless` 步骤，6.64s）。
- 构建产物对比：`node packages/cli/bin/mygo-tsx.mjs build examples/counter/src/ui.tsx --outfile <temp>` 拆分前后输出逐行差异为空（37780 bytes，protocol 1）。
- 测试名称核对：整理前后 Go 顶层 `Test*` 名称集合均为 208 个，无缺失/新增/重命名。

## 4. 遗留项与说明

- 未改动 `packages/mygoui-tsx`、`packages/core`、`adapter/mygo`、`mygotsx.go`、`reconciler` 等无关区域；未合并或推送 `main`。
- 未新增 JS CLI 单元测试框架；CLI 行为继续由现有 Go 集成测试（`cli_dev_test.go` 与 `phase4_devbridge_test.go`）及实际 `mygo-tsx build` 产物对比验证。
- `waitRenderError` 仍保留自定义错误等待循环（原因见 §2.2）；未扩展 `internal/testwait` 的返回值/错误期望 API，避免影响既有示例测试语义。
- 已知 `verify:full` 的高并发全量并行运行下 `TestCLIDevGenericBuildNotificationsAndManifestSchema` 偶发 15s marker 等待超时（历史记录已提及；本次首次 `verify:full` 在高负载复现一次，manifest 已为 generation 1/ok=true 而 on-build marker 尚未写盘）。该测试逻辑/断言/超时本次未改；单独 `-count=3` 与后续 `verify:full` 复跑均稳定通过。合并入 `main` 后已在 `phase4_devbridge_test.go` 将该用例三处 marker 等待统一提升到 30s（与 `TestCLIDevWatchRebuildNotifyManifest` 一致），并复跑 `-count=5` 稳定通过，详见 [`merge-p1-cli-tests.md`](./merge-p1-cli-tests.md)。
