# AI 组件规范（`@mygo-tsx/core` Phase 2）

本文档是给代码生成模型与 AI 聊天宿主的精简契约：只列可用组件、语义 Token、受控值约定、自定义扩展方式与禁止事项。完整类型与说明见 [`packages/core/index.d.ts`](../packages/core/index.d.ts)，运行时/协议细节见 [`02-architecture.md`](./02-architecture.md)。

## 1. 基本写法

- 入口：`export default function App(props) { ... }`，返回一个根节点（通常是布局容器）。
- 组件函数只执行一次（不是 React）；状态用 `signal()`，通过函数 getter / `Signal` 传给属性实现细粒度更新。
- 事件属性 `onClick` / `onChange` / `onSelect` / `onActivate` / `onSubmit` / `onTrigger` / `onPing` 等（自定义控件同名 `on*`）接收事件对象 `{ type, target, value?, ... }`。
- 受控组件遵循 `value/checked/selected/open/size + onChange`：原生交互触发 `change` 事件，JS 更新 signal 后属性回流；也可以只传初始值。
- 控制流：`Show`（`when` + `fallback`）、`For`（`each` + `key` + 函数子节点）、`Dynamic`。
- 逻辑像素数值（`p={12}`、`radius={8}`），不写 CSS 单位或样式字符串。

```tsx
import { signal, Column, Row, Text, Button, Input, Show, List, Dialog, Progress } from "@mygo-tsx/core";

export default function App() {
  const count = signal(0);
  const name = signal("");
  const open = signal(false);
  return (
    <Column style={{ p: 16, gap: 12, bg: "background" }}>
      <Text style={{ fontSize: 20, fg: "fg" }}>Counter</Text>
      <Row style={{ gap: 8 }}>
        <Button style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }} onClick={() => count.update((n) => n + 1)}>
          Increment
        </Button>
        <Button style={{ bg: "surface", fg: "fg", p: 8, radius: 6 }} onClick={() => open.set(true)}>
          Open
        </Button>
      </Row>
      <Text>Count: {() => count.get()}</Text>
      <Progress value={() => Math.min(1, count.get() / 10)} />
      <Input value={() => name.get()} onChange={(e) => name.set(e.value ?? "")} placeholder="Name" />
      <Show when={() => name.get() !== ""}><Text>Hello, {() => name.get()}</Text></Show>
      <Dialog open={() => open.get()} onChange={(e) => open.set(Boolean(e.value))} label="Info">
        <Text>Dialog content</Text>
      </Dialog>
    </Column>
  );
}
```

## 2. 组件清单（克制集合）

### 布局与容器

| 组件 | 关键 props | 说明 |
| --- | --- | --- |
| `Box` `Column` `Row` `ScrollView` | `style` `label` `disabled` `hidden` `onClick` | 基础容器 |
| `Grid` | `columns` `rows`（数字 / CSS 风格字符串如 `"220px 1fr"`、`"repeat(3, 1fr)"`、`"minmax(240px,1fr)"` / 数组 / track 对象） | MyGo style grid（`s.Columns`/`s.Rows`） |
| `Split` | `size`（受控 DIP 或百分比）、`orientation="vertical"`、`percent` | `ui.Split*` 可拖动分隔条，`onChange(value)` 上报拖动后的尺寸 |
| `Tabs` | `labels: string[]`、`selected: number`、`onChange`、children 为各页 | `ui.Tabs` + 隐藏面板 |
| `TabsBase` | `selected`、`onChange`、children 为各个 tab 内容 | `ui.TabsBase` 无样式标签页 |
| `Sidebar` | `items`（扁平项或分组 sections）、`selected`、`onChange` | `ui.Sidebar` 数据源列表，项支持 `icon`（SVG 字符串）与 `badge` |
| `List` | `items: {key?, text?, detail?}[]`、`selected`、`onChange`、`onActivate`、`rowHeight?` | `ui.List` 虚拟化列表 |
| `Table` | `columns`、`items: {key?, cells: string[]}[]`、`selected`、`onChange`、`onActivate` | `ui.Table` 虚拟化表格 |
| `Tree` | `items`（嵌套 `{key?, text?, children?}`）、`expanded?: string[]`、`selected`、`onChange`、`onActivate` | `ui.Tree` 虚拟化树 |

### 基础 / 表单 / 反馈

| 组件 | 关键 props | 说明 |
| --- | --- | --- |
| `Text` `Button` | `text` 或 children（字符串/数字/getter） | `ui.Text` / `ui.Button` |
| `ButtonBase` | children、`onClick` | `ui.ButtonBase` 无样式按钮 |
| `Input` | `value`、`placeholder`、`onChange`、`onSubmit` | `ui.TextInput` 原生值托管（IME 留在原生侧） |
| `Select` | `options: string[]`、`value`、`onChange` | `ui.Select` 下拉选择 |
| `ComboboxBase` | `options`、`value`、`onChange`、`placeholder` | `ui.ComboboxBase` 文本输入 + 选项弹层 |
| `Toggle` `Checkbox` `Switch` | `checked`（别名 `value`）、`onChange`、`label` | 原生开关/复选框 |
| `Icon` | `svg: string`（SVG 标记，`ui.ParseSVG`） | `ui.Icon` 继承文字颜色 |
| `Image` | `src`（`data:` URL 或原始 SVG 标记；不读本地路径）、`fit` | `ui.Image` |
| `Badge` | `text` 或 children | `ui.Badge` |
| `Divider` | — | `ui.Divider()` |
| `Progress` | `value: 0..1`（负数表示不确定进度） | `ui.ProgressBar` |

### 叠加、菜单与快捷键

| 组件 | 关键 props / 事件 | 说明 |
| --- | --- | --- |
| `Popover` | `open`、`onChange`、`anchor`、children、`placement`/`align`/`offset` | `ui.Popover`，anchor 按钮切换开放；外部点击/Escape 关闭并回写 `open` |
| `PopoverBase` | 同上 | `ui.PopoverBase` 无样式弹层 |
| `Dialog` | `open`、`onChange`、`label`、children | `ui.Dialog` 模态，Escape/点击背景关闭并回写 `open` |
| `DialogBase` | `open`、`onChange`、children | `ui.DialogBase` 无样式模态 |
| `Menu` | `label`、`items: {label, value?, separator?, disabled?, checked?, danger?}[]`、`open`、`onChange`、`onSelect(value)` | `ui.PopoverMenuButton` 窗口内菜单（`ui.Menu` 数据） |
| `Toast` | `id?`、`title`/`message`、`description?`、`type?`、`timeout?`（毫秒，负值常驻）、`onClose?` | `ui.Context.AddToast`，卸载时自动关闭 |
| `Shortcut` | `keyName` 或 `hotkey`（如 `"ctrl+k"`）、`mods?`、`onTrigger` | `ui.Shortcut`；JSX 的 `key` 是保留属性，**不要**用 `key` 传按键名；同一窗口多个 Instance 注册相同快捷键时 MyGo 只触发最后注册的匹配项（多插件并排时用受控聚焦控件键盘事件或条件挂载 `Shortcut`） |
| `ThemeProvider` | `theme: "light" \| "dark" \| "inherit"`、`accent?`、`spacing?` | 映射 `ui.Themed` / `ui.NewThemeKey` / `ThemeKey.With`；`inherit` 回退到外层主题 |

## 3. 语义 Token 与样式

**样式声明方式**：只使用 mygo-tsx 的原生语义 props + Token（`style={{ p: 12, gap: 8, bg: "surface", fg: "fg", radius: 6 }}`）。**不要**使用 `className`、CSS class 语法、CSS 字符串样式（如 `style="padding: 12px"`、`"12px"`）或任何工具类/原子类写法；没有浏览器 DOM/CSS 引擎，也没有原子类提取步骤。

样式属性（逻辑像素）：`w h minW minH maxW maxH gap gapX gapY grow shrink p px py pt pr pb pl radius opacity fontSize borderWidth`，以及交互态 `hover pressed focused disabled`（内部只能放常量样式）。

颜色 Token（映射 MyGo `style.Palette`，也接受 `#rrggbb` / hex）：`bg`(`background`)、`surface`、`surfaceHover`、`surfacePressed`、`border`、`borderStrong`、`fg`(`text`)、`muted`(`textMuted`)、`accent`、`accentHover`、`accentPressed`、`accentText`、`danger`、`warning`、`success`、`selection`、`focus`、`scrollbar`、`inverse`、`inverseText`、`menuHighlight`、`menuHighlightText`。

对齐：`align` / `justify` 取 `start | center | end | stretch | spaceBetween | spaceAround | spaceEvenly | baseline`；`direction` 取 `horizontal|vertical|row|column`。

## 4. 扩展：自定义控件、宿主模块与数据面

- **自定义控件**：Go 侧 `engine.RegisterWidget("StreamProbe", factory)`；TSX 侧 `const StreamProbe = widget("StreamProbe");` 后作为标签 `<StreamProbe ... />` 使用。
  - Go `WidgetContext`：`Prop` / `PropSignal` / `OnProp`（响应式属性）、`Emit(event, payload)`（触发 JS 的 `on<Event>`）、`OnDispose`（卸载/关闭清理）、`Stream(id)` / `SubscribeStream(id, fn)`（Go 直推 UI 线程数据）。
  - 属性可以是动态 getter/Signal，更新只走 `setProp`；控件事件用 `Emit` 注册到 JS 的 `onX` 回调。
  - 控件 props（含 `label`）是控件自己的数据（`PropSignal`），适配器不会再用 `label` 覆盖控件渲染元素的无障碍名称；需要显式无障碍名时在返回的 `ui.Element` 上调用 `.Label(...)`。
- **`For` key**：JSX `<For each={...} key={(item) => item.key}>...</For>` 与 `For({ each, key, children })` 等价（自 `10b1e90` 修复 JSX `key` 传参丢失）；`For` 按 key 复用行，但 item 引用变化时仍重建该行（见 Phase 1 约定）。
- **数据面直通**：Go `stream := engine.NewStream()`；`MountOptions.Props: map[string]any{"streamId": float64(stream.ID())}`；TSX 把整数 handle 传给自定义控件（`streamId` / `sourceId` 等）；Go 侧 `stream.Push([]byte)` / `PushString` 到达 `SubscribeStream` 回调，**不经过 moejs**，高频路径不要写 JS 回调。流属于单个 Engine，多 Engine 不互通。
- **宿主模块**：`engine.RegisterModule("host:add", func(sess HostSession) (map[string]HostFunc, error) { ... })`；模块工厂按 Session 调用，`sess.OnCleanup` 注册清理；TSX 直接 `import { add } from "host:add"`（CLI/compiler 将裸说明符留给运行时解析）。可在 `.d.ts`/源码中 `declare module "host:add" { export function add(a: number, b: number): number; }`。返回值/参数只用 JSON 兼容值；线程安全、权限校验由宿主函数负责；禁止在 JS 回调中调用 `Close()`。
- **运行时编译**：宿主用 `compiler.TransformTSX` / `compiler.LoadTSX` 把 TSX 字符串直接编译加载；编译失败返回 `*protocol.CompileError`（文件/行/列/消息）及 `[]Diagnostic`，可回传模型修复。核心 runtime/reconciler/adapter 不依赖 esbuild。
- **热重载**：`mygo-tsx dev` 写入 manifest（`{generation, ok, outfile, ...}`）并可用 `--on-reload <command>` 回调（env `MYGO_TSX_RELOAD_FILE` / `_GENERATION` / `_ENTRY`）；宿主重读文件调用 `Instance.Reload(ctx, src)`，默认整棵重建（JS 状态重置、旧 Handle 立即失效、旧 UI 清理后挂载新视图）。

## 5. 禁止事项

1. **禁止** HTML/DOM/CSS 标签或 React API（`div`、`span`、`className`、`class` 属性、`style="..."`、`useState`、`useEffect`；`key` 仅用于列表 key，不作为业务属性）。
2. **禁止**未注册的自定义标签；自定义控件必须 Go `RegisterWidget` 且 TSX 用 `widget("Name")`（大小写敏感）。
3. **禁止**外部 npm 包 import、Node 内置模块、文件系统/网络访问；没有 `fetch`/`fs`，需要能力就由宿主 `RegisterModule` 提供。
4. **禁止** `className`、CSS class 名、CSS 字符串样式（如 `"color: red"`、`"12px"`、`"50%"`）或任何工具类/原子类写法；只允许 mygo-tsx 的语义 props 与 Token（逻辑像素数字 + 颜色 Token/hex；Grid tracks 字符串除外）。
5. **禁止**把函数/闭包/Go 对象作为普通属性值传给原生（会被 JSON 序列化丢弃）；事件只用 `on*` 属性，数据只用 JSON 可序列化值。数据面高频更新只传整数 `streamId`/`sourceId`。
6. **禁止**在 JS 回调中调用宿主 `Close()`（`Instance.Reload` 也应由宿主调度）；不要在组件函数里逐帧动画或轮询（Phase 3 动画能力尚未实现）。
7. **禁止**依赖 Phase 3 能力：`Svg`/`Canvas`/`ShaderBox`、`enter`/`exit`/`animate`/`matchId`；样式层不提供 CSS class 或工具类语法。
8. **禁止**把 `Shortcut` 的按键名写在 JSX `key` 属性上（用 `keyName` / `hotkey`）；不要把 `children` 传给 leaf 组件期望 props（`Text`/`Badge` 支持 children 文本）。
9. **禁止**多个实例共享 Session 状态假设；每个 `Instance` 独立，错误隔离，其他实例不受影响。
10. **禁止**无界循环/大内存分配；执行受 `ExecTimeout` 与 `MemoryLimit` 约束，超限实例进入错误态并显示原生错误卡片。

## 6. 错误与修复循环

结构化错误统一实现 `protocol.StructuredError`：`CompileError`（`compiler` / 语法）、`ProtocolError`（元信息/版本）、`RuntimeError`、`TimeoutError`、`MemoryLimitError`、`BridgeError`、`RenderError`。`RenderError` 含 `NodeType` / `NodeID` / `Prop` / `Path`（如 `Column > Button`）与消息；DevMode 严格校验未知组件、未知/非法属性、非法 Token；Release 模式未知组件显示占位卡片、非法属性/Token 忽略并尽量降级。AI 宿主可将 `CompileError`/`RenderError` 原样回传模型重试。
