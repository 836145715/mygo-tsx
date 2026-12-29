# P0-2 / P0-3 重构分支合并记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

> 合并目标：`main`（`5e27e02 fix(types): complete d.ts exports and add export parity check`，含 P0-1 `.d.ts` 补齐与导出面 parity 检查）
> 合并顺序：`836145715/adapter-split` → `836145715/core-split`
> 约束：纯合并与必要对齐，不修改重构语义、不新增功能、不运行/等待/触发 CI。

## 1. 合并提交

| 顺序 | 分支 | 合并提交 | 说明 |
| --- | --- | --- | --- |
| 1 | `origin/836145715/adapter-split`（`5fc9081`） | `00b36fe` | `--no-ff` 无冲突合并；`adapter/mygo` 职责拆分（26 文件）与 `docs/notes/p0-2-adapter-split.md` |
| 2 | `origin/836145715/core-split`（`6a22659`） | `03e12a7` | `--no-ff` 无冲突合并；`packages/core/src/index.ts` 拆为 barrel + 20 个职责模块、`bridge-ops.ts`、`check-drift.mjs` meta 路径更新、重新生成的 `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js`、`docs/notes/p0-3-core-split.md` |
| — | 文档与对齐记录 | 本文件所在提交 | 记录合并、产物核对与验证结果，更新 `docs/notes/CURRENT.md` 索引 |

两次合并均为自动合并，未产生冲突标记，也无需手工选边；`ort` 策略直接保留两侧全部改动。

## 2. 冲突与对齐核对

### 2.1 合并基线与 P0-1 兼容性

- `adapter-split` 基于 P0-1 之前的 `da96d74`，但只改动 `adapter/mygo/**` 与新增 `docs/notes/p0-2-adapter-split.md`，未改动 P0-1 涉及的文件，因此与 `5e27e02` 自动合并无冲突，未丢失 `packages/core/index.d.ts`、`packages/mygoui-tsx/index.d.ts`、`scripts/lib/export-parity.mjs`、`scripts/check-drift.test.mjs`、`docs/notes/p0-1-dts-parity.md`。
- `core-split` 基于 `5e27e02`，其 `scripts/check-drift.mjs` 改动仅为把 `__mygo_tsx_meta__` 读取来源从 `packages/core/src/index.ts` 改为 `packages/core/src/meta.ts`，与 P0-1 的导出面 parity 检查（第 5 步 `export-parity`）并存，合并后 `check-drift.mjs` 同时包含两者。
- 合并顺序为先 `adapter-split` 后 `core-split`，两者文件集合不相交（Go `adapter/mygo/**` 与 `packages/core/src/**` / `runtime/*_virtual.js` / `scripts/check-drift.mjs` / 文档）。

### 2.2 生成物与 export parity 对齐

- `npm run build:core` 重新生成 `runtime/core_virtual.js` 与 `runtime/jsx_runtime_virtual.js` 后，`git diff --exit-code runtime/core_virtual.js runtime/jsx_runtime_virtual.js` 干净，说明 core-split 提交的生成物与合并后的 core 源一致。
- `scripts/lib/export-parity.mjs` 的 `PACKAGE_EXPORT_PARITY_CONFIG` 仍指向 `packages/core/src/index.ts`（现为 barrel，`export * from "./components/*"` 等）与 `packages/core/index.d.ts`；扫描器递归解析 `export *`、命名/类型 re-export，合并后 `npm run check:drift` 的 `export-parity` 结果为 `@mygo-tsx/core 69/147`、`@mygo-tsx/core/jsx-runtime 4/5`、`@mygo-tsx/core bridge 12/12`、`mygoui-tsx 258/258`，与拆分前一致且 0 issues；`npm run test:drift` 9/9（含仓库级 parity 清洁用例与缺失/多余/类型不匹配负例）通过，未因拆分误报或漏报。
- `adapter-split` 的 `docs/notes/p0-2-adapter-split.md` 记录的是合并前 `check:drift 5/5`（P0-1 新增 `export-parity` 之前）；保留其历史记录不改写，合并后 `main` 最新通过数为 **6/6**（新增 `export-parity` 步骤）。
- 两边新增文档均保留：`docs/notes/p0-2-adapter-split.md`、`docs/notes/p0-3-core-split.md`；`docs/notes/p0-1-dts-parity.md` 保持不变。

### 2.3 工作区与未提交改动

- 主工作区原有未提交的 `package.json` `packageManager` 行在合并前用 `git stash push -- package.json` 单独保存（备份文件另存），合并与全量验证后 `git stash pop` 恢复；未纳入任何提交，最终工作区仅保留该未提交修改。
- 合并后检查 `git status` 仅 `M package.json`；`build:examples` / `build:core` 产生的 `dist/` 与测试二进制均为 `.gitignore` 忽略项，未带入提交。

## 3. 本地验证摘要（不运行/不等待 CI）

环境：Windows，Go 1.27.3，Node v23.11.1 / npm 10.9.2；已有 `node_modules` 且 `package-lock.json` 未变，未重新 `npm ci`。

| 命令 | 结果 |
| --- | --- |
| `npm run build:core` + `git diff --exit-code runtime/core_virtual.js runtime/jsx_runtime_virtual.js` | 通过（生成物与 core 源同步，diff 为空） |
| `npm run check:drift` | 6/6 通过（core-virtual、typed-bindings、versions、gallery-catalog、export-parity、markdown-links） |
| `npm run test:drift` | 9/9 测试通过 |
| `npm run test:core` | `core tests passed` |
| `npm run test:mygoui` | 通过（已包含在 verify fast/full） |
| `npm run typecheck:examples` / `npm run typecheck:typed-bindings` | 通过（严格模式门禁） |
| `npm run verify`（fast） | 10/10 通过（68.22s） |
| `npm run verify:full` | 14/14 通过（131.15s：含 `build:examples`、`CGO_ENABLED=0 go test ./... -count=1`、Gallery 无头、`CGO_ENABLED=1 go test -race ./... -count=1`） |
| `go vet ./...` / `gofmt -l .` | 通过（无错误/无输出） |
| 生成器 `mygotsx-bindings --check` | `host-bindings.d.ts up to date`（verify 内 `bindings-check` 通过） |

**未运行/跳过（opt-in）**：真实窗口 smoke（`MYGO_TSX_SMOKE_WINDOW=1`）、真实窗口 Gallery 测试与 Phase 4/Launcher/Gallery metrics 按设计保持 opt-in 未启用；无交互桌面环境下相关测试 skip，与既有验证口径一致。

## 4. 遗留项

- 无阻塞遗留；两侧重构语义均未改动，`adapter/mygo` 公开 API 42/42 与 core 公开导出 69/69（运行时 66 个 + 3 个 type-only）保持不变。
- `adapter/mygo` 拆分后保留的 `headless_helpers.go`、`adapter_test.go` 以及 core 拆分后 `packages/core/src/host/mount.ts` 的 `mountHostEntry` 大函数按 `p0-2`/`p0-3` note 记录留待后续独立重构。
- 原有未提交的 `package.json` `packageManager` 行按要求继续保持未提交。
