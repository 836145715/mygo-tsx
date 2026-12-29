# AI 组件规范（`@mygo-tsx/core`）

本文档是给代码生成模型与 AI 聊天宿主的精简契约：只列可用组件、语义 Token、动画/图形逃生舱、受控值约定、自定义扩展方式与禁止事项。完整类型与说明见 [`packages/core/index.d.ts`](../packages/core/index.d.ts)，运行时/协议细节见 [`02-architecture.md`](./02-architecture.md)，归档签名分发见 [`README.md`](../README.md)，本地验证命令见 [`verification.md`](./verification.md)。

## 1. 基本写法

- 入口：`export default function App(props) { ... }`，返回一个根节点（通常是布局容器）。
- 组件函数只执行一次（不是 React）；状态用 `signal()`，通过函数 getter / `Signal` 传给属性实现细粒度更新。
- 事件属性 `onClick` / `onChange` / `onSelect` / `onActivate` / `onSubmit` / `onTrigger` / `onPing` 等（自定义控件同名 `on*`）接收事件对象 `{ type, target, value?, ... }`。
- 受控组件遵循 `value/checked/selected/open/size + onChange`：原生交互触发 `change` 事件，JS 更新 signal 后属性回流；也可以只传初始值。
- 控制流：`Show`（`when` + `fallback`）、`For`（`each` + `key` + 函数子节点）、`Dynamic`。
- 逻辑像素数值（`p={12}`、`radius={8}`），不写 CSS 单位或样式字符串。
- 声明式动画：在 `style` 或组件顶层写 `enter` / `exit` / `animate` / `matchId`（见第 3 节），JS 只声明目标状态与过渡意图，插值由 MyGo 原生层完成，**不要**写 `requestAnimationFrame` 或逐帧回调。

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
| `Svg` | `svg`（别名 `content` / `src`）、`fit` | 原生 SVG 渲染（`ui.ParseSVG` + `ui.Image`），保留 SVG 自身颜色 |
| `Canvas` | `commands: CanvasCommand[]`、`width`、`height`（画布像素，`1..2048`、面积 ≤ 4M） | 离屏 `ui.NewCanvas` 缓存，仅命令/尺寸变化时重绘；`style` 的 `w`/`h` 控制布局尺寸 |
| `ShaderBox` | `preset: "shimmer" \| "wave" \| "meshGradient" \| "blur"`、`uniforms`（白名单）、`fps?`（≤60）、`radius?` | Go 注入 `Time` 并请求帧；默认只允许白名单预设/Uniforms；`shader` 自定义 Kage 源码仅宿主 `TrustCustomShaders` 时允许 |
| `Badge` | `text` 或 children | `ui.Badge` |
| `Spinner` | `style` 尺寸（`w/h`）与颜色（`fg`）、`label` | 原生 `ui.Spinner()` 不确定进度指示，持续旋转在 Go 原生层完成（无 JS 帧循环）；无头可用 `tt.Advance` 验证 |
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
| `ThemeProvider` | `theme: "light" \| "dark" \| "inherit"`、`accent?`、`spacing?`、`palette?`（语义色 + `focusRingWidth/focusRingOffset/radius/fontSize`） | 映射 `ui.Themed` / `ui.NewThemeKey` / `ThemeKey.With` 与 `ui.Theme` 派生覆盖；`inherit` 回退到外层主题 |

## 3. 语义 Token 与样式

**样式声明方式**：只使用 mygo-tsx 的原生语义 props + Token（`style={{ p: 12, gap: 8, bg: "surface", fg: "fg", radius: 6 }}`）。**不要**使用 `className`、CSS class 语法、CSS 字符串样式（如 `style="padding: 12px"`、`"12px"`）或任何工具类/原子类写法；没有浏览器 DOM/CSS 引擎，也没有原子类提取步骤。

样式属性（逻辑像素）：`w h minW minH maxW maxH gap gapX gapY grow shrink p px py pt pr pb pl radius opacity fontSize fontWeight borderWidth shadow overflow noWrap alignSelf`，以及交互态 `hover pressed focused focusVisible disabled`（内部只能放常量样式）。`w/h/minW/minH/maxW/maxH` 还接受长度关键字 `"fill" | "fit" | "auto" | "minContent" | "maxContent"`；`fontWeight` 接受数字或 `"regular" | "medium" | "semibold" | "bold"` 等；`shadow` 接受 `{ x?, y?, blur?, spread?, color?, inset? }` 或图层数组；`overflow` 取 `"visible" | "clip" | "scroll" | "scrollX" | "scrollBoth" | "clipX" | "clipY"`。

颜色 Token（映射 MyGo `style.Palette`，也接受 `#rrggbb` / hex）：`bg`(`background`)、`surface`、`surfaceHover`、`surfacePressed`、`border`、`borderStrong`、`fg`(`text`)、`muted`(`textMuted`)、`accent`、`accentHover`、`accentPressed`、`accentText`、`danger`、`warning`、`success`、`selection`、`focus`、`scrollbar`、`inverse`、`inverseText`、`menuHighlight`、`menuHighlightText`。

对齐：`align` / `justify` 取 `start | center | end | stretch | spaceBetween | spaceAround | spaceEvenly | baseline`；`direction` 取 `horizontal|vertical|row|column`。

姿势与进出场：`x`、`y`、`scale`、`scaleX`、`scaleY`、`rotate`（度）、`rotateX/Y`、`blur`、`collapse: boolean`；`enter` / `exit` 接受常量样式子集（`opacity`、`x/y`、`scale`、`rotate`、`blur`、`collapse`、颜色/圆角/边框等）。

动画：`animate` 支持曲线（`duration` 毫秒 + `easing`: `linear | easeIn | easeOut | easeInOut | ease | bounce | [x1,y1,x2,y2]`）或弹簧（`spring`: `"smooth" | "snappy" | "bouncy"` 或 `{ preset?, duration?, bounce?, mass?, stiffness?, damping?, precision? }`）；可选 `delay`、`colors/opacity/radius/shadow/pose/position/size/width/height/clipInset`、`exitDuration/exitEasing/exitDelay`、`afterExits`、`fly`、`scaleContent`、`flip`、`oklab`、`nonMotion`。`duration` 与 `spring` 只能二选一；`spring` 的 `stiffness/damping` 不能与 `duration/bounce/preset` 混用。`matchId` 用字符串/数字作为共享元素身份（映射 `ui.Transition.Match`），配合 `position`/`size`/`fly` 做跨 `Show` 分支过渡。

`Canvas` 命令为紧凑数组（坐标为画布像素，颜色为 Token/hex）：`["rect"|"fill", x,y,w,h,color,radius?]`、`["line", x0,y0,x1,y1,width,color]`、`["circle", cx,cy,r,color]`、`["stroke", pathData, width, color]`、`["fillPath", pathData, color]`、`["text", text,x,y,color,fontSize?]`、`["clip", x,y,w,h,radius,commands[]]`。上限：1024 条命令、8 层 clip、路径 64 KiB、文本 4 KiB。

`ShaderBox` 安全 Uniforms 白名单：`speed`、`amplitude`、`frequency`、`blur`、`colorA`、`colorB`、`colorC`、`tint`、`highlight`（颜色为 Token/hex）。`blur` 预设的 `blur` 为背景模糊半径（0..64）；CPU/无头渲染时回退为 `tint` 填充。

## 4. 扩展：自定义控件、宿主模块与数据面

- **自定义控件**：Go 侧 `engine.RegisterWidget("StreamProbe", factory)`；TSX 侧 `const StreamProbe = widget("StreamProbe");` 后作为标签 `<StreamProbe ... />` 使用。
  - Go `WidgetContext`：`Prop` / `PropSignal` / `OnProp`（响应式属性）、`Emit(event, payload)`（触发 JS 的 `on<Event>`）、`OnDispose`（卸载/关闭清理）、`Stream(id)` / `SubscribeStream(id, fn)`（Go 直推 UI 线程数据）。
  - 属性可以是动态 getter/Signal，更新只走 `setProp`；控件事件用 `Emit` 注册到 JS 的 `onX` 回调。
  - 控件 props（含 `label`）是控件自己的数据（`PropSignal`），适配器不会再用 `label` 覆盖控件渲染元素的无障碍名称；需要显式无障碍名时在返回的 `ui.Element` 上调用 `.Label(...)`。
- **`For` key**：JSX `<For each={...} key={(item) => item.key}>...</For>` 与 `For({ each, key, children })` 等价；`For` 按 key 复用行，但 item 引用变化时仍重建该行。
- **数据面直通**：Go `stream := engine.NewStream()`；`MountOptions.Props: map[string]any{"streamId": float64(stream.ID())}`；TSX 把整数 handle 传给自定义控件（`streamId` / `sourceId` 等）；Go 侧 `stream.Push([]byte)` / `PushString` 到达 `SubscribeStream` 回调，**不经过 moejs**，高频路径不要写 JS 回调。流属于单个 Engine，多 Engine 不互通。
- **宿主模块**：`engine.RegisterModule("host:add", func(sess HostSession) (map[string]HostFunc, error) { ... })`；模块工厂按 Session 调用，`sess.OnCleanup` 注册清理；TSX 直接 `import { add } from "host:add"`（CLI/compiler 将裸说明符留给运行时解析）。可在 `.d.ts`/源码中 `declare module "host:add" { export function add(a: number, b: number): number; }`。返回值/参数只用 JSON 兼容值；线程安全、权限校验由宿主函数负责；禁止在 JS 回调中调用 `Close()`。运行时仅为链接图中**实际 import** 的宿主/ bridge 模块安装能力全局，且模块虚拟源码在顶层捕获并删除该全局（Per-Session 随机名，模块依赖先于用户入口执行）；同一 Engine 的已注册 specifier 在链接期仍对模块可见，最终权限必须以 `HostFunc` 自身校验为准。
- **Typed Go service**：`engine.RegisterService("host:calc", func(sess HostSession) any { return &Calc{} })` 反射绑定普通 Go struct 的导出方法（方法名原样；未导出方法/字段忽略）；参数/返回值限 JSON 形状（基础类型/`[]T`/`map[string]T`/同包 json-tag struct/单层指针/`time.Time` + 末尾 `error`），不支持类型在 Load/Reload 报明确错误；Go `error` 在同步方法为可捕获异常、在异步方法 reject Promise；`Close()`/`Dispose()` 生命周期钩子不导出、Reload/Close 自动清理（也可 `sess.OnCleanup`）；每 Session 一次 factory，实例隔离；同 specifier 与 Module/Service 冲突报错；**首个参数为 `context.Context` 的方法自动异步返回 Promise**（独立 goroutine 运行、结果在 Session JS goroutine settle、panic/Go error reject、Close/Reload 取消 ctx，TS 签名省略 ctx 参数），其他方法保持同步；事件订阅不支持。TS 声明用 `go run ./cmd/mygotsx-bindings --pkg <pkg> --out <file.d.ts>`（`// mygotsx:service host:<name>` 标记或 `--bind`，`--check` 门禁），详见 `docs/typed-bindings.md` 与 `examples/typed-bindings`。
- **运行时编译**：宿主用 `compiler.TransformTSX` / `compiler.TransformTSXContext` / `compiler.LoadTSX` 把 TSX 字符串直接编译加载；编译器**不读本地文件系统**，相对/绝对路径与 `file:`/URL scheme 导入返回明确的 `*protocol.CompileError`，仅 `@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime` 为内置虚拟模块、裸说明符（如 `host:add`）留给运行时解析；源码上限 2 MiB 并支持 `ctx` 取消。编译失败返回 `[]Diagnostic`（文件/行/列/消息）可回传模型修复。核心 runtime/reconciler/adapter 不依赖 esbuild。
- **热重载**：v0.4 默认 `Instance.Reload` 为整 Session 重建（失败回滚、JS 状态重置、旧 Handle 立即失效、旧 UI 清理后挂载新视图）；`go run ./cmd/mygotsx dev` 写 schema v1 manifest（`{schema:1, generation, ok, outfile, ...}`）并通过 `--on-build` / `--on-reload` 回调与 `mygotsx/devbridge`（`Event` / `Bus` / `FileWatcher` / `Host.Apply`）通知宿主。Phase 5 M1–M4 提供 opt-in 同 Session HMR（`--hmr`、`dev --hmr`、`DevBridge` 优先 `HotUpdate`/回退 `Reload`）：未变模块/state cell/组件树保持、`hot.accept`/`dispose`/`data`、静态样式快刷、DevMode source map 与 opt-in DevTools 快照，默认/`--release` 发布产物不携带 HMR/map。完整契约见 [`hot-reload.md`](./hot-reload.md)。
- **签名归档包**：宿主可把 `.mygopkg` 通过 `ModuleSource.Archive` + `TrustedKeys` 或 `mygotsx.FromPackageFile(path, pub...)` 加载；`archive` 包提供 `Create` / `Sign` / `Bytes` / `Verify` / `Open`，`mygopkg` CLI 提供 `pack` / `verify` / `keygen`。归档必须带有效 Ed25519 签名且公钥在宿主信任集合中；篡改、缺签名、不受信任公钥在 JS 执行前被拒绝（结构化错误码 `archive`）。私钥不入包，信任策略由宿主提供。

## 5. 禁止事项

1. **禁止** HTML/DOM/CSS 标签或 React API（`div`、`span`、`className`、`class` 属性、`style="..."`、`useState`、`useEffect`；`key` 仅用于列表 key，不作为业务属性）。
2. **禁止**未注册的自定义标签；自定义控件必须 Go `RegisterWidget` 且 TSX 用 `widget("Name")`（大小写敏感）。
3. **禁止**外部 npm 包 import、Node 内置模块、文件系统/网络访问；没有 `fetch`/`fs`，需要能力就由宿主 `RegisterModule` 提供。`@mygo-tsx/core`（及其 `jsx-runtime`/`hmr` 子路径）与 `mygoui-tsx` 是编译器/tsconfig 提供的虚拟模块说明符（不是 npm 包）。
4. **禁止** `className`、CSS class 名、CSS 字符串样式（如 `"color: red"`、`"12px"`、`"50%"`）或任何工具类/原子类写法；只允许 mygo-tsx 的语义 props 与 Token（逻辑像素数字 + 颜色 Token/hex；Grid tracks 字符串除外）。
5. **禁止**把函数/闭包/Go 对象作为普通属性值传给原生（会被 JSON 序列化丢弃）；事件只用 `on*` 属性，数据只用 JSON 可序列化值。数据面高频更新只传整数 `streamId`/`sourceId`。
6. **禁止**在 JS 回调中调用宿主 `Close()`（`Instance.Reload` 也应由宿主调度）；不要写 `requestAnimationFrame`、定时器逐帧驱动样式/坐标或自定义帧循环。动画只用声明式 `enter`/`exit`/`animate`/`matchId`，高频图形绘制用 `Canvas` 命令数组或受控 `ShaderBox` 预设，由原生层插值与重绘。
7. **图形安全边界**：`Canvas` 命令/尺寸/路径/文本有上限，超限或非法命令在 DevMode 返回 `RenderError`；`ShaderBox` 只接受白名单预设与安全 Uniforms（`fps` 最高 60），**不要**假设自定义 Kage `shader` 可用（宿主未开启 `TrustCustomShaders` 时会被拒绝）；不要试图用图形组件做无界逐帧循环或大画布分配。
8. **禁止**把 `Shortcut` 的按键名写在 JSX `key` 属性上（用 `keyName` / `hotkey`）；不要把 `children` 传给 leaf 组件期望 props（`Text`/`Badge` 支持 children 文本）。`Svg`/`Canvas`/`ShaderBox` 是叶子组件，不要把 children 当作画布内容。
9. **禁止**多个实例共享 Session 状态假设；每个 `Instance` 独立，错误隔离，其他实例不受影响。
10. **禁止**无界循环/大内存分配；执行受 `ExecTimeout` 与 `MemoryLimit` 约束，超限实例进入错误态并显示原生错误卡片。

## 6. 错误与修复循环

结构化错误统一实现 `protocol.StructuredError`：`CompileError`（`compiler` / 语法）、`ProtocolError`（元信息/版本）、`RuntimeError`、`TimeoutError`、`MemoryLimitError`、`BridgeError`、`RenderError`、`ArchiveError`（`archive` 包，`CodeOf` 返回 `archive`）。`RenderError` 含 `NodeType` / `NodeID` / `Prop` / `Path`（如 `Column > Button`）与消息；DevMode 严格校验未知组件、未知/非法属性、非法 Token、非法动画/图形配置；Release 模式未知组件显示占位卡片、非法属性/Token/图形配置忽略并尽量降级。原生错误叠层保留标题/消息/“重新加载”，并额外显示错误类型、节点/组件路径/属性、编译位置、超时/内存摘要与截断的 JS 调用栈；宿主可用 `Instance.Err()` 获取原始结构化错误，用 `Instance.Diagnostics()` 获取状态/错误码/统计快照。AI 宿主可将 `CompileError`/`RenderError` 原样回传模型重试。
