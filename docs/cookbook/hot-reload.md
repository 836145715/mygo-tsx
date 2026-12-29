# 热重载（当前实现）

适用于：开发期修改 TSX 后重建产物、由宿主调用 `Instance.Reload` 替换界面；了解失败时旧 Session 是否保留、状态会丢什么。

完整语义、失败矩阵与规划见 [hot-reload.md](../hot-reload.md)；状态归属见 [state-and-persistence.md](../state-and-persistence.md) 与 [state-sharing.md](./state-sharing.md)。

## 1. `mygo-tsx dev` 监听重建

```sh
node packages/cli/bin/mygo-tsx.mjs build src/ui.tsx --outfile dist/ui.js --module-id demo

node packages/cli/bin/mygo-tsx.mjs dev src/ui.tsx \
  --outfile dist/ui.js \
  --module-id demo \
  --manifest dist/manifest.json \
  --on-reload "node scripts/notify-host.mjs"
```

- 监听入口所在目录（含本地相对 import 模块），文件变化去抖约 50 ms 后重建；构建中到达的变更排队。
- 构建失败保留上次成功产物，不写半成品；manifest 写入 `{ "generation": N, "ok": false, "outfile": ..., "entry": ..., "error": "...", "builtAt": ... }`（`generation` 保持上次成功值）。
- 构建成功后写产物并更新 manifest：`{ "generation": N, "ok": true, "outfile": ..., "entry": ..., "moduleId": ..., "protocolVersion": 1, "builtAt": ... }`。
- `--on-reload` 在成功重建后异步执行，并设置环境变量：`MYGO_TSX_RELOAD_FILE`（产物绝对路径）、`MYGO_TSX_RELOAD_GENERATION`、`MYGO_TSX_RELOAD_ENTRY`，指定 `--module-id` 时还有 `MYGO_TSX_RELOAD_MODULE_ID`（也支持 `MYGO_TSX_ON_RELOAD` 环境变量提供命令）。

运行时本身不内置文件监听；宿主可选择监听 manifest 的 `ok/generation` 后读取 `outfile`，或通过回调脚本通知宿主进程再重读产物。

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
    DevMode: true, // 开发期：未知组件/属性/Token/动画/图形配置返回结构化 RenderError
})
```

当前 `Reload` 是**整 Session 重建**：

1. 在关闭旧 Session 之前完成读取、归档签名校验、协议元信息校验、宿主模块/Service 工厂构建与编译；这些阶段失败会返回结构化错误并**保留旧 Session 与旧 UI**。
2. 关闭旧 Session：旧 Handle 立即失效，旧 JS 事件循环终止，旧 `OnCleanup` / Service `Close`/`Dispose` 清理、旧 UI 清理先入队。
3. 为新 Session 重新调用模块/Service 工厂、挂载新根组件、替换根视图；`Stats().Reloads`/`Builds`/`Cleanups` 更新，`Instance.Err()` 清空。
4. 进入换装阶段后若新 Session 创建/挂载失败，**不会回滚旧视图**，实例进入错误态并显示错误卡片；再次 `Reload` 可恢复。

其他约束：同一 Instance 的 `Load`/`Reload`/`Close` 串行化；JS 回调中调用 `Reload` 返回 `*protocol.BridgeError`；`Reload` 不接收新的 `MountOptions`，沿用首次 `Load` 的 `ID` 与 `Props`；归档来源会在 Reload 时重新校验。

## 3. 状态与恢复

- **会重置**：JS signal、模块级变量、闭包、effect、组件局部状态；原生滚动/焦点/输入法/展开状态随新节点树重建；Host Module / Service 实例为新 Session 重新创建（旧实例清理）。
- **会保留**：宿主 Go 结构体与 Engine 级注册表/Stream/缓存（`NewStream` 的生命周期由宿主管理）；持久化存储由宿主读写。
- **恢复手段**：把需要保留的业务数据放宿主 Go，通过 `RegisterModule`/`RegisterService` 在新 Session 挂载时读取并写入初始 signal（见 [state-sharing.md](./state-sharing.md)）；或首次 `Load` 用 `MountOptions.Props` 注入，重载后由宿主模块提供最新值。

```tsx
// 新 Session 挂载时从宿主读取，而不是期待旧 JS 状态自动保留
const initial = hostGetState(); // 例：import { getState } from "host:app-store"
const state = signal(initial);
```

## 4. 错误卡片与开发排障

- 运行期错误在实例区域显示原生错误卡片（摘要、诊断上下文、“重新加载”按钮）；“重新加载”重载最近一次成功加载的源码，不改变 `MountOptions`；其他 Instance 不受影响。
- 开发期开启 `EngineOptions{DevMode: true}` 获取组件路径/属性/节点等结构化诊断；`Instance.Diagnostics()` / `Stats()` 可打印状态、错误码与计数，见 [errors-diagnostics.md](./errors-diagnostics.md)。
- 修改 `packages/core/src` 后需运行 `npm run build:core` 同步 `runtime/*_virtual.js`；本地验证用 `npm run verify`（见 [verification.md](../verification.md)）。

## 5. 规划中（当前未实现）

- 通用 Dev Bridge 正式契约与多构建器接入、状态快照/注入增强、开发错误叠加层增强、换装失败完整回滚/恢复策略：**Phase 4 规划**。
- 细粒度状态保持 HMR、模块依赖图与 accept/dispose、路由/store 保持、样式快刷、DevTools、source map：**Phase 5 规划**。

详细范围与边界以 [hot-reload.md](../hot-reload.md) 与 [03-roadmap.md](../03-roadmap.md) 为准；当前不要按“状态自动跨 Reload 保留”设计界面。
