# 自定义控件与 Stream 数据面

适用于：对接 MyGo 原生控件/自定义绘制，或把高频数据（终端输出、进度、日志、实时指标）从 Go 直接推到控件，不经过 moejs/JS 事件循环。

接口细节见 [extensions.md](../extensions.md) 第 4、5 节与 [AI_COMPONENT_SPEC.md](../AI_COMPONENT_SPEC.md)；可运行示例在 [`examples/custom-widget`](../../examples/custom-widget/main.go)。

## 1. Go 侧注册控件

```go
func registerWidgets(engine *mygotsx.Engine) error {
    return engine.RegisterWidget("StreamProbe", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
        label := ctx.PropSignal("label") // *ui.Signal[any]，JS 更新 prop 时在 UI 线程写入
        count := ui.NewSignal(0)
        last := ui.NewSignal("")

        streamID := uint32(ctx.PropInt("streamId"))
        subscribed := ctx.SubscribeStream(streamID, func(data []byte) {
            // 已在 UI 线程回调；载荷 []byte 不经 JS。
            count.Update(func(n int) int { return n + 1 })
            last.Set(string(data))
        })
        ctx.OnDispose(func() { /* 节点卸载或 Instance.Close 时释放资源/取消订阅 */ })

        return func() mygotsx.Element {
            if !subscribed {
                return ui.Text("probe:no-stream")
            }
            return ui.Text(func() string {
                l, _ := label.Get().(string)
                return fmt.Sprintf("%s:%d:%s", l, count.Get(), last.Get())
            })
        }, nil
    })
}
```

`WidgetContext` 常用方法：`Prop`/`PropString`/`PropInt` 读取当前属性、`PropSignal` 绑定 MyGo Signal、`OnProp(key, fn)` 监听属性变化、`Emit(event, payload)` 触发 JS 的 `on<Event>` 回调、`OnDispose(fn)` 清理、`Stream(id)`/`SubscribeStream(id, fn)` 解析 Engine 流句柄。工厂在视图构建期调用，不要做昂贵阻塞操作。

## 2. Go 宿主创建 Stream 并传入整数句柄

```go
engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
_ = registerWidgets(engine)

stream := engine.NewStream() // Stream 归属 Engine，ID() 为 uint32，Engine 内从 1 递增
inst, err := engine.Load(ctx, src, mygotsx.MountOptions{
    ID:    "probe",
    Props: map[string]any{"streamId": float64(stream.ID())},
})
if err != nil {
    return err
}
defer inst.Close()
defer stream.Close() // Engine 级 Stream 需宿主显式关闭，Instance.Close 不会自动关闭

// Push 可从任意 goroutine 调用；载荷会被复制；向已关闭流推送为空操作。
go func() {
    // 例如由宿主队列/定时器/外部数据源触发：
    stream.PushString("tick-1")
}()
```

TSX 只接收整数 `streamId`/`sourceId`（JSON 数字）；Go 数据面不经过 JS/JSON。`Push([]byte)` 与 `PushString(string)` 同步调用订阅者，`SubscribeStream` 经 UI 调度器把回调投递到 UI 线程。流与 Engine 绑定，跨 Engine 的流 ID 不互通。

## 3. TSX 使用

```tsx
import { signal, widget, Column, Row, Text, Button } from "@mygo-tsx/core";

const StreamProbe = widget("StreamProbe"); // 名称必须与 RegisterWidget 大小写一致

export default function App(props: any) {
  const label = signal("probe");
  return (
    <Column style={{ p: 12, gap: 8, bg: "background" }}>
      <Row style={{ gap: 8 }}>
        <Button
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
          onClick={() => label.set(label.peek() === "probe" ? "renamed" : "probe")}
        >
          Toggle label
        </Button>
        <StreamProbe streamId={props.streamId} label={() => label.get()} />
      </Row>
      <Text style={{ fg: "muted" }}>label: {() => label.get()}</Text>
    </Column>
  );
}
```

## 4. 限制与注意

- **数据面只传字节**：Stream 载荷是 `[]byte`，不做 JSON 序列化，适合终端/日志/进度等；需要结构化控制消息时用 `RegisterModule`/`RegisterService` 或宿主另外约定编码。
- **生命周期**：控件工厂随 Session/节点构建；`ctx.OnDispose` 在节点卸载、`Show` 分支移除或 `Instance.Close()` 时触发。`Instance.Close()` **不会**关闭 Engine 级 Stream；宿主统一 `stream.Close()` 并管理跨 Engine 边界。
- **线程**：`Push` 可在任意 goroutine 调用；`SubscribeStream` 回调在 UI 线程执行。不要在 UI 回调中阻塞或同步等待 JS；不要从 JS 回调调用 `Close`/`Reload`。
- **无障碍**：自定义控件的 `label` prop 是控件自身数据，适配器不会用它覆盖返回元素的无障碍名称；需要显式无障碍名时在返回的 `ui.Element` 上调用 `.Label(...)`。
- **命名/冲突**：Widget 名称大小写敏感；重复注册或空名称报错；注册表按 Engine 隔离。错误工厂在适配器显示错误卡片，DevMode 提供更明确诊断。
- **可运行参考**：[`examples/custom-widget/main.go`](../../examples/custom-widget/main.go)、[`examples/custom-widget/src/ui.tsx`](../../examples/custom-widget/src/ui.tsx)、[`examples/launcher/main.go`](../../examples/launcher/main.go)（`StatusFeed`）；宿主模块与清理对比见 [host-modules.md](./host-modules.md)。
