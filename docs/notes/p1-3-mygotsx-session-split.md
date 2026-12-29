# P1-3：`mygotsx.go` 与 `reconciler/session.go` 拆分记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 基线：`main` @ `8e1ddba`（`docs(notes): record P1 CLI tests merge and verification`）
- 代码提交：
  - `471e8a9` `refactor(reconciler): split Session by lifecycle, bridge, validation, batch and events`
  - `11bc31f` `refactor(mygotsx): split root package by engine, source, load, reload, diagnostics and devstate`
- 关联：`docs/notes/code-organization-audit.md` §3 H-4、§4.3、§4.4、§4.6、§5；`docs/notes/phase5-hmr-design.md`
- 范围：仅根包 `mygotsx` 与 `reconciler` 包内纯重构；未改 core/CLI/mygoui-tsx/examples/编译器等，未新增依赖/HMR API，未触碰 `package.json` 原有未提交 `packageManager` 行（保持工作区未提交）。

## 1. 结论

`mygotsx.go`（1371 行）与 `reconciler/session.go`（1122 行）已按职责拆为多个同包文件。全部导出类型/函数/方法/字段签名与行为保持不变，根包 47 个、`reconciler` 24 个顶层导出符号前后一致；208 个测试函数未改；`CGO_ENABLED=0 go test ./...`、`CGO_ENABLED=1 go test -race ./...`、`npm run verify`、`npm run verify:full` 全部通过。

## 2. 拆分前后规模

### 2.1 根包 `mygotsx`

| 文件 | 拆分后行数 | 拆分前 |
| --- | ---: | --- |
| `mygotsx.go` | 79 | 1371（原单体） |
| `engine.go` | 113 | — |
| `source.go` | 160 | — |
| `reload_staging.go` | 131 | — |
| `types.go` | 137 | — |
| `instance.go` | 198 | — |
| `load.go` | 96 | — |
| `reload.go` | 318 | — |
| `diagnostics.go` | 67 | — |
| `devstate.go` | 132 | — |
| 合计（生产代码） | 1431 | 1371 |

> 增量来自各文件包声明/import 块与拆分边界空行，不来自逻辑重构。

### 2.2 `reconciler`

| 文件 | 拆分后行数 | 拆分前 |
| --- | ---: | --- |
| `session.go` | 291 | 1122（原单体） |
| `bridge.go` | 303 | — |
| `validate.go` | 213 | — |
| `batch.go` | 141 | — |
| `events.go` | 96 | — |
| `devstate.go` | 45 | — |
| `close.go` | 76 | — |
| `doc.go` | 7 | 7（原有） |
| 合计（生产代码） | 1172 | 1129 |

## 3. 文件职责

### 3.1 根包 `mygotsx`

| 文件 | 职责 / 主要内容 |
| --- | --- |
| `mygotsx.go` | 包文档、公开配置与入口类型：`EngineOptions`、`DefaultMemoryLimit`/`DefaultExecTimeout`、扩展类型别名（`WidgetFactory`/`WidgetContext`/`ModuleFactory`/`ServiceFactory`/`HostSession`/`HostFunc`/`Stream`）、`Element`/`Content`、`MountOptions` |
| `engine.go` | `Engine` 字段、共享源码缓存（`sharedSource`、条数/字节上限）、`NewEngine`、`RegisterWidget`/`RegisterModule`/`RegisterService`/`NewStream` |
| `source.go` | `ModuleSource`、`FromArchiveBytes`/`FromPackageFile`/`FromBytes`/`FromBytesNamed`/`FromFile`、`readAndValidateSource`（归档校验与静态元信息解析） |
| `reload_staging.go` | `ctxLock`（可取消生命周期锁）、Reload 暂存 `stagedDispatcher`（缓冲/提交/中止）与 `stagedErrorRecorder` |
| `types.go` | `ReloadStatus`、`DevStateSnapshot`/`DevStateHooks`、`Instance` 结构字段、`hostSession` 结构、`InstanceStats`、`InstanceDiagnostics` |
| `instance.go` | `hostSession` 方法与清理栈、`newSession`、`storeLastSource`/`lastSource`、`recordError`、`ID`、`Content`/`Render`、`Err`、`Close`、`Done`、`Wait` |
| `load.go` | `Engine.Load` 完整加载流程（静态校验、编译、Session 创建、适配器绑定、Mount、初始源码保存与窗口尺寸重放） |
| `reload.go` | 重载统计辅助（`ReloadStatus`、`adapterReloadInfo`、`syncReloadInfo`、`nextReloadAttempt`、`finishReloadAttempt`）、阶段/取消错误映射（`reloadSourceStage`、`cancelReloadError`）与 `Instance.Reload` 两阶段暂存/提交/回滚流程 |
| `diagnostics.go` | `Instance.Diagnostics` 与 `Instance.Stats` 快照构建 |
| `devstate.go` | `EnableDevState`/`DisableDevState`/`devStateConfig`、`cloneHostState`、`wrapStateError`、`exportDevStateLocked`、`ExportDevState`、`RestoreDevState` |

### 3.2 `reconciler`

| 文件 | 职责 / 主要内容 |
| --- | --- |
| `session.go` | `Dispatcher`/`Applier` 接口、`Options`、`callbackRef`、`Session` 结构、`NewSession`、`Mount`/`RootID`、`Err`/`SetOnError`/`reportError`/`isStructured`、句柄/计数访问器、`Script()` |
| `bridge.go` | `bridgeHost` 虚拟模块函数表、`hostRegisterStyles`/`hostCreateNode`/`hostCreateText`/`hostSetProp`/`hostInsertChild`/`hostRemoveChild`/`hostAddEvent`/`hostRemoveEvent`、桥接参数转换 helper（`argString`/`toUint32`/`argUint32`） |
| `validate.go` | `validateAndTrack`（op 白名单、句柄/回调/父子关系校验与表维护）、`collectSubtree`、`validateValueDepth` |
| `batch.go` | `hostBatchCommit`（pending 收集/超限分批）、`postBatch`、`applyBatchOnUI`（UI 线程逐 op 应用与失败上报）、`updateUIMirror`（UI 侧事件/子节点镜像） |
| `events.go` | 窗口尺寸桥接（`hostWindowSize`/`hostSubscribeWindowSize`/`DispatchWindowSize`）、`hostReportError`、`DispatchEvent`（UI→JS 异步事件投递） |
| `devstate.go` | `ExportDevState`/`RestoreDevState`（模块显式开发状态 hook 调用） |
| `close.go` | `Close`（句柄立即失效、JS 循环终止、异步 UI 清理）、`Done`、`Wait` |

## 4. 是否纯移动

- 全部函数体、字段初始化、锁范围、错误文案、阶段字符串、超时默认值、统计计数与 op/事件顺序均按原实现逐段移动，未改逻辑。
- 新增内容仅为包声明/import 以及少量未导出 helper 的说明性注释（如 `bridgeHost`、`validateAndTrack`、`updateUIMirror`、各文件头部职责提示）。
- 一处文档注释清理：原 `mygotsx.go` 在 `EnableDevState` 前误挂了一整段重复的 `Reload` 文档块；拆到 `devstate.go` 后保留 `EnableDevState` 自身文档，`go doc` 文本少了这段重复说明（导出符号/签名集合不变）。
- 未引入循环依赖；依赖方向保持 `mygotsx` → `reconciler`/`adapter/mygo`/`runtime`/`protocol`/`registry`/`archive`，`reconciler` → `protocol`/`runtime`。

## 5. 一致性与测试证据

### 5.1 导出面与测试数量

- `go doc -all .` 顶层 `func/type/const/var` 声明：拆分前 47 / 拆分后 47，逐项 diff 无差异。
- `go doc -all ./reconciler` 顶层声明：拆分前 24 / 拆分后 24，逐项 diff 无差异（除根包上述重复文档块外，`go doc` 无其他文本变化）。
- 测试函数（`^func Test`）全仓：拆分前 208 / 拆分后 208；根包 65 个、`reconciler` 4 个；未修改任何测试文件。

### 5.2 已执行本地验证（未运行/等待 CI）

| 命令 | 结果 |
| --- | --- |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 600s` | 全部包 PASS |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 900s` | 全部包 PASS |
| `go vet ./...` / `gofmt -l .` | 无输出 |
| `npm run verify`（fast） | 10/10 PASS（typecheck、typed-bindings 严格类型、core/mygoui 单测、drift 自测、bindings --check、vet/gofmt、examples 构建、Go 核心包测试） |
| `npm run verify:full` | 14/14 PASS（含 `check:drift` 6/6、`build:examples`、`go test ./...`、Gallery 无头、`-race`） |
| `npm run check:drift` / `npm run test:drift` | 随 `verify:full` 通过（core-virtual、typed-bindings、versions、gallery-catalog、export-parity、markdown-links 全 PASS；drift 自测 PASS） |
| 根包专项 `TestReload*`/`TestDevState*`/`TestPhase4*`/`TestDevBridge*`/`TestLoad*` 与 `./reconciler` | PASS（包含 Reload 失败矩阵、取消/Close 竞态、DevState 快照/注入、DevBridge 集成、typed bindings 异步取消等既有覆盖） |
| `npm run typecheck:examples` / `npm run typecheck:typed-bindings` | PASS（随 `verify`/`verify:full`） |

- 验证期间未发现既有 flaky 或需加固的固定 sleep；未改动测试。
- 未运行真实窗口/Gallery opt-in 指标检查（本任务为纯 Go 包内移动，`verify:full` 已覆盖默认无头与 race 路径）。

## 6. 与 Phase 5 HMR 后续接口的衔接

本次未新增/实现任何 HMR API，仅整理生命周期与协议边界，便于后续扩展：

- `reload.go` 承载现有整 Session `Reload` 契约（预校验 → 暂存 Session → 状态恢复 → Mount → 提交/回滚 → 统计）；Phase 5 的同 Session `HotUpdate` 可作为并列文件（如 `hotupdate.go`）复用 `Instance.lifecycle` 串行化、`recordError`、`storeLastSource` 与适配器会话绑定，不扰动既有 `Reload` 两阶段逻辑。
- `devstate.go` 将显式状态快照/注入从 `Reload` 主流程中独立出来，后续 Instance store/Provider 与 HMR 状态迁移可在该边界接入而不膨胀 `reload.go`。
- `reconciler` 当前按 `Session` 结构/构造（`session.go`）、桥接 host 表（`bridge.go`）、op 校验与 handle 表（`validate.go`）、批处理与 UI 镜像（`batch.go`）、事件分发（`events.go`）、显式状态（`devstate.go`）、关闭清理（`close.go`）分层；Phase 5 的 `ApplyHotUpdate` 可在同包新增 `hotupdate.go`，复用 `validateAndTrack`/`postBatch`/`applyBatchOnUI` 与现有 handle/callback 清理校验，并保持 `Close`/`Done`/错误统计语义。
- 热更新脚本执行能力（`runtime.Script`）与 native children 动态标记仍在后续 M1/M2 处理，本次拆分未预留虚假 API 或改变现有导出面。

## 7. 遗留 / 说明

- Phase 5 HMR、Instance store/Provider、source map、DevTools 等仍为后续工作，未在本任务实现。
- 根包其它历史测试按 Phase 聚合（P1-4 已部分整理）和 `registry/service.go` 等扩展包拆分不在本任务范围。
- 工作区原有未提交 `package.json` `packageManager` 行保持未提交；临时 `go doc` 对比输出位于系统临时目录，未纳入仓库。
