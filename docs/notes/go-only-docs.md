# Go-only 工具链文档迁移记录（Workstream 4）

- 日期：2026-12-29
- 范围：删除 npm 元数据；将当前对外文档、示例 README 与内部交接入口改写为 Go-only 工具链；历史 notes 保留为历史并标注 Node 时代命令已被取代。
- 约束：未修改 Go/TS 代码、脚本、workflow、tsconfig 或包源码；未触发/等待 GitHub Actions CI；未合并入 `main`。

## 1. 删除的 npm 元数据

- `package.json`（根，含本地未提交的 `packageManager` 行，随文件一并丢弃）
- `package-lock.json`
- `packages/core/package.json`
- `packages/mygoui-tsx/package.json`
- `packages/cli/package.json`（属于待删除的 Node CLI 目录，按“删除任何 npm package.json/lock”一并移除；其余 `packages/cli` 源码/入口由并行 worker 清理）

仓库当前不存在任何 `package.json` / `package-lock.json`；无 `node_modules` 依赖。

## 2. 文档改写要点

- `@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`@mygo-tsx/core/hmr`、`mygoui-tsx` 在 `README.md`、`docs/README.md`、`getting-started.md`、`quickstart.md`、`concepts.md`、`02-architecture.md`、`development.md`、`faq.md`、`AI_COMPONENT_SPEC.md`、`security.md`、`01-requirements.md` 等文档中明确说明为**虚拟模块 / tsconfig `paths` 类型别名说明符，不是 npm 包**：Go 编译器解析为内嵌虚拟模块（`runtime/*_virtual.js`）或工作区包源码，TypeScript/IDE 通过根 `tsconfig.json` 的 `paths` 映射到 `.d.ts`。
- 命令统一为 Go-only 形态：
  - CLI：`go run ./cmd/mygotsx build <entry> --outfile <out>`（`--release`/`--hmr`/`--module-id`）、`go run ./cmd/mygotsx dev <entry> --outfile <out>`（`--hmr`/`--manifest`/`--on-build`/`--on-reload`）、`go run ./cmd/mygotsx --help/--version`；可 `go build -o bin/mygotsx ./cmd/mygotsx`。
  - 虚拟模块：`go run ./cmd/build-core` / `go run ./cmd/build-core -check`。
  - JS 单测：`go test ./packages/core/test ./packages/mygoui-tsx/test -count=1`（Go + moejs，无 Node）。
  - 类型检查：`go tool tsgo -p tsconfig.json`、`go tool tsgo -p tsconfig.typed-bindings.json`。
  - 统一验证：`go run ./cmd/verify fast|full`；漂移：`go run ./cmd/check-drift`；漂移自测：`go test ./internal/drift/... -count=1`。
  - typed bindings 生成器保持 `go run ./cmd/mygotsx-bindings ...`；示例可 `go build ./examples/...` 编译；真实窗口 opt-in 保持 `MYGO_TSX_*` + `go test ./examples/...`。
- Node 脚本入口（原 `scripts/*.mjs`）不再作为工具链入口，由并行 worker 的 `cmd/build-core` / `cmd/verify` / `cmd/check-drift` 等 Go 命令取代；本分支未触碰 `scripts/`。
- 重写/更新文件：`README.md`、`CHANGELOG.md`（Unreleased Go-only 条目）、`docs/README.md`、`docs/getting-started.md`、`docs/quickstart.md`、`docs/concepts.md`、`docs/02-architecture.md`、`docs/03-roadmap.md`、`docs/01-requirements.md`、`docs/hot-reload.md`、`docs/development.md`、`docs/verification.md`、`docs/testing-and-performance.md`、`docs/extensions.md`、`docs/state-and-persistence.md`、`docs/security.md`、`docs/typed-bindings.md`、`docs/AI_COMPONENT_SPEC.md`、`docs/faq.md`、`docs/design-rationale.md`、`docs/cookbook/*.md`、`examples/*/README.md`、`docs/notes/CURRENT.md`（章节 1–5、7–9 更新为 Go-only 布局/命令并注明 Node 移除）。
- `packages/mygoui-tsx/README.md` 仅更新一处过时的 `@mygo-tsx/cli` 说明为 Go CLI / 工作区包说明符（纯文档；若按严格文件清单不应触碰，可单独回退该行）。
- `docs/notes/` 中 43 篇历史记录（phase/merge/validation/quality/gap/audit 等）保留原始内容作历史证据，并在标题下加入统一说明：其中 npm / Node / `packages/cli` / `tsc` / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代，当前命令见 `docs/development.md`、`docs/verification.md` 与本文。`docs/notes/CURRENT.md` 为当前交接入口，已直接改写而非仅加历史标注。

## 3. 并行 worker 假设（工具链命令形态）

本分支仅改文档与 npm 元数据；以下命令按任务给定的 post-merge 目标状态编写，实际 Go 实现由并行 worker 落地后合并：

- `cmd/build-core`：`go run ./cmd/build-core` / `-check` 生成/校验 `runtime/core_virtual.js` 与 `runtime/jsx_runtime_virtual.js`。
- `cmd/verify`：`go run ./cmd/verify fast|full`，参数 `--list`/`--only`/`--skip`/`--fail-fast`/`--verbose` 与步骤名按原 Node `verify` 语义假设保留；文档中步骤命令已改写为 Go 版本（`go tool tsgo`、`go test ./packages/*/test`、`go test ./internal/drift/...`、Go 示例构建）。
- `cmd/check-drift` + `internal/drift`：`go run ./cmd/check-drift`、`go test ./internal/drift/... -count=1`；`versions` 检查不再读取已删除的 `package*.json`，改读 Go/core 真实版本定义（假设含 `protocol/protocol.go`、`packages/core/src/meta.ts`、`cmd/mygotsx --version` 等）。
- `tsgo`：按任务要求写为 `go tool tsgo -p tsconfig.json` 与 `go tool tsgo -p tsconfig.typed-bindings.json`；假设并行 worker 在 `go.mod` 添加 `tool` 指令锁定 `tsgo`。
- 示例测试（`examples/*/*_test.go`）、`examples/internal/demo` 的构建辅助/错误提示、`examples/launcher` 菜单文案等 Go 源文件仍可能引用 Node CLI/npm；这些不在本分支文件所有权内，由对应代码 worker 同步切换为 Go CLI。

## 4. 验证

- 删除后确认仓库无 `package.json` / `package-lock.json`。
- 对 `README.md`、`docs/`（live 文档）与 `examples/**/README.md` grep `npm|npx|node|tsc|packages/cli|@mygo-tsx/cli|scripts/`：仅保留明确的否定说明（如“不需要 Node/npm/`node_modules`/`tsc`”“不是 npm 包”）与 `go tool tsgo`；无任何指导用户执行 npm/node/tsc/Node 脚本的命令。
- 历史 `docs/notes/*` 均带 Node 时代历史标注；相对 Markdown 链接检查无新增断链（`packages/cli` 删除后无链接指向其文件）。
