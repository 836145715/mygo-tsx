# Phase 1 · P1-5a 渲染器 spike 实测记录

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 验证环境 | Windows 11 amd64；Go 1.27.3；MyGo `v1.0.0-beta.17`；`CGO_ENABLED=0 go test` |
| 测试代码 | `experiments/phase1/renderer_spike_test.go` |
| 结论 | NodeRecord 描述符渲染器方案**验证通过**，可直接用于 `adapter/mygo` 实现，无需回退到 per-widget 响应式管道 |

## 运行命令与结果

```sh
CGO_ENABLED=0 go test ./experiments/phase1 -count=1 -v -timeout 120s
```

结果：6 个测试全部通过（`TestSpikeRecursiveBuildAndPropBindings`、`TestSpikeChildListKeyedReuseRemoveMove`、`TestSpikeCleanupOnUnmountAndEmptyContainer`、`TestSpikeTextInputValueAndOnChange`、`TestSpikeTextInputTypingAndCompose`、`TestSpikeDynamicStyleRerunCount`）。

## 逐项实测结论

### 1. 递归 `buildNode` 在 view / `ui.For` row 上下文可行

- `ui.Column().Children(func(){ ... })` 与 `ui.For(children, key, row)` 的 row 回调中都可以调用 `buildNode` 递归创建元素，嵌套 `Children` + `For` 正常。
- `ui.For[T any, K comparable, V ListValue[T]]` 支持 `*ui.Signal[[]NodeID]`（`ListValue` 包含 `*Signal[[]T]`），key 函数可直接返回 `NodeID`。
- 元素构造必须在 MyGo view 上下文完成；不在 `Children`/`For`/view 中构造会 panic（Phase 0 已记录，本次沿用）。

### 2. 子节点列表 Signal：key=NodeID 的增删、移动、复用与清理

- 列表 Signal 必须用 `ui.NewSignalFunc(v, equal)`，并正确实现切片比较。**踩坑**：最初用 `len(a)==len(b)` 作为相等函数导致同长度重排（`[10,11,12]` → `[12,10,11]`）不触发唤醒，UI 顺序不变；改为逐元素比较后重排正确。
- 有序列表变化（重排/插入/删除）后 `ui.For` 按 key 复用行：
  - 重排：不重新执行 row builder（`buildCount` 保持 1），不触发 `OnCleanup`；行内节点身份保留，之后更新该行节点的文本 Signal 仍能刷新。
  - 中间插入新 key：只构建新 key 的行；`ui.For` 按列表顺序安排位置。
  - 删除 key：被删除行消失并触发 `ui.OnCleanup`（`cleanups[id] == 1`），其他行保持。
  - 删除后再次加入同一 key：重新构建（`buildCount == 2`），不保留旧状态。
- 初始为空的容器（子列表为 nil）不重建自身，后续 `Set([]NodeID{...})` 可挂载子节点。

### 3. 属性绑定（文本、disabled、动态样式）

- 文本：`ui.Text(rec.text)` / `ui.Button(rec.text)` / `Element.Label(rec.text)` 直接接 `*ui.Signal[string]` 或 `func() string` 绑定；更新后只刷新该节点。
- `disabled`：`Element.Disabled(func() bool { return rec.disabled.Get() })` 绑定正常；Button 在 disabled 状态下 `Tester.Click` 不触发点击。
- 动态样式：
  - `ui.Box().Style(s.Dynamic(func() s.Attr { return styles[rec.styleID.Get()] }))` 可行；路由到样式表的常量 bundle（`s.Of(...)`）并缓存。
  - 改变 `styleID` Signal 会重跑 `s.Dynamic` 函数（计数增加）并应用新的 bundle；在 bundle 内使用 `s.Width(func() float32 {...})` 时，内部 Signal 变化也会更新尺寸。
  - 注意：`ui.Column` 默认 `Align(Stretch)` 会拉伸子元素宽度，spike 中为精确断言叶子 Box 尺寸，给父 Column 设置 `s.Align(s.Start)`；这不影响描述符渲染器，但集成测试断言尺寸时要避免把布局拉伸误判为样式失败。
- 未发现需要在 `buildNode` 中直接跑响应式管道的场景；`func() T` 绑定 + `s.Dynamic` 足够覆盖 MVP 属性。

### 4. `ui.OnCleanup` 时机

- `ui.OnCleanup` 在 `buildNode` 所在行/节点被 `removeChild` 对应的子列表 Signal 移除并经过 `Tester.Frame()` 后触发（测试中 `cleanups[child] == 1`）。
- 重排/复用行不会触发清理；删除后重建会注册新的清理（旧清理已执行）。
- 结论：节点级清理（事件解绑、Widget 释放、日志登记）可以在 `buildNode` 中统一注册 `ui.OnCleanup`；`Close()` 的 UI cleanup 投递后由 MyGo 卸载触发。

### 5. `ui.TextInput(*Signal[string])` 值托管与 `OnChange`/事件表

- `ui.TextInput(value)` 的值由原生控件托管：`Tester.Focus("placeholder")` + `Tester.Type("Ada")` 会把 `value` Signal 更新为 `"Ada"` 并触发 `OnChange`；绑定到其他 `ui.Text` 的同一 Signal 同步刷新。
- 程序化 `value.Set("Grace")` 更新输入框文本但不触发 `OnChange`（符合 `OnChange` 文档：仅用户修改触发）。
- `Tester.Compose("ni", 2)` 只更新 IME preedit，未提交时 `value.Peek()` 保持原值（"Grace"）；不强制每次 preedit 穿越 JS 的设计成立，提交后由原生控件写入值 Signal 并触发 `OnChange`。
- `TextInputElement` 内嵌 `Element`；链式 Style 返回 `Element` 会丢失 `TextInputElement` 方法，实际代码中先 `ti := ui.TextInput(value)`，再 `ti.Element = ti.Element.Style(...)`，而 `Placeholder`/`OnChange` 在 `ti` 上调用（或先调用再单独挂 Style）。
- 事件表在节点挂载后增删：
  - `Element.OnClick(fn)` 是**覆盖**单个内部回调，不会追加。描述符渲染器在 `buildNode` 注册一个稳定闭包，闭包在触发时查 `record.events["click"]`；挂载后修改/删除事件表中的回调立即生效（添加后点击触发、替换后触发新回调、删除后不再触发）。
  - `TextInput.OnChange` 同理：稳定闭包查事件表，节点卸载时由 `ui.OnCleanup` 清理表项。

## 对 NodeRecord / `buildNode` 形态的确定

- `NodeRecord` 持有：`ID NodeID`、`Type string`、属性 Signal（`text/placeholder/disabled/hidden/label/value/styleID` 等，按控件映射表声明）、子节点列表 `*ui.Signal[[]NodeID]`（`ui.NewSignalFunc` + 切片逐元素比较）、事件表 `map[string]CallbackID`。
- `buildNode(rec)`：
  1. 按 `Type` 查控件映射表 builder；
  2. 用 `func() T` / Signal 绑定属性（读取 `rec` 对应 Signal）；
  3. `Style(s.Dynamic(...))` 读取 `rec.styleID` 并在样式表内取 `s.Of` 缓存 bundle；
  4. 容器 builder 的 `Children(func(){ ui.For(rec.children, key=id, func(id){ buildNode(nodes[id]) }) })`；
  5. 注册 `ui.OnCleanup`，移除事件表项/执行节点清理。
- 无需回退到 `ui.Show`/`ui.DynamicOn` 原生特化或 per-widget 管道；Phase 2 再评估控制流原生特化。
- 需要记录的限制：
  - 子列表 Signal 必须在 UI 线程变更；批次更新经 `UIDispatcher.Post` 在 `Tester.Frame()` / 真实主循环执行。
  - `Tester` 无按 Handle 查属性接口，测试用 Label/文本/Find 尺寸/绑定 Signal 断言；描述符渲染器需保留调试 Label 约定。
  - `Tester` 只验证无头布局/交互，真实窗口主循环/GPU/系统 IME 仍需人工冒烟（Phase 0 遗留项，Phase 1 记录为未覆盖边界）。
