# 状态共享

适用于：同一 Instance 内多个组件共享状态、判断页面卸载/Reload 后状态是否还在，以及跨 Instance 共享数据。

完整四层状态模型与生命周期矩阵见 [state-and-persistence.md](../state-and-persistence.md)；热重载失败边界见 [hot-reload.md](../hot-reload.md)。

## 1. 同一 Instance 内：模块级 store

当前 Session 内，TSX 模块顶层代码每个 Instance 执行一次；把共享状态放在独立模块中，组件 import 同一个 signal/store 即可：

```ts
// src/store.ts
import { signal } from "@mygo-tsx/core";

export const count = signal(0);
export const actions = {
  inc: () => count.update((n) => n + 1),
  reset: () => count.set(0),
};
```

```tsx
// src/components/Counter.tsx
import { Text, Button, Row } from "@mygo-tsx/core";
import { count, actions } from "../store";

export function Counter() {
  return (
    <Row style={{ gap: 8 }}>
      <Button style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }} onClick={actions.inc}>
        Increment
      </Button>
      <Text style={{ fg: "fg" }}>{() => "count=" + count.get()}</Text>
    </Row>
  );
}
```

```tsx
// src/ui.tsx
import { Column, Text } from "@mygo-tsx/core";
import { Counter } from "./components/Counter";
import { count } from "./store";

export default function App() {
  return (
    <Column style={{ p: 16, gap: 8, bg: "background" }}>
      <Counter />
      <Text style={{ fg: "muted" }}>{() => "header sees " + count.get()}</Text>
    </Column>
  );
}
```

等价的自定义 store 也可以把多个 signal 和方法封装成普通对象/class 实例；关键是模块只执行一次且没有放进组件函数内部。

## 2. 页面卸载与 Reload 行为

- **组件卸载**：`Show` 分支移除、`For` 行移除或节点卸载时，组件 owner 销毁：组件内创建的 signal 不再被界面引用，`effect` 与 `onCleanup` 注册的清理会执行（组件函数内调用 `onCleanup` 绑定到该组件/节点 owner）。
- **模块级 store**：同一 Session 内跨页面/组件切换保留；但不要依赖顶层 `effect` 的卸载语义做资源管理。
- **Reload**：`Instance.Reload` 当前是整 Session 重建。旧 Session 的 signal、模块级变量、闭包、effect 全部丢弃并重置；新 Session 从模块初始值开始。宿主 Go 状态保留；Module/Service 工厂为新 Session 重新创建（新 Session 预构建时新 factory 先于旧 Session 清理执行，随后旧实例清理）。
- **Close**：Session 丢弃，`OnCleanup`/Service `Close`/`Dispose`/Widget `OnDispose` 执行；Engine 级 Stream 与宿主 Go 状态由宿主管理。
- **原生 UI 状态**：焦点、滚动、输入法组合、展开状态等随节点树重建而重置（除非由 JS signal 显式驱动并在新 Session 重新赋值）。

需要跨 Reload 保留的业务数据放宿主 Go，或由宿主持久化；开发期还可显式启用 `EnableDevState` + TSX `defineDevState` 恢复声明的粗粒度宿主/JS 状态（默认关闭，不承诺未声明状态或完整 HMR）；见 [hot-reload.md](./hot-reload.md) 与 [state-and-persistence.md](../state-and-persistence.md) 第 3 节。

## 3. 跨 Instance 共享：通过宿主 store

同一份产物加载到多个 Instance 时，只共享不可变代码/编译缓存；每个 Instance 有独立 JS Session、signal 与 Handle 表，模块级 store **不会**跨实例共享。跨实例共享数据应放在宿主 Go（加锁），通过 `RegisterModule`（或 `RegisterService`）暴露：

```go
type appStore struct {
    mu   sync.Mutex
    last string
}

store := &appStore{}
_ = engine.RegisterModule("host:app-store", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
    return map[string]mygotsx.HostFunc{
        "get": func(args []any) (any, error) {
            store.mu.Lock()
            defer store.mu.Unlock()
            return map[string]any{"last": store.last}, nil
        },
        "set": func(args []any) (any, error) {
            if len(args) != 1 {
                return nil, fmt.Errorf("set expects 1 argument")
            }
            value, ok := args[0].(string)
            if !ok || strings.TrimSpace(value) == "" {
                return nil, fmt.Errorf("value must be a non-empty string")
            }
            store.mu.Lock()
            store.last = value
            store.mu.Unlock()
            return map[string]any{"ok": true}, nil
        },
    }, nil
})
```

TSX 侧用 `declare module "host:app-store"` 声明类型并调用 `get/set`；重载后的新 Session 重新读取宿主数据即可恢复界面。若要低频刷新用普通调用，高频跨实例推送用 `Engine.NewStream()`（见 [custom-widget-streams.md](./custom-widget-streams.md)）。`MountOptions.Props` 只在首次 `Load` 注入，`Reload` 复用首次 `Props`，最新数据应由宿主模块/Service 提供。

## 4. 当前限制

- 已有 **Instance store / Provider**（`createStore`/`StoreProvider`/`useStore` + Go `Instance.Store()`，跨同 Instance HMR/Reload 保留、Close 清空、版本/迁移/`resetOn`）与 opt-in 同 Session HMR（组件树复用、state cell、依赖传播 accept/dispose/data）；仍无跨实例 JS store、正式路由包、通用 Context 框架或内置 **storage** 包；持久化仍由宿主负责（文件/数据库/偏好等任意 Go 存储）。
- 没有自动/隐式会话状态快照或生产持久化；v0.4 提供可选的显式粗粒度开发期状态快照/注入（`EnableDevState` + `defineDevState`），与 Instance store 独立并存；Phase 5 M3/M4 已提供 opt-in HMR 静态样式快刷、DevMode source map 反查、DevTools JSON 快照（仅 DevMode/显式启用）与 CLI `dev --hmr`/DevBridge HotUpdate 适配/发布剥离/真实窗口 smoke（见 [hot-reload.md](../hot-reload.md) 与 [state-and-persistence.md](../state-and-persistence.md)）。
- 宿主模块/Service 的 factory 每 Session 调用一次；示例 [`examples/launcher/main.go`](../../examples/launcher/main.go) 用 `sess.ID()` 在同一 Engine 下为两个 Instance 提供隔离数据；[`examples/typed-bindings/bindings/bindings.go`](../../examples/typed-bindings/bindings/bindings.go) 的 `Store` 是每 Session 实例，Reload 后重置，正好用来观察清理/隔离语义。
