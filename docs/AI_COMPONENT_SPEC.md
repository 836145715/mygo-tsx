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
| `Input` | `value`、`placeholder`、`onChange`、`onSubmit`、`multiline`、`rows`、`maxRows` | `ui.TextInput` / `ui.TextArea` 原生值托管（IME 留在原生侧）；`rows` 固定行数，`rows` + `maxRows` 自动增长至上限后滚动（`TextArea.Lines(min, max)`） |
| `Select` | `options: string[]`、`value`、`onChange` | `ui.Select` 下拉选择 |
| `ComboboxBase` | `options`、`value`、`onChange`、`placeholder` | `ui.ComboboxBase` 文本输入 + 选项弹层 |
| `Toggle` `Checkbox` `Switch` | `checked`（别名 `value`）、`onChange`、`label` | 原生开关/复选框 |
| `Slider` | `value`、`min`/`max`、`step`、`orientation`、`sliderAppearance`、`onChange` | 原生拖拽、键盘和无障碍；TSX 可自定义轨道、滑块和刻度 |
| `RangeSlider` | `value: [low, high]`、`min`/`max`、`step`、`sliderAppearance`、`onChange` | 原生双手柄水平滑杆，两个焦点停靠点和区间值 |
| `Icon` | `svg: string`（SVG 标记，`ui.ParseSVG`） | `ui.Icon` 继承文字颜色 |
| `Image` | `src`（`data:` URL 或原始 SVG 标记；不读本地路径）、`fit` | `ui.Image` |
| `Svg` | `svg`（别名 `content` / `src`）、`fit` | 原生 SVG 渲染（`ui.ParseSVG` + `ui.Image`），保留 SVG 自身颜色 |
| `Canvas` | `commands: CanvasCommand[]`、`width`、`height`（画布像素，`1..2048`、面积 ≤ 4M） | 离屏 `ui.NewCanvas` 缓存，仅命令/尺寸变化时重绘；`style` 的 `w`/`h` 控制布局尺寸 |
| `ShaderBox` | `preset: "shimmer" \| "wave" \| "meshGradient" \| "blur"`、`uniforms`（白名单）、`fps?`（≤60）、`radius?` | Go 注入 `Time` 并请求帧；默认只允许白名单预设/Uniforms；`shader` 自定义 Kage 源码仅宿主 `TrustCustomShaders` 时允许 |
| `Badge` | `text` 或 children | `ui.Badge` |
| `Spinner` | `style` 尺寸（`w/h`）与颜色（`fg`）、`label` | 原生 `ui.Spinner()` 不确定进度指示，持续旋转在 Go 原生层完成（无 JS 帧循环）；无头可用 `tt.Advance` 验证 |
| `Divider` | — | `ui.Divider()` |
| `Progress` | `value: 0..1`（负数表示不确定进度） | `ui.ProgressBar` |

`Slider.sliderAppearance` 和 `RangeSlider.sliderAppearance` 接受对象或响应式 getter，可配置 `trackSize`、`thumbSize`、`thumbRadius`、轨道/填充/滑块颜色、滑块边框及阴影、刻度颜色，以及 `motion`、`hoverLift`、`pressedLift`；`motion` 驱动悬停/按压抬升与阴影，数值变化始终立即吸附（与 mygoui 参考一致），减弱动效时抬升也立即到位。使用此属性时，运行时为滑动方向保留半个滑块尺寸的内边距；需要外层边框时可用容器包裹滑杆。`onChange` 提供数值变化，原生侧直接处理拖拽绘制。双滑块键控顺序为 low → high，Tab 可在两个手柄间移动；任意 TSX 滑块插槽仍不属于此属性的范围。

### 叠加、菜单与快捷键

| 组件 | 关键 props / 事件 | 说明 |
| --- | --- | --- |
| `Popover` | `open`、`onChange`、`anchor`、children、`placement`/`align`/`offset` | `ui.Popover`，anchor 按钮切换开放；外部点击/Escape 关闭并回写 `open` |
| `PopoverBase` | 同上 | `ui.PopoverBase` 无样式弹层 |
| `Dialog` | `open`、`onChange`、`label`、children | `ui.Dialog` 模态，Escape/点击背景关闭并回写 `open` |
| `DialogBase` | `open`、`onChange`、children | `ui.DialogBase` 无样式模态 |
| `Menu` | `label`、`items: {label, value?, separator?, disabled?, checked?, danger?}[]`、`open`、`onChange`、`onSelect(value)` | `ui.PopoverMenuButton` 窗口内菜单（`ui.Menu` 数据） |
| `Toast` | `id?`、`title`/`message`、`description?`、`type?`、`timeout?`（毫秒，负值常驻）、`onClose?` | `ui.Context.AddToast`，卸载时自动关闭 |
| `Shortcut` | `keyName` 或 `hotkey`（如 `"ctrl+k"`）、`mods?`、`onTrigger` | `ui.Shortcut`；**不要**用 JSX 保留属性 `key` 传按键名；同一窗口多 Instance 注册相同快捷键时只触发最后注册的匹配项（并排插件改用受控键盘事件或条件挂载） |
| `ThemeProvider` | `theme: "light" \| "dark" \| "inherit"`、`accent?`、`spacing?`、`palette?`（语义色 + `focusRingWidth/focusRingOffset/radius/fontSize`） | 映射 `ui.Themed` / `ui.NewThemeKey` / `ThemeKey.With` 与 `ui.Theme` 派生覆盖；`inherit` 回退到外层主题 |

## 3. 语义 Token 与样式

**样式声明方式**：只使用 mygo-tsx 的原生语义 props + Token（`style={{ p: 12, gap: 8, bg: "surface", fg: "fg", radius: 6 }}`）。**不要**使用 `className`、CSS class 语法、CSS 字符串样式（如 `style="padding: 12px"`、`"12px"`）或任何工具类/原子类写法；没有浏览器 DOM/CSS 引擎，也没有原子类提取步骤。

**样式组合与动态样式**：`style` 只接受单个 `StyleSpec` 或 getter；字段可写 getter（如 `style={{ h: () => open.get() ? 80 : 40 }}`），整块也可 `style={() => ({ ... })}`；字段或整块返回 `undefined` 时恢复默认/清除旧样式。交互态 `hover`/`pressed`/`focused`/`focusVisible`/`disabled`/`checked` 嵌套在 `style` 内且只放常量样式；`enter`/`exit`/`animate`/`matchId`/`keyframes`/`colorEffect` 可写在 `style` 或组件顶层（顶层 shorthand 合并进 style bundle）。不支持 CSS 级联、选择器、class 或样式数组组合。

样式属性（逻辑像素）：`w h minW minH maxW maxH gap gapX gapY grow shrink p px py pt pr pb pl radius opacity fontSize fontWeight lineHeight letterSpacing fontFamily fontFeatures maxLines wrap italic cursor borderWidth borderColor placeholderColor shadow bgGradient borderGradient focusRing overflow noWrap alignSelf position top right bottom left zIndex`，以及交互态 `hover pressed focused focusVisible disabled checked`（只放常量样式子集）。`w/h/minW/minH/maxW/maxH`、`top/right/bottom/left` 接受长度或 `"fill" | "fit" | "auto" | "minContent" | "maxContent"`；`fontWeight` 接受数字或 `"thin" | "light" | "regular" | "medium" | "semibold" | "bold" | "black"` 等；`radius` 接受数字、`[topLeft, topRight, bottomRight, bottomLeft]` 或 `{ topLeft?, topRight?, bottomRight?, bottomLeft? }`；`shadow` 接受 `{ x?, y?, blur?, spread?, color?, inset? }` 或图层数组；`bgGradient`/`borderGradient` 接受 `{ kind: "linear" | "radial" | "conic", ... }`（`from/to/angle/stops/oklab` 或 `centerX/centerY/radius`）；`focusRing` 接受布尔或 `{ color?, offset? }`；`overflow` 取 `"visible" | "clip" | "scroll" | "scrollX" | "scrollBoth" | "clipX" | "clipY"`（`clip` 遵守 `radius` 逐角裁剪）。

颜色 Token（映射 MyGo `style.Palette`，也接受 `#rrggbb` / hex）：`bg`(`background`)、`surface`、`surfaceHover`、`surfacePressed`、`border`、`borderStrong`、`fg`(`text`)、`muted`(`textMuted`)、`accent`、`accentHover`、`accentPressed`、`accentText`、`danger`、`warning`、`success`、`selection`、`focus`、`scrollbar`、`inverse`、`inverseText`、`menuHighlight`、`menuHighlightText`。

对齐：`align` / `justify` 取 `start | center | end | stretch | spaceBetween | spaceAround | spaceEvenly | baseline`；`direction` 取 `horizontal|vertical|row|column`。

姿势与进出场：`x`、`y`、`scale`、`scaleX`、`scaleY`、`rotate`（度）、`rotateX/Y`、`blur`、`collapse: boolean`；`enter` / `exit` 接受常量样式子集（`opacity`、`x/y`、`scale`、`rotate`、`blur`、`collapse`、颜色/圆角/边框等）。

动画：`animate` 支持曲线（`duration` 毫秒 + `easing`: `linear | easeIn | easeOut | easeInOut | ease | bounce | [x1,y1,x2,y2]`）或弹簧（`spring`: `"smooth" | "snappy" | "bouncy"` 或 `{ preset?, duration?, bounce?, mass?, stiffness?, damping?, precision? }`）；可选 `delay`、`colors/opacity/radius/shadow/pose/position/size/width/height/clipInset`、`exitDuration/exitEasing/exitDelay`、`afterExits`、`fly`、`scaleContent`、`flip`、`oklab`、`nonMotion`。`duration` 与 `spring` 只能二选一；`spring` 的 `stiffness/damping` 不能与 `duration/bounce/preset` 混用。`matchId` 用字符串/数字作为共享元素身份（映射 `ui.Transition.Match`），配合 `position`/`size`/`fly` 做跨 `Show` 分支过渡。

关键帧循环：`keyframes` 走原生 `ui.Keyframes` + `LiveOpacity`/`LivePose` + 颜色/渐变绑定（无 JS 帧回调）：`{ duration: 毫秒, easing?, repeat?: 次数 | "forever", alternate?, delay?, repeatDelay?, nonMotion?, oklab?, opacity/rotate/scale/x/y?: 数值[] | { at, value, easing? }[], bg/fg/borderColor?: 颜色[] | { at, color, easing? }[], bgGradient/borderGradient?: GradientSpec[] | { at, gradient, easing? }[] }`；至少一个通道，`at` 归一化 0..1（首 0 末 1）；渐变各帧需同 kind/stop 数；`repeat: "forever"` 持续循环，卸载视图自动清理；减弱动效下数值运动通道静止，`nonMotion: true` 的透明度/颜色循环仍播放。headless 测帧用 `Tester.Advance/Now`（`Tester.Frame` 末尾推进 16ms）。

内容过渡与高亮：`contentTransition`（common prop）接受 `true` 或 `{ numeric?, morph?, animation? }`，映射 `Element.ContentTransition`，用于 Text/RichText/Icon/Image（morph 可配 `matchId`）；`highlightText` 接受 `{ terms: string[], current?, color?, currentColor? }` 映射 `Element.HighlightText`；Text `colorEffect` 接受 `{ kind?: "shimmer", active?, duration?, baseColor?, highlightColor? }`，Go 侧原生 ColorEffect shader + 动画循环驱动文字扫光（`active:false` / reduce motion 显示静态文字，原生无 JS 帧回调）。

ColorEffect 字形效果：`colorEffect`（style 键或顶层 shorthand）接受 `{ kind: "shimmer", base?, highlight?, duration?, repeat?, phase?, active?, inactiveColor?, reducedColor? }`，映射 MyGo `Element.Effect` + 内置白名单 text shimmer `ColorEffect` 着色器（无需 `TrustCustomShaders`，禁止自定义 Kage）。`kind: "shimmer"` 为唯一内置类型；`base`/`highlight` 接受主题 Token 或 hex（默认 `textMuted` / `text`，随活动主题解析）；原生相位循环为 0..1 线性、默认 `duration: 1800` 毫秒、`repeat: "forever"`（也可非负次数并在结束后静止保持），`phase` 为 0..1 相位偏移；`active: false` 移除效果并回退静态 `inactiveColor`（默认 `fg` 前景），`ReduceMotion` 时同样移除效果并回退静态 `reducedColor`（默认 `muted`）。无 JS 帧循环/定时器，卸载/关闭自动停止并清理；headless 用 `Tester.Advance/Now/Animating/SetReduceMotion` 驱动。
内容过渡与高亮：`contentTransition`（common prop）接受 `true` 或 `{ numeric?, morph?, animation?, format? }`；非文本数值场景映射 `Element.ContentTransition`，用于 Text/RichText/Icon/Image（morph 可配 `matchId`）。Text/Button/Badge 的 `numeric: true` 对可解析数值文本（如 `"$49,585"`、`"17.9 ms"`）在原生帧时钟插值并按目标文本推断或由 `format: { decimals?, prefix?, suffix?, grouping?, groupSeparator?, decimalSeparator?, locale? }` 指定的格式逐帧输出中间文本（不跑 JS 帧循环；默认 400ms smooth spring，减弱动效直接吸附，卸载清理）；`highlightText` 接受 `{ terms: string[], current?, color?, currentColor? }` 映射 `Element.HighlightText`。

原生数值信号：`animatedNumber(target, { animation?, initial? })`（`@mygo-tsx/core`，schema `bridge.json` `createAnimatedNumber/setAnimatedNumberTarget/destroyAnimatedNumber`）在 MyGo 原生帧循环上跟随 `Reactive<number>` 目标并返回 `Signal<number>`；每帧变化的当前值经回调同步更新该 signal，TSX 可在 Text、ARIA/状态名与 Draw/样式阈值中同步读取（如 `sweep.get()`），默认 400ms smooth spring（支持 `AnimationSpec` 曲线/弹簧/延迟），减弱动效直接吸附，组件/effect owner 卸载自动销毁并停帧；JS 不创建 rAF/timer/帧循环。

平台辅助 API（`@mygo-tsx/core`）：`measureText(text, { style?, maxWidth? })` 同步原生测量返回 `{ width, height, lineCount, truncated, lines[] }`；`NodeHandle` 增加 `getSelection()/setSelection()/setCaret()/selectAll()/replaceText()/insertText()`（Input/TextArea）；`Portal`（`open/onChange/modal/backdrop/autoFocus/dismissOnEscape/dismissOnOutside/ref`）提供窗口级 portal 与模态焦点 scope；通用 props/事件：`draggable` + `dragOffset` + `onDragging/onDragEnd/onSettle`、`onKeyUp/onPress/onPressOutside/onPressInside/onLongPress/onPinch/onWheel`、节点级 OS 拖入离开 `onFileDragOver/onDataDragOver`、`keepFocus/tabStop/busy/passThrough/ignoreInput`；风格扩展：`size`、`clipInset`、`fixedLineHeight`、`hitSlop`、`insetStart/insetEnd/marginStart/marginEnd`、`snapAlign/snapAlignX/snapAlignY` + ScrollView `scrollSnap`、`origin`、`translatePercent`、`attach`、`{ percent }` 长度；虚拟化纯函数 `buildVirtualOffsets/virtualRange/virtualGridRange/virtualScrollToIndex` 与手势数学 `projectVelocity/rubberBand/nearestPoint`（详见 `docs/notes/platform-capability-gaps.md`）。

`Canvas` 命令为紧凑数组（坐标为画布像素，颜色为 Token/hex）：`["rect"|"fill", x,y,w,h,color,radius?]`、`["line", x0,y0,x1,y1,width,color]`、`["circle", cx,cy,r,color]`、`["stroke", pathData, width, color]`、`["fillPath", pathData, color]`、`["text", text,x,y,color,fontSize?]`、`["clip", x,y,w,h,radius,commands[]]`。上限：1024 条命令、8 层 clip、路径 64 KiB、文本 4 KiB。

`ShaderBox` 安全 Uniforms 白名单：`speed`、`amplitude`、`frequency`、`blur`、`colorA`、`colorB`、`colorC`、`tint`、`highlight`（颜色为 Token/hex）。`blur` 预设的 `blur` 为背景模糊半径（0..64）；CPU/无头渲染时回退为 `tint` 填充。

### 主题与外观

核心 `ThemeProvider`（props 见上表）映射 `ui.Themed`/`ui.NewThemeKey`/`ThemeKey.With` 与 `ui.Theme` 派生覆盖，`inherit` 回退外层主题。可选参考库 `mygoui-tsx` 在其上提供 `createAppearance` signals 与 `ThemeProvider`（`appearance={app}`），把完整调色板同步给原生控件；`Palette(dark, accent)`/`themedTokens(app)` 可取 hex8 Token 色值放入样式 getter；accent 取 `Neutral`/`Violet`/`Blue`/`Green`/`Amber`/`Orange`/`Coral`/`Rose`：

```tsx
import { signal, Column, Row, Text } from "@mygo-tsx/core";
import { createAppearance, ThemeProvider, UIArcButton, Badge, HeadlessCheckbox } from "mygoui-tsx";

export default function App() {
  const app = createAppearance({ dark: false, accent: "Violet" });
  const checked = signal(false);
  return (
    <ThemeProvider appearance={app}>
      <Column style={{ p: 20, gap: 12, bg: "background", h: "fill" }}>
        <Row style={{ gap: 8, align: "center" }}>
          <UIArcButton variant="primary" onClick={() => app.dark.set(!app.dark.get())}>Toggle theme</UIArcButton>
          <Badge tone="success" dot>Ready</Badge>
        </Row>
        <HeadlessCheckbox
          label="Pin note"
          checked={checked}
          onChange={(v) => checked.set(v)}
          style={{ p: 8, radius: 8, bg: "surface", borderWidth: 1, borderColor: "border",
            hover: { bg: "surfaceHover" }, checked: { bg: "accent", fg: "accentText" } }}
        />
        <Text style={{ fg: "muted" }}>{() => (checked.get() ? "pinned" : "unpinned")}</Text>
      </Column>
    </ThemeProvider>
  );
}
```

`app` 的 signal：`dark`、`accent`、`reduceMotion`、`spacing`；`ThemeProvider` 挂载/渲染时激活 Appearance 并映射 palette/spacing 到原生 `ui.Theme`。不用参考库时可仅用核心 `ThemeProvider`。`Headless*` 只保留行为/无障碍语义，外观交给 `style` 或 `UIArc*`；`mygoui-tsx` 是随仓库 CLI 打包的可选参考库（独立版本），不是 Runtime Core 依赖。

## 4. 扩展：自定义控件、宿主模块与数据面

- **自定义控件**：Go 侧 `engine.RegisterWidget("StreamProbe", factory)`；TSX 侧 `const StreamProbe = widget("StreamProbe");` 后作为标签使用。`WidgetContext` 提供 `Prop`/`PropSignal`/`OnProp`（响应式属性，只走 `setProp` 更新）、`Emit(event, payload)`（触发 JS `on<Event>`）、`OnDispose`（清理）、`Stream(id)`/`SubscribeStream(id, fn)`（Go 直推 UI 线程）。控件 props（含 `label`）是控件自有数据，适配器不用 `label` 覆盖渲染元素无障碍名；需显式名时在返回的 `ui.Element` 上调用 `.Label(...)`。
- **`For` key**：JSX `<For each={...} key={(item) => item.key}>...</For>` 与 `For({ each, key, children })` 等价；`For` 按 key 复用行，item 引用变化时仍重建该行。
- **数据面直通**：Go `stream := engine.NewStream()`；`MountOptions.Props: map[string]any{"streamId": float64(stream.ID())}`；TSX 把整数 handle 传给自定义控件（`streamId`/`sourceId` 等）；`stream.Push([]byte)`/`PushString` 到达 `SubscribeStream`，**不经过 moejs**，高频路径不要写 JS 回调。流属于单个 Engine。
- **宿主模块**：`engine.RegisterModule("host:add", func(sess HostSession) (map[string]HostFunc, error) { ... })`；工厂按 Session 调用，`sess.OnCleanup` 注册清理；TSX `import { add } from "host:add"`（CLI/compiler 留裸说明符给运行时解析），可写 ambient `declare module "host:add" { ... }`。参数/返回值只用 JSON 兼容值；线程安全与权限校验由宿主函数负责；禁止在 JS 回调中调用 `Close()`。运行时仅为链接图**实际 import** 的宿主/bridge 模块安装随机全局能力，虚拟源码在顶层捕获并删除该全局（模块依赖先于入口执行）；同一 Engine 已注册 specifier 链接期仍可见，最终权限以 `HostFunc` 自身校验为准。
- **Typed Go service**：`engine.RegisterService("host:calc", func(sess HostSession) any { return &Calc{} })` 反射绑定同包 struct 的导出方法（方法名原样；未导出方法/字段忽略）；类型限 JSON 形状（基础类型/`[]T`/`map[string]T`/同包 json-tag struct/单层指针/`time.Time` + 末尾 `error`），**首参 `context.Context` 的方法自动异步返回 Promise**（独立 goroutine 运行、结果回 Session JS goroutine settle、Close/Reload 取消 ctx、TS 签名省略 ctx），其余同步；`Close`/`Dispose` 生命周期钩子不导出；每 Session 一次 factory，同 specifier 与 Module/Service 冲突报错，不支持类型/签名在 Load/Reload 明确报错，事件订阅不支持。TS 声明用 `go run ./cmd/mygotsx-bindings --pkg <pkg> --out <file.d.ts>`（`// mygotsx:service host:<name>` 或 `--bind`，`--check` 门禁）；完整规则见 [typed-bindings.md](./typed-bindings.md)。
- **运行时编译**：宿主用 `compiler.TransformTSX`/`TransformTSXContext`/`LoadTSX` 编译 TSX 字符串；编译器**不读本地文件系统**，相对/绝对路径与 `file:`/URL scheme 导入返回 `*protocol.CompileError`，仅 `@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime` 为内置虚拟模块，裸说明符（如 `host:add`）留给运行时解析；源码上限 2 MiB 并支持 `ctx` 取消。编译失败返回 `[]Diagnostic`（文件/行/列/消息）可回传模型修复。核心 runtime/reconciler/adapter 不依赖 esbuild。
- **热重载**：v0.4 默认 `Instance.Reload` 为整 Session 重建（失败回滚、JS 状态重置、旧 Handle 失效、旧 UI 清理后挂载新视图）；`go run ./cmd/mygotsx dev` 写 schema v1 manifest（`{schema:1, generation, ok, outfile, ...}`）并经 `--on-build`/`--on-reload` 与 `mygotsx/devbridge`（`Event`/`Bus`/`FileWatcher`/`Host.Apply`）通知宿主。Phase 5 M1–M4 提供 opt-in 同 Session HMR（`--hmr`、`dev --hmr`、`DevBridge` 优先 `HotUpdate`/回退 `Reload`）：未变模块/state cell/组件树保持、`hot.accept`/`dispose`/`data`、静态样式快刷、DevMode source map 与 opt-in DevTools 快照；默认/`--release` 产物不携带 HMR/map。完整契约见 [`hot-reload.md`](./hot-reload.md)。
- **签名归档包**：`.mygopkg` 通过 `ModuleSource.Archive` + `TrustedKeys` 或 `mygotsx.FromPackageFile(path, pub...)` 加载；`archive` 包提供 `Create`/`Sign`/`Bytes`/`Verify`/`Open`，`mygopkg` CLI 提供 `pack`/`verify`/`keygen`。归档必须带有效 Ed25519 签名且公钥在宿主信任集合中；篡改、缺签名、不受信任公钥在 JS 执行前被拒绝（错误码 `archive`）。私钥不入包，信任策略由宿主提供。

## 5. 禁止事项

1. **禁止** HTML/DOM/CSS 标签或 React API（`div`、`span`、`className`、`class` 属性、`style="..."`、`useState`、`useEffect`；`key` 仅用于列表 key，不作为业务属性）。
2. **禁止**未注册的自定义标签；自定义控件必须 Go `RegisterWidget` 且 TSX 用 `widget("Name")`（大小写敏感）。
3. **禁止**外部 npm 包 import、Node 内置模块、文件系统/网络访问；没有 `fetch`/`fs`，需要能力就由宿主 `RegisterModule` 提供。`@mygo-tsx/core`（及其 `jsx-runtime`/`hmr` 子路径）与 `mygoui-tsx` 是编译器/tsconfig 提供的虚拟模块说明符（不是 npm 包）。
4. **禁止** `className`、CSS class/选择器、CSS 字符串样式（如 `"color: red"`、`"12px"`）或任何工具类/原子类写法；只允许 §3 的语义 props 与 Token（逻辑像素数字 + 颜色 Token/hex；Grid tracks 字符串除外）。
5. **禁止**把函数/闭包/Go 对象作为普通属性值传给原生（会被 JSON 序列化丢弃）；事件只用 `on*` 属性，数据只用 JSON 可序列化值。数据面高频更新只传整数 `streamId`/`sourceId`。
6. **禁止**在 JS 回调中调用宿主 `Close()`（`Instance.Reload` 由宿主调度）；不要写 `requestAnimationFrame`、定时器逐帧驱动或自定义帧循环。动画只用声明式 `enter`/`exit`/`animate`/`matchId`，高频绘制用 `Canvas` 命令数组或受控 `ShaderBox` 预设，由原生层插值与重绘。
7. **图形安全边界**：`Canvas` 命令/尺寸/路径/文本有上限，超限或非法命令在 DevMode 返回 `RenderError`；`ShaderBox` 只接受白名单预设与安全 Uniforms（`fps` 最高 60），**不要**假设自定义 Kage `shader` 可用（宿主未开启 `TrustCustomShaders` 时拒绝）；不要用图形组件做无界逐帧循环或大画布分配。
8. **禁止**把 `Shortcut` 按键名写在 JSX `key` 属性（用 `keyName`/`hotkey`）；不要把 `children` 传给 leaf 组件期望 props（`Text`/`Badge` 支持 children 文本）；`Svg`/`Canvas`/`ShaderBox` 是叶子组件，children 不作为画布内容。
9. **禁止**多个实例共享 Session 状态假设；每个 `Instance` 独立，错误隔离，其他实例不受影响。
10. **禁止**无界循环/大内存分配；执行受 `ExecTimeout` 与 `MemoryLimit` 约束，超限实例进入错误态并显示原生错误卡片。

## 6. 错误与修复循环

结构化错误统一实现 `protocol.StructuredError`：`CompileError`（`compiler`/语法）、`ProtocolError`（元信息/版本）、`RuntimeError`、`TimeoutError`、`MemoryLimitError`、`BridgeError`、`RenderError`、`ArchiveError`（`archive` 包，`CodeOf` 返回 `archive`）。`RenderError` 含 `NodeType`/`NodeID`/`Prop`/`Path`（如 `Column > Button`）与消息；DevMode 严格校验未知组件、未知/非法属性、非法 Token、非法动画/图形配置；Release 未知组件显示占位卡片、非法属性/Token/图形配置忽略并尽量降级。原生错误叠层保留标题/消息/“重新加载”，并显示错误类型、节点/组件路径/属性、编译位置、超时/内存摘要与截断 JS 调用栈；宿主可用 `Instance.Err()` 取原始结构化错误、`Instance.Diagnostics()` 取状态/错误码/统计快照。AI 宿主可将 `CompileError`/`RenderError` 原样回传模型重试。
