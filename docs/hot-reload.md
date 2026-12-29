# UI 热加载与开发工作流

本文说明当前版本（v0.3）的热重载语义、失败回滚边界、状态策略、CLI 开发监听用法，以及规划中的通用 Dev Bridge 与状态保持 HMR。**规划能力不会在文档中写成已支持**；当前行为以代码与测试为准。

## 1. 当前能力速览

| 能力 | 当前状态（v0.3） | 说明 |
| --- | --- | --- |
| `Instance.Reload(ctx, src)` | 已支持 | 整 Session 重建并替换根视图；预校验/编译错误保留旧 Session |
| `mygo-tsx dev` | 已支持 | 监听入口目录、去抖重建、manifest、`--on-reload` 命令与 `MYGO_TSX_RELOAD_*` 环境变量 |
| 错误卡片“重新加载” | 已支持 | 重载最近一次成功加载的源码 |
| 开发错误叠加层（增强版） | 部分支持 | 当前错误卡片已含类别、组件路径、属性、编译位置、超时/内存摘要与截断 JS 栈；Phase 4 进一步增强开发期世代/重试信息 |
| 通用 Dev Bridge 契约 | 规划（Phase 4） | 当前只有 CLI dev 的 manifest/回调约定，尚无独立 SDK 或正式协议 |
| 状态快照/注入 | 规划（Phase 4） | 当前重载默认重置 JS 状态；宿主可用 `Props`/宿主模块重新提供初始数据 |
| 细粒度状态保持 HMR | 规划（Phase 5） | 当前没有模块级热替换、依赖图、accept/dispose、路由/store 保持、DevTools、source map |
| 样式快刷 | 规划（Phase 5） | 当前样式变更随整 Session 重建生效 |

## 2. 当前 `Instance.Reload` 语义

`Instance.Reload(ctx, src)` 的实现是**整 Session 重建**：

### 2.1 成功路径

1. **判断前置条件**：实例未关闭；调用不在 JS 回调中（否则返回 `*protocol.BridgeError`）；Load/Reload/Close 串行化。
2. **读取与预校验新源码**：归档签名校验（如来自归档）、静态协议元信息校验、模块/服务工厂构建（`BuildHostModules`）、编译（`Engine` 编译缓存或 esbuild compiler）。这些都在关闭旧 Session 之前完成。
3. **关闭旧 Session**：
   - 立即失效旧 Session 的逻辑 Handle 表并停止接受后续事件/op；
   - 终止并等待旧 JS 事件循环；
   - 旧 Session 的 `OnCleanup` / service `Close`/`Dispose` 清理运行；
   - 向 UI 线程投递旧视图清理（disposer、节点卸载）。
4. **创建与挂载新 Session**：使用新的 JS 事件循环、Handle 空间与内存限额；模块/服务工厂为新 Session 重新调用；根组件从初始状态挂载（`MountOptions.Props` 沿用首次 `Load` 的值）。
5. **替换根视图**：新 Session 的初始 UI 批次在旧 UI cleanup 之后入队，同一适配器以 generation/epoch 机制安全替换根子树；`Instance.Err()` 清空，`Stats().Reloads`/`Builds`/`Cleanups` 更新。

所有旧 Handle 在换装后立即失效，旧 Handle ID 不可能寻址到新节点的资源。

### 2.2 失败路径与回滚边界

| 失败阶段 | 旧 Session / 当前 UI | 返回值 / 状态 |
| --- | --- | --- |
| 关闭后再调用 Reload | 不受影响 | `protocol.ErrClosed` |
| 在 JS 回调中调用 Reload | 不受影响 | `*protocol.BridgeError` |
| 归档校验失败、协议元信息错误 | **保持旧 Session 与旧 UI** | 返回 `*archive.Error` / `*protocol.ProtocolError` |
| 常规模块编译/语法错误（如 CLI 产物） | **保持旧 Session 与旧 UI** | 返回 `*protocol.CompileError` |
| 宿主模块/服务工厂构建失败（`BuildHostModules`） | **保持旧 Session 与旧 UI** | 返回 `*protocol.RuntimeError`（新工厂清理已运行） |
| 旧 Session `Close()` 返回 `BridgeError`（极少见内部竞态） | 恢复旧 active 引用 | 返回 `*protocol.BridgeError` |
| 新 Session 创建失败（如服务绑定校验失败） | 旧 Session 已关闭，当前界面进入错误态 | 记录错误并返回错误；可再次 `Reload` |
| 新 Session `Mount`/运行期失败 | 旧 Session 已关闭，当前界面进入错误态 | 记录错误并返回错误；可再次 `Reload` |

**结论**：当前“失败保留旧 Session”的保证覆盖**换装前的预校验/构建/编译阶段**；一旦关闭旧 Session 进入换装阶段，运行期失败不会自动回滚旧视图，而是进入可恢复的错误态。Phase 4 将把换装失败的回滚/恢复策略纳入正式契约与失败矩阵测试。

### 2.3 并发与重入约束

- 同一 Instance 的 `Load` / `Reload` / `Close` 由实例级互斥串行化；不要在 UI 线程回调内阻塞等待 `Close`/`Reload` 完成。
- 不要在 JS 回调中调用 `Close()` 或 `Reload()`；宿主应在收到开发通知的独立 goroutine 中调用。
- `Reload` 不接收新的 `MountOptions`；首次 `Load` 的 `ID` 与 `Props` 会被复用。需要在重载时更新初始数据时，可由宿主状态/服务提供，或 `Close` 后重新 `Load`（会重建实例与 Session）。
- `Reload` 会重新校验归档来源（若首次加载自 `.mygopkg`），拒绝被篡改的归档并保留旧 Session。

## 3. 状态策略：宿主状态与 JS 状态

### 3.1 当前行为

| 状态 | `Reload` 默认行为 | `Close` 行为 |
| --- | --- | --- |
| 宿主 Go 状态（宿主 struct、Engine 级数据） | 保留 | 由宿主决定 |
| Host Module / Typed Service 实例 | 旧 Session 清理后为每个新 Session 重新创建 | 清理（`Close`/`Dispose`/`OnCleanup`） |
| Engine 级 Stream | 保留（数据通道属于 Engine） | 需宿主显式 `Close`；不随 Instance 自动销毁 |
| Session JS 状态（signal、模块变量、闭包、effect） | **重置**（新 Session 从初始状态开始） | 丢弃 |
| 原生临时/UI 状态（焦点、滚动位置、输入法组合、展开状态等） | 随节点树重建重置（由新首帧重新构建） | 销毁 |
| 持久化数据（文件/数据库/配置） | 不受运行时影响，由宿主读写 | 不受运行时影响 |

### 3.2 开发期恢复状态的现有手段

- **宿主注入初始状态**：通过 `MountOptions.Props` 传入 JSON 初始值，或由宿主模块/服务读取宿主内存/存储后返回给 TSX。
- **宿主侧保留跨重载数据**：把需要保留的业务数据放在 Go 宿主而非 JS signal 中；重载后重新挂载时从宿主读取。
- **显式持久化**：宿主在交互/关闭前把需要保留的数据写入自己的存储，再由新实例读取（运行时无内置 storage API）。

当前没有自动状态快照/注入协议；`SetContentSize`/resize 等窗口事件在 Reload 后由适配器重新推送当前窗口尺寸（`windowSize()` 订阅会收到最新尺寸）。

### 3.3 Phase 4/5 的状态规划

- **Phase 4（粗粒度状态快照/注入）**：定义显式声明的开发期状态导出/注入契约（如宿主状态与声明的 JS 快照），用于重建后恢复部分开发状态；不是自动的模块级信号保留。
- **Phase 5（细粒度状态保持 HMR）**：在模块依赖图、Instance store/Provider、路由/store 等前置能力就绪后，支持未受影响模块/节点的状态保留；默认重置项、迁移冲突与 opt-out 规则需明确。详见 [state-and-persistence.md](./state-and-persistence.md) 与 [03-roadmap.md](./03-roadmap.md)。

## 4. 通用 Dev Bridge 概念（Phase 4 规划）

当前只存在 `mygo-tsx dev` 的具体约定（manifest 文件 + `--on-reload` 命令）。**通用 Dev Bridge** 指把“构建工具 ↔ 宿主”的开发期协作抽象为与特定打包器/CLI 解耦的契约，目标是让任意构建器、开发服务器或脚本都能接入热加载流程：

概念上的职责边界：

```text
Builder / Dev Server（任意实现）
   │  构建结果事件（中性数据结构）
   ▼
Dev Bridge 通知/适配层（可由宿主或 CLI/SDK 实现）
   │  通知宿主：generation、ok/error、产物位置、入口、moduleId、builtAt
   ▼
Host Application
   │  按宿主策略读取产物并调用 Instance.Reload(ctx, src)
   ▼
Instance.Reload 结果（成功/保留旧 Session/错误态）
```

规划中的中性事件字段与当前 CLI manifest 字段保持兼容方向：

| 字段 | 含义 |
| --- | --- |
| `generation` | 单调递增构建世代 |
| `ok` | 构建是否成功 |
| `outfile` / `entry` / `moduleId` | 产物路径、入口、模块标识 |
| `builtAt` | 构建时间 |
| `error` | 失败时的错误信息（成功时省略） |

与当前实现的差异（Phase 4 目标）：

- 当前 manifest 是 CLI dev 写出的文件，宿主需要自行监听/轮询或通过 `--on-reload` 命令桥接；没有统一的订阅/回调 SDK、事件 schema 版本或错误分类字段。
- Phase 4 将定义正式契约、提供宿主适配参考实现，并验证至少两条独立接入路径（`mygo-tsx dev` + 非 CLI 的构建/通知路径）。
- Dev Bridge 只负责“构建结果通知”；产物校验、Reload 失败回滚与错误提示仍由 `Instance.Reload` 与错误卡片/叠加层负责。

## 5. 当前 CLI `dev` 用法

### 5.1 命令

```sh
node packages/cli/bin/mygo-tsx.mjs dev <entry.tsx> --outfile dist/ui.js \
  [--module-id <id>] [--manifest dist/manifest.json] \
  [--on-reload "<command>"]
```

或使用 `mygo-tsx dev ...`（若 CLI 在 PATH / 通过包入口调用）。默认 `entry` 为 `src/ui.tsx`，默认 `outfile` 为 `dist/ui.js`。也支持 `MYGO_TSX_ON_RELOAD` 环境变量提供回调命令。

### 5.2 监听与重建行为

- 监听入口文件所在目录（支持递归时连同导入的本地模块），忽略输出目录、产物文件与 manifest 的变更；同时使用轻量内容轮询作为编辑器原子替换/时间戳粒度的兜底。
- 文件变化去抖约 50 ms 后重建；正在构建时到达的变更会在当前构建完成后排队处理。
- 使用与 `build` 相同的 esbuild 打包逻辑与静态协议头（`minEngineVersion` 当前 `0.3.0`），并支持相对静态 import 的多文件 TSX。
- 构建失败时：**保留上次成功产物**，不写半成品；若指定 manifest，写入 `{ "generation": N, "ok": false, "outfile": ..., "entry": ..., "error": "...", "builtAt": ... }`（`generation` 保持上次成功值）。
- 构建成功时：递增 `generation`，写产物并更新 manifest 为成功形态；若有 `--on-reload`，执行该 shell 命令。

### 5.3 manifest 与回调环境变量

成功 manifest 字段：`generation`、`ok`、`outfile`、`entry`、`moduleId`、`protocolVersion`、`builtAt`。

`--on-reload <command>` 在成功重建后异步执行，环境变量：

| 环境变量 | 含义 |
| --- | --- |
| `MYGO_TSX_RELOAD_FILE` | 产物绝对路径 |
| `MYGO_TSX_RELOAD_GENERATION` | 当前构建世代 |
| `MYGO_TSX_RELOAD_ENTRY` | 入口文件路径 |
| `MYGO_TSX_RELOAD_MODULE_ID` | 指定 `--module-id` 时设置 |

### 5.4 宿主接入模式

当前宿主可采用以下任一方式接入（运行时本身不内置文件监听）：

1. **监听 manifest**：宿主/工具监视 manifest 文件的 `ok` 与 `generation`，成功后读取 `outfile` 并调用 `Instance.Reload`。
2. **回调命令**：`--on-reload` 命令通知宿主进程（例如通过本地 IPC/信号/触发宿主脚本），宿主读取 `MYGO_TSX_RELOAD_FILE` 并调用 `Instance.Reload`。
3. **编辑器/构建器集成**：Phase 4 通用 Dev Bridge 生效前，可参考 CLI 的产物与通知字段自行实现等价适配。

宿主重载函数示例：

```go
func reloadFrom(ctx context.Context, inst *mygotsx.Instance, outfile string) error {
    src, err := mygotsx.FromFile(outfile)
    if err != nil {
        return err // 如读取/协议错误：保留旧 Session
    }
    return inst.Reload(ctx, src) // 编译错误保留旧 Session；换装后失败进入错误态
}
```

注意：开发期要显示 `DevMode: true` 才能获得未知组件/属性/Token/动画/图形配置的严格校验与结构化诊断；发布构建可按需关闭。

## 6. 开发错误叠加层

当前已支持：

- 运行期错误在实例区域显示原生错误卡片：保留“界面渲染错误”摘要/消息与“重新加载”按钮；
- 追加结构化诊断上下文：错误类别、节点类型/ID、组件路径（如 `Column > Row > Button`）、属性名、编译位置、超时/内存摘要、截断 JS 栈；
- 保留可访问名称，便于无头与真实窗口自动化断言；
- **重新加载**按钮重载最近一次成功源码；若最近成功源码也不可用则进入错误态，后续可通过新的 `Reload` 修复。

Phase 4 规划增强（当前未实现）：

- 开发期叠加层展示最近一次成功/失败 Reload 的世代、尝试次数与阶段；
- 更明确的“保留旧视图 / 进入错误态”状态提示与源码位置呈现；
- 与 Phase 5 source map 联动，将 JS 栈/编译位置映射回 TSX 源文件与行列。

## 7. Phase 4/5 规划与状态保持 HMR 边界

### 7.1 Phase 4（v0.4）：UI 热重载开发闭环

范围（详见 [03-roadmap.md](./03-roadmap.md)）：

1. 固化 Reload 契约与完整失败矩阵，补齐换装阶段错误回滚/恢复策略与诊断；
2. 通用 Dev Bridge 契约与多构建器接入验证；
3. 开发错误叠加层增强；
4. 粗粒度状态快照/注入；
5. Reload 指标与混合长稳/泄漏测试；
6. Windows 真实窗口 Reload/错误恢复验证。

### 7.2 Phase 5（v0.5）：状态保持 HMR

当前**不支持**、规划中的能力：

- 细粒度模块热替换与模块依赖图；
- 模块级 `accept` / `dispose` 生命周期；
- 未受影响组件/节点的信号、store 与路由状态保持；
- 仅样式/Token 变化的样式快刷；
- DevTools（组件树/状态/性能/Reload 时间线）；
- source map 与源码级错误定位。

前置依赖：Instance store/Provider、模块依赖图与稳定模块 ID、正式路由/导航状态承载、Phase 4 Dev Bridge/Reload/快照契约、source map 构建链路、accept/dispose 模块 API。详见 [03-roadmap.md](./03-roadmap.md) 与 [state-and-persistence.md](./state-and-persistence.md)。

**边界说明**：Phase 4 的“状态快照/注入”是显式的粗粒度恢复，不等同于 Phase 5 的自动模块级状态保持；在 Phase 5 完成前，请始终按“Reload 重置 JS 状态”设计界面与宿主状态归属。

## 8. 验证清单

### 8.1 无头测试（本地执行，不触发 CI）

```sh
# 根包 Reload 语义、错误保留、错误卡片与其他实例隔离
CGO_ENABLED=0 go test . -run 'TestReload|TestErrorCardReload' -count=1 -v -timeout 120s

# CLI dev 监听/重建/manifest/回调
CGO_ENABLED=0 go test . -run TestCLIDevWatchRebuildNotifyManifest -count=1 -v -timeout 120s

# 归档来源在 Reload 时重新校验
CGO_ENABLED=0 go test . -run TestArchiveModuleSource -count=1 -v -timeout 120s

# 热重载性能/配额回归（opt-in 指标）
CGO_ENABLED=0 go test . -run TestPhase2ReloadMetrics -count=1 -v -timeout 120s

# 全部无头测试
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s
```

### 8.2 真实窗口 smoke（opt-in，需要桌面环境）

```sh
npm run build:smoke-window
MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowSmoke -count=1 -v -timeout 180s
```

真实窗口验证应覆盖：成功 Reload 后状态重置与界面更新、错误 Reload 保留旧视图、错误卡片出现与“重新加载”恢复、Reload 后真实输入/IME/交互仍正常、Close 与等待清理无残留。当前真实窗口主要在 Windows 实机验证；macOS/Linux 需在有桌面环境时补充验证。

### 8.3 手工检查清单

- [ ] 修改 TSX 后 `mygo-tsx dev` 生成新产物并递增 `generation`，manifest 为 `ok: true`；
- [ ] 引入语法错误时 manifest 为 `ok: false` 且上次产物保留，宿主 Reload 返回编译错误且旧界面不变；
- [ ] 修复后再次 Reload 成功，旧 Handle 失效、新界面可交互；
- [ ] 触发运行期错误后错误卡片显示结构化信息，点击“重新加载”可恢复；
- [ ] 连续多次 Reload 后 `Instance.Stats()` 中 Nodes/Styles/Callbacks 稳定、`DroppedOps` 无异常增长、无 goroutine 泄漏；
- [ ] 宿主 `RegisterService` / `RegisterModule` / Widget `OnDispose` 在 Reload 时按预期清理并重建，Stream 归属 Engine 不被误销毁；
- [ ] 需要保留的数据由宿主存储/模块提供，而不是依赖 JS signal 自动跨 Reload 保留。
