# Phase 5 M4 验证记录 · 工作流、DevBridge、发布剥离与真机 HMR Smoke

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-29 |
| 阶段 | Phase 5 / M4（M1/M2/M3 能力保留；Phase 5 里程碑收尾） |
| 环境 | Windows 11 amd64；Go 1.27.3；moejs `v0.1.1`；MyGo `v1.0.0-beta.17`；esbuild `0.28.2`；Node 23 |
| 关联文档 | [`phase5-hmr-design.md`](./phase5-hmr-design.md)、[`phase5-m1-validation.md`](./phase5-m1-validation.md)、[`phase5-m2-validation.md`](./phase5-m2-validation.md)、[`phase5-m3-validation.md`](./phase5-m3-validation.md)、[`phase5-validation.md`](./phase5-validation.md)、[`../hot-reload.md`](../hot-reload.md)、[`../03-roadmap.md`](../03-roadmap.md) |
| 代码提交 | `d6ca1c0` feat(hmr): complete M4 dev HMR workflow, DevBridge v2 and release stripping（docs 提交随后） |

## 1. 范围与结论

M4 目标（设计 §8）：**CLI `dev --hmr` 增量监听/update 负载/source map 通知；DevBridge schema v1 与 `Host.Apply` 优先 `HotUpdate`/失败回退 `Reload`；manifest 断开重建与多 Instance 隔离；opt-in Windows 真实窗口 HMR smoke（成功/失败回滚/焦点滚动/输入法路径回归）与 opt-in 长稳/内存指标；发布 HMR/source map 剥离；示例与对外文档收尾**。以下均已落地并本地验证：

1. **CLI `dev --hmr` 增量链路**：
   - 初始成功构建写出 HMR bootstrap（与 `build --hmr` 同格式，meta `format:"mygo-tsx-hmr"`/`hmrSchema:1`/`entryId`）与 schema v1 manifest 事件（`mode:"hmr"`、`generation:1`、`entry` 为 HMR 入口模块 ID、`sourceMaps` 侧车 map 通知）。
   - 后续成功构建：写出增量经典脚本负载 `<outfile>.update.<hmrGeneration>.js`（与 Go `compiler.BuildHMRUpdate` 对称：仅包含变化/新增模块 factory 与变化 style site、全量 active/removed 列表、sourceInfo/行偏移计算一致）、同步写回最新 bootstrap 作为 `Reload` fallback、在 manifest 中嵌入 `hmrGeneration`/`updateFile`/`updateManifest`（`HMRManifest` JSON）与更新模块的 `sourceMaps`（`module`/`source`/`mapFile` 侧车 `.map` 文件）；`--on-build`/`--on-reload` 环境变量增加 `MYGO_TSX_RELOAD_MODE=hmr`、`_HMR_GENERATION`、`_UPDATE_FILE`、`_UPDATE_MANIFEST`、`_SOURCE_MAPS`。
   - 编译失败写 schema v1 `ok:false` 事件（`generation` 保持上次成功值），保留上次成功 bootstrap/update 状态，不触发 `--on-reload`。
   - 默认 `dev` 与 `dev --hmr` 共用 schema v1 manifest（`mode:"reload"` / `"hmr"`）；默认 Reload 流程与产物不变。
   - JS 侧新增 `packages/cli/src/hmr-serialize.mjs` 共享 `ScriptBuilder`/module call/sourceInfo/style 序列化，`hmr-build.mjs` 导出 `buildHMRBootstrap`/`buildHMRUpdate`，`dev-hmr.mjs` 承载 `dev --hmr` watch/schedule/manifest/callback；`dev.mjs` 仅在 `--hmr` 分支进入 HMR 流程，`args.mjs` 帮助文本更新；`dev-shared.mjs` 共享 manifest 原子写与回调命令执行。
2. **DevBridge 单一 schema v1 + `Host.Apply`**：
   - `devbridge.Event` 使用唯一 schema v1（常量 `SchemaVersion = 1`；`Validate` 只接受 `Schema == 1`，不保留旧版本兼容）：`mode`（`reload` 默认 / `hmr`）选择工作流，HMR 字段为 `hmrGeneration`、`updateFile`、`updateManifest`（内嵌 `HMRManifest` JSON，成对且 `hmrSchema`/`generation`/`entry` 与事件一致）、`sourceMaps []SourceMapRef{Module,Source,MapFile}`；`Encode` 对零值 `Schema` 填 1。
   - `Host.Apply`：`mode:"hmr"` 且带 `updateFile` 的成功事件优先读取 update 脚本并调用 `Instance.HotUpdate`（`Generation` 取 `hmrGeneration`；`Result.HotUpdated=true`、`HotUpdateResult` 可用）；加载/执行失败或旧 ESM 产物 capability 不支持时回退 `Instance.Reload(ev.Outfile)`（`Fallback=true`、`Reloaded=true`、`HotUpdateErr` 保留原始错误；回退成功 `Err==nil`，两者都失败 `Err` 为 Reload 错误）；上下文已取消/实例已关闭不重试；Reload 事件（`mode:"reload"` 或空）与初始 bootstrap 事件直接 `Reload`；`ok:false` 不触碰 Instance 并返回结构化 `CompileError`；新增 `Host.LoadScript`（默认 `os.ReadFile`）与 `Result.HotUpdateErr`/`HotUpdateResult`/`Fallback`/`HotUpdated`；`FormatResult` 输出 hot-update/fallback 摘要。
   - `FileWatcher` 在 manifest 文件消失（连接断开/开发服务器重启）后继续监听，重建时重新发出事件（即使字节与断开前一致）；半写入/非法 JSON 仍跳过并重试。`quickstart.Options.Dev` 复用同一 `Host.Apply` 自动获得 HMR 优先/回退行为（注释与回归测试同步）。
3. **构建模式与发布剥离**：
   - 默认 `build` 输出单文件 ESM，无 HMR bootstrap/kernel 暴露/source map/`sourcesContent`；`build --release` 进一步剥离 `__mygo_devtools_set_enabled`/`__mygo_devtools_snapshot` 等开发期 helper 导出；`--hmr` 与 `--release` 互斥并在同时指定时明确报错；`--hmr` 仅开发期使用（含 HMR bootstrap 与 DevMode source map）。CLI 输出文案标明 mode。
   - 测试断言 `--release` 产物不含 `mygo-tsx-hmr`/`__createHMRKernel`/`globalThis.__mygo_hmr`/`__mygo_devtools_*`/`sourceMappingURL`/`sourcesContent`；默认产物不含 HMR bootstrap/source map；`--hmr` 产物包含 HMR bootstrap 与 `sourcesContent`；`--hmr --release` 非零退出。
4. **Windows 真实窗口 HMR smoke（opt-in，默认 skip）**：
   - `examples/smoke-window/main.go` 新增可选 `MYGO_TSX_HMR_MANIFEST`：启动 `devbridge.FileWatcher` + `Host.Apply` 并记录 `hmr-apply generation=... ok=... hotUpdated=... reloaded=... fallback=... hotErr=... err=...`。
   - 新增 `examples/smoke-window/hmr_smoke_test.go` `TestRealWindowHMRSmoke`（`MYGO_TSX_HMR_WINDOW=1`，未设置直接 `t.Skip`）：在临时目录创建 HMR TSX fixture，启动真实 `node packages/cli/bin/mygo-tsx.mjs dev --hmr` 与真实 `smoke-window` 二进制（`CGO_ENABLED=0 go build`、真实 MyGo GPU 窗口与 automation 协议），验证：成功 HMR（top-level state cell `count`/`name` 保持、节点复用、`focus` 保持、ScrollView 偏移保持、中文文本输入值保持、`hotUpdated=true` 无 fallback）；失败回滚（top-level module factory 抛错时 `HotUpdate` 事务回滚、`Reload` fallback 也失败、旧 UI/状态保持且日志记录错误）；修复后 `v4` 通过 HMR 恢复；`Close Window` 干净退出；设置 `MYGO_TSX_HMR_METRICS=1`（可选 `MYGO_TSX_HMR_LONG=<N>`，默认 20）循环编辑并等待应用，输出耗时与进程工作集/私有内存。
   - 本机实跑通过（见 §4）。
5. **无头长稳/内存 opt-in 指标**：新增根包测试 `TestHMRM4LongRunMetricsOptIn`（`MYGO_TSX_PHASE5_M4_METRICS=1`，默认 skip）：100 轮同 Session HMR（build+update+render），断言节点/回调数稳定、goroutine 不持续增长、state cell 保持并输出耗时/heap 指标。本机实跑通过（见 §4）。

## 2. 实现模块与 API

### 2.1 CLI（`packages/cli/src/`）

- `dev-hmr.mjs`：`dev --hmr` watch loop（与默认 dev 同去抖/排队/递归监听/内容轮询兜底）；初始 bootstrap/事件与后续 update 负载/嵌入 manifest/source map 侧车文件/更新 bootstrap fallback 写出；`hmrEnv` 回调环境变量；失败事件保持世代与产物；`ignored` 忽略 outdir。
- `hmr-build.mjs`：导出 `buildHMRBootstrap(build, moduleId)` 与 `buildHMRUpdate(prev, next, generation)`；`buildHMRUpdate` 返回 `{script, manifest}`，与 Go `compiler.BuildHMRUpdate` 的 `HMRManifest` 字段（`hmrSchema/generation/entry/activeModuleIds/updatedModules/removedModules/updatedStyles`）、classic script 结构（`__hmr.begin/styles/module/end/abort`）与行偏移算法一致；`buildHMROnce` 返回 `build` 便于复用。
- `hmr-serialize.mjs`：`ScriptBuilder`/`moduleMetaJSON`/`moduleSourceInfoJSON`/`hmrStylesObjectJS` 共享序列化与当前行跟踪。
- `dev-shared.mjs`：`writeManifest`（临时文件+rename，Windows 失败回退直接写）与 `runShellCommand`；默认 `dev.mjs` 与 `dev-hmr.mjs` 共用。
- `build.mjs`：`buildOnce({entry,outfile,moduleId,hmr,release})`；`--release` wrapper 不含 devtools helper 导出；`--hmr && --release` 抛错；`runBuild` 输出 mode 文案。
- `constants.mjs`：单一 `DEV_BRIDGE_SCHEMA = 1`（`dev` 与 `dev --hmr` 共用）。

### 2.2 DevBridge（`devbridge/event.go`、`devbridge/host.go`）

```go
type SourceMapRef struct {
    Module  string `json:"module"`
    Source  string `json:"source,omitempty"`
    MapFile string `json:"mapFile,omitempty"`
}

// Event (schema v1 HMR fields)
Mode           string          `json:"mode,omitempty"` // "hmr" | "reload"
HMRGeneration  uint64          `json:"hmrGeneration,omitempty"`
UpdateFile     string          `json:"updateFile,omitempty"`
UpdateManifest json.RawMessage `json:"updateManifest,omitempty"`
SourceMaps     []SourceMapRef  `json:"sourceMaps,omitempty"`

// Result additions
HotUpdated      bool
Fallback        bool
HotUpdateErr    error
HotUpdateResult mygotsx.HotUpdateResult
```

- `Event.Validate`：`schema` 必须为 1；mode 仅 `hmr`/`reload`/空；HMR 字段仅允许 `mode:"hmr"`；`updateFile`/`updateManifest` 必须成对且只用于成功事件；更新事件要求 `hmrGeneration >= 1`、`entry` 必填、`updateManifest` 合法 JSON 且 `hmrSchema == 1`、`generation`/`entry` 与事件一致；`sourceMaps[].module` 必填；`ok`/失败字段规则保持。
- `Host.Apply`：`mode:"hmr"` + `updateFile` → `LoadScript` 读取 → `Instance.HotUpdate`（Generation 用 `hmrGeneration`）→ 失败且 ctx 未取消/未关闭 → 读取 `outfile`（`LoadSource`/`FromFile`）并 `Instance.Reload`；结果字段区分 hot update/fallback/最终错误。`ReloadTimeout` 对一次 Apply 的更新/回退生效；`OnResult`/`LastResult`/`Attempts`/`LastGoodGeneration`/`LastFailedGeneration` 保持。
- `FileWatcher`：`os.IsNotExist` 清除上次内容缓存，文件重建后重新发出；`quickstart.Options.Dev` 直接复用。

### 2.3 测试文件

- `devbridge/hmr_test.go`：`TestHostApplyPrefersHotUpdateAndFallsBackToReload`（HMR 成功优先 HotUpdate 且不 Reload；HotUpdate 脚本失败回退 Reload 成功并保留 `HotUpdateErr`；旧 ESM 产物 capability 失败回退 Reload）；`TestDevBridgeMultiInstanceIsolation`（共享 Bus + 两 Instance/Host 独立更新；失败事件与 HMR 更新互不串扰）；`TestFileWatcherReconnectAfterManifestDrop`（manifest 删除/重建重发、半写入跳过、重建后新 schema v1 事件）。
- `devbridge/devbridge_test.go`：单一 schema 校验（缺失或 2/3 拒绝、`Encode` 零值补 1）、HMR 字段 roundtrip/校验（缺配对/坏 JSON/`hmrSchema`/`generation`/`entry` 不一致/`reload` 携带 HMR 字段/失败事件带 update 负载/缺 module 均拒绝）。
- `quickstart/quickstart_test.go`：`TestAppDevWatcherAppliesHMRUpdate`（`quickstart.Options.Dev` 经 watcher 应用 schema v1 HMR 更新，`HotUpdated=true`、`HotUpdateStatus.Successes=1`）。
- `phase5_hmr_m4_test.go`：`TestCLIDevHMRIncrementalManifestUpdateAndRollback`（真实 CLI `dev --hmr` 进程 + FileWatcher/Host：初始 bootstrap/schema 1/sourceMaps → 点击 state cell → 增量 v2 update 负载/嵌入 manifest/侧车 map/`HotUpdated` 状态保持 → 编译错误 `ok:false` 不变 → 修复 v3 → top-level 抛错事务回滚+Reload fallback 失败保留旧 UI → 修复 v4 恢复）；`TestCLIReleaseBuildStripsHMRAndSourceMaps`（默认/`--release`/`--hmr` 产物剥离与互斥断言）；`TestHMRM4LongRunMetricsOptIn`（opt-in 100 轮长稳/内存）。
- `examples/smoke-window/hmr_smoke_test.go`：`TestRealWindowHMRSmoke`（opt-in 真机 HMR 成功/失败回滚/焦点滚动输入回归/恢复/Close/可选长稳内存）。
- `examples/smoke-window/main.go`：可选 `MYGO_TSX_HMR_MANIFEST` watcher 与 `hmr-apply` 日志。

## 3. 构建模式与失败语义

| 模式/场景 | 行为 | 验证 |
| --- | --- | --- |
| 默认 `build` | legacy 单文件 ESM；无 HMR bootstrap/kernel/`__mygo_hmr`/source map/`sourcesContent`；保留可选 devtools/store/dev-state 导出（兼容默认流程） | `TestCLIReleaseBuildStripsHMRAndSourceMaps` |
| `build --release` | 发布构建；额外剥离 `__mygo_devtools_set_enabled`/`__mygo_devtools_snapshot`；无 HMR/map 暴露 | 同上 |
| `build --hmr` | 开发期 HMR bootstrap（HMR schema 1 + DevMode source maps + HMR kernel）；与 `--release` 同时指定报错退出 | 同上 / `TestCLIHMRBuildArtifactLoadsAndUpdates` |
| `dev`（默认） | schema 1 manifest/`Instance.Reload` 流程与原产物格式不变 | `TestCLIDevWatchRebuildNotifyManifest` 等既有回归 |
| `dev --hmr` 初始 | HMR bootstrap 产物 + schema 1 `mode:"hmr"` 初始事件（无 `updateFile`；`sourceMaps` 通知）；宿主 `Reload` | `TestCLIDevHMRIncrementalManifestUpdateAndRollback` |
| `dev --hmr` 增量成功 | 更新脚本 + 嵌入 `updateManifest` + 更新 bootstrap fallback + `sourceMaps`；宿主 `Host.Apply` 优先 `HotUpdate` | 同上 / `TestHostApplyPrefersHotUpdateAndFallsBackToReload` |
| `dev --hmr` 编译失败 | schema 1 `ok:false` 事件、保留上次成功产物/世代；`Host.Apply` 不触碰 Instance | 同上 |
| `HotUpdate` 失败/旧产物 | `Host.Apply` 回退 `Reload(outfile)`；回退成功 `Err==nil`、`Fallback=true`、`HotUpdateErr` 保留原错误；两者失败保留旧 UI 并返回 Reload 错误 | devbridge 单测 + CLI HMR 测试 + 真机 HMR smoke |
| manifest 断开/重建 | watcher 不退出、重建后重新发出事件；多 Instance/Host 隔离 | `TestFileWatcherReconnectAfterManifestDrop` / `TestDevBridgeMultiInstanceIsolation` |
| Release 运行时 `DevMode:false` | 不注册/不映射/不暴露 source map 与 DevTools（M3 行为保持） | 既有 M3 测试 |

## 4. 测试与验证证据

### 4.1 新增/更新测试

- 未设置 opt-in 环境变量时 `TestRealWindowHMRSmoke` 与 `TestHMRM4LongRunMetricsOptIn` 均直接 `t.Skip`；`go test ./...` 不阻塞无头环境。
- `CGO_ENABLED=0 go test . -run 'TestCLIDevHMR|TestCLIReleaseBuild|TestHMRM4LongRun' -count=1 -v`：`TestCLIDevHMRIncrementalManifestUpdateAndRollback`、`TestCLIReleaseBuildStripsHMRAndSourceMaps` PASS；`TestHMRM4LongRunMetricsOptIn` 默认 SKIP。
- `CGO_ENABLED=0 go test ./devbridge -count=1 -v`：全部 PASS（含 3 个 M4 新测试）。
- `CGO_ENABLED=0 go test ./quickstart -count=1`：全部 PASS（含 `TestAppDevWatcherAppliesHMRUpdate`）。
- schema 统一为单一 v1（移除 v0.4 schema v1/v2 兼容与 `DEV_BRIDGE_SCHEMA_HMR`）后复验：`CGO_ENABLED=0 go test ./devbridge ./quickstart . -count=1` 全部 PASS；`npm run verify` 10/10 PASS、`npm run check:drift` 6/6 PASS（2026-12-29）。
- 真实窗口 HMR smoke（本机 Windows 桌面，2026-12-29）：
  - `MYGO_TSX_HMR_WINDOW=1 CGO_ENABLED=0 go test ./examples/smoke-window -run TestRealWindowHMRSmoke -count=1 -v`：**PASS（4.77s）**。
  - `MYGO_TSX_HMR_WINDOW=1 MYGO_TSX_HMR_METRICS=1 MYGO_TSX_HMR_LONG=20 ...`：**PASS（5.24s）**，20 轮真实窗口 HMR 平均约 **127.8 ms/轮**（含 CLI debounce/rebuild、manifest 轮询、窗口渲染），进程工作集 **80.9 → 83.0 MiB**、私有 **116.4 → 116.5 MiB**（无持续增长）。
- 无头长稳 opt-in：
  - `MYGO_TSX_PHASE5_M4_METRICS=1 CGO_ENABLED=0 go test . -run TestHMRM4LongRunMetricsOptIn -count=1 -v`：**PASS（0.16s）**，100 轮 build **≈0.50 ms/轮**、apply **≈0.67 ms/轮**，`nodes=4`、`callbacks=1` 稳定、goroutine `3→3`、GC 后 heapAlloc 约 **4.2 MiB**。
- 全量本地验证（不含 CI）：
  - `npm run verify:full`：**14/14 PASS（95.89s，2026-12-29）**：drift 6/6（72 markdown files, 0 broken；core 86/164；bridge 19/19）、typecheck、typed-bindings strict、core/mygui 单测、drift self-test、bindings --check、`go build ./examples/...`、`build:examples`、`go vet`、`gofmt`、`CGO_ENABLED=0 go test ./...`（14.51s）、Gallery 无头（6.91s）、`CGO_ENABLED=1 go test -race ./...`（63.05s）全部通过。
  - `npm run check:drift`：6/6 passed；`npm run test:drift`：9/9 pass。
  - `CGO_ENABLED=0 go test ./devbridge ./quickstart . -run 'TestHMR|TestCLIHMR|TestCLIDevHMR|TestCLIReleaseBuild|TestDevTools|TestHostApply|TestDevBridge|TestFileWatcher|TestAppDevWatcher' -count=1 -v -timeout 240s`：通过（包含于 `verify:full` 的 `go-test-all` 与 `go-race`）。

未运行/未等待 GitHub Actions CI，未触发 `workflow_dispatch`。

## 5. 已知边界与后续

1. **HMR 仍是 opt-in 开发期能力**：`--hmr` 产物内嵌 HMR kernel、模块注册表与 DevMode source map，仅用于开发/调试；发布必须使用默认 `build` 或 `--release`（测试已断言不含 HMR bootstrap/map/devtools helper 暴露）。Release 运行时（`DevMode:false`）仍不注册/不映射/不暴露 source map 与 DevTools。
2. **DevBridge 单一 schema v1**：项目尚未正式发布，只维护 `SchemaVersion = 1`（`mode` 区分 Reload 与 HMR），不保留旧版本兼容；默认 `dev` 写 `mode:"reload"`，`dev --hmr` 写 `mode:"hmr"`；`schema` 非 1 或缺失、HMR 字段与 mode/updateFile/updateManifest 不一致均校验失败。正式发布后再按需引入版本兼容。
3. **`dev --hmr` 生成物**：增量 update 文件按 `<outfile>.update.<hmrGeneration>.js` 写在产物同目录（不自动清理历史 dev 产物，避免与消费竞态）；`sourceMaps` 为通知（HMR 更新脚本本身已内嵌 map 供 DevMode 运行时反查，侧车 `.map` 供外部工具）；每次成功更新同步写回 bootstrap 作为 Reload fallback（dev 便利优先，发布不使用 `dev` 产物）。
4. **真机 smoke 平台覆盖**：Windows 桌面实机已运行通过；macOS/Linux 需在桌面会话按同一 opt-in 命令补测。真实窗口 HMR smoke 使用 automation 中文文本输入路径验证输入/焦点/滚动回归，未单独重复 OS 级 IME 组合窗口流程（由既有 `TestRealWindowSmoke` OS 输入步骤覆盖）。
5. **M1–M4 固有边界保持不变**：循环依赖不支持、不打包 `mygoui-tsx`、state cell 仅顶层直接命名 `signal()`、样式仅内联静态 literal（变量/动态/跨模块/Theme bundle 未提取）、source map 仅 HMR/DevMode、HMR 树 host 新增未标记 prop/children 回退子树替换、无原生 DevTools 面板/overlay/时间线、无正式路由/storage 包/通用 Context/hook-slot 状态迁移。
