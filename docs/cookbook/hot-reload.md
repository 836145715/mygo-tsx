# 热重载（当前实现 v0.4 + Phase 5 M1–M4 opt-in HMR）

适用于：开发期修改 TSX 后重建产物、由宿主调用 `Instance.Reload` 替换界面，或通过 Dev Bridge 把构建结果通知接入宿主；了解失败时旧 Session 是否保留、状态会丢什么；以及 Phase 5 opt-in 的同 Session 模块热替换（`--hmr` + `Instance.HotUpdate` + `dev --hmr`）。

完整语义、失败矩阵与规划见 [hot-reload.md](../hot-reload.md)；状态归属见 [state-and-persistence.md](../state-and-persistence.md) 与 [state-sharing.md](./state-sharing.md)。

## 1. `mygo-tsx dev` 监听重建与 Dev Bridge

```sh
node packages/cli/bin/mygo-tsx.mjs build src/ui.tsx --outfile dist/ui.js --module-id demo

node packages/cli/bin/mygo-tsx.mjs dev src/ui.tsx \
  --outfile dist/ui.js \
  --module-id demo \
  --manifest dist/manifest.json \
  --on-build "node scripts/notify-host.mjs" \
  --on-reload "node scripts/notify-host.mjs"
```

- 监听入口所在目录（含本地相对 import 模块），文件变化去抖约 50 ms 后重建；构建中到达的变更排队。
- 构建失败保留上次成功产物，不写半成品；失败 manifest 写 `{ "schema": 1, "generation": N, "ok": false, "outfile": ..., "entry": ..., "moduleId": ..., "protocolVersion": 1, "error": "...", "builtAt": ... }`（`generation` 保持上次成功值）。
- 构建成功后写产物并更新 manifest：`{ "schema": 1, "generation": N, "ok": true, "outfile": ..., "entry": ..., "moduleId": ..., "protocolVersion": 1, "builtAt": ... }`。
- `--on-build` 在每次构建尝试（成功/失败）后异步执行，设置 `MYGO_TSX_RELOAD_SCHEMA`（`1`）、`MYGO_TSX_RELOAD_OK`（`1`/`0`）、`MYGO_TSX_RELOAD_FILE`、`MYGO_TSX_RELOAD_GENERATION`、`MYGO_TSX_RELOAD_ENTRY`、`MYGO_TSX_RELOAD_BUILT_AT`、可选 `MYGO_TSX_RELOAD_MODULE_ID`，失败时额外设置 `MYGO_TSX_RELOAD_ERROR`；`--on-reload` 仅在成功后执行（也支持 `MYGO_TSX_ON_BUILD`/`MYGO_TSX_ON_RELOAD` 环境变量）。
- 通用 Dev Bridge `mygotsx/devbridge`（Event 单一 schema v1、`Bus`、`FileWatcher`、`Host.Apply`）不依赖 CLI：宿主监听 manifest 或直接 `Bus.Publish` 即可驱动 `Instance.Reload` 或 schema v1 HMR 更新（优先 `Instance.HotUpdate`、失败/不支持回退 `Instance.Reload`）；`ok:false` 事件不会更新，旧界面保持不变。`dev --hmr` 写 schema 1 HMR manifest（update 负载/内嵌 `updateManifest`/source map 通知/`MYGO_TSX_RELOAD_MODE=hmr` 等 env）。宿主接入示例见 [hot-reload.md](../hot-reload.md) 第 4–5 节。

## 2. 宿主调用 `Instance.Reload`

```go
func reloadFrom(ctx context.Context, inst *mygotsx.Instance, uiPath string) error {
    src, err := mygotsx.FromFile(uiPath)
    if err != nil {
        return err // 读文件/协议元信息错误：旧 Session 保留
    }
    // 注意：在独立 goroutine / UI 宿主逻辑中调用，不要在 JS 回调中调用。
    return inst.Reload(ctx, src)
}

engine := mygotsx.NewEngine(mygotsx.EngineOptions{
    DevMode: true, // 开发期：未知组件/属性/Token/动画/图形配置返回结构化 RenderError，错误卡片显示完整上下文
})
```

当前 `Reload` 是**整 Session 重建**，但 v0.4 采用暂存新 Session 后两阶段换装：

1. 在扰动旧 Session 之前完成读取、归档签名校验、协议元信息校验、宿主模块/Service 工厂构建与编译；这些阶段失败保留旧 Session、旧 Handle 与旧 UI。
2. 可选导出/注入显式状态（仅启用 `EnableDevState` 时），随后在独立缓冲调度器上创建并预挂载新 Session；此阶段任何修改 UI 的回调都被缓冲。状态恢复/新 Session 创建/Mount 失败都会丢弃暂存 Session 并保留旧 Session 与旧 UI。
3. 新 Session 挂载成功后提交换装：旧 Handle 立即失效，旧 JS 事件循环终止，旧 `OnCleanup` / Service `Close`/`Dispose` 清理与旧 UI 清理先入队，然后把新 Session 初始批次替换根视图；`Reload`/Close 与并发 Reload 串行化并支持 `ctx` 取消/超时。
4. 只有成功提交后才关闭旧 Session；提交后的新 Session 运行期 JS 错误进入可恢复错误态并显示错误卡片，再次 `Reload` 或点击“重新加载”可恢复。

失败（除关闭后返回 `protocol.ErrClosed` 外）包装为 `*protocol.ReloadError`（`Stage`/`Attempt`/`Generation`/`Err`），`protocol.ReloadStageOf(err)` 返回阶段，`protocol.CodeOf(err)` 透传原始类别。其他约束：同一 Instance 的 `Load`/`Reload`/`Close` 串行化；JS 回调中调用 `Reload`/`Close` 被拒绝；`Reload` 不接收新的 `MountOptions`，沿用首次 `Load` 的 `ID` 与 `Props`；归档来源会在 Reload 时重新校验。HMR 产物则可在同一 Session 使用 `Instance.HotUpdate(ctx, mygotsx.HotUpdate{Generation, Entry, Manifest, Script})` 应用 `compiler.BuildHMRUpdate` 生成的变化模块经典脚本；Phase 5 M1/M2 支持组件树复用、顶层 state cell、Instance store/Provider、`hot.accept/dispose/data` 依赖传播与失败事务回滚保留旧 UI，旧 ESM 产物返回 capability 失败并继续使用 Reload。详见 [hot-reload.md](../hot-reload.md) §1.1、[`docs/notes/phase5-m1-validation.md`](../notes/phase5-m1-validation.md) 与 [`docs/notes/phase5-m2-validation.md`](../notes/phase5-m2-validation.md)。

## 3. 状态与恢复

- **会重置**：未使用 `createStore` 的 JS signal、模块级变量、闭包、effect、组件局部状态；原生滚动/焦点/输入法/展开状态随新节点树重建；Host Module / Service 实例为新 Session 重新调用 factory 创建（新 Session 工厂先于旧 Session 清理预构建）。
- **会保留**：宿主 Go 结构体与 Engine 级注册表/Stream/缓存（`NewStream` 的生命周期由宿主管理）；持久化存储由宿主读写；同 Instance 的 `createStore`/`Instance.Store()` 默认跨 HMR/Reload 保留（`Close` 清空，按 `version`/`migrate`/`resetOn` 管理；Reload 暂存 overlay 失败丢弃）。
- **恢复手段**：
  1. 把需要保留的业务数据放宿主 Go，通过 `RegisterModule`/`RegisterService` 在新 Session 挂载时读取并写入初始 signal（见 [state-sharing.md](./state-sharing.md)）；或首次 `Load` 用 `MountOptions.Props` 注入；页面/路由等结构化状态用 `createStore` + `StoreProvider`（`Instance.Store()` 可供宿主读取/注入，Close 清空，不是生产持久化）。
  2. 开发期可选启用 `EnableDevState(DevStateHooks{ExportHost, ImportHost})` + TSX `defineDevState({ snapshot, restore })`，仅恢复显式声明的粗粒度宿主/JS 状态（也可手动 `ExportDevState`/`RestoreDevState`；默认关闭，与 Instance store 独立并存）。示例见 [`examples/dev-state`](../../examples/dev-state/README.md)。

```tsx
// 新 Session 挂载时从宿主读取，而不是期待旧 JS 状态自动保留
const initial = hostGetState(); // 例：import { getState } from "host:app-store"
const state = signal(initial);
```

## 4. 错误卡片与开发排障

- 运行期错误在实例区域显示原生错误卡片（摘要、诊断上下文、“重新加载”按钮）；v0.4 卡片显示错误类别、节点/组件路径、属性、编译位置、Reload 世代与尝试及最近成功/失败 Reload；DevMode 显示完整诊断，Release 降级为类别与紧凑 Reload 摘要。“重新加载”重载最近一次成功加载的源码，不改变 `MountOptions`；其他 Instance 不受影响。
- `Instance.Diagnostics()` / `Stats()` / `ReloadStatus()` 可打印状态、错误码、Reload 计数/世代与 `LiveShaders` 等指标，见 [errors-diagnostics.md](./errors-diagnostics.md)。
- 修改 `packages/core/src` 后需运行 `npm run build:core` 同步 `runtime/*_virtual.js`；本地验证优先用 `npm run verify`（或 `npm run verify:full`）与 `npm run check:drift`（见 [verification.md](../verification.md)）。

## 5. Phase 5 HMR 能力与边界（已支持部分 / 后续）

- **Phase 5 M1–M4 已支持（opt-in）**：`mygo-tsx build --hmr` / `compiler.TransformFSHMR` 模块注册表 bootstrap + `Instance.HotUpdate` 同 Session 热替换，以及 `mygo-tsx dev --hmr` 增量监听/update 负载/source map 通知 + DevBridge schema v1 `Host.Apply`（优先 HotUpdate、失败回退 Reload）。M1 提供未变模块 store 状态保持、组件 proxy 选择性重渲、模块增删 `__hmr_dispose`、失败事务回滚、`DisableDynamicCode`；M2 增加父子组件/节点树复用、顶层 `signal()` state cell、Instance store/Provider 与可序列化路由状态、依赖图传播与 `hot.accept`/`hot.dispose`/`hot.data`、失败/渲染恢复边界；M3 增加静态内联样式快刷（style site、`__hmr.styles`、只更新节点 style 保留本地 signal；变量/动态/移除回退组件重渲；非法 spec 事务预检回滚）、DevMode HMR source map（错误卡片/`Instance.Err()`/`Diagnostics().Location` 映射回 TSX，Release 不映射/不泄露）与 opt-in DevTools JSON 快照（`EnableDevTools`/`DevToolsSnapshot`/`DevToolsJSON`，仅 DevMode，Release 禁用）；M4 增加 `dev --hmr` 增量链路、DevBridge schema v1 + manifest 断开重建/多 Instance 隔离、默认/`--release` 发布剥离（无 HMR bootstrap/source map，`--hmr` 与 `--release` 互斥）与 opt-in 真实窗口 HMR smoke/长稳指标。DevBridge 统一为单一 schema v1（`mode` 区分 Reload/HMR，不保留旧版本兼容），不改变默认 `build`/`dev`/`Reload` 行为。
- **仍规划/后续（当前未实现）**：原生 DevTools 面板/overlay/时间线、正式路由包、storage 包、通用 Context 框架、hook-slot 状态迁移、变量/动态/跨模块样式提取与 Theme bundle 协议、参考包打包进 HMR；生产持久化/storage 包等属 **Phase 6 / Backlog**。

详细范围与边界以 [hot-reload.md](../hot-reload.md)、[state-and-persistence.md](../state-and-persistence.md) 与 [03-roadmap.md](../03-roadmap.md) 为准；当前不要按“状态自动跨 Reload 保留”设计界面（需显式 `createStore`/Instance store 或 DevState 快照）；同 Session HMR 下组件本地 signal 在所属组件重渲/props/key 变化时重置，未变子组件与 state cell/store 按 M2 规则保留。
