# 错误与诊断

适用于：区分编译/协议/运行期/超时/内存/渲染/归档等结构化错误，在开发期开启严格校验，读取 `Instance.Diagnostics()` / `Stats()`，以及理解部署后的错误卡片与“重新加载”。

权威错误类型与字段见 [`protocol/errors.go`](../../protocol/errors.go)、[`protocol/meta.go`](../../protocol/meta.go)；错误修复循环契约见 [AI_COMPONENT_SPEC.md](../AI_COMPONENT_SPEC.md) 第 6 节；热重载失败边界见 [hot-reload.md](../hot-reload.md) 第 2 节。

## 1. 结构化错误与错误码

错误通过 `protocol.CodeOf(err)` 分类（非结构化错误返回空字符串；`protocol.ErrClosed` 返回 `closed`）：

| 错误码 | 典型类型 / 场景 |
| --- | --- |
| `compile` | `*protocol.CompileError`：读取模块失败、语法/链接错误、未注册 `host:*` specifier |
| `protocol` | `*protocol.ProtocolError`：静态协议头缺失/版本不兼容、`ModuleSource.Meta` 与归档清单冲突 |
| `runtime` | `*protocol.RuntimeError`：模块顶层/回调未捕获异常、宿主模块 factory 失败、绑定校验失败 |
| `timeout` | `*protocol.TimeoutError`：`ExecTimeout` 或 Load 上下文超时 |
| `memory_limit` | `*protocol.MemoryLimitError`：超过 `EngineOptions.MaxMemoryBytes`（默认 32 MiB；JS `try/catch` 无法吞掉） |
| `bridge` | `*protocol.BridgeError`：非法 Handle/参数，或在 JS 回调中调用 `Close`/`Reload` 等非法桥接操作 |
| `render` | `*protocol.RenderError`：渲染/适配器失败或 DevMode 未知/非法组件、属性、Token、动画/图形配置 |
| `archive` | `archive.Error`：签名、公钥信任、清单/资源哈希或 ZIP 结构校验失败 |
| `closed` | `protocol.ErrClosed`：已关闭实例上的操作 |

Go 宿主示例：

```go
diag := inst.Diagnostics()
if diag.Error != nil {
    log.Printf("instance=%s state=%s code=%s err=%v nodes=%d styles=%d callbacks=%d reloads=%d cleanups=%d dropped=%d",
        diag.ID, diag.State, diag.ErrCode, diag.Error,
        diag.Stats.Nodes, diag.Stats.Styles, diag.Stats.Callbacks,
        diag.Stats.Reloads, diag.Stats.Cleanups, diag.Stats.DroppedOps)
}

switch protocol.CodeOf(diag.Error) {
case protocol.CodeCompile:
    // 检查 TSX 构建/导入（例如未注册的 host:xxx）并重新构建
case protocol.CodeRender:
    // 查看 RenderError 的 NodeType/NodeID/Prop/Path；DevMode 下信息更完整
case protocol.CodeTimeout, protocol.CodeMemoryLimit:
    // 实例状态可能不确定；建议 Reload/重建后再继续
}
```

`Load`/`Reload` 返回的 `error` 可直接传给 `protocol.CodeOf(err)`；Reload 失败通常被 `*protocol.ReloadError` 包装（含 `Stage`/`Attempt`/`Generation`），用 `protocol.ReloadStageOf(err)` 获取阶段，`protocol.CodeOf` 透传原始错误类别；实例已关闭时仍直接返回 `protocol.ErrClosed`。`Instance.Err()` 返回最近一次记录的结构化错误，成功 `Reload` 后清空。

## 2. DevMode 与 Release

- `EngineOptions{DevMode: true}`（推荐开发期）：未知组件、未知/非法属性、非法 Token、非法动画/图形配置返回 `*protocol.RenderError`，并带组件路径（如 `Column > Row > Button`）、`NodeType`/`NodeID`/`Prop` 等定位信息。
- Release（`DevMode: false`，默认）：未知组件显示占位卡片，非法属性/Token/动画/图形配置忽略并尽量降级；不要依赖降级行为作为正确性保证。
- `RenderError` 字段示例：`NodeType`、`NodeID`、`Prop`、`Path`、`Message`、`Err`；编译诊断返回 `*protocol.CompileError`（`File`/`Line`/`Column`/`Message`）。

## 3. `Instance.Diagnostics()` 与 `Stats()`

- `Diagnostics()` 返回快照：`ID`、`State`（`active` / `error` / `closed` / `idle`）、`ErrCode`（`protocol.CodeOf(Error)`）、`Error`（原始结构化错误）、`Stats`、`Reload`（`ReloadStatus`：`Generation`/`Attempts`/`Successes`/`Failures`/`Rollbacks`/最近成功失败尝试与阶段）；`Instance.ReloadStatus()` 可单独获取同一快照（Close 后仍可读历史）。
- `Stats()` 返回当前 Session/适配器计数：`Nodes`、`Styles`、`Callbacks`、`PendingOps`、`DroppedOps`、`Batches`、`AppliedOps`、`Builds`、`Cleanups`、`Reloads`、`CanvasDraws`、`LiveCanvases`，以及打开期间的 `LiveShaders`、`Generation`、`ReloadAttempts`、`ReloadSuccesses`、`ReloadFailures`、`ReloadRollbacks`；`Close` 后计数归零/实例为 `closed`。
- 用途：日志、测试断言（例如 Reload 后 `Reloads`/`Generation` 递增、关闭后 `Nodes`/`LiveCanvases`/`LiveShaders` 归零、`DroppedOps` 不异常增长）、AI 修复循环回传结构化错误。详细字段定义见 [`mygotsx.go`](../../mygotsx.go) 中 `InstanceDiagnostics` / `InstanceStats`。

## 4. JS 侧捕获与用户可见错误

宿主模块函数/Service 方法返回的 Go `error` 以及参数校验失败，在 TSX 中都是可 `catch` 的异常；业务错误用信号更新界面：

```tsx
import { signal, Column, Text, Button } from "@mygo-tsx/core";
import { Divide } from "host:calculator";

export default function App() {
  const status = signal("ready");
  const divide = () => {
    try {
      status.set("= " + Divide(10, 2));
    } catch (e) {
      status.set("error: " + String((e as any)?.message ?? e));
    }
  };
  return (
    <Column style={{ p: 12, gap: 8 }}>
      <Text style={{ fg: "fg" }}>{() => status.get()}</Text>
      <Button style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }} onClick={divide}>
        Run
      </Button>
    </Column>
  );
}
```

绑定类型与错误传播见 [typed-bindings.md](./typed-bindings.md)。

## 5. 错误卡片与“重新加载”

- 运行期错误（未捕获 JS 异常、超时、内存超限、渲染错误等）使实例进入 Error 态，并在实例区域显示**原生错误卡片**；卡片由 Go 侧构建，不依赖 JS 仍可工作。其他 Instance 不受影响。
- 卡片包含错误摘要/消息与“重新加载”按钮，并追加结构化上下文（错误类别、节点类型/ID、组件路径、属性、编译位置、超时/内存摘要、截断 JS 栈）；v0.4 还显示 Reload 世代/尝试与最近成功/失败 Reload 摘要。DevMode 显示完整上下文，Release 仅保留类别与紧凑 Reload 摘要。
- “重新加载”重载最近一次成功加载的源码（不改变首次 `Load` 的 `MountOptions`）；若最近成功源码不可用则进入错误态，后续可由宿主调用新的 `Instance.Reload(ctx, src)` 修复。
- 不要在 JS 回调中调用 `Instance.Close()` / `Instance.Reload()`：会返回 `*protocol.BridgeError` 或存在死锁风险；由宿主在独立 goroutine/UI 逻辑调度。

## 6. 当前限制

- DevMode HMR 产物可用 source map 将运行期错误栈映射回 TSX `File:Line:Column`（`RuntimeError.Location`/`MappedStack`，错误卡片/`Diagnostics().Location` 显示）；映射失败或旧非 HMR 产物仍展示原 JS 栈，Release（`DevMode:false`）不注册/不映射/不泄露源路径与 `sourcesContent`；默认 legacy `build`/`compiler.TransformFS` 不输出 source map。
- 内存/超时后的 Runtime 状态不应假设完全可信，恢复优先使用 `Reload` 或重建实例。
- 归档错误信任策略由宿主显式提供公钥，不包含信任库/吊销；详见 [security.md](../security.md) 第 6 节。
- `MaxMemoryBytes`/`ExecTimeout` 默认 32 MiB/2s，超限实例进入错误态；资源限制属于同进程隔离，不是 OS 级边界。
