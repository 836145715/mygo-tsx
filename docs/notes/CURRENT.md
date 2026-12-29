# CURRENT — mygo-tsx 精简交接入口

> **内部开发记录**：本文件与 `docs/notes/` 下其他记录用于开发交接与历史追溯，**不是对外契约**。对外文档请从 [`docs/README.md`](../README.md) 开始。后续任务请先读本文件，再按需查阅链接中的详细文档。

## 1. 项目定位

**mygo-tsx**：面向 MyGo 的通用 TSX 动态 UI 运行时与工具链。基于 MyGo 1.0（纯 Go GPU 自绘 UI）与 moejs（纯 Go JS 沙箱），提供原生 TSX 界面开发、运行时加载与热加载。分层：Runtime Core / Official Extensions / Examples & Reference Libraries（详见 [`docs/02-architecture.md`](../02-architecture.md)）。**工具链已完全 Go-only**：Node CLI 与 npm 元数据已移除，Node 脚本入口不再使用（详见 [`go-only-docs.md`](./go-only-docs.md)）。

## 2. 锁定版本

| 依赖 | 版本 |
| --- | --- |
| Go | 1.27.3 |
| MyGo | `v1.0.0-beta.17` |
| moejs | `v0.1.1` |
| esbuild | Go module `0.28.2`（仅 `compiler/`/CLI） |
| TypeScript 类型检查 | `go tool tsgo`（通过 `go.mod` `tool` 指令锁定） |
| 协议 / 核心版本 | 协议 v1 / `v0.4.0`（`CHANGELOG.md`；`minEngineVersion` 默认 `0.4.0`） |

仓库不需要 Node/npm/`node_modules`/`tsc`，没有 `package.json` / `package-lock.json`。`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`@mygo-tsx/core/hmr`、`mygoui-tsx` 是虚拟模块 / tsconfig `paths` 类型别名说明符，不是 npm 包。

## 3. 目录结构与职责

```text
mygotsx.go / adapter/ / reconciler/ / protocol/ / runtime/ / registry/
  Runtime Core：公开 API、MyGo 适配器、Session 协调、协议、沙箱运行时、扩展注册表
compiler/                 Official Extension：可选 esbuild 内存编译
archive/                  Official Extension：.mygopkg 归档格式与 Ed25519 校验
devbridge/                Official Extension：构建器无关 Dev Bridge（Event/Bus/FileWatcher/Host）
quickstart/               Official Extension（可选便利层）：高层单窗口启动入口（RunSource/RunBytes/RunFile/RunFS/Run*E/Prepare*、Options、Dev manifest 监听）
cmd/mygotsx/              Go CLI：build/dev（esbuild 打包、--hmr/--release、dev --hmr 增量监听）
cmd/build-core/           从 packages/core/src 生成 runtime/*_virtual.js（-check 校验同步）
cmd/verify/               统一本地验证：go run ./cmd/verify fast|full
cmd/check-drift/ + internal/drift/
                          只读契约/生成物/版本/文档链接检查与自测
cmd/mygopkg/              .mygopkg pack|verify|keygen
bindinggen/ + cmd/mygotsx-bindings/
                          typed Go service → ambient .d.ts 生成库/命令
packages/core/            @mygo-tsx/core 运行时源码/类型/测试（虚拟模块，不是 npm 包，无 package.json）
packages/mygoui-tsx/      可选参考组件库（独立版本；Theme/Appearance、Headless 行为层、UIArc 样式层、归属声明；同样不是 npm 包）
examples/                 counter / workbench / custom-widget / smoke-window / launcher /
                          visuals / dev-state / mygoui-tsx-gallery / typed-bindings（独立演进）
                          counter/workbench/custom-widget/visuals/dev-state/typed-bindings 使用
                          //go:embed src/*.tsx + quickstart.RunSource；internal/demo 共享 MYGO_TSX_UI 覆盖
docs/                     对外文档中心 + 规范/指南 + notes（内部记录）
```

已删除（Node 时代）：`packages/cli`（`@mygo-tsx/cli`）、根 `package.json`/`package-lock.json`、`packages/core/package.json`、`packages/mygoui-tsx/package.json`。Node 脚本入口（`scripts/*.mjs`）已被 `cmd/build-core`、`cmd/verify`、`cmd/check-drift` 等 Go 命令取代，不再作为工具链入口；历史 notes 中的旧命令仅作追溯。

示例结构速查（详见各示例 README）：

- `examples/mygoui-tsx-gallery/src/`：`ui.tsx` 仅挂载 `<App />`；`App.tsx` 布局/分区/响应式；`catalog.ts` 5 分区导航数据；`components/` 通用 UI；`pages/controls/<id>.tsx` 每页一文件（`defineControlPage` 工厂）；`lab.tsx` 30 新组件 lab；`windowSize()` 响应式与 `ScrollView keepScrollbars`。
- `examples/typed-bindings/`：`bindings/` 两个 service、`main.go` `RegisterService`、`src/host-bindings.d.ts` 生成提交、`src/ui.tsx` 直接 import、`typed_bindings_test.go` 无头覆盖（含异步 `FetchGreeting`/`SlowGreeting` Promise 与 Reload/Close 取消）。
- 通用多文件约定：每个展示组件/Headless 控件/UIArc 控件独立 `.tsx`；共享 hooks/utils/types 归位；相对静态 import + barrel；Go CLI（`cmd/mygotsx`）自动打包为单文件 `ui.js`（`@mygo-tsx/core`/`mygoui-tsx` 为虚拟模块/工作区包说明符）；`index.d.ts` 随导出同步。

## 4. 本地验证命令（不要运行/等待/触发 CI）

```sh
# 工具链（全部 Go，无需 npm install / node_modules / tsc）
go run ./cmd/build-core            # 修改 packages/core/src 后必须同步 runtime/*_virtual.js
go run ./cmd/build-core -check     # 只校验虚拟模块同步
go test ./packages/core/test ./packages/mygoui-tsx/test -count=1  # JS 单测（Go + moejs）
go tool tsgo -p tsconfig.json      # 示例 + core/mygoui 源码类型检查
go tool tsgo -p tsconfig.typed-bindings.json  # 生成 .d.ts 的 skipLibCheck=false 严格校验
go run ./cmd/mygotsx build examples/counter/src/ui.tsx --outfile examples/counter/dist/ui.js
go build ./examples/...            # fresh clone 无需预构建即可编译示例入口
go vet ./... && gofmt -l .         # 期望无输出

# 统一本地验证与只读漂移检查
go run ./cmd/verify fast           # typecheck（含 typed-bindings 严格门禁）、单测、drift 自测、--check、vet/gofmt、Go 核心包
go run ./cmd/verify full           # full：+ check-drift、mygotsx --version 冒烟、示例构建检查、go test ./...、Gallery 无头、-race
go run ./cmd/check-drift
go test ./internal/drift/... -count=1

# Typed Go service bindings 生成器/示例（不触发 CI）
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check
CGO_ENABLED=0 go test ./bindinggen ./cmd/mygotsx-bindings ./examples/typed-bindings ./registry -count=1

# PowerShell: $env:CGO_ENABLED='0' / $env:CGO_ENABLED='1'
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v

# Phase 4 契约 / Dev Bridge / 状态快照 / 混合长稳
CGO_ENABLED=0 go test ./devbridge ./examples/dev-state -count=1
CGO_ENABLED=0 go test . -run 'TestReload|TestDevState|TestPhase4|TestDevBridge|TestCLIDev' -count=1 -v -timeout 180s

# Phase 5 M1/M2/M3/M4：同 Session 模块 HMR（生产路径；组件树复用/state cell/store/传播/回滚/样式快刷/source map/DevTools/DisableDynamicCode/并发/CLI --hmr）
CGO_ENABLED=0 go test . -run 'TestHMR|TestCLIHMR|TestCLIDevHMR|TestCLIReleaseBuild|TestDevTools' -count=1 -v -timeout 240s
CGO_ENABLED=0 go test ./runtime ./compiler ./protocol ./sourcemap -run 'TestRunClassicScript|TestTransformFSHMR|TestHMRMeta|TestHotUpdate|TestRuntimeErrorIncludesJSStack|TestParseLookup' -count=1 -v
CGO_ENABLED=0 go test ./devbridge ./quickstart -count=1 -v -timeout 180s
MYGO_TSX_PHASE5_M4_METRICS=1 CGO_ENABLED=0 go test . -run TestHMRM4LongRunMetricsOptIn -count=1 -v -timeout 240s
MYGO_TSX_PHASE4_METRICS=1 CGO_ENABLED=0 go test . -run 'TestPhase4MetricsOptIn|TestPhase4MixedReloadStability' -count=1 -v -timeout 240s

# 真实窗口/指标 opt-in（有桌面环境时；默认 skip）
MYGO_TSX_SMOKE_WINDOW=1 CGO_ENABLED=0 go test ./examples/smoke-window -run TestRealWindowSmoke -count=1 -v -timeout 180s
MYGO_TSX_HMR_WINDOW=1 CGO_ENABLED=0 go test ./examples/smoke-window -run TestRealWindowHMRSmoke -count=1 -v -timeout 180s
MYGO_TSX_HMR_WINDOW=1 MYGO_TSX_HMR_METRICS=1 MYGO_TSX_HMR_LONG=20 CGO_ENABLED=0 go test ./examples/smoke-window -run TestRealWindowHMRSmoke -count=1 -v -timeout 240s
MYGO_TSX_GALLERY_WINDOW=1 CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s
```

**禁止主动触发/等待 GitHub Actions CI**（不要 `workflow_dispatch`、不要 `gh run watch`）；只做本地测试、分阶段提交并 `git push origin main`。

## 5. 当前能力与阶段

- **已完成**：Phase 0–4（v0.4.0，协议 v1）及 Phase 5 **M1/M2/M3/M4**（同 Session HMR 模块内核、状态边界与组件树复用、样式快刷、DevMode source map 反查与 opt-in DevTools 基础、CLI `dev --hmr` 增量链路、DevBridge schema v1 + `Host.Apply` 优先 HotUpdate/回退 Reload、发布剥离与真实窗口 HMR smoke，opt-in；见 [`phase5-m1-validation.md`](./phase5-m1-validation.md)、[`phase5-m2-validation.md`](./phase5-m2-validation.md)、[`phase5-m3-validation.md`](./phase5-m3-validation.md)、[`phase5-m4-validation.md`](./phase5-m4-validation.md) 与总览 [`phase5-validation.md`](./phase5-validation.md)）；v0.3 之后的 typed Go Service Bindings 合并与独立验证修复、typed bindings v2（首参 `context.Context` 异步 Promise）、性能优化轮次 2、简化轮次 3、统一验证/漂移检查/Cookbook、quickstart 高层入口/嵌入式 TSX 与 Phase 5 HMR 预研 Spike；Phase 4 验证记录见 [`phase4-validation.md`](./phase4-validation.md)，dx/binding-verify 合并记录见 [`merge-dx-binding-verify.md`](./merge-dx-binding-verify.md)，quickstart/hmr-spike/code-audit 合并记录见 [`merge-quickstart-hmr-audit.md`](./merge-quickstart-hmr-audit.md)，代码审查 P0-1（`.d.ts` 补齐与 `export-parity` 检查）见 [`p0-1-dts-parity.md`](./p0-1-dts-parity.md)、P0-2（`adapter/mygo` 职责拆分）见 [`p0-2-adapter-split.md`](./p0-2-adapter-split.md)、P0-3（`packages/core/src/index.ts` 模块拆分）见 [`p0-3-core-split.md`](./p0-3-core-split.md)、P0-2/P0-3 合并记录见 [`merge-p0-refactors.md`](./merge-p0-refactors.md)，P1-1（`packages/mygoui-tsx` 共享 helpers/hooks 与 `uiarc` checkbox/toggle 拆分）见 [`p1-1-mygoui-normalization.md`](./p1-1-mygoui-normalization.md)、P1-2（CLI/scripts 模块化）与 P1-4（Go/Gallery 测试整理）见 [`p1-2-p1-4-cleanup.md`](./p1-2-p1-4-cleanup.md)（合并/冲突/验证记录见 [`merge-p1-cli-tests.md`](./merge-p1-cli-tests.md)），P1-3（`mygotsx.go` 与 `reconciler/session.go` 职责拆分）见 [`p1-3-mygotsx-session-split.md`](./p1-3-mygotsx-session-split.md)，历史记录见 [`CHANGELOG.md`](../../CHANGELOG.md)、[`typed-bindings.md`](../typed-bindings.md)、[`typed-bindings-validation.md`](./typed-bindings-validation.md)、[`typed-bindings-independent-verification.md`](./typed-bindings-independent-verification.md)、[`typed-bindings-v2-validation.md`](./typed-bindings-v2-validation.md)、[`code-quality-performance-round2.md`](./code-quality-performance-round2.md)、[`simplification-round3.md`](./simplification-round3.md)、[`merge-typed-bindings.md`](./merge-typed-bindings.md)。
- **当前能力（对外口径）**：
  - 运行时/渲染/响应式/组件/动画/图形/错误卡片/诊断统计/归档/扩展（Widget/Module/Service/Stream）已支持；
  - 高层入口 `mygotsx/quickstart`：`RunSource`（嵌入 TSX 源码，启动时由 `compiler.TransformFS` 编译）/ `RunBytes` / `RunFile` / `RunFS` + `*E`/`Prepare*`/`ReloadSource`，`Options` 支持窗口尺寸/`EngineOptions`/`MountOptions`/`OnEngine`/`MountProps`/`OnReady`/`WindowSetup`/`OnClose`/`Dev`（Dev Bridge manifest 监听）/`Packages`/`OnError`；六个示例入口已迁移为约 20–40 行（含注释与 hook，helper 放同包文件）；`compiler` 增补 `TransformFS`（仅读传入 `fs.FS` + 可选 `PackageSource`，含工作区 `mygoui-tsx` 解析）。
  - `Instance.Reload` 当前整 Session 重建：暂存新 Session 后提交换装，源码/归档/元信息/模块/编译/取消/状态/新 Session 创建/Mount 失败均回滚保留旧 Session 与旧 UI；提交后运行期错误进入可恢复错误态；Reload/Close 串行化并支持 `ctx` 取消；错误返回 `*protocol.ReloadError`（含阶段/尝试/世代）；
  - 通用 Dev Bridge（`mygotsx/devbridge`：Event 单一 schema v1、Bus、FileWatcher 支持 manifest 删除后重建、Host.Apply）已提供；Go CLI `mygotsx dev`（`go run ./cmd/mygotsx dev`）为首个接入方（默认 `schema:1` manifest、`--on-build`/`--on-reload`）；`mygotsx dev --hmr` 输出 schema v1 HMR manifest（`mode:"hmr"`、初始 bootstrap 事件、增量 `updateFile`/嵌入 `updateManifest`/`sourceMaps` 通知/更新 bootstrap fallback、HMR env），`Host.Apply` 对更新事件优先 `Instance.HotUpdate`、失败/不支持回退 `Instance.Reload`（`Result.HotUpdated/Reloaded/Fallback/HotUpdateErr/HotUpdateResult`）；
  - 开发错误叠加层显示错误类别/组件路径/编译位置/最近成功失败 Reload 世代与尝试（DevMode 详细诊断；Release 降级）；
  - 可选显式粗粒度开发状态快照/注入：`Instance.EnableDevState`/`DevStateHooks`/`ExportDevState`/`RestoreDevState` + TSX `defineDevState`（默认 Reload 仍重置 JS 状态；非 HMR）；示例 `examples/dev-state`；
  - 指标：`Stats()` 增补 Reload 成功/失败/回滚计数与世代、`LiveShaders`；`Diagnostics().Reload`/`ReloadStatus()`；混合成功/失败/取消长稳测试无泄漏；真机 Windows smoke 已验证 Reload/回滚/错误卡/重复 Reload/Close 以及 HMR 成功/失败回滚/焦点滚动输入回归；
  - **Phase 5 M1/M2/M3/M4 同 Session 模块 HMR（opt-in）**：`mygotsx build --hmr` / `compiler.TransformFSHMR` 输出 HMR bootstrap（meta `format:"mygo-tsx-hmr"`, `hmrSchema:1`）与稳定模块注册表（相对 ID/hash/initHash/组件元数据/本地 deps）；`compiler.BuildHMRUpdate` 生成增量 classic-script 负载 + manifest；`runtime.Script.RunClassicScript`（Go `CompileScriptWith`/`RunScript`，无 `eval`/`new Function`，`DisableDynamicCode` 可用）；core HMR kernel/live facade/组件稳定 proxy/事务回滚/`__hmr_dispose`；`Session.ApplyHotUpdate` / `Instance.HotUpdate` / `HotUpdateStatus` 及 `Stats`/`Diagnostics().HotUpdate` 计数；未变模块 store/state cell 状态保持、仅变化组件重渲、增删模块 dispose/cleanup、失败回滚保留旧 UI（组件渲染抛错保留旧分支并可后续修复恢复）、旧 ESM 产物 capability 失败回退 `Reload`；动态 children 复用既有 `dynamic:["children"]` create op 标记；**M2 新增**：父子组件/节点树复用（proxy+key+props 浅比较、host/text 节点 ID 保留与稳定事件 callback ID、Show/For/Dynamic/Provider reconcile、key/移动/增删）、顶层 `signal()` state cell（compiler/CLI 注入，initHash+传递依赖 hash 稳定保留、初始化/依赖变化重置并触发组件重渲）、Instance store/Provider（Go `Instance.Store()` + TSX `createStore`/`StoreProvider`/`useStore`，version/migrate/`resetOn`/诊断/宿主读取注入/Reload 暂存 overlay/Close 清空，可序列化路由状态经 store 保持）、依赖图传播与 `hot.accept`/`hot.dispose`/`hot.data`/`hot.decline`（`ReevaluatedModules`/`AcceptedModules` 结果字段、`hot.data` 跨代传递、失败事务不 dispose）、`@mygo-tsx/core/hmr` 内置入口（legacy 惰性 no-op）与子组件渲染失败恢复；**M3 新增**：组件内联静态 `style={{...}}` literal 提取为 style site（`HMRModule.Styles`、`HMRStyleDef{Site,Hash,Spec}`、`__mygo_hmr_style`），样式-only `BuildHMRUpdate` 只下发 `__hmr.styles`（`HMRManifest.UpdatedStyles`/`HotUpdateResult.UpdatedStyles`），运行时按绑定节点 `internStyle+setProp("style",newID)` 更新（不重跑组件/不重建节点/保留本地 signal；`spec:null` 清空；动态/变量/移除回退组件重渲；adapter `ValidateStyleSpec` 事务内预检失败回滚无半更新；Theme/Token 信号重算不重挂）；HMR esbuild 外部 source map（含 `sourcesContent`）+ 模块 `SourceName`/`SourceMap`/`lineOffset` 注册（bootstrap/update 脚本 `kernel.module(...)` 第 6 参经 bridge `hmrRegisterSourceMap` 到 Go `sourcemap` 包 VLQ 反查），DevMode `RuntimeError.Location`/`MappedStack`（`protocol.SourceLocation`；`CompileError.Location` 区分编译/运行期映射位置）经 `Instance.Err()`/错误卡片/`Diagnostics().Location` 生效，映射失败降级原 JS 栈，Release 不注册/不保留 map/不映射/不泄露，旧非 HMR 产物不变；Go `Instance.EnableDevTools()/DisableDevTools()/DevToolsEnabled()/DevToolsSnapshot()/DevToolsJSON()` 与 `ErrDevToolsDisabled`（仅 DevMode 且显式启用；Release 禁用），快照含 HMR 模块 graph/history（成功/rollback）、组件 proxy 实例 `proxyId/signature/renders/failed/hostId/props` 摘要、core 轻量 `signalsCreated/effectsCreated/activeEffects/ownersCreated/activeOwners/cleanupsRegistered/activeCleanups` 计数（DevMode 开启，Release 不计数）、`Stats`/`Reload`/`HotUpdate`/`Error` 与 error/reload/hot_update 历史；无原生面板/overlay；M3 边界：样式仅内联静态 literal（变量/动态/跨模块/Theme bundle 未提取）、source map 仅 HMR 且 DevMode、默认/`--release` 发布产物不含 HMR bootstrap/map；**M4 新增**：`mygotsx dev --hmr` 增量监听（初始 HMR bootstrap + schema v1 manifest；后续 update 脚本 `<outfile>.update.<hmrGeneration>.js`、嵌入 `updateManifest`、source map 侧车通知、更新 bootstrap fallback、`--on-build`/`--on-reload` HMR env；编译失败保留上次产物）、DevBridge 单一 schema v1（`mode`/`hmrGeneration`/`updateFile`/`updateManifest`/`sourceMaps`、校验；不保留旧版本兼容）与 `Host.Apply` 优先 `HotUpdate`/失败或旧产物 capability 不支持回退 `Reload`（`HotUpdated`/`Reloaded`/`Fallback`/`HotUpdateErr`/`HotUpdateResult`）、`FileWatcher` manifest 删除/重建恢复、多 Instance 隔离与 `quickstart.Options.Dev` HMR 路径、构建模式与发布剥离（默认/`--release` 无 HMR bootstrap/source map、`--release` 剥离 devtools/HMR helper、`--hmr` 与 `--release` 互斥）、opt-in Windows 真实窗口 HMR smoke（成功 HMR/failure rollback/焦点滚动输入回归）与 opt-in 长稳/内存指标（`TestHMRM4LongRunMetricsOptIn` / `MYGO_TSX_HMR_METRICS=1`）；详见 [`phase5-m1-validation.md`](./phase5-m1-validation.md)、[`phase5-m2-validation.md`](./phase5-m2-validation.md)、[`phase5-m3-validation.md`](./phase5-m3-validation.md)、[`phase5-m4-validation.md`](./phase5-m4-validation.md)；
  - typed service 支持同步 JSON 形状方法与首参 `context.Context` 自动异步 Promise（独立 goroutine、在 Session JS goroutine settle、Go error/panic reject、Close/Reload/Session 结束取消 ctx）；仍无事件订阅/回调；生成器 `.d.ts` 输出 `Promise<R>`/`Promise<void>`；验证记录见 [`typed-bindings-v2-validation.md`](./typed-bindings-v2-validation.md)；
  - **后续未实现（Phase 6/Backlog 与 M1–M4 边界）**：原生 DevTools 面板/overlay/时间线、变量/动态/跨模块样式提取与 Theme bundle 协议、正式路由包、storage 包、通用 Context 框架、hook-slot 组件状态迁移、`mygoui-tsx` 参考包打包进 HMR；M1–M4 已知边界（循环依赖不支持、不打包参考库、state cell 仅顶层直接命名 `signal()`、样式仅内联静态 literal、source map 仅 HMR/DevMode、host 新增未标记 prop/children 回退子树替换）见各验证记录。
- **Phase 5（v0.5）**：按 [`phase5-hmr-design.md`](./phase5-hmr-design.md) §8 分 M1–M4；**M1、M2、M3、M4 均已完成**（见 [`phase5-m1-validation.md`](./phase5-m1-validation.md)、[`phase5-m2-validation.md`](./phase5-m2-validation.md)、[`phase5-m3-validation.md`](./phase5-m3-validation.md)、[`phase5-m4-validation.md`](./phase5-m4-validation.md) 与总览 [`phase5-validation.md`](./phase5-validation.md)）。未实现能力不能在对外文档写成已支持。
- **参考实现**（独立演进，不阻塞平台主线）：`packages/mygoui-tsx`（Theme/Appearance + Headless 行为层 + UIArc 样式层，39/86 Headless 页、35/121 UIArc 预览页）与 `examples/mygoui-tsx-gallery`（5 分区导航、`windowSize()` 响应式、滚动条、lab 30 组件）；其他参考示例见根 README。性能轮次 2 后参考 Gallery 完整 Session 边际内存约 3.26 MiB（仍超 2 MiB），主题/p95 1.5–2.0 ms、accent 0.57–1.0 ms、页面 3.1–3.75 ms；Launcher UI 边际 356.2 KiB。缺口细节见 [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md) 与各验证记录。

## 6. 对外文档索引（新增/重构）

- 文档中心：[`docs/README.md`](../README.md)
- 核心规格：[`01-requirements.md`](../01-requirements.md) · [`02-architecture.md`](../02-architecture.md) · [`03-roadmap.md`](../03-roadmap.md)
- 入门与概念：[`getting-started.md`](../getting-started.md) · [`quickstart.md`](../quickstart.md) · [`concepts.md`](../concepts.md) · [`extensions.md`](../extensions.md) · [`state-and-persistence.md`](../state-and-persistence.md)
- 指南：[`hot-reload.md`](../hot-reload.md) · [`development.md`](../development.md) · [`verification.md`](../verification.md) · [`testing-and-performance.md`](../testing-and-performance.md) · [`security.md`](../security.md)
- Cookbook：[`cookbook/README.md`](../cookbook/README.md)（宿主模块、typed bindings、Widget/Stream、状态共享、热重载、样式主题、测试、错误诊断）
- 参考与设计：[`AI_COMPONENT_SPEC.md`](../AI_COMPONENT_SPEC.md) · [`typed-bindings.md`](../typed-bindings.md) · [`design-rationale.md`](../design-rationale.md) · [`faq.md`](../faq.md)
- 本次文档重构记录：[`docs-reorg.md`](./docs-reorg.md)
- Go-only 迁移记录（Node 移除、npm 元数据删除、命令/文档改写与假设）：[`go-only-docs.md`](./go-only-docs.md)

## 7. 关键历史与缺口链接

- 阶段验证：[`phase0-validation.md`](./phase0-validation.md)、[`phase1-validation.md`](./phase1-validation.md)、[`phase2-validation.md`](./phase2-validation.md)、[`phase3-validation.md`](./phase3-validation.md)、[`phase4-validation.md`](./phase4-validation.md)、[`phase5-hmr-design.md`](./phase5-hmr-design.md)（Phase 5 预研/Spike）、[`phase5-m1-validation.md`](./phase5-m1-validation.md)（Phase 5 M1 落地验证与边界）、[`phase5-m2-validation.md`](./phase5-m2-validation.md)（Phase 5 M2 状态边界/组件树复用/Instance store/传播/路由与 M3–M4 边界）、[`phase5-m3-validation.md`](./phase5-m3-validation.md)（Phase 5 M3 样式快刷/source map/DevTools 基础、验证与 M4 边界）、[`phase5-m4-validation.md`](./phase5-m4-validation.md)（Phase 5 M4 工作流/DevBridge/发布剥离/真机 HMR smoke 与验证）、[`phase5-validation.md`](./phase5-validation.md)（Phase 5 总览）
- 真实窗口/长稳：[`real-window-smoke.md`](./real-window-smoke.md)、[`dogfooding.md`](./dogfooding.md)
- 质量与性能：[`code-quality-review.md`](./code-quality-review.md)、[`code-quality-fixes-round1.md`](./code-quality-fixes-round1.md)、[`code-quality-performance-round2.md`](./code-quality-performance-round2.md)、[`simplification-round3.md`](./simplification-round3.md)、[`p0-1-dts-parity.md`](./p0-1-dts-parity.md)、[`merge-typed-bindings.md`](./merge-typed-bindings.md)、[`typed-bindings-independent-verification.md`](./typed-bindings-independent-verification.md)、[`typed-bindings-v2-validation.md`](./typed-bindings-v2-validation.md)、[`merge-dx-binding-verify.md`](./merge-dx-binding-verify.md)、[`merge-p1-cli-tests.md`](./merge-p1-cli-tests.md)
- 参考组件库/示例记录：[`mygoui-tsx-slice-validation.md`](./mygoui-tsx-slice-validation.md)、[`mygoui-tsx-controls-parity.md`](./mygoui-tsx-controls-parity.md)、[`mygoui-tsx-uiarc-controls-alignment.md`](./mygoui-tsx-uiarc-controls-alignment.md)、[`mygoui-tsx-gallery-nav-responsive.md`](./mygoui-tsx-gallery-nav-responsive.md)、[`mygoui-tsx-components-expansion.md`](./mygoui-tsx-components-expansion.md)、[`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)、[`p1-1-mygoui-normalization.md`](./p1-1-mygoui-normalization.md)
- 依赖/API：[`dependencies.md`](./dependencies.md)、[`mygo-api-check.md`](./mygo-api-check.md)、[`p1-5a-renderer-spike.md`](./p1-5a-renderer-spike.md)、[`go-cli-stage1.md`](./go-cli-stage1.md)（Go CLI stage 1 历史记录）

## 8. 开发约定

- **Headless/UIArc 分层**：Headless 只做行为/状态/键盘/焦点/无障碍（无固定皮肤，保留 style/render 钩子）；UIArc 消费 Headless + Token/Appearance 提供默认视觉/变体/状态/动效/内联图标；Headless 内不硬编码颜色，UIArc 内不重复实现键盘/a11y。
- **样式**：只用原生语义 props + Token（StyleSpec/Palette/语义 Token/hex8），不使用 Tailwind / CSS class / CSS 字符串语法。
- **高频交互下沉原生**：滚动/拖动/滑块/键盘/焦点/无障碍由 MyGo 原生控件或 base 承担；JS 只声明状态/style/animate 目标，不写逐帧 `requestAnimationFrame`。
- **测试**：组件示例用真实 Go CLI（`cmd/mygotsx build`）产物 + `ui.NewTester`；运行时改动加 Go 回归与 `go test ./packages/core/test ./packages/mygoui-tsx/test -count=1` 的 JS 单测（Go+moejs，无 Node）；真实窗口 smoke 仅 opt-in。
- **归属**：mygoui/UIArc 设计 Token 与 Headless 行为参考 `Cyenoch/mygoui` v0.6.0（MIT，保留 `packages/mygoui-tsx/{LICENSE,NOTICE}.md`）；不得大段照搬 Go 源码、不引入 mygoui Go 运行时依赖。
- **Typed service**：Go 侧 `RegisterService` 注册普通 struct（推荐指针，导出名原样）；首参 `context.Context` 自动异步 Promise（ctx 省略于 TS 签名、Close/Reload 取消），其他方法同步；TS 声明由 `cmd/mygotsx-bindings` 生成并提交，修改绑定源码后运行 `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts` 并保持 `--check` 通过；只支持 JSON 形状与协作式 ctx 取消。
- **文档**：对外文档使用通用平台视角，不写内部代号/防御性句式；已支持与规划严格区分；更新对外文档后检查相对链接与命令/版本/API 一致性。
- **提交**：小步 Conventional Commits，修改 core 同步 `runtime/*_virtual.js`（`go run ./cmd/build-core`），依赖升级单独提交；只做当前任务，不启动 helper、不触发 CI；分阶段提交并 `git push origin main`。仓库无 `package.json`（Node/npm 元数据已删除）。

## 9. Worker 工作约定

- 只做当前任务，不主动启动其他 helper（除非任务要求）；不触发 GitHub Actions CI，不等待 CI，不 `workflow_dispatch`。
- 本地跑完相关验证（至少 `go run ./cmd/verify fast` + Go/JS 单测；涉及 runtime 加 `go test ./...` 与 race），分阶段 Conventional Commits，`git push origin main`，回报提交哈希与验证结果。Go-only 工具链命令见 [`go-only-docs.md`](./go-only-docs.md) 与 [`docs/development.md`](../development.md)。
- 新任务优先阅读本文件与对外文档中心，再按需读对应模块 README / parity / gaps 文档，避免重复阅读全部历史验证长文。
