# quickstart-api / hmr-spike / code-audit 合并记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

> 合并目标：`main`（`167a0b5`，v0.4.0 / 协议 v1，含 typed bindings v2 异步 Promise）
> 合并顺序：`836145715/hmr-spike` → `836145715/code-audit` → `836145715/quickstart-api`

## 1. 合并提交

| 顺序 | 分支 | 合并提交 | 说明 |
| --- | --- | --- | --- |
| 1 | `836145715/hmr-spike` | `d93c4c1` | 无冲突；新增 `experiments/phase5` Spike、`docs/notes/phase5-hmr-design.md` 与 roadmap/hot-reload/CURRENT 链接 |
| 2 | `836145715/code-audit` | `7ade15f` | 无冲突；仅新增 `docs/notes/code-organization-audit.md`（原样保留，未做业务改动） |
| 3 | `836145715/quickstart-api` | `ca48103` | 冲突：`examples/typed-bindings/main.go`、`examples/typed-bindings/README.md`；对齐 `examples/typed-bindings/services.go` |
| — | 文档与对齐记录 | 本文件所在提交 | 记录冲突与验证结果，更新 `docs/notes/CURRENT.md` |

## 2. 冲突与对齐

### 2.1 `examples/typed-bindings/main.go`

- **冲突原因**：main 在 quickstart 分支基线上新增了 typed bindings v2 异步示例，`main.go` 使用 `Engine.Load` + `findUI` + 手动 MyGo 窗口；quickstart 分支把示例迁移到 `//go:embed src/*.tsx` + `quickstart.RunSource`，并把 `registerServices`/`cleanupTracker` 拆到 `services.go`。
- **解决**：采用 quickstart 新入口形态。`main.go` 保留 `embed.FS` 与 `demo.RunSource(source, "src/ui.tsx", quickstart.Options{...})`（由 `internal/demo` 继续支持 `MYGO_TSX_UI` 覆盖为 CLI 预编译产物），删除已由 quickstart 生命周期接管的 `findUI`/手动 `Engine.Load`/窗口循环代码；窗口高度保持 main v2 布局的 940。

### 2.2 `examples/typed-bindings/services.go`

- 非文本冲突，但合并后需对齐：quickstart 新增的 `services.go` 使用 `bindings.NewCalculator(...)`，未记录异步取消事件。
- **解决**：改为 main v2 的 `bindings.NewCalculatorWithHooks(cleanupHook, cancelHook)`，保留 `tracker.record("calculator", id)` 与 `tracker.record("cancel", id)`；`Store` 的 `sess.OnCleanup` 不变。

### 2.3 `examples/typed-bindings/README.md`

- **解决**：合并两侧结构说明——保留 quickstart 的 `main.go` + `services.go`、`RunSource` 嵌入源码与 `MYGO_TSX_UI` 命令；保留 Bindings v2 的异步 `FetchGreeting`/`SlowGreeting`、`Promise<string>` 声明、`Promise.then` 错误处理与 Reload/Close 取消测试说明。

### 2.4 保留的 Bindings v2 内容

以下文件未被 quickstart 分支修改，自动合并后保持 main 的异步版本：

- `examples/typed-bindings/bindings/bindings.go`：`FetchGreeting(ctx, name)`、`SlowGreeting(ctx, name, delayMs)`、`NewCalculatorWithHooks`、`notifyAsyncCancel`。
- `examples/typed-bindings/src/ui.tsx`：异步成功/错误/SlowGreeting 加载态。
- `examples/typed-bindings/src/host-bindings.d.ts`：异步 `Promise<string>` 声明（`mygotsx-bindings --check` 通过）。
- `examples/typed-bindings/typed_bindings_test.go`：无头同步/异步/Reload/Close 取消与多实例隔离测试。

### 2.5 `scripts/verify.mjs` 与 `scripts/check-drift.mjs`

- `scripts/verify.mjs` 自动合并：保留 main 的 typed-bindings 严格类型门禁、`bindings-check`、CLI dev 稳定性相关步骤；合入 quickstart 的 `go-build-examples`（`CGO_ENABLED=0 go build ./examples/...`）、`fast` 核心包测试加入 `./compiler` `./quickstart`，`full` 在 `build:examples` 前执行 fresh example build。
- `scripts/check-drift.mjs` 未改动；期望版本 `0.4.0` / 协议 1、Gallery Headless `39/86`、UIArc `35/121`、typed-bindings `--check` 与文档链接均保持通过（5/5）。

### 2.6 文档

- `README.md`、`docs/getting-started.md`、`docs/development.md`、`docs/quickstart.md`、`docs/cookbook/quickstart-window.md`、`docs/cookbook/README.md`、`docs/README.md`、`docs/02-architecture.md`、`docs/extensions.md`、`docs/security.md`、`docs/verification.md`：保留 quickstart 新入口/嵌入 TSX/`TransformFS` 文档，同时保留 main 的 typed bindings v2 异步 Promise/取消说明与 v0.4.0/协议 v1 口径。
- `docs/notes/CURRENT.md`：合入 quickstart 能力与目录说明、hmr-spike 的 Phase 5 预研链接、main 的 typed bindings v2 状态；补充本合并记录链接。
- `docs/hot-reload.md`、`docs/03-roadmap.md`：保留 quickstart Dev manifest 监听说明与 hmr-spike 的 Phase 5 预研/Spike 链接（仍明确为规划，非当前 API）。
- `docs/notes/code-organization-audit.md`：按 code-audit 分支原样保留。

### 2.7 `compiler/` 与 `quickstart/`

- 保留 quickstart 的 `compiler.TransformFS` / `PackageSource` 与 quickstart 高层入口（合并自 `origin/836145715/quickstart-api`），与 main 的 Bindings v2 runtime/registry/bindinggen 改动无重叠。
- 安全限制未削弱：`TransformTSX` 仍拒绝相对/绝对路径与 `file:`/URL scheme 导入；`TransformFS` 只通过传入的 `fs.FS` 读取，入口、相对导入和 `PackageSource` 统一经 `fs.ValidPath`/`resolveFSFile` 限制在该 FS 内，越界路径、绝对路径与 scheme 被拒绝为结构化 `*protocol.CompileError`；每文件 2 MiB 上限与 `ctx` 取消保留；`compiler_test.go` 覆盖相对导入/PackageSource/缺失模块/缺失入口/绝对与 URL 导入/取消/语法诊断路径。
- `quickstart` 的 `Dev`（`devbridge.FileWatcher`/`Host`）与 Phase 4 devbridge/Reload 契约兼容；`quickstart_test.go` 覆盖 `Prepare*`、`RunSource/ReloadSource`、Dev 监听成功/失败事件、错误退出码与六个示例源码编译。

## 3. 本地验证摘要（不运行/不等待 CI）

环境：Windows，Go 1.27.3，Node v23.11.1 / npm 10.9.2；已有 `node_modules` 且 `package-lock.json` 未变，无需重新 `npm ci`。

| 命令 | 结果 |
| --- | --- |
| `npm run verify`（fast） | 通过 10/10（typecheck、typed-bindings strict、core/mygoui/drift 自测、bindings --check、vet、gofmt、`go build ./examples/...`、核心 Go 包含 `compiler`/`quickstart`） |
| `npm run verify:full` | 通过 14/14（含 drift 5/5、typecheck、单测、bindings --check、go-build-examples、build:examples、vet/gofmt、`CGO_ENABLED=0 go test ./... -count=1`、Gallery headless、`CGO_ENABLED=1 go test -race ./... -count=1`） |
| 专项无头示例/单测 | `CGO_ENABLED=0 go test ./examples/counter ./examples/workbench ./examples/custom-widget ./examples/visuals ./examples/dev-state ./examples/typed-bindings ./examples/mygoui-tsx-gallery ./examples/launcher ./examples/smoke-window ./compiler ./quickstart -count=1` 全部通过 |
| `npm run check:drift` / `test:drift` / `test:core` / `test:mygoui` | 通过（已包含在 verify fast/full 中） |
| `gofmt -l .` / `go vet ./...` | 通过（无输出/无错误） |
| 生成器 `--check` | `host-bindings.d.ts up to date`（`Promise<string>` 异步声明与 Go 源一致） |

**未运行/跳过（opt-in）**：真实窗口 smoke（`MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowSmoke`）与真实窗口 Gallery 测试在无交互桌面环境按设计保持 opt-in 跳过；`verify:full` 末尾列出的 Phase 4/Launcher/Gallery metrics 同样为 opt-in，未在本次自动运行。

## 4. 遗留项

- 无阻塞遗留；`package.json` 原有未提交的 `packageManager` 行按任务要求未提交、合并后恢复原样。
- Phase 5 细粒度 HMR 仍为规划；Spike 结论（同 Runtime 模块注册表 + 组件 proxy、父组件子树复用/状态提升风险）见 [`phase5-hmr-design.md`](./phase5-hmr-design.md)。
- `code-organization-audit.md` 中的拆分建议未在本次合并中实施（避免顺手大重构），供后续独立任务参考。
