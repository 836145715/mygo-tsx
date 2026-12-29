# UI 热加载与开发工作流

本文是 mygo-tsx 热重载、开发期状态边界、通用 Dev Bridge 与 Go CLI 开发工作流的唯一契约来源。版本口径：**v0.4.0 + Phase 5 M1–M4 为 Unreleased / opt-in**。默认 `Instance.Reload` 是整 Session/整视图级重载；Phase 5 **M1–M4** 提供 opt-in 的 `--hmr` 产物、`Instance.HotUpdate` 同 Session 热替换与 `mygotsx dev --hmr` 增量开发链路，不改变默认 `build`/`dev`/`Reload` 行为。

## 1. 能力速览

稳定能力：`Instance.Reload` 整 Session 重建/失败回滚、串行与取消、错误叠加层、显式状态快照/注入、Instance store/Provider（M2）、`mygotsx dev`、`devbridge`、构建模式与指标。opt-in（M1–M4）：`build --hmr`/`TransformFSHMR` + `Instance.HotUpdate`、组件/节点复用、state cell、依赖图传播、失败事务回滚、静态样式快刷、DevMode source map、DevTools JSON 快照、`dev --hmr` 增量链路、Host.Apply HotUpdate/Reload fallback、真实窗口 smoke 与长稳测试。

## 2. `Instance.Reload` 契约

`Instance.Reload(ctx, src)` 是**整 Session 重建**，契约以 Go 文档注释、回归测试与本节为准。

### 2.1 成功路径

1. **前置检查**：实例未关闭；等待生命周期锁（与 Load/Close 串行，尊重 `ctx`）；JS 回调中调用被拒绝（`precheck` 返回被包装的 `*protocol.BridgeError`）。
2. **预校验**：归档签名、静态协议元信息、宿主模块/服务工厂（`BuildHostModules`）、编译先于旧 Session 完成，失败保留旧 Session/Handle/UI。
3. **可选状态导出**：`EnableDevState` 时导出宿主状态与 JS 快照并注入宿主状态。
4. **暂存新 Session**：独立缓冲调度器创建、Mount 前注入 JS 快照，再 `__mygo_mount`；此阶段 UI 回调全部缓冲。
5. **提交换装**：旧 Handle 立即失效并停止接受旧事件；终止旧 JS 事件循环并运行旧 `OnCleanup`/service 清理；UI 线程先清理旧视图，再替换根子树；清空 `Instance.Err()`、更新统计与世代、重推窗口尺寸。
6. **后续交互**：事件/渲染错误进入可恢复错误态并显示错误卡片；旧 Handle ID 不可能寻址到新节点资源。

```go
func reloadFrom(ctx context.Context, inst *mygotsx.Instance, uiPath string) error {
    src, err := mygotsx.FromFile(uiPath)
    if err != nil {
        return err // 旧 Session 保留
    }
    return inst.Reload(ctx, src) // 独立 goroutine/宿主逻辑中调用，不要在 JS 回调中调用
}
```

### 2.2 失败矩阵与回滚策略

除关闭后返回 `protocol.ErrClosed` 外，所有失败包装为 `*protocol.ReloadError`（`Stage`/`Attempt`/`Generation`/`Err`）；`errors.As` 可解包原始结构化错误，`protocol.CodeOf` 返回原始类别，`protocol.ReloadStageOf(err)` 返回阶段。

| 失败阶段 | `Stage` | 旧 Session/UI | 回滚计数 | 返回 / 状态 |
| --- | --- | --- | --- | --- |
| 关闭后再调用 | — | 不受影响 | 否 | `protocol.ErrClosed`（不包装） |
| JS 回调中调用 | `precheck` | 不受影响 | 否 | 被包装的 `*protocol.BridgeError` |
| 源码读取/归档/元信息 | `source`/`archive`/`meta` | **保持旧 Session/UI** | 否 | `CompileError`/`archive.Error`/`ProtocolError` |
| 宿主模块/服务工厂失败 | `module` | **保持**；新工厂已清理 | 否 | `*protocol.RuntimeError` |
| 编译/语法错误 | `compile` | **保持旧 Session/UI** | 否 | `*protocol.CompileError` |
| `ctx` 取消/超时 | `cancel` | **保持旧 Session/UI** | 视是否进入暂存阶段 | `*protocol.TimeoutError` |
| 显式状态导出/导入失败 | `state` | **保持**；宿主状态尽力恢复 | 视阶段 | 原始错误包装 |
| 新 Session 创建失败（如顶层抛错） | `session`/`cancel` | 丢弃暂存 Session 与临时绑定；**保持旧 Session/UI** | 是（`session`） | 原始错误包装 |
| 状态恢复或 `Mount` 失败 | `state`/`mount`/`cancel` | 丢弃暂存 Session；旧 Session/UI 保持可交互 | 是 | 原始错误包装 |
| 关闭旧 Session 自身失败 | `swap` | 恢复旧 active 引用并丢弃暂存 Session（极少见内部竞态） | 是 | `*protocol.BridgeError` |
| 提交后 JS 回调运行期错误 | —（不来自 Reload） | 新 Session 进入可恢复错误态，显示错误卡片 | — | `Instance.Err()`/`Diagnostics().State=error`；可 Reload 或“重新加载” |

**结论**：预校验/编译/取消/暂存/状态恢复/Mount 失败均保留旧 Session 与旧 UI；只有成功提交后才关闭旧 Session。提交后的运行期失败进入错误态，最近一次成功源码仍可用于“重新加载”或后续 Reload。

### 2.3 并发、串行化与取消

- `Load`/`Reload`/`Close` 由生命周期锁串行化；并发 Reload 依次执行，每次成功递增成功世代。
- 等待锁与各阶段检查 `ctx`；取消/超时不改变旧 Session（已创建暂存 Session 则回滚并计入 `ReloadRollbacks`）；进入提交换装后不可中途取消。
- 不要在 UI 线程回调内阻塞等待 `Close`/`Reload`，也不要在 JS 回调中调用它们；宿主应在独立 goroutine 响应开发通知。
- `Reload` 沿用首次 `Load` 的 `ID`/`Props`；更新初始数据用宿主状态/服务、Instance store、快照注入或 `Close` 后重新 `Load`；归档来源在 Reload 时重新校验。

### 2.4 DevMode 与 Release 错误策略

- **DevMode**：未知组件/属性/Token/动画/图形配置 Fail-Fast，返回含组件路径的 `RenderError`；错误卡片显示完整诊断与 Reload 历史。
- **Release**：尽量降级（未知组件占位、跳过非法属性）；错误卡片仅保留标题/消息/重新加载按钮/错误类别与紧凑 Reload 摘要，省略组件路径、属性、阶段、JS 栈与最近成功/失败明细。

## 3. 状态策略与显式快照/注入

完整四层状态模型与隔离规则见 [state-and-persistence.md](./state-and-persistence.md)。

### 3.1 默认行为

| 状态 | `Reload` 默认行为 | `Close` 行为 |
| --- | --- | --- |
| 宿主 Go 状态（struct、Engine 级数据） | 保留 | 由宿主决定 |
| Host Module / Typed Service 实例 | 新 Session 预构建先调新 factory（先于旧清理），随后旧清理运行 | 清理（`Close`/`Dispose`/`OnCleanup`） |
| Engine 级 Stream | 保留（属于 Engine） | 需宿主显式 `Close`；不随 Instance 销毁 |
| Session JS 状态（signal、模块变量、闭包、effect） | **重置**（`createStore` 按 store 规则水合/迁移/重置） | 丢弃 |
| 原生临时/UI 状态（焦点、滚动、输入法、展开等） | 随节点树重建重置 | 销毁 |
| 持久化数据（文件/数据库/配置） | 不受运行时影响，宿主读写 | 不受运行时影响 |

### 3.2 可选粗粒度开发状态快照/注入（v0.4）

默认关闭的**粗粒度、声明式**契约；**不承诺**模块级热点保留、自动依赖图或细粒度 HMR。

```go
type DevStateHooks struct {
    ExportHost func() (map[string]any, error)
    ImportHost func(state map[string]any) error
}
// DevStateSnapshot{Host map[string]any; JS any; Generation uint64}
inst.EnableDevState(mygotsx.DevStateHooks{ExportHost: ..., ImportHost: ...})
inst.DisableDevState() // 恢复默认“重置 JS 状态”
snap, err := inst.ExportDevState(ctx) // RestoreDevState(ctx, snap) 手动注入活动 Session
```

TSX 侧用 `defineDevState({ snapshot, restore })` 声明要保留的 JS 状态（完整示例见 `examples/dev-state`）：

```tsx
const count = signal(0);
defineDevState({
  snapshot: () => ({ count: count.get() }),
  restore: (s: any) => { if (s && typeof s === "object") count.set(Number(s.count) || 0); },
});
```

Reload 换装前调用 `ExportHost` 与模块快照 hook；暂存新 Session Mount 前调用 `ImportHost` 并把 JS 快照作为 pending 注入，setup 调用 `defineDevState` 时立即 `restore`。只有显式声明字段被恢复；未声明 signal/模块变量/焦点滚动/未声明 store 一律重置；旧产物无 hook 时静默跳过。导出/注入失败返回 `ReloadError` stage `state` 并保留旧 Session；`ImportHost` 失败时尽力恢复已导出状态；手动导出/注入与 Reload/Close 串行化。生产持久化由宿主负责。

### 3.3 Instance store / Provider（M2）

Instance store 与 `defineDevState` **独立且可并存**：前者是 M2 键控结构化状态容器，默认跨 HMR 与 Reload 保留，不依赖 `EnableDevState`。

```tsx
// Go 侧：inst.Store().Get/Set/SetVersion/Delete/Reset/Clear/Snapshot/Restore/Diagnostics（线程安全，JSON 形状）
const route = createStore("app/route", () => ({ page: "home", stack: ["home"] }), { version: 1 });
// resetOn:"reload" 在 Reload 时重置，resetOn:"hmr" 在 HMR 时重置，默认两者都保留。
function Router() {
  const routeStore = useStore<typeof route>("route") || route;
  return <Text>{() => "route=" + routeStore.get().page + " depth=" + routeStore.get().stack.length}</Text>;
}
export default function App() {
  return <StoreProvider stores={{ route }}><Router /></StoreProvider>;
}
```

- `Store<T>` 提供 `get/peek/set/update/reset/subscribe`；同 Session 注册表跨模块重求值稳定；宿主 `Instance.Store()` 读写/版本/诊断并异步通知活动 JS 已注册 store。
- 版本冲突调用 `migrate(oldValue, fromVersion, toVersion)`；无 `migrate` 或抛错则重置并记录诊断。`resetOn` 取 `"hmr"|"reload"|"never"`（默认 `"never"`）；TSX `resetStore`/`resetAllStores`，宿主 `Delete/Reset/Clear`。
- Reload 暂存 Session 的 store 写入先进入 overlay，失败/取消丢弃；`Close` 清空。`StoreProvider` 仅提供 store 作用域（非通用 Context）；当前无正式路由包，路由/页面栈用可序列化 store 承载。

### 3.4 状态恢复配方

新 Session 挂载时应从宿主读取初始状态（`const state = signal(hostGetState())`），而不是期待旧 JS 状态自动保留。跨 Reload 保留的业务数据放宿主 Go，通过 `RegisterModule`/`RegisterService` 或 `MountOptions.Props` 注入；页面/路由等结构化状态用 `createStore` + `StoreProvider`。模块顶层 store 同 Session 内跨页面切换保留、Reload 后丢弃；组件卸载（`Show`/`For` 移除、节点卸载）销毁 owner 并执行 `effect`/`onCleanup`。生命周期清理放 `HostSession.OnCleanup`/service `Close`/`Dispose`/Widget `OnDispose`/HMR `hot.dispose` 或 `__hmr_dispose`；Engine 级 Stream 与宿主数据由宿主管理。

## 4. 通用 Dev Bridge（`mygotsx/devbridge`）

`devbridge` 是与具体构建器/CLI 解耦的开发期桥接契约，只负责“构建结果通知 → 宿主重载适配”；产物校验、Reload 失败回滚与错误展示仍由 `Instance.Reload`/`devbridge.Host`/错误叠加层负责。

### 4.1 事件 schema（单一 schema v1，Reload 与 HMR 共用）

所有事件共用 `schema: 1`，由 `mode` 选择工作流：`"reload"`（或省略，默认）为整 Session Reload，`"hmr"` 为 HMR bootstrap/增量更新；项目未正式发布，只维护这一 schema，不提供旧版本兼容。HMR 更新事件示例：

```json
{
  "schema": 1, "mode": "hmr", "generation": 3, "hmrGeneration": 2, "ok": true,
  "outfile": "/abs/dist/ui.js", "entry": "src/ui.tsx", "builtAt": "2026-12-29T12:00:00.000Z",
  "updateFile": "/abs/dist/ui.js.update.2.js",
  "updateManifest": { "hmrSchema": 1, "generation": 2, "entry": "src/ui.tsx", "activeModuleIds": ["src/ui.tsx"] },
  "sourceMaps": [{ "module": "src/ui.tsx", "source": "src/ui.tsx", "mapFile": "/abs/dist/ui.js.src_ui.tsx.map" }]
}
```

Reload 事件字段：`schema:1`、`mode:"reload"`（或省略）、`generation`、`ok`、`outfile`、`entry`、`moduleId`、`builtAt`、`error`。

- `mode:"hmr"`：初始 bootstrap 无 `updateFile`（宿主以 `Reload` 加载）；后续事件带 `updateFile`/`updateManifest`；HMR 字段只能与 `mode:"hmr"` 一起出现。
- `updateFile`/`updateManifest` 成对且仅用于成功更新：`hmrGeneration >= 1`、`entry` 必填，内嵌 `HMRManifest` 必须 `hmrSchema:1` 且 `generation`/`entry` 一致，并携带基线字段 `baseGeneration`（= `generation - 1`）与 `prevHashes`（上一代模块 ID→hash 集合）；`sourceMaps` 为通知（`module` 必填，可选 `source`/`mapFile`）。CLI 在写出事件前校验解析后的更新 manifest 基线（`generation == nextHMRGeneration`、`baseGeneration == 当前 hmrGeneration`、`prevHashes` 非空），缺失或不匹配按失败处理并保留上次成功产物。
- 失败事件 `ok:false` 含 `error`，`generation` 保持上次成功值，不带 update 负载。`schema` 必须为 `1`；`Event.Validate` 校验，`Decode`/`Encode`/`WriteManifest` 提供编解码与原子写。

### 4.2 通知通道与宿主适配

- `devbridge.Bus`：`NewBus`、`OnBuild(fn)`、`Subscribe(buffer)`（慢消费者保留最新事件）；`Publish(Event)` 校验分发；多 Host 独立订阅。
- `devbridge.FileWatcher`：轮询 manifest，仅内容变化且 JSON 合法时发出；半写入/非法 JSON 跳过重试；删除后继续监听，重建时即使字节相同也重发；`WatchFileToBus` 接入 Bus。
- `devbridge.Host.Apply(ctx, event)`：
  - **串行与世代过滤**：`Apply` 由互斥锁串行化；成功事件按单调 `Generation` 过滤，`generation <= LastGoodGeneration` 的重复/乱序/重连重放事件直接返回 `devbridge.ErrStaleEvent`（不触碰 Instance、不执行 fallback Reload，`LastGoodGeneration` 不回退）。
  - `mode:"hmr"` 且带 `updateFile`：按 `LoadScript`（默认 `os.ReadFile`）读取并调用 `Instance.HotUpdate(ctx, HotUpdate{Generation: hmrGeneration, Entry, Manifest, Script})`；成功 `HotUpdated=true`、`Reloaded=false`、携带 `HotUpdateResult`。
  - HotUpdate 失败（含更新 manifest/脚本基线 `baseGeneration`/`prevHashes` 与已提交世代不匹配或跳代）或旧 ESM capability 不支持时回退 `Instance.Reload(outfile)`（`Fallback=true`、`Reloaded=true`、`HotUpdateErr` 保留原错误；回退成功 `Err==nil`）；取消/关闭不重试。
  - Reload 或初始 bootstrap（无 `updateFile`）：按 `LoadSource`（默认 `mygotsx.FromFile`）读取 `outfile` 调用 `Instance.Reload`；`Reloaded=true`，可设 `ReloadTimeout`。
  - `ok:false`：**不调用 Reload/HotUpdate**，`Err` 为 `*protocol.CompileError`，旧 Session/UI 不变；`Host` 区分最近成功/失败世代并计尝试。`FormatResult(res)` 对所有非 nil `Err`（含失败回退与 `ErrStaleEvent`）都输出 `ok=false`。每个 Host 绑定一个 Instance，多 Instance 各用独立 Host/watcher；任意构建器可直接发布 `Event`、写 manifest 或调 `Host.Apply`。

### 4.3 接入路径

1. **`mygotsx dev` / `dev --hmr`**：默认 `dev` 写 `schema:1`、`mode:"reload"` manifest；`dev --hmr` 写 `schema:1`、`mode:"hmr"` 事件。两者均支持 `--on-build`（每次尝试后）与 `--on-reload`（仅成功后）；宿主监听 manifest 或经回调命令转发到 Bus/Host。
2. **自定义构建器/脚本**：自行生成 `outfile` 与 manifest（或 `Bus.Publish(Event)`），由 watcher → Bus → `Host.Apply` 驱动。
3. **`quickstart.Options.Dev`**：`DevOptions{Manifest, OnResult}` 由 `quickstart` 创建 `FileWatcher` 与 `Host`，`App.Run` 结束时停止；失败事件经 `OnResult`/`Options.OnError` 暴露。见 [getting-started.md](./getting-started.md)。

## 5. Go CLI `dev` 与 `dev --hmr`

### 5.1 命令

```sh
go run ./cmd/mygotsx dev <entry.tsx> --outfile dist/ui.js \
  [--module-id <id>] [--manifest dist/manifest.json] \
  [--on-reload "<command>"] [--on-build "<command>"]

# Phase 5 M4 opt-in HMR 增量监听（初始 bootstrap + 增量 update 脚本）
go run ./cmd/mygotsx dev <entry.tsx> --hmr --outfile dist/ui.js \
  [--module-id <id>] --manifest dist/manifest.json

# 构建模式：默认 / --release（发布，无 HMR/map）/ --hmr（开发期 HMR bootstrap）
go run ./cmd/mygotsx build <entry.tsx> --outfile dist/ui.js [--release | --hmr]
```

独立可执行文件先 `go build -o bin/mygotsx ./cmd/mygotsx`；`--help` 查看全部参数。默认 `entry` 为 `src/ui.tsx`，`outfile` 为 `dist/ui.js`；`--on-reload`/`--on-build` 也支持 `MYGO_TSX_ON_RELOAD`/`MYGO_TSX_ON_BUILD`。

### 5.2 监听与重建行为

- **项目根与模块 ID（M1）**：CLI 选择一个显式 import 根——入口最近的含 `tsconfig.json`/`jsconfig.json` 祖先；否则为包含入口的当前工作目录；否则为入口自身目录。根之上的 import 被编译器拒绝；绝对路径入口不再把文件系统根当作 import 根；模块 ID 相对所选根。`--help` 的 `Import root:` 有说明。
- **监听范围（M2）**：监听入口目录（支持时递归本地模块），仅排除生成的产物精确路径（`outfile`、manifest、数字序号 `--outfile.update.<n>.js`、`.map` 侧车）以及严格位于监听根之下的 `outDir` 目录；不再忽略 outfile 所在目录内的其他源文件。去抖约 50 ms，构建中变更排队；打包与静态协议头同 `build`（`minEngineVersion` 当前 `0.4.0`）。
- **工作区包**：`build --hmr` 与 `dev --hmr` 通过 `compiler.TransformFSHMR` 的 `PackageSource` 打包工作区包源码（如 `mygoui-tsx`），生成可直接加载的 HMR 产物；但监听仍以入口目录为根，不单独监看 `packages/mygoui-tsx` 内的改动（除非位于入口目录下，或宿主自行触发入口重建）。
- 失败保留上次成功产物，写 `ok:false` manifest；成功递增 `generation` 并写产物与 `ok:true` manifest。

### 5.3 manifest 与回调环境变量

- 默认 `dev` 成功 manifest：`schema:1`、`mode:"reload"`、`generation`、`ok`、`outfile`、`entry`、`moduleId`、`protocolVersion`、`builtAt`；失败另含 `error` 且 `generation` 为上次成功值。
- `dev --hmr` manifest（`schema:1`、`mode:"hmr"`）：初始成功事件含 `generation:1`、`outfile`（HMR bootstrap）、`entry`（HMR 入口模块 ID）、`builtAt`、`sourceMaps`；后续成功事件另含 `hmrGeneration`、`updateFile`、`updateManifest`（内嵌 `HMRManifest`，含 `baseGeneration`/`prevHashes` 基线）、更新模块 `sourceMaps`（`module`/`source`/`mapFile` 侧车 map），并写回最新 bootstrap 作为 Reload fallback；CLI 在发布事件前校验更新 manifest 的 generation/base/prevHashes 基线；失败事件 `ok:false` 含 `error` 并保留上次成功产物/世代。

`--on-build` 每次构建尝试后执行（成功/失败均执行），`--on-reload` 仅成功后执行；环境变量：

| 环境变量 | 含义 |
| --- | --- |
| `MYGO_TSX_RELOAD_SCHEMA` | `1`（共用 schema v1） |
| `MYGO_TSX_RELOAD_OK` | `1` 成功 / `0` 失败 |
| `MYGO_TSX_RELOAD_FILE` | 产物绝对路径（HMR 为 bootstrap/outfile） |
| `MYGO_TSX_RELOAD_GENERATION` | 当前构建世代（失败时为上次成功值） |
| `MYGO_TSX_RELOAD_ENTRY` | 入口文件路径（HMR 为入口模块 ID） |
| `MYGO_TSX_RELOAD_MODULE_ID` | 指定 `--module-id` 时设置 |
| `MYGO_TSX_RELOAD_BUILT_AT` | 构建时间（ISO 字符串） |
| `MYGO_TSX_RELOAD_ERROR` | 仅失败事件：构建错误信息 |
| `MYGO_TSX_RELOAD_MODE` | HMR 事件为 `hmr`；默认 Reload 事件成功/失败均为 `reload` |
| `MYGO_TSX_RELOAD_HMR_GENERATION` | 仅 HMR 增量成功事件：`hmrGeneration` |
| `MYGO_TSX_RELOAD_UPDATE_FILE` | 仅 HMR 增量成功事件：更新脚本绝对路径 |
| `MYGO_TSX_RELOAD_UPDATE_MANIFEST` | 仅 HMR 增量成功事件：HMR manifest JSON |
| `MYGO_TSX_RELOAD_SOURCE_MAPS` | 仅 HMR 有 source map 通知时：JSON 数组 |

### 5.4 宿主接入方式

1. **监听 manifest（`FileWatcher` + `Host`）**：默认 `dev` 成功事件由 Host 读取 `outfile` 调用 `Instance.Reload`；`dev --hmr` 初始 bootstrap 走 `Reload`，后续 update 优先 `HotUpdate`，失败/不支持回退 `Reload`；失败事件不重载但保留诊断。
2. **回调命令**：`--on-build` 把环境变量转成事件（通知宿主进程/IPC/队列），宿主再调用 `Host.Apply`（HMR 事件携带 update 负载文件与 manifest JSON）；也可直接用 `devbridge.Bus`。

```go
host := &devbridge.Host{Instance: inst} // LoadSource 默认 mygotsx.FromFile；可设 ReloadTimeout
watcher := &devbridge.FileWatcher{Path: "dist/manifest.json", OnEvent: func(ev devbridge.Event) {
    if res := host.Apply(ctx, ev); res.Err != nil { // ok=false 不重载，返回 CompileError
        log.Printf("reload/build: %v", devbridge.FormatResult(res))
    }
}}
go func() { _ = watcher.Run(ctx) }()
```

开发期建议开启 `EngineOptions{DevMode: true}` 获得严格校验与完整错误叠加层。

## 6. 开发错误叠加层

原生错误卡片（`adapter/mygo`）保留标题“界面渲染错误”、消息与“重新加载”按钮及可访问名称。v0.4 起显示：错误类别（`render/runtime/compile/protocol/timeout/memory_limit/bridge/archive/closed`）、节点/组件路径/属性、编译位置或 DevMode source map 映射的 `位置: File:Line:Column` 与调用栈（Release 不显示位置/栈）、超时/内存摘要，以及 `重载: 世代 N · 尝试 A（成功 S / 失败 F / 回滚 R）`、最近成功/失败 Reload 世代与阶段。DevMode 显示完整诊断；Release 仅标题/消息/类别与紧凑 `重载: 世代 N · 尝试 A · 失败 F`。按钮重载最近一次成功源码，失败仍保留错误态，其他 Instance 不受影响。

## 7. 指标与诊断

`Instance.Stats()` 增补（打开期间）：`Generation`、Reload `Attempts`/`Successes`/`Failures`/`Rollbacks`、`LiveShaders` 与 HMR `HMRGeneration`、`HotUpdateAttempts`/`Successes`/`Failures`/`Rollbacks`（原有统计保持；Close 后全零）。`Instance.Diagnostics()` 增加 `Reload ReloadStatus`、`HotUpdate HotUpdateStatus` 与 `Location *protocol.SourceLocation`；`ReloadStatus()`/`HotUpdateStatus()` 返回同一快照（Close 后可读），含计数、最近成功/失败尝试与阶段、`LastOK`、`CompileFailures` 及最近 updated/removed/rerendered/preserved/renderFailures。`HotUpdateResult.UpdatedStyles` 与 `HMRManifest.UpdatedStyles` 列出样式变化 site；kernel stats 增补 `lastAppliedStyles`/`styleSites`/`history`。`ReloadRollbacks` 统计进入暂存/换装准备阶段失败并保留旧 Session 的次数（预校验/编译/模块/取消前失败只计 `ReloadFailures`）；`HotUpdateRollbacks` 统计 factory 求值失败后 kernel 回滚事务的次数（编译/语法/能力/precheck 失败计入 `HotUpdateFailures`，`CompileFailures` 另计）。混合长稳 `TestPhase4MixedReloadStability` 默认 30 轮（`MYGO_TSX_PHASE4_METRICS=1` 扩展 120/200 轮）；命令与实测记录见 [verification.md](./verification.md) 与 [testing-and-performance.md](./testing-and-performance.md)。

## 8. 同 Session HMR（Phase 5 M1–M4，opt-in）

不改变默认 `build`/`dev` 行为，不默认启用，也不替代 `Instance.Reload`。

### 8.1 启用方式与 API

```sh
# 构建 HMR bootstrap 产物（单文件 ESM，静态 meta format="mygo-tsx-hmr"）
go run ./cmd/mygotsx build src/ui.tsx --outfile dist/ui.js --hmr
# 增量开发：CLI 监听并把 schema v1 manifest 交给 Host（优先 HotUpdate/回退 Reload）
go run ./cmd/mygotsx dev src/ui.tsx --hmr --outfile dist/ui.js --manifest dist/manifest.json
```

也可由 Go 编译器生成增量负载后调用同 Session 更新事务（`compiler.TransformFSHMR` + `compiler.BuildHMRUpdate`）：

```go
res, err := inst.HotUpdate(ctx, mygotsx.HotUpdate{
    Generation: 1, Entry: "src/ui.tsx", Manifest: manifestJSON, Script: updateScript,
})
```

`TransformFSHMR(ctx, fsys, entry, packages...)` 输出 `HMRBuild{Bootstrap, Modules, EntryID, Externals}`；可变参 `PackageSource`（与 `TransformFS` 同形）把工作区包（如 `mygoui-tsx` 及其子路径）编译为 CJS HMR factory，并以 `__mygo_pkg__/<escaped specifier>/<path>` 模块 ID 注册，require 重写为相对模块 ID；CLI 的 `build --hmr`/`dev --hmr` 自动传入 `workspacePackages(cwd)`，Gallery/工作区包示例的 HMR 产物无需外部 `mygoui-tsx` import 即可加载渲染。`BuildHMRUpdate(prev, next, generation)` 生成变化/新增模块的经典脚本与 JSON manifest，并在 manifest 与经典脚本 `__hmr.begin()` 信息中写入 `baseGeneration`（= `generation-1`）与上一代 `prevHashes`；generation 0 更新被拒绝。`Instance.HotUpdate` 返回 `HotUpdateResult`（updated/added/removed/disposed/reevaluated/accepted 模块、重渲/保留实例数、`RenderFailures`、`RolledBack`、`UpdatedStyles`）。`runtime.Script.RunClassicScript` 用 moejs `CompileScriptWith` + 同 eventloop `RunScript` 执行经典脚本（**不用 `eval`/`new Function`**，`DisableEval: true` 可用）；`Session.ApplyHotUpdate` 复用既有 Session/Handle/eventloop。

### 8.2 模块复用、state cell 与状态边界（M1/M2）

- bootstrap 内嵌 HMR kernel/模块注册表/live getter facade；组件导出包装为稳定 proxy（`moduleId#exportName`）；按 hash 跳过未变模块，其顶层 signal/store 不重求值。
- **组件/节点复用**：未变子组件 proxy（身份+key+props 浅比较+签名未变）不触碰、保留本地 signal/effect/节点 ID；props 变化原地重渲并重置该实例本地状态，key/组件变化只重挂受影响子树；同类型/key 的 host/text 节点复用 ID；支持增删/移动、`Show`/`For`/`Dynamic`/`StoreProvider` reconcile，不兼容时回退替换 host entry。
- **顶层 state cell**：仅包装模块初始化阶段直接调用的 `@mygo-tsx/core` `signal(...)`；`initHash` 与传递依赖 hash 未变时保留原值，否则重建重置并触发组件重渲。
- **状态边界**：保持未变模块、state cell、未变实例/节点与 Instance store（§3.3）；组件变化/props/key 变化重渲时重置本地 signal 并清理旧 effect/`onCleanup`/事件，未变子组件不触发 cleanup。

### 8.3 依赖图传播与 hot API

```ts
import { hot } from "@mygo-tsx/core/hmr";
hot.accept([], (ctx) => { /* 仅接受自身变化 */ });
hot.accept(["./store"], (ctx) => { /* 接受依赖变化；ctx.dependency = "src/store.ts" */ });
hot.dispose((data) => { data.fromOld = "v1"; /* 旧 generation 清理；data 传给新代 */ });
hot.data; // 跨代共享数据
hot.decline();
```

无 accept 边界时变化模块沿依赖图向上重求值 importer（`ReevaluatedModules`）直到入口；接受边界阻止传播并回调（`AcceptedModules` 为 `"selfModule"` 或 `"importer<-dependency"`）；旧代在成功提交后、accept 回调和组件重渲前 dispose（兼容 `__hmr_dispose`）。

### 8.4 失败语义与回滚

- 编译/元信息/能力错误在扰动前失败（`*protocol.HotUpdateError` stage `compile`/`source`/`capability`；旧 UI/世代不变）。
- **基线与世代账本（P1）**：`Instance.HotUpdate` 要求请求的 generation 恰为上一次已提交更新的下一代；`Session.ApplyHotUpdateForGeneration` 校验请求 generation、manifest `generation`/`baseGeneration`/`prevHashes`、已提交 generation 与 JS kernel 返回的 generation，不匹配时在提交任何暂存 UI 前失败（保留旧 UI/状态）；kernel 在执行任何 delta 模块代码/开启事务前校验 `baseGeneration == committed generation`、`generation == baseGeneration+1`（禁止跳代）与 `prevHashes` 模块 ID/hash 完全匹配，缺失/不匹配使脚本在提交前失败，`Host.Apply` 据此回退完整 `Reload(outfile)`。
- factory 求值失败（含传播 importer）由 kernel 事务回滚注册表/facade/proxy/签名/handlers/`hot.data`/state cells/store，移除新增模块，stage `script`、`RolledBack=true`，不执行 dispose/accept，旧 UI 保持可交互。
- 组件渲染抛错保留旧分支并记录（`RenderFailures>0` + 错误卡片），修复重渲成功后恢复；`RenderFailures` 覆盖普通函数组件挂载/复用、`Show` 分支、`For` 行与 HMR proxy 渲染，取当前 pass 渲染失败数与 kernel 范围内失败 proxy 数的最大值；`Show`/`For` 控件 effect 在替换/key 变化/卸载/重复 HMR 父更新时正确 dispose 并摘除 owner cleanup，活动 effect/cleanup 计数保持稳定；dispose/accept 回调异常计数（`disposeErrors`/`acceptErrors`）但不回滚已提交更新；模块顶层 JS 副作用无法自动回滚；timeout/memory limit 属 fatal，需 `Reload`。
- 旧 ESM/非 HMR 产物返回 stage `capability` 且不改 UI；`Reload` 成功按新源码 meta 重置 HMR 状态/能力，Instance store 保留。

### 8.5 M3/M4 能力、边界与验证

- **M3 样式快刷**：仅提取组件内联静态 `style={{ ... }}` literal（`__mygo_hmr_style` site）；仅改样式字面量时组件 hash 不变，经 `__hmr.styles(...)` 只发送变化 site；运行时仅更新绑定节点 `style`，**不执行组件函数、不重建节点/实例、不重置本地 signal**（`spec: null` 清 0），事务内失败统一 abort 回滚；动态/变量样式或移除 `style` 回退组件重渲染；`ThemeProvider`/Token 变化走信号重算。
- **M3 Source map / DevTools**：DevMode HMR 用外部 Source Map v3 + `sourcesContent`，注册到 `sourcemap.Registry` 反查；`RuntimeError.Location`/`MappedStack` 保存 TSX 位置与调用栈（`Stack` 保留原 JS 栈），错误卡片/`Instance.Err()`/`Diagnostics().Location` 展示；Release 不注册/不保留/不映射。DevTools 仅 `DevMode: true` + 显式 `EnableDevTools()` 后启用，Release/关闭返回 `ErrDevToolsDisabled`（`Close` 后 `ErrClosed`）；API 为 `EnableDevTools`/`DisableDevTools`/`DevToolsEnabled`/`DevToolsSnapshot`/`DevToolsJSON`，快照含 HMR 摘要/history、Components、Reactive 计数、Stats/Reload/HotUpdate/Error(`Location`)/History；无原生面板。
- **M4 增量链路与发布剥离**：`dev --hmr` 初始成功写 bootstrap（宿主 `Reload` 加载）与 schema v1 manifest（`mode:"hmr"`、`generation`、`entry`、`sourceMaps`）；后续成功写回 bootstrap（Reload fallback）、写 `<outfile>.update.<hmrGeneration>.js`、嵌入 `hmrGeneration`/`updateFile`/`updateManifest`/`sourceMaps` 并触发回调 env；失败写 `ok:false` 保留上次产物。`Host.Apply` 对 `updateFile` 优先 `HotUpdate`，失败/不支持回退 `Reload(outfile)`（`Result` 区分 `HotUpdated`/`Reloaded`/`Fallback`/`HotUpdateErr`）；`FileWatcher` 在 manifest 删除后继续监听并重建重发；多 Instance/Host 隔离。默认 `build` 为无 HMR bootstrap/`globalThis.__mygo_hmr`/source map 的单文件 ESM；`--release` 另剥离 `__mygo_devtools_*`（剥离按 fail-closed 校验：尾部导出块或预期 devtools 导出缺失/不完整时报错，不产出半剥离产物）；`--hmr` 与 `--release` 互斥；Release 运行时仍不注册/不映射/不暴露 map 与 DevTools。
- **真机 smoke / 长稳（opt-in）**：`TestRealWindowHMRSmoke`（`MYGO_TSX_HMR_WINDOW=1`）覆盖真实 `dev --hmr` + 窗口下的成功 HMR（state cell/节点复用、焦点/滚动/中文输入保持）、factory 失败回滚、修复恢复与 Clean close；`MYGO_TSX_HMR_METRICS=1`（可选 `MYGO_TSX_HMR_LONG=<N>`）输出指标；`TestHMRM4LongRunMetricsOptIn`（`MYGO_TSX_PHASE5_M4_METRICS=1`）跑 100 轮 HMR。命令见 [verification.md](./verification.md) 与 [testing-and-performance.md](./testing-and-performance.md)。
- **当前不支持 / 后续（Phase 6 / Backlog）**：原生 DevTools 面板/overlay/时间线；变量/动态/跨模块样式提取与 Theme bundle 协议；循环依赖；非顶层 `signal()` state cell；模块级以外 `hot.accept`；hook-slot/组件状态迁移、正式路由包、storage 包、通用 Context；组件挂载子项抛错的原子回滚；模块顶层非 signal 变量/副作用的自动保留或撤销；`dev` watcher 不单独监听入口目录外的工作区包源码。工作区包源码（如 `mygoui-tsx`）已可通过 `TransformFSHMR` 的 `PackageSource` 打包进 HMR 产物（由 CLI `build --hmr`/`dev --hmr` 自动传入）。样式仅内联静态 literal（增删 literal 改变组件 hash 并触发该组件重渲染）；source map 仅 HMR 产物。

Phase 4 状态快照/注入是显式粗粒度恢复，不等同于 Phase 5 自动模块级状态保持；HMR 不改变默认 `Reload` 的整 Session 重置语义。版本记录与历史证据摘要见 [../CHANGELOG.md](../CHANGELOG.md) 与 [notes/README.md](./notes/README.md)。

## 9. 验证与性能入口

本地无头命令、opt-in 开关、真实窗口 smoke 与性能/长稳测量口径统一维护在 [verification.md](./verification.md) 与 [testing-and-performance.md](./testing-and-performance.md)。
