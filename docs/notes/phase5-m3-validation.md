# Phase 5 M3 验证记录 · 样式快刷、Source Map、DevTools 基础

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-29 |
| 阶段 | Phase 5 / M3（M1/M2 全部能力保留；M4 未实现） |
| 环境 | Windows 11 amd64；Go 1.27.3；moejs `v0.1.1`；MyGo `v1.0.0-beta.17`；esbuild `0.28.2`；Node 23 |
| 关联文档 | [`phase5-hmr-design.md`](./phase5-hmr-design.md)、[`phase5-m1-validation.md`](./phase5-m1-validation.md)、[`phase5-m2-validation.md`](./phase5-m2-validation.md)、[`../hot-reload.md`](../hot-reload.md)、[`../03-roadmap.md`](../03-roadmap.md) |
| 代码提交 | `5e3fe2f` feat(hmr): add M3 style fast refresh, source maps and opt-in DevTools（docs 提交随后） |

## 1. 范围与结论

M3 目标（设计 §8）：**仅样式/Token 变化不重建 JS/NodeRecord；运行期错误栈映射回 TSX 文件/行列；DevMode opt-in 可查看节点/状态/HMR 概览**。本里程碑只实现 M3；M4（CLI `dev --hmr` 增量监听/模块清单/update 脚本、DevBridge `Host.Apply` 优先 `HotUpdate`/回退 `Reload`、真实窗口跨 HMR smoke/长稳、发布剥离 HMR/source map 与文档收尾）不在本次范围。

已落地并验证：

1. **样式快刷（Style Fast Refresh）**：
   - 编译期（Go `compiler.TransformFSHMR` 与 CLI `build --hmr` 对称实现）对组件内联静态 `style={{...}}` object literal 做词法提取（仅纯 literal 对象/数组/字符串/数字/布尔/null/undefined；变量、getter、函数调用、模板插值等动态样式不提取），按 `(moduleId, Component#styleN)` 生成稳定 site（`src/ui.tsx#default#style0` / `src/ui.tsx#App#style0`），源码改写为 `__mygo_hmr_style("site")`；组件 hash 以占位符替代被提取 literal，因此仅改字面量时 module hash 与 component hash 均不变，`BuildHMRUpdate` 只下发 `__hmr.styles({site:{hash,spec}})`（不发送 `__hmr.module`），`HMRManifest.UpdatedStyles` 与 `HotUpdateResult.UpdatedStyles` 列出变化 site。
   - 运行时 core 维护 style site → 节点绑定表：每个绑定节点在挂载时登记 `active` 绑定，样式更新由 kernel 事务暂存并在成功提交后调用 `applyHmrStyleSites`，对每个绑定节点 `internStyle(newSpec)` 并 `setProp("style", newID)`；**不执行组件函数、不重建 JS 状态/组件实例/节点树，节点 ID/事件 callback/本地 signal 保持**；`spec: null` 将节点 style 置 0 清除。
   - 失败语义：样式 spec 在 `__hmr.styles(...)` 阶段经 `hmrValidateStyle` bridge 路由到 `adapter/mygo.ValidateStyleSpec`（复用 `compileStyleSpec`）预检；非法样式在 JS 事务内抛错触发 abort，不排队任何 UI op；与模块 factory 抛错同一事务回滚（`RolledBack=true`），旧 UI/旧样式/旧状态保持，后续修复更新恢复。
   - 回退：未提取的动态样式仍由样式 effect 只更新对应节点；编辑动态/变量表达式或从组件移除 `style` 属性会改变 component hash，回退通用组件 HMR 重渲染（本地 signal 重置，符合 M2 规则）。`ThemeProvider`/Token 变化继续通过 `rec.theme()` / 样式信号与 `ui.Themed`/`s.Dynamic` 重算，不重挂节点；adapter HMR 始终为新 spec 分配新 style ID（不原地覆盖 `rawStyles` ID，`s.Attr` 内容缓存不可变，无 stale cache）。
   - 默认/非 HMR 路径零行为变化：旧 `build`/`TransformTSX`/`TransformFS` 不注入 style site；core 仅在收到 `__mygo_hmr_style` token 时走新分支。
2. **Source map 链路**：
   - HMR esbuild transform 开启 `SourcemapExternal` + `SourcesContentInclude`；`HMRModule` 新增 `SourceName`/`SourceMap`（`SourceMap` 不进入 JSON manifest），bootstrap 与 `BuildHMRUpdate` 的 `kernel.module(...)` 第 6 参携带 `{sourceName, lineOffset, sourceMap}`（行偏移由构建器按生成脚本文本实际换行计算，兼容 bootstrap 与 classic hot-update script 组合）。
   - 新增纯 Go `sourcemap` 包（无外部依赖）：Source Map v3 JSON + base64 VLQ 解码、按生成行/列最近段反查、按脚本文本名 + 模块 `lineOffset` 分派、`ResetScript`/有界 LRU（最多 8 个脚本）管理；栈帧解析支持 `at fn (file:line:col)` 与 `at file:line:col`，未映射帧原样保留；映射失败返回空/`nil` 降级原 JS 栈。
   - kernel 通过 `__mygo_bridge.hmrRegisterSourceMap` 在模块求值前注册 map 到 `reconciler.Session` 的 registry；bootstrap 使用 `Module.Name()`，每次 `ApplyHotUpdate` 使用 `hot-update-N.js` 并先 reset 同名脚本 map；`runtime` 增强 `Call`/`RunClassicScript`/Load 异常栈（`rt.StackTrace`），`Session.reportError` 与 `ApplyHotUpdate` 在 DevMode 映射 `RuntimeError.Stack`：`RuntimeError.Location *protocol.SourceLocation{File,Line,Column}`（运行期映射位置）、`MappedStack`（映射后栈）、`Stack`（原 JS 栈保留）；`CompileError.Location` 与 `RuntimeError.Location` 共用 `protocol.SourceLocation` 但字段区分编译位置与运行期映射位置。
   - `Instance.Err()`、`Instance.Diagnostics().Location`、DevMode 错误卡片（`位置: File:Line:Column` + 映射后调用栈）生效；组件渲染、事件回调（热脚本 `hot-update-N.js`）、热更新模块 factory 抛错均映射到 TSX 行列；映射失败/旧非 HMR 产物（无 map）降级原栈。
   - Release（`DevMode:false`）：Session 不注册/不保留 map（丢弃 `sourcesContent`）、不映射、`RuntimeError.Location==nil`/`MappedStack==""`、错误卡片不显示位置/栈；默认 legacy `build`/`TransformTSX`/`TransformFS` 保持 `Sourcemap: None`（旧非 HMR 产物行为不变）。
3. **DevTools 基础（opt-out/opt-in）**：
   - Go API：`Instance.EnableDevTools() bool`、`DisableDevTools()`、`DevToolsEnabled() bool`、`DevToolsSnapshot() (DevToolsSnapshot, error)`、`DevToolsJSON() ([]byte, error)`；`ErrDevToolsDisabled`。仅在 `EngineOptions.DevMode: true` 且显式 `EnableDevTools()` 后可用；Release 下 `EnableDevTools` 返回 false、快照/JSON 返回 `ErrDevToolsDisabled`；`Close` 后返回 `protocol.ErrClosed`；不调用 JS 回调内同步等待（`Script.InLoop()` 时跳过 JS 采集）。
   - 快照数据：`HMR`（modules：ID/hash/initHash/deps/components/exports/evals/selfAccept/acceptSpecs；mounted component instances：`proxyId/signature/renders/failed/hostId` 与 props 摘要 keys/类型（不保留原始引用/不泄漏大对象）；history 成功与 rollback/失败条目含 updated/added/removed/reevaluated/accepted/styles/rerendered/preserved/renderFailures；rollbacks/disposeErrors/acceptErrors/stateCells/styleSites/stores/lastResult）、`Components`、`Reactive`（core 轻量计数：signalsCreated/effectsCreated/activeEffects/ownersCreated/activeOwners/cleanupsRegistered/activeCleanups，仅数字；“DevMode Session 创建时开启计数，Release 不开启”）、`Stats`、`Reload`、`HotUpdate`、`Error`（含统一 `Location`）与 `History`（启用期间记录 error/reload/hot_update 事件，有界 50）。kernel stats 同步增补上述字段；模块级 history 始终有界 50。
   - 仅 JSON/快照与开关 API，不实现原生面板/overlay（设计允许“先数据快照/JSON + 可开关无头测试，再做面板”）；不进入默认 UI/不默认显示；Release 不包含/不泄露数据（`EnableDevTools` 拒绝、核心计数关闭、源 map 丢弃）。
   - 兼容：新构建的 HMR bootstrap 与 legacy wrapper（compiler/CLI）导出 `__mygo_devtools_set_enabled`/`__mygo_devtools_snapshot`（legacy `hmr:null`）；旧产物缺该可选 hook 时降级为 Go 侧 Stats/Reload/HotUpdate/Error/History 快照。

## 2. 实现模块与 API

### 2.1 编译期 / CLI（`compiler/hmr_style.go`、`compiler/hmr_meta.go`、`compiler/hmr_state.go`、`compiler/hmr.go`、`compiler/compiler.go`、`packages/cli/src/hmr-style.mjs`、`hmr-build.mjs`、`hmr-meta.mjs`、`hmr-state.mjs`、`build.mjs`）

- `HMRModule` 新增 `Styles []HMRStyleDef`（`Site/Hash/Spec`，Spec 不进入 JSON manifest）、`SourceName`、`SourceMap`；`HMRStyleDef`；`HMRManifest.UpdatedStyles`。
- `scanModuleMetadata(src) (components, initHash, styleSites)`：组件 hash 对提取 literal 使用占位符 `__MYGO_HMR_STYLE__`；`isStaticStyleLiteral` 仅接受嵌套 literal 对象/数组/字符串/数字/布尔/null/undefined，拒绝标识符调用/箭头/模板 `${}`/运算符；`scanStyleSites` 跳过注释/字符串/模板/`const|let|var|function|... style =` 声明；site key 为 `moduleId#Component#styleN`。`instrumentHMRSource` 合并 state cell 与 style site 源码编辑并注入内部 imports（`__mygo_hmr_state` / `__mygo_hmr_style`）。
- `TransformFSHMR` esbuild `SourceMapExternal` + `SourcesContentInclude`；`HMRModule.SourceMap` 保存 `res.Map`；`BuildHMRUpdate` 收集 styles delta 并写入 `__hmr.styles(...)`（仅有变化 site 时生成）与 `UpdatedStyles`；`writeHMRModuleCall`/CLI `buildBootstrap` 计算 `lineOffset` 并附加 sourceInfo；bootstrap 初始在 try 内注册全部 styles。
- CLI `build --hmr` 与 Go 对称：`hmr-style.mjs` 实现同一词法扫描/静态 literal 校验/component hash 占位符/源码编辑；`hmr-meta.mjs` 导出共享词法 helper 与 `scanComponentSegments`；`hmr-state.mjs` 导出 `stateCellEdits`/`applyHMREdits`；`buildBootstrap` 线性跟踪行号并注册初始 style bundle 与 devtools/source-map hook。
- `compiler.TransformTSX`/`TransformFS` legacy 入口与 `Sourcemap: None` 保持不变，仅包装入口新增可选 devtools hook exports；`CompileError.Location` 在编译器诊断与运行时语法/resolve 错误中填充。

### 2.2 运行时 / core（`packages/core/src/style-sites.ts`、`host/props.ts`、`hmr/kernel.ts`、`hmr/sourcemap.ts`、`metrics.ts`、`reactive.ts`、`index.ts`、`index.d.ts`、`bridge.d.ts`）

- `style-sites.ts`：`__mygo_hmr_style(site)` 返回 style site token；site spec registry + binding registry（`bindHmrStyleSite` 维护 active 绑定，cleanup 解绑，无节点强引用泄漏）；`validateHmrStyleSpec` 调用 `hmrValidateStyle`；`applyHmrStyleSites(defs)` 更新 spec 并调用每个绑定 `update()`；`hmrStyleSiteStats` 提供 bounded node count 摘要。
- `host/props.ts`：`prepareHostProps` 识别 style site token，用当前 site spec + anim props intern style；`bindHostProps` 注册 site binding 并通过节点 cleanup 解绑（节点复用/dispose 自动清理）；静态/动态/anim 既有路径不变。
- kernel：`styles(defs)` 事务暂存 + 生成期 >0 时预检；`end()` 成功提交后 `applyHmrStyleSites`，失败 `abort()` 丢弃暂存；`HotUpdateResult`/kernel result 增加 `styles`（映射 Go `UpdatedStyles`）；`module()` 第 6 参 `sourceInfo` 在求值前调用 `reportHmrSourceMap`；kernel stats 增补 `history`（成功/失败/rollback，有界 50）、`styles` site 统计、`lastAppliedStyles`、实例 `signature`/`proxyId`/`hostId`/`props` 摘要。
- `hmr/sourcemap.ts`：`reportHmrSourceMap` best-effort 调 bridge；`metrics.ts`：DevTools 开关 + 计数 JSON（`__mygo_devtools_set_enabled`/`__mygo_core_metrics`）；`reactive.ts`：在 enabled 时对 Signal/Effect/Owner/cleanup 计数（无引用）；`index.ts` 导出 `__mygo_hmr_style`、`__mygo_devtools_set_enabled`、`__mygo_core_metrics` 并同步 `index.d.ts`；`bridge.d.ts`/`runtime/bridge.js` 新增 `hmrRegisterSourceMap`/`hmrValidateStyle`。
- Go 新增 `sourcemap/`：`Parse`/`Map.Lookup`/`Registry.RegisterModule`/`ResetScript`/`MapFrame`/`MapStack`/`ScriptCount`；`reconciler/sourcemap.go`：`bridgeRegisterHMRSourceMap`（仅 DevMode 保留 map）、`bridgeValidateHMRStyle`（Applier 实现 `StyleValidator` 时预检，错误以结构化 RenderError 抛回 JS）、`decorateRuntimeError`；`reconciler/session.go` 初始化 registry、bootstrap scriptName、DevMode 启动时调用 `__mygo_devtools_set_enabled`；`hotupdate.go` 设置/重置 hot-script map 名并在失败路径映射错误；`runtime/errors.go`/`script.go` 补全异常栈；`protocol/errors.go` 新增 `SourceLocation`、`CompileError.Location`、`RuntimeError.Location`/`MappedStack`；`adapter/mygo/errorcard.go` DevMode 显示运行期映射位置与 `MappedStack`、`adapter/mygo/adapter.go` `ValidateStyleSpec` 与缓存失效说明。
- `devtools.go`：`ErrDevToolsDisabled`、`DevToolsModule`/`DevToolsComponent`/`DevToolsHMRUpdate`/`DevToolsHMR`/`DevToolsReactive`/`DevToolsError`/`DevToolsHistoryEvent`/`DevToolsSnapshot`、`EnableDevTools`/`DisableDevTools`/`DevToolsEnabled`/`DevToolsSnapshot`/`DevToolsJSON`；`types.go` Instance devtools 状态；`instance.go`/`reload.go`/`hotupdate.go` 在启用期间记录 error/reload/hot_update 历史（有界 50）；`diagnostics.go` 增补 `InstanceDiagnostics.Location`；`protocol.SourceLocation` 用于 CompileError/RuntimeError/Diagnostics/DevTools。

### 2.3 对外 API 速查

```go
// Source location model
loc := protocol.SourceLocation{File: "src/ui.tsx", Line: 7, Column: 9}

// Reload / HotUpdate error mapping (DevMode HMR only; nil/"" in Release)
var re *protocol.RuntimeError
if errors.As(ins.Err(), &re) {
    _ = re.Location   // mapped TSX SourceLocation or nil
    _ = re.MappedStack // mapped stack (raw JS frames preserved for unmapped)
    _ = re.Stack       // original raw JS stack
}
diag := ins.Diagnostics() // diag.Location == compile or runtime-mapped location (nil if unavailable)

// Style fast-refresh result fields
res, _ := ins.HotUpdate(ctx, upd)
_ = res.UpdatedStyles // applied style site IDs (empty for logic-only updates)

// DevTools opt-in (DevMode only; Release EnableDevTools() == false)
if ins.EnableDevTools() {
    snap, err := ins.DevToolsSnapshot()
    raw, err := ins.DevToolsJSON()
}
ins.DisableDevTools()
```

## 3. 状态保留/重置与失败语义（M3 增量）

| 状态/场景 | 同 Session HMR 行为 | 失败/回退 |
| --- | --- | --- |
| 仅内联静态 style literal 变化（含 token 字符串、数字、嵌套 hover/enter/animate） | module/component hash 不变；只发送 `__hmr.styles`；绑定节点 `setProp("style", newID)`；节点 ID/状态/组件本地 signal/渲染次数不变 | 非法 spec 预检抛错 → 整个事务 abort，零 UI op，旧样式/旧 UI 保持；修复后正常应用 |
| `spec: null` 样式移除 | 绑定节点 `setProp("style", 0)`；不重建节点/不重跑组件 | 事务规则同上 |
| style 与逻辑强耦合（变量样式、getter 字段、函数调用/模板、跨模块样式、移除 JSX style 属性） | 不提取；编辑改变 component hash → 回退通用 HMR 重渲染（本地 signal 重置） | 沿用 M1/M2 失败回滚/渲染失败恢复 |
| 动态样式 getter 运行期更新（`width.update`） | 既有样式 effect 只更新自身节点；组件不重渲 | 渲染错误上报/恢复 |
| `ThemeProvider`/Token/Appearance 变化 | `rec.theme()`/样式信号重算，`ui.Themed`/`s.Dynamic` 更新外观；节点/组件实例/local signal 保留；不新增 Theme bundle 协议 | 既有 theme 校验错误 fail-fast/RenderError |
| 样式与模块/名称代码同时变化 | 模块 factory 重求值 + 样式 bundle 更新同一事务；成功提交先应用样式再选择性重渲；失败统一回滚 | 不半更新 |
| DevMode 运行期/工厂/回调错误 | 栈经 source map 映射：`RuntimeError.Location`/`MappedStack` 设置；错误卡片/`Diagnostics().Location` 显示 TSX 位置 | 映射失败/无脚本 map/旧产物 → `Location==nil`、原 `Stack`；Release 不注册/不映射/不显 |
| DevTools | 默认关闭（即使 DevMode）；`EnableDevTools` 后快照可用；Release `EnableDevTools()==false`、查询返回 `ErrDevToolsDisabled`；Close 返回 `ErrClosed`；计数仅 DevMode 且只保留数字/摘要（不持引用）；历史有界 | 旧产物缺 snapshot hook 时快照仍含 Go 侧 Stats/Reload/HotUpdate/Error/History；JS 回调内查询跳过 JS 采集避免死锁 |

## 4. 测试与验证证据

### 4.1 新增/更新测试

- **core Node（`packages/core/test/hmr-m3.test.mjs`，由 `npm run test:core` 运行）**：样式 site 初始注册/节点绑定、样式-only 更新无 module 重求值/无组件重渲/无节点重建、新 style ID 与 spec 正确、绑定节点 `setProp("style")` 更新、本地 signal 保留、`spec:null` 清空、失败事务（样式暂存 + module factory throw）零 op/旧值保持/generation 不变/rollback history、恢复后样式应用；statsJson `instances` signature/props 摘要、`history`、`styles` site stats。
- **Go compiler（`compiler/hmr_style_test.go`）**：静态 style literal 提取（嵌套对象/数组、`site` key、Spec 保留、transformed module code 不含 literal、bootstrap 注册 styles）；本地 `const style = {...}` 不被误改；动态 style 不提取且编辑改变 component hash；style-only 编辑 module/component hash 不变、delta 仅含 styles 不含 module、manifest `updatedStyles`。
- **Go runtime（`runtime/classic_script_test.go`）**：`Call`/`RunClassicScript` 异常 `RuntimeError.Stack` 包含 moejs `sourceName:line:col`。
- **Go sourcemap（`sourcemap/sourcemap_test.go`）**：VLQ 解析/按行反查/列选择/无效 VLQ 拒绝；模块行偏移 `MapFrame`、`MapStack` 保留未映射帧与首帧 Location、无 map/未知脚本降级空结果、`ResetScript` 清理。
- **Go/UI 集成（`phase5_hmr_m3_test.go`）**：
  - `TestHMRM3StyleFastRefreshKeepsStateAndNodes`：style-only 构建断言（Styles metadata、code 不含 literal、SourceName/SourceMap/sourcesContent）；加载/点击构建本地 state；style-only delta 无 module call、manifest `UpdatedStyles`；HotUpdate 后 `RerenderedComponents==0`、`UpdatedStyles`、节点/回调/组件渲染次数不变、本地 signal 保留、`Styles`/`AppliedOps` 增加、DevTools style site boundNodes 保持、history 记录 styles；移除 style 属性回退组件重渲且无错误。
  - `TestHMRM3DynamicStyleFallbackAndStyleRollback`：动态 style 未被提取；点击 width 信号只更新样式（Styles 增加、组件渲染次数不变）；编辑动态表达式改变 component hash 并回退重渲；非法 token 样式 spec 使 HotUpdate stage `script`/code `render`/`Rollbacks=1`、generation 不变、零 UI op/`Styles`/`AppliedOps` 不变、旧状态保留、后续合法更新恢复且本地 signal 保持。
  - `TestHMRM3ThemeSwitchKeepsNodes`：ThemeProvider 主题信号切换保持节点/回调/`Builds` 不变、组件渲染次数不变、本地 signal 保留。
  - `TestHMRM3SourceMapMapsRuntimeErrorsToTSX`（DevMode）：组件渲染位于 TSX:4:9 抛错映射 `RuntimeError.Location`/`MappedStack`/`Diagnostics().Location`/错误卡片“位置: src/ui.tsx:4:9”；Release 加载同一 artifact（`ui.js`）不映射、无 `Location`/`MappedStack`、错误卡片无位置/栈、`EnableDevTools` false。
  - `TestHMRM3SourceMapHotScriptCallbackAndFactoryErrors`：热更新 `hot-update-N.js` 事件回调抛错映射 TSX:7:38（错误卡片同步显示）；热更新顶层 factory 抛错在 `HotUpdateError` 下解包 `RuntimeError` 映射 TSX:2；失败 rollback 世代/计数保持。
  - `TestDevToolsOptInSnapshotAndReleaseIsolation`：默认 `DevToolsSnapshot`/`DevToolsJSON` 返回 `ErrDevToolsDisabled`；Enable 后快照 Header/Stats/HMR module（hash/initHash/evals/components）/Components（proxyID/signature/renders/failed/props）/Reactive（Enabled、signals/effects/owners/cleanups）/JSON 合法；组件更新后 renders=2、HMR history 成功条目、Go history 事件；失败更新出现 rollback history 与失败事件；Disable 后再查询禁用、重新 Enable 保留历史；Release `EnableDevTools` false 且快照/JSON `ErrDevToolsDisabled`。
  - `TestCLIHMRM3StyleAndSourceMapParity`：真实 `node packages/cli/bin/mygo-tsx.mjs build --hmr` 产物加载后 Go 生成 style-only delta 成功应用（`RerenderedComponents==0`、本地 signal/节点数保持）；CLI 产物组件抛错经 source map 映射 TSX:3。
- **既有回归**：M1/M2 Go/UI 测试（`TestHMR*`/`TestCLIHMR*`）、core HMR 测试、runtime/compiler/reconciler/adapter、Phase 4 Reload/DevState/DevBridge/CLI dev、examples/Gallery 与全量 `-race` 在 `verify:full` 中通过。

### 4.2 本机执行命令与结果（2026-12-29）

```sh
# 全量本地验证（不含 CI；仅本地）
npm run verify:full
# 结果：14/14 PASS（84.35s，2026-12-29）
#   drift 6/6（70 markdown files, 0 broken；core 86/164；bridge 19/19）、typecheck、
#   typed-bindings strict、core/mygui 单测、drift self-test、bindings --check、
#   go build ./examples/...、build:examples、go vet、gofmt、
#   CGO_ENABLED=0 go test ./...（12.59s）、Gallery 无头（6.77s）、
#   CGO_ENABLED=1 go test -race ./...（53.68s）全部通过

# 专项（补充 verbose 证据）
CGO_ENABLED=0 go test . -run 'TestHMR|TestCLIHMR|TestDevTools' -count=1 -v -timeout 240s
# 结果：M3 新增 7 个 Go/UI 测试（TestHMRM3* 5 个 + TestCLIHMRM3StyleAndSourceMapParity + TestDevToolsOptInSnapshotAndReleaseIsolation）+ M1/M2/CLI 全部 PASS
CGO_ENABLED=0 go test ./runtime ./compiler ./protocol ./sourcemap -count=1
# 结果：runtime/compiler/protocol/sourcemap 全 PASS（含 TestParseLookupAndOffsets、TestRuntimeErrorIncludesJSStack、TestTransformFSHMRStyleSitesExtractionAndDelta）
npm run build:core && npm run test:core
npm run check:drift
npm run test:drift
```

未运行/未等待 GitHub Actions CI，未触发 `workflow_dispatch`。

### 4.3 性能初值（本机无头样本，非承诺）

- M3 后 `TestHMRRepeatedUpdatesBounded`（100 轮模块更新，DevMode，含每轮 style/source map 注入与编译）：本机 2026-12-29 总计 `207.2 ms`，平均 `2.07 ms/轮`（build `1.39 ms/轮` + apply/frame `0.68 ms/轮`），每轮稳定 `Nodes=7`、`Callbacks=1`、goroutine `3→3`；相较 M2 记录的 `194.7 ms / 1.95 ms/轮` 增量在噪声范围内（含 map/styles 载荷与编译），无节点/回调/goroutine 泄漏。
- 样式-only 更新不重跑组件/不重建节点，主要开销为样式预检编译 + 新 style ID 注册 + 绑定节点 style prop 更新；source map 反查仅在 DevMode 错误报告/诊断路径发生（注册 map 时有界保留最近 8 个脚本）。

## 5. 已知限制与 M4 未实现项

1. **样式提取范围**：仅覆盖组件内联静态 object literal（嵌套对象/数组/字面量）；变量/跨模块样式定义、getter 字段、函数调用、模板插值、动态表达式不提取，编辑时回退组件签名重渲染（非样式快刷）。style site key 使用组件名 + 序数；新增/删除/重排 style literal 会改变 component hash 并重渲染该组件（安全回退，不保证新增/删除时零重渲）。
2. **样式失败与 adapter 预检**：预检通过 bridge 在 JS 事务内调用 Go adapter `compileStyleSpec`（DevMode fail-fast 与 Release 降级语义保持）；若 Applier 不实现 `StyleValidator`（自定义测试/宿主 Applier），样式非法值仍可能在 UI 应用阶段报错，需由 Applier 提供预检能力；当前仅 `adapter/mygo` 实现。
3. **Theme 范围**：未新增 Theme bundle 提取/热替换协议；`ThemeProvider`/Token/Appearance 走既有信号/`ui.Themed` 重算（不重挂），样式快速刷新与主题信号正交。
4. **Source map 范围**：仅 HMR 产物（`--hmr`/`TransformFSHMR`）开启 esbuild source map 并内嵌 `sourcesContent`；默认 legacy `build`/`TransformTSX`/`TransformFS` 保持 `Sourcemap: None`。HMR 产物文本仍含 map 数据（DevMode 使用）；Release 运行时丢弃 map/不映射/不泄露，但发布流程剥离 HMR/source map 与产物模态留到 M4。映射按生成脚本名 + 模块行偏移 + 每模块 map 反查；bootstrap/hot-update 中非模块 factory 帧（如 `__mygo_mount`、core 内部帧）未映射时保留原 JS 帧。旧产物无 map 时降级原 JS 栈。
5. **DevTools 范围**：仅 JSON/Go 结构快照与开关 API（无原生面板/overlay/时间线/火焰图）；HMR 数据仅 HMR 产物提供（legacy wrapper `hmr:null`）；组件实例列表为当前 mounted proxy 快照（含 `proxyId/signature/renders/failed/hostId/props` 摘要），非交互式节点树；Reactive 为轻量累计/活跃计数（不提供 signal 图或 effect 明细）；历史事件仅启用期间记录并保留最近 50 条；旧产物缺可选 hook 时快照仅含 Go 侧 Stats/Reload/HotUpdate/Error/History。
6. **未实现（M4 与后续）**：CLI `dev --hmr` 增量监听/模块清单/update 脚本/source map 通知；DevBridge schema 扩展与 `Host.Apply` 优先 `HotUpdate`/失败回退 `Reload`；断连重建/多实例 dev 流程；真实窗口跨 HMR smoke（焦点/滚动/输入法）与长稳/内存 opt-in 指标；发布文档/CHANGELOG/迁移说明收尾与发布 HMR/map 剥离；原生 DevTools 面板/overlay；正式路由包、storage 包、通用 Context 框架、hook-slot 组件状态迁移、`mygoui-tsx` 等参考包打包进 HMR。
