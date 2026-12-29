# Typed Go Service Bindings 合并入 `main` 记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 仓库/分支：`D:\mygo-tsx` 的 `main`；合并 `origin/836145715/typed-bindings`（`fc57c2f`）
- 合并提交：`dfe3c16` `merge: bring typed Go service bindings into main`（父提交：`b9c2751` main、`fc57c2f` typed-bindings；merge-base：`fcf8924`）
- 方式：`git merge --no-ff origin/836145715/typed-bindings` 后手工解决冲突并本地全量复验；**未运行/未等待/未触发 GitHub Actions CI，未 `workflow_dispatch`**
- 关联记录：[`simplification-round3.md`](./simplification-round3.md)、[`typed-bindings-validation.md`](./typed-bindings-validation.md)、[`code-quality-performance-round2.md`](./code-quality-performance-round2.md)、[`docs/typed-bindings.md`](../typed-bindings.md)

## 1. 合并范围

合并带入 typed-bindings 的全部实现与文档：

- 运行时：`registry/service.go`、`registry/service_test.go`、`registry/registry.go`（module/service 共用命名空间与冲突诊断）、`mygotsx.go`（`ServiceFactory`/`Engine.RegisterService`）、`mygotsx_service_test.go`
- 生成器：`bindinggen/`（库、golden testdata、测试）、`cmd/mygotsx-bindings/`
- 示例：`examples/typed-bindings/`（`bindings/`、`main.go`、`src/host-bindings.d.ts`、`src/ui.tsx`、`typed_bindings_test.go`、README）
- 文档：`docs/typed-bindings.md`、`docs/notes/typed-bindings-validation.md`、`README.md`、`docs/notes/CURRENT.md`、`docs/02-architecture.md`、`docs/AI_COMPONENT_SPEC.md`
- 脚本：`package.json` 新增 `build:typed-bindings`/`generate:typed-bindings`，`build:examples` 末尾加入 `build:typed-bindings`

合并保留 `main` 自 `fcf8924` 以来的性能轮次 2（`22fb0e0..c2e572a`）与简化轮次 3（`1948ea2..b9c2751`）全部改动（惰性信号、原生主题 Token、`bridgeCommit`、持久 `ControlsPage` 壳、`defineControlPage`、UIArc shared builders、`internal/testwait`、core tsc/noUnused、Gallery metrics、CURRENT/README 更新后的进度数字与说明等）。

## 2. 冲突与合并处理

只有 1 个文本冲突：`README.md`（`<<<<<<< HEAD` 与 typed-bindings 在一段进度列表相撞）。

- **`README.md` 解决方式**：两边关于「Gallery 滚动条修复 + 30 个新组件」的条目实际是同一内容，仅时间措辞不同（`上一完成切片` vs `本轮最新切片`）；合并为单条（`前置完成切片`）并保留全文与链接。同时保留 `main` 的「Gallery 性能优化轮次 2」条目、typed-bindings 的「Typed Go Service Bindings（Wails 风格）」条目，并补上「简化轮次 3」摘要条目；文档列表加入性能轮次 2 / 简化轮次 3 / typed-bindings 合并记录链接。快速开始、无头验收命令、扩展注册表（Widget / Module / Service / Stream）、Go 包结构、示例与已知边界中的两边新增内容均保留。
- **`package.json`（自动合并，语义核对）**：保留原有全部 scripts，并加入 `build:typed-bindings`/`generate:typed-bindings`，`build:examples` 串联 8 个示例（含 typed-bindings）。未提交的 `packageManager` 行在合并前 stash、合并提交后恢复为工作区未提交改动（见 §4）。
- **`docs/notes/CURRENT.md`（自动合并，随后整理）**：保留 typed-bindings 的目录结构、验证命令、进度快照、约定与文档链接；合并后移除旧的重复/过时详细快照，改为当前状态摘要，并记录 typed bindings、性能轮次 2、简化轮次 3 与合并后验证指针（同一合并记录提交后整理）。
- **`mygotsx.go`（自动合并，语义核对 + 清理）**：保留 typed-bindings 的 `ServiceFactory`/`RegisterService`，同时保留 `main` 的 reload 源码字节共享/缓存逻辑；顺手移除 `main` 简化轮次 3 延后的 `newSession(..., dev bool, ...)` 死参数（函数体一直使用 `ins.engine.opts.DevMode`），同步修改 `Load` 与 `Reload` 两处调用，行为不变。
- **`registry/registry.go`（自动合并）**：`main` 在该区间未改动，typed-bindings 的 `moduleEntry.kind`、`RegisterService`、module/service 冲突错误与 `BuildHostModules` 服务错误包装全部保留。
- **`docs/02-architecture.md` / `docs/AI_COMPONENT_SPEC.md`（自动合并）**：各自新增的 `RegisterService` typed service 说明保留。
- **`docs/notes/typed-bindings-validation.md`**：原记录写于合并前 worktree（“未合并 main”）；保留其历史验证内容，在头部与验证命令说明处更新为「已合并入 main」并指向本记录，不删除原验证证据。
- **`docs/notes/simplification-round3.md`**：保留全部历史内容；头部与 §7 中「留待 typed-bindings 合并后处理」的 `newSession(dev bool)` 与 README/CURRENT 同步项标注已在本合并任务完成。

未发现 typed-bindings 与性能轮次 2 / 简化轮次 3 的语义冲突；`main` 的 `runtime/core_virtual.js` 与 typed-bindings 新增 Go 文件无重叠，合并后 `npm run build:core` 无同步漂移。

## 3. 合并后本地验证证据（均在 Windows 实机 / 当前 `main`）

| 命令 | 结果 |
| --- | --- |
| `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check` | 通过（`is up to date`，合并后示例声明无需重新生成） |
| `CGO_ENABLED=0 go test ./bindinggen ./cmd/mygotsx-bindings ./examples/typed-bindings ./registry -count=1` | 全部通过 |
| `npm run test:core` | 通过（`core tests passed`） |
| `npm run test:mygoui` | 通过（theme tests + component tests passed） |
| `npm run typecheck:examples` | 通过（含 typed-bindings 与生成的 `host-bindings.d.ts`、core/mygoui 源码） |
| `npm run build:core` + `git diff --exit-code runtime/core_virtual.js runtime/jsx_runtime_virtual.js` | 通过（40.2kb / 2.9kb 同步后无差异） |
| `npm run build:examples` | 8 个示例全部构建成功；mygoui-tsx-gallery `401578 bytes`（与简化轮次 3 记录一致）；typed-bindings `39790 bytes` |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部包通过（含 `bindinggen`、`cmd/mygotsx-bindings`、`registry`、根包、`examples/typed-bindings`、`examples/mygoui-tsx-gallery` 等） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 全部包通过，无 race |
| `go vet ./...` / `gofmt -l .` | 通过 / 无输出 |
| `CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v -timeout 300s` | 通过（含 `TestComponentLabPages` 30 子测试、`TestGalleryScrollAreas`、`TestGalleryCompactDrawerScroll`、`TestGalleryNewComponentPages`；metrics/real-window 默认按预期 skip） |
| `MYGO_TSX_GALLERY_METRICS=1 ... go test ./examples/mygoui-tsx-gallery -run TestGalleryMetrics -count=1 -v` | 通过；完整 Session 边际内存 **3.23 MiB**（3,388,469 B），主题 p95 **2.0001 ms**、accent p95 **1.0001 ms**、Button↔Input p95 **3.5219 ms**（均 <5 ms） |
| `MYGO_TSX_GALLERY_WINDOW=1 ... go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s` | 通过（4.92s；920×700 初始帧 GPU 截图、交互/主题/accent、loading、真实窗口 resize 抽屉、新组件滚动/Dialog/输入、Quit） |
| GitHub Actions CI | **未运行/未等待/未触发**（未 `workflow_dispatch`） |

## 4. 未提交改动与遗留

- 主工作区原有未提交的 `package.json` `packageManager: "pnpm@..."` 行：合并前备份并 stash，合并与文档提交完成后已手工加回，保持**工作区未提交**状态；未纳入任何提交。
- 历史验证/文档未删除；`docs/notes/typed-bindings-validation.md` 与 `docs/notes/simplification-round3.md` 仅补充合并后状态说明。
- 遗留项沿用原记录：typed service 仅同步调用（无 Promise/context/事件订阅）、生成器单 Go 包且不生成 wrapper、命名固定导出方法名原样、不支持跨包/embedded struct 等（详见 [`docs/typed-bindings.md`](../typed-bindings.md) §6）；`docs/notes/simplification-round3.md` §7 的既有 Medium/Low 与 `examples/mygoui-tsx-gallery/README.md` 的旧页面结构约定文档仍保持原状（不在本次范围）。
