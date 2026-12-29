# P1 CLI/scripts 拆分与测试整理合并记录（`cli-tests-cleanup` → `main`）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 合并提交：`86dc0ed`（`merge: bring cli-tests-cleanup (P1-2/P1-4) into main`，`--no-ff`）
- 来源：`origin/836145715/cli-tests-cleanup`（`5e27936`，提交 `d2efb41`、`165ea8f`、`04c6caf`、`5e27936`），merge-base `71ba4f5`
- `main` 合并前：`faa34e1`（P1-1 mygoui-tsx 归一化与文档）
- 范围：纯合并、冲突整合与 CLI dev marker 高负载等待超时稳定化；不新增功能、不运行/不等待/不触发 CI（未运行 `workflow_dispatch` 或 GitHub Actions）。

## 1. 合并与冲突处理

- 分支与 `main` 仅在 `docs/notes/CURRENT.md` 发生内容冲突；其余文件（CLI `args/build/dev/constants`、scripts `lib/*`、Go/Gallery 测试整理、`internal/testutil`、P1-1 mygoui-tsx 变更、两份 notes）自动合并或独立新增。
- `docs/notes/CURRENT.md` 冲突解决：保留双方有效内容——同时保留 P1-1（[`p1-1-mygoui-normalization.md`](./p1-1-mygoui-normalization.md)）与 P1-2/P1-4（[`p1-2-p1-4-cleanup.md`](./p1-2-p1-4-cleanup.md)）记录链接，并更新当前索引加入本合并记录；目录结构、已完成工作与验证事实合并到最新状态。
- 两份 notes 均保留：`p1-1-mygoui-normalization.md` 保持 P1-1 原始内容；`p1-2-p1-4-cleanup.md` 保持 P1-2/P1-4 原始内容，并补充已合并状态与 marker 超时后续加固说明。
- `package.json` 未提交的 `packageManager` 行：合并前备份为临时 patch；该改动不属于合并/提交内容，全程保持未暂存，合并后仍为唯一未提交改动。

## 2. 模块化与检查项核对

- CLI 拆分保留：`packages/cli/src/{cli,args,build,dev,constants}.mjs`，入口 `bin/mygo-tsx.mjs` 不变。
- scripts 拆分保留：`scripts/check-drift.mjs` 与 `scripts/verify.mjs` 入口/导出兼容；实现位于 `scripts/lib/{markdown-links,versions,gallery-catalog,core-virtual,typed-bindings,export-parity,repo-root,verify-steps,verify-args,verify-runner,bundle-run-test}.mjs`。
- 检查项完整：`check:drift` 6 项（core-virtual、typed-bindings、versions、gallery-catalog、export-parity、markdown-links）；`test:drift` 9/9；`verify` fast 10 步与 `verify:full` 14 步均包含 typed-bindings strict gate、bindings `--check`、quickstart/compiler 编译测试等既有步骤；`export-parity` 含 mygoui-tsx 258/258。
- Go 测试名核对：合并后顶层 `func Test*` 仍为 208 个，与 P1-4 整理前一致，无缺失/重命名。

## 3. Marker 等待稳定化

- 合并后 `TestCLIDevGenericBuildNotificationsAndManifestSchema` 的三处 on-build marker 等待从 15s 提升到 30s，与 `TestCLIDevWatchRebuildNotifyManifest` 的 30s 预算一致；原因是 marker 由独立 Node 回调进程写入，并行 `go test ./...` 高负载下启动可能被延迟，而 manifest 已写入 generation/ok。仅改等待超时，不改断言、步骤与测试逻辑。
- 相关 CLI dev 测试稳定性：`TestCLIDevGenericBuildNotificationsAndManifestSchema` 与 `TestCLIDevWatchRebuildNotifyManifest` 普通模式 `-count=5` 通过（5.59s）；`-race -count=5` 通过（6.66s）。

## 4. 本地验证（未触发 CI）

- `npm run verify`（fast）：**10/10 通过**（typecheck、typed-bindings-typecheck、core-tests、mygoui-tests、drift-tests、bindings-check、go-vet、gofmt、go-build-examples、go-core-tests，约 20s）。
- `npm run verify:full`：**14/14 通过**（drift、typecheck、typed-bindings-typecheck、core-tests、mygoui-tests、drift-tests、bindings-check、go-build-examples、build-examples、go-vet、gofmt、go-test-all、gallery-headless、go-race；最终复跑 74.63s，其中 go-test-all 12.27s、gallery-headless 6.52s、go-race 45.46s）。
- `npm run check:drift`：**6/6 通过**（`core-virtual`、`typed-bindings`、`versions` 0.4.0/protocol 1、`gallery-catalog`、`export-parity` core 69/147 + jsx-runtime 4/5 + bridge 12/12 + mygoui-tsx 258/258、`markdown-links` 66 文件 0 broken）。
- `npm run test:drift`：**9/9 通过**。
- `npm run test:core`、`npm run test:mygoui`、`npm run typecheck:examples`、`npm run typecheck:typed-bindings`、`npm run build:examples`：通过。
- `CGO_ENABLED=0 go test ./... -count=1`：通过（verify:full `go-test-all` 步骤）。
- `CGO_ENABLED=1 go test -race ./... -count=1`：通过（verify:full `go-race` 步骤）。
- `go vet ./...`：通过；`gofmt -l .`：无输出。
- Gallery 无头：`CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1` 通过（verify:full `gallery-headless` 步骤）。
- `npm ci`：未重复执行（依赖已按现有 lock 安装且全部验证通过，无新增依赖）。
- Opt-in 未运行（按默认 skip 并在 verify:full 输出提示）：Phase 4 metrics、Launcher metrics、Gallery metrics、真实窗口 smoke（`MYGO_TSX_SMOKE_WINDOW=1` / `MYGO_TSX_GALLERY_WINDOW=1` 等）。

## 5. 遗留

- 无功能性遗留；仅保留 `package.json` 未提交 `packageManager` 行（按约定不提交）。
- 真实窗口/指标 opt-in 检查需桌面环境或显式指标开关，本次未运行。
