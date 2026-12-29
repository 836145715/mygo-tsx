# MyGo API 核对记录（P0-2）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 核对版本 | `github.com/egoist/mygo v1.0.0-beta.17` |
| 源码位置 | `$GOMODCACHE/github.com/egoist/mygo@v1.0.0-beta.17/` |
| 日期 | 2026-12-28 |
| 结论 | 大部分渲染/样式/测试/动画能力存在，但多处真实名称与 `docs/02-architecture.md` 初稿不一致；必须按本文修正架构后再进入 Phase 1。 |

> 说明：下文路径均相对 MyGo 模块根目录（`$GOMODCACHE/github.com/egoist/mygo@v1.0.0-beta.17/`）。行号来自本版本；升级时以源码为准。

## 1. 如何在 MyGo 窗口 / 容器中嵌入自定义视图

### 1.1 真实 API

- 窗口级内容：`ui.View(view func()) *ui.Content`（`ui/window.go:32`），返回的 `*ui.Content` 用于 `mygo.WindowOptions.Content`（`window.go:291`，字段类型是 `mygo.Content` 接口，定义于 `content.go:21`）。`*ui.Content` 实现了 `AttachContent(conn *surface.Conn)`。
- `mygo.Content` 接口只有 MyGo 自己的包能实现：`AttachContent` 的参数 `*surface.Conn` 来自 `github.com/egoist/mygo/internal/surface`（`content.go:21-25` 注释明确写 “only MyGo's own packages implement it”）。外部适配层不能直接让 `Instance` 实现 `mygo.Content`，必须返回 `ui.View(func(){ ins.Render() })`。
- 容器级嵌入：MyGo 没有 `ui.View` 接口，也没有可挂到任意容器的 `View` 对象。视图是一个在**当前父元素上下文**中执行一次的 `func()` / 组件函数，元素构造器（`ui.Text`、`ui.Box` 等）把元素加入当前父元素：
  - `func View(view func()) *Content` 仅用于窗口内容；
  - 容器用 `ui.Column().Children(func(){ ... })`（`ui/engine.go:1762`）、`ui.Show` / `ui.For` / `ui.Dynamic`（`ui/flow.go:74/607/161`）或自定义组件函数；
  - 自定义控件的标准形态是普通 Go 函数，在当前 view 构建时执行并返回 `ui.Element`（见 `docs/ui/custom-widgets.md` 与 `plugins/terminal/view.go:48` 的 `terminal.View(t *Terminal) ui.Element`）。
- 在 view 外构造元素会 panic：测试中得到 `ui.Text made outside a view: make elements in a view, Show, For or Dynamic`（`ui/engine.go:2340` 附近 `madeOutside`）。
- 因此对外部嵌入者的真实契约是：
  - 整窗嵌入：`host: mygo.WindowOptions{Title: "...", Content: ui.View(func(){ ins.Render() })}`；
  - 容器嵌入：在宿主 view 内调用 `ui.Column().Children(func(){ ins.Render() })`，或让 `ins.Render() ui.Element` 在被调用的当前上下文中创建元素，宿主可继续 `.Style(...)` / `.Focus()`。
  - 外部组件可在被调用时捕获 `ui.Current()`（`ui/engine.go:1516`），保存为窗口 `Context`。

### 1.2 UI 线程 / 调度入口

MyGo 的线程规则（`mygo.go:72-75`、`ui/doc.go:33-34`、`ui/engine.go:1516-1615`）：

- 包初始化时 `runtime.LockOSThread()` 把主 goroutine 锁在 OS 主线程；`mygo.App.Run()` 必须从主 goroutine 调用（`app.go` 的 `Run` 文档与检查）。
- 所有 `ui` 包操作必须发生在主线程；`ui.Current() *Context` 只在窗口 view 构建、事件处理器、binding、memo、effect、timer、posted 函数或帧运行期间有效，其他时候 panic。
- 从其他 goroutine 回主线程的两个公开入口：
  - `(*ui.Context).Post(fn func())`（`ui/engine.go:1614`）：注释明确 “safe from any goroutine”，在窗口的 `Context` 当前状态下执行 `fn`，并批处理信号写入；它只做异步投递（真实窗口走 main loop，Tester 走 `testHost.post` 队列）。
  - `(*mygo.Window).Update(fn func())`（`content.go:192`）：同样投递到主线程，在窗口 Context 当前状态下执行，批处理信号写入并唤醒下一帧；返回前不等待 `fn` 执行。
- 不存在公开的 `CallSync` 或通用主线程调度 API；`Context.Post` 是异步的。测试中 `testHost.post` 用互斥锁把回调放入 `posted` 队列（`ui/tester.go:119-130`），由 `Tester.Frame()` / `frameAt` 在测试 goroutine 上 drain（`ui/tester.go:426-436`）。这正好是 Phase 0 无头线程模型的接入点。
- 推荐适配器：抽象 `UIDispatcher { Post(func()) }`，真实窗口用捕获的 `ui.Context.Post` 实现；测试用 `NewTester` 捕获的 Context，由 `tt.Frame()` 驱动。不要假设 `Post` 同步执行，也不要在主线程回调里等待 `Post` 回调完成（会死锁）。
- 在 Tester 中 `Context.Post` 仍然只入队，`tt.Frame()` 才执行；`tt.Advance(d)` 只推进虚拟时钟和帧，不推进墙钟。`Context.After` 定时器同样由 `tt.Advance` 驱动。

## 2. `ui.Signal`（`ui/reactive.go`）

- 真实形态是**别名**：`type Signal[T any] = reactive.Signal[T]`（`ui/reactive.go:22`）。具体方法定义在内部 `internal/reactive`，`ui/reactive.go:14-21` 文档列出：
  - `Get() T`（读取并订阅）
  - `Peek() T`（读取不订阅）
  - `Set(v T)`（比较后唤醒）
  - `Update(fn func(T) T)`
  - `Notify()`（原地修改后通知）
  - `Any() any`
  - `Format(f, verb)`
  - `OwnedWrite() *Signal[T]`（供组件 body / memo / effect 写入受控信号）
- 构造：
  - `func NewSignal[T comparable](v T) *Signal[T]`（`ui/reactive.go:114`）——要求 `comparable`，相等则 `Set` 不唤醒。
  - `func NewSignalFunc[T any](v T, equal func(a, b T) bool) *Signal[T]`（`:119`）——切片/结构含切片等不可用 `==` 比较的类型用这个；`equal == nil` 表示每次 `Set` 都唤醒。
- 相关响应式原语也存在：`NewMemo` / `NewMemoFunc`、`Memo`、`Reader`、`Selector`、`Store`、`Watch` / `WatchFunc`、`Effect`、`Untrack`、`OnCleanup`；`ui.Theme` 也通过 `Signal`/`Reader` 暴露部分属性。

### 能否用于节点属性 / 文本细粒度更新？

可以，但**不是给任意节点任意 `setProp`**，而是在构造元素/样式时把 `Signal`（或 `func() T` / `Memo`）绑定到受支持的属性：

- 文本：`ui.Text[V StringValue](v V) Element`、`ui.Textf(format, args...)` 接受 `string | func() string | *Signal[string] | *Memo[string] | *Async[string]`（`ui/reactive.go:255-257`，`ui/text.go:14/48`）。`Signal.Set` 后只更新该文本节点，重排/重绘由 MyGo 决定。
- 布尔属性：`ui.Element.Disabled(v)`、`Hidden(v)`、`Checked(v)`、`Selected(v)`、`Toggle/Switch/Checkbox` 等的 `BoolValue` 同样接受 `bool | func() bool | *Signal[bool] | *Memo[bool] | *Async[bool]`。
- 数值/长度/颜色/对齐样式：`style.Width/Height/Background/Padding/Radius/Gap/...` 的泛型参数（如 `LengthValue`、`NumberValue`、`ColorValue`）接受值、函数、`*Signal`、`*Memo`（`style/attrs_gen.go`）。整组样式切换用 `style.Dynamic(func() style.Attr {...})` 或 `style.When(cond, attrs...)`（`style/attr.go:265/331`）。
- 控件值：`ui.TextInput(value *Signal[string]) *TextInputElement`、`ui.TextArea`、`Switch(on *Signal[bool], ...)`、`Toggle`、`Checkbox`、`List/Table/Tree` 的条目参数（`ui/textinput.go:120`、`ui/widgets.go:178`、`ui/toggle.go:62` 等）。
- 元素方法：`Element.Label[V StringValue]`、`Placeholder`、`Value`、`Disabled`、`Hidden`、`Checked`、`Selected`（`ui/engine.go`、`ui/access_props.go` 等）也支持绑定值。

限制与注意：

1. 写入 `Signal` 必须在 UI 主线程；其他 goroutine 要经 `Context.Post` / `Window.Update`。在测试中由 `tt.Frame()` 应用。
2. 没有通用反射式属性写入器或 `Element.SetProp(key,value)`；`adapter/mygo` 必须按节点类型在构造期把 MyGo `Signal` 绑定到该控件支持的属性上，节点包装器持有这些信号，批次只负责 `Signal.Set` / `Update`。不能对任意 `Element` 事后改任意属性（可通过 `Style` 加动态 attr、`Disabled`/`Hidden`/`Label` 等已有方法补充）。
   - **补充（架构修订）**：上述结论仅说明 MyGo 没有反射式 `Element.SetProp(key, value)`，**不**意味着 adapter 只能为每个控件手写一套响应式绑定管道。MyGo 1.0 是 retained + signals 架构：属性与样式属性接受值 / `*Signal` / `*Memo` / `func() T` 绑定，每个绑定只跟随它读到的 Signal；`s.Dynamic(func() s.Attr)` / `s.When` 支持动态样式；`ui.Show`、`ui.For`（按 key 复用行）、`ui.DynamicOn`、`ui.Dynamic` 支持结构变化；`ui.OnCleanup` 负责销毁清理；`ReparentTo` / `ReparentBefore` 可移动元素不重建。因此 adapter 可采用通用的 **NodeRecord 描述符渲染器**：Go 侧为每个节点保存属性 Signal、子节点列表 Signal（如 `Signal[[]NodeID]` 或等价结构）与事件表，每控件只保留一张小映射表（builder + prop/event 映射），递归 `buildNode` 在 view / `ui.For` 上下文中渲染；`setProp`/`insertChild`/`removeChild` 只写对应 Signal。详见 `docs/02-architecture.md` §6.4 与 D9；递归 builder、`ui.For` 复用/移动/清理行为与 `s.Dynamic` 配合需在 Phase 1 用 `ui.NewTester` spike 实测。
3. `NewSignal` 要求 `comparable`；列表/对象状态用 `NewSignalFunc` 或 `Store`。
4. 组件 body 内读取信号只订阅一次/或被报告为 untracked；`OwnedWrite` 与开发期诊断在 Tester 中可被 `tt.Untracked()`、`OwnedWrites()` 检查。

## 3. 样式 API（`style` 包）

真实包路径是 `github.com/egoist/mygo/style`，惯例导入为 `s`（`style/style.go` 顶部注释）。它不是 `ui` 包的一部分。

- `type Attr = sa.Attr`（`style/attr.go:23`）。
- `func Of(attrs ...Attr) Attr`（`style/attr.go:38`）：把属性合成一个 bundle，**常量部分在 `Of` 时一次性解码**，文档建议作为包级变量共享；bundle 中带动态属性（函数/信号/memo、`When`、`Dynamic`）时保持顺序，每个使用它的元素各自绑定。Phase 0 的 `TestStyleAPIAndDynamicWidth` 验证了共享 `card := s.Of(...)` 同时包含静态属性、`s.Palette`、状态样式与动态 `s.Width(widthSignal)`。
- 交互态函数（都在 `style/attr.go:199-252`，签名均为 `func ...(attrs ...Attr) Attr`）：
  - `Hover`、`Pressed`、`Focused`、`FocusVisible`、`Disabled`、`Checked`、`Invalid`、`FocusWithin`、`GroupHover`、`GroupPressed`、`GroupFocusWithin`、`Enter`、`Exit`。
  - 状态属性必须是**常量**：属性内再放状态、`When`、动态值会 panic（`style/attr.go:171-197` 注释）。合并顺序为 `GroupFocusWithin < GroupHover < GroupPressed < FocusWithin < Hover < Pressed < Focused < FocusVisible < Disabled < Checked < Invalid`，元素自身状态覆盖 group 状态；后给的覆盖先给的。
  - 这些状态由引擎在绘制/布局时解析，切换 hover/pressed 不触发 Go 回调，也不需要 JS 绑定。
- `When` / `Dynamic`：
  - `func When[C BoolValue](cond C, attrs ...Attr) Attr`（`style/attr.go:265`）：条件切换常量属性层。
  - `type AttrValue interface { Attr | func() Attr | *Signal[Attr] | *Memo[Attr] }`（`:311`）
  - `func Dynamic[V AttrValue](v V) Attr`（`:331`）：动态整组属性；回调内可用 `s.Of(...)` 但会每次分配，建议在函数中返回共享 bundle 或单个属性函数。
- `s.Palette`：真实定义是 `var Palette = Colors{...}`（`style/color.go:250`），`Colors` 字段（`:204-246`）为：
  `Background, Surface, SurfaceHover, SurfacePressed, Border, Text, TextMuted, Accent, AccentHover, AccentPressed, AccentText, Danger, Warning, Success, Selection, Focus, Scrollbar, BorderStrong, Inverse, InverseText, MenuHighlight, MenuHighlightText`。
  **没有** `bg`、`fg`、`muted`、`surfaceHover`（小写）这类字段；对应关系见第 6 节。Palette 值是跟随窗口主题的 token，由 `ui.Theme`（`ui/theme.go:14`）解析；`Context.Theme()` / `SetTheme` / `SetThemes` 可改窗口主题，局部主题可用 `ui.Themed[V ThemeValue](t V) Element`（`ui/themed.go:38`）或 `ui.NewThemeKey[T]()`（`ui/theme_key.go:21`）。

## 4. `ui.NewTester`

### 真实签名与驱动方式

- `func NewTester(view func(), width, height float32) *Tester`（`ui/tester.go:231`）。
- `func NewTesterWith(view func(), width, height float32, o TesterOptions) *Tester`（`ui/tester_more.go:63`）；`TesterOptions` 支持 `Preferences`、`Dark`、`ReduceMotion`、`Now`、`FontRendering`。
- `Tester` 是无头测试窗口：在内存中布局/绘制（CPU），使用虚拟时钟（从 `time.Unix(1_000_000,0)` 开始，`Frame()` 推进 16ms，`Advance(d)` 推进指定时长），“主线程”就是运行 Tester 的 goroutine；`testHost.post` 入队、`Frame` drain。
- 主要能力（均在本版本 `ui/tester*.go` 中确认）：
  - 查找/断言：`Find(labelOrText) (Rect, bool)`、`Texts()`、`HasText(s)`、`HasExactText(s)`、`Checked(s)`、`Focused(s)`、`Image()`（CPU RGBA 图像）、`AccessAll()`、`Stats()`。
  - 输入：`Click(labelOrText)`、`ClickAt(Point)`、`RightClick`、`Hover`、`MoveTo`、`Press/Release`、`Drag`、`Scroll`/`Wheel`、`Key(mods,key)`、`Type(s)`、`Compose(s, caret)`（IME preedit）、`Focus(s)`、`SetClipboard` 等。
  - 时间/帧：`Frame()`、`Advance(d)`、`Now()`、`Animating()`、`FrameRequested()`、`Resize(w,h)`、`SetDark`、`SetLocale`、`SetFocused` 等。
  - 生命周期：`Close()` 释放 Tester。
- 元素通过 `Label` 或可见文本定位；重复文本时 Click 会按“可点击且未被遮挡”的规则选一个，但建议给适配器测试节点设置唯一 `Label`。
- 可以测试嵌入组件：Tester 接受一个 `view func()`，在该函数内调用 `ins.Render()` 即可，等价于真实窗口的嵌入路径（见 `experiments/phase0/mygo/view_test.go`）。
- 已实测覆盖：文本 Signal 更新、`Button.OnClick`、`TextInput.Focus/Type`、`Show` 分支切换、`For` 列表增删与 `OnCleanup`、悬停/点击样式元素、`Canvas` 绘制、`Spring`/`AnimateTo`/`Transition`、`Context.Post` 跨 goroutine 队列（`tt.Frame` 应用）。

### 能力边界 / 不足

- 无头，不验证真实 OS 窗口创建、GPU 渲染、真实 DPI/窗口管理、系统级输入法、系统菜单/托盘/多窗口/Launcher panel 等；Final CI 仍需保留真实窗口冒烟（人工或平台 CI）。
- 没有按 Handle 或任意节点属性查询的接口；只能按 `Label`/文本/坐标和图像断言。`Tester` 没有 `TextInput.Peek` 之外的直接样式查询；需要验证节点属性时，用唯一 Label + 文本/Find 尺寸/Image 像素或 Go 侧信号 `Peek()` 断言。
- `Tester` 不模拟线程：`Context.Post` 只是队列，由 `Frame` 在调用者 goroutine 执行；所以它能验证“JS goroutine 入队 → UI 帧应用”的协议时序，但不能替代真实窗口主循环的线程调度测试。
- `Tester` 的 `Find`/`Click` 基于 `Label`/显示文本，不提供直接任意 `Element` 句柄查找；适配器需要稳定的调试 Label 约定（或测试时额外 Label）。

## 5. 动画、Canvas、Terminal、Launcher 等能力

| 能力 | 是否存在 | 真实名称 / 签名 / 位置 | 备注 |
| --- | --- | --- | --- |
| 离屏画布 | 存在 | `ui.NewCanvas(w, h int) *Canvas`（`ui/canvas.go:29`）；`(*Canvas).Bitmap() *Bitmap`、`Size() (w,h int)`、`Draw(p *Painter, fn func(cp *Painter))`（`:36-48`） | `Canvas` 不是控件；在 `Element.Draw(func(p *Painter, r Rect))` 中调用 `cv.Draw(...)`，再用 `p.Image(cv.Bitmap(), r, ui.FillBox)` 显示。已实测无头绘制像素。 |
| 路径 | 存在 | `type Path struct`（`ui/path.go:19`）；`ui.ParsePath(d string) (*Path,error)`、`ui.MustParsePath(d string) *Path`（`ui/drawhelpers.go:65/93`） | 用于 `Painter` 绘制；文档中的 `ui.Path` 名称正确。 |
| 弹簧 / 补间 | 存在 | `ui.Spring(target func() float32, options ...SpringOptions) *Animated`（`ui/animated.go:100`）；`ui.AnimateTo(target func() float32, a Animation) *Animated`（`:92`）；`ui.NewAnimated(v float32, a Animation) *Animated`（`:66`）；`ui.Keyframes`、`ui.Loop`；`ui.Animated` 方法 `Get/Peek/Set/Animate/Jump/Stop/Play/Settled/Target/Velocity` | `SpringOptions{Duration, Bounce, Mass, Stiffness, Damping, Precision, Velocity}`（`ui/motion.go:72`）；`Animation{Duration, Ease, Spring, Delay, NonMotion, Oklab}`（`:15`），预设 `ui.Smooth/Snappy/Bouncy`。`Spring`/`AnimateTo` 必须在窗口 Context 内创建；不能在 JS 逐帧调用。 |
| 过渡 | 存在 | `type Transition struct { Animation; Colors, Opacity, Radius, Shadow, Pose, Position, Size, Width, Height, ClipInset bool; ExitDuration, ExitEase, ExitDelay, AfterExits, Flip; Match any; Fly, ScaleContent bool }`（`ui/transition.go:46`）；`ui.Animate(t *Transition) style.Attr`（`ui/styleattrs.go:654`） | `Match` 是**字段**（类型 `any`，共享元素身份），不是函数/方法；`s.Enter` / `s.Exit` 是 `style` 的建筑属性；`ui.Animate` 属于 `ui` 包不是 `style`。 |
| 图形 / Kage Shader | 存在 | `github.com/egoist/mygo/ui/shader`：`shader.Compile(src string) (*Shader,error)`、`shader.MustCompile(src string) *Shader`、`(*Shader).Draw(p *ui.Painter, r ui.Rect, o shader.Options)`（`ui/shader/shader.go:169/225/266`）；`Options{Uniforms, Values, Images [4]*Bitmap, Radius, MaxSampleOffset, BackdropBlur}` | 语言是 Ebitengine Kage 风格 Go 语法；**没有**名为 `ui.ShaderBox` 的控件；`ShaderBox` 只是产品概念包装，实现时用 `Element.Draw` + `shader.Draw`。 |
| SVG | 存在 | `type SVG struct`（`ui/image.go:96`）；`ui.ParseSVG(data []byte) (*SVG,error)`（`:143`）；`ui.Image[*SVG]` / `ui.Icon[SVGValue]`（`:347/575`） | 没有 `ui.Svg` 控件；SVG 可转位图/直接作为 Image 源。 |
| 文本输入 | 存在 | `ui.TextInput(value *Signal[string]) *TextInputElement`（`ui/textinput.go:120`）、`ui.TextArea(value *Signal[string]) *TextAreaElement`（`ui/textarea.go:31`）、`ui.TextInputBase`/`TextAreaBase` | 值由原生控件托管；`OnChange(fn func())` 仅在用户修改时触发（`ui/onchange.go:16`）；输入法组合可通过 `Tester.Compose` 测试。 |
| Terminal 插件 | 存在（独立包） | `github.com/egoist/mygo/plugins/terminal`：`terminal.New(opts Options) (*Terminal,error)`（`plugins/terminal/terminal.go:731`）；`(*Terminal).Close() error`（`:1474`）；`terminal.View(t *Terminal) ui.Element`（`plugins/terminal/view.go:48`） | 用法是 `terminal.View(term).Style(...).Focus()`；**不是** `term.View` 字段；`View` 必须在当前 UI view 构建上下文调用。运行期加载 Ghostty `libghostty-vt`，无 CGO；本次 `CGO_ENABLED=0 go build github.com/egoist/mygo/plugins/terminal` 通过。 |
| Launcher | 仅文档/示例能力 | `docs/launchers.md` 与 `examples/launcher`（模块外/示例）；底层有 `mygo.WindowOptions.Panel bool`（`window.go:257`）、全局快捷键、已安装应用和图标、托盘等 API | MyGo **没有**名为 `Launcher` 的类型或包；`Launcher 能力` 是组合模式/示例，不应写成 MyGo 内置 API。 |
| 错误边界 | 存在类似原语 | `ui.Errored(fallback func(err error, reset func()), content func())`（`ui/boundary.go:242`） | 文档称 `ErrorBoundary` 卡片；MyGo 没有叫 `ErrorBoundary` 的类型，但可用 `ui.Errored` 或自定义 view builder 实现原生降级卡片。 |
| 主题 | 存在 | `ui.Theme`（`ui/theme.go:14`）、`ui.Themed[V ThemeValue](t V) Element`（`ui/themed.go:38`）、`ui.NewThemeKey[T any]() *ThemeKey[T]` | 第二阶段 `ThemeProvider` 可映射为 `ui.Themed`/`ThemeKey`；注意 `Theme.Palette` 是 `style.Palette` token 解析到当前 `ui.Theme`。 |

## 6. 与 `docs/02-architecture.md` 不一致 / 需要改写的具体条目

| # | 架构文档原文位置 / 说法 | 实际核对结果 | 修正建议 |
| --- | --- | --- | --- |
| 1 | §2.2 / §3 / §13.1：`Instance.View() ui.View`，可嵌入 `Window` 或任意容器 | `ui.View` 是函数 `func View(func()) *ui.Content`（`ui/window.go:32`），不是接口/类型；`mygo.Content` 只允许 MyGo 内部包实现；容器嵌入是 builder `func()`/`ui.Element` 不是 `View` 对象 | 公开 API 改为 `Instance.Content() *ui.Content`（整窗）+ `Instance.Render() ui.Element`（容器内构建，须在 MyGo view 上下文调用）；文档说明两种嵌入路径与 `ui.Current()` 约束 |
| 2 | §6.5 / §13.3：`RegisterWidget(name, factory)` 返回 `ui.View`，示例 `term := terminal.New(...); return term.View, nil` | MyGo 自定义控件是普通函数，在当前 view 上下文创建/返回 `ui.Element`，没有 `ui.View` 返回类型；terminal 暴露 `terminal.View(term) ui.Element`，无 `term.View`；清理用 `ui.OnCleanup` | `WidgetFactory` 产出 builder `func() ui.Element`（或 `func()`）；terminal 示例改为 `terminal.View(term)` + `ui.OnCleanup(term.Close)`；说明必须在 view 构建期调用 |
| 3 | §6.4 / §10.1 / §17.2：`s.Of` 结果、`s.Palette` token 名 `bg`/`surface`/`fg`/`muted`/`border`/`accent`/`danger`/`success` 等 | `s.Of` 返回 `style.Attr`；`s.Palette` 是 `var Palette Colors`，字段为 `Background, Surface, SurfaceHover, SurfacePressed, Border, Text, TextMuted, Accent, AccentHover, AccentPressed, AccentText, Danger, Warning, Success, Selection, Focus, Scrollbar, BorderStrong, Inverse, InverseText, MenuHighlight, MenuHighlightText`；状态函数签名 `func Hover(...Attr) Attr` 等且属性必须为常量 | 更新为真实字段表与 JS Token → `style.Palette` 映射；明确状态只接受常量；用 `s.Dynamic`/`s.When` 做动态样式；`s.Of` 常量 bundle 可复用，动态部分逐元素绑定 |
| 4 | §6.4：`ErrorBoundary` 原生卡片（暗示 MyGo 组件） | 没有 `ErrorBoundary` 类型；有 `ui.Errored(fallback func(err error, reset func()), content func())` | 标注由 adapter 在 `ui.Errored` 或自定义 builder 中实现原生降级卡片（错误摘要 + 重试/重载） |
| 5 | §5 D1 / §12 表头：MyGo “自带 GPU 自绘与 Launcher 能力” | MyGo 有原生 UI + GPU 渲染器；`Launcher` 不是 API，只有 `docs/launchers.md` 示例组合（`WindowOptions.Panel` + `Shortcut` + 已安装应用 + 托盘） | 改为“MyGo 提供原生 UI、窗口/面板（`WindowOptions.Panel`）与全局快捷键等基础能力；Launcher 为示例/业务流程，不是依赖 API” |
| 6 | §6.2：`moejs.Module` 通过 `Link` 的 Resolver 注入；`__mygo_bridge` / `@mygo-tsx/core` 虚拟模块 | moejs `Resolver` 签名 `func(referrer Referrer, specifier string) (*Module, error)`（`module.go:179`），只能返回 JS `*Module`；不能通过 Resolver 导出 Go 函数。Go 宿主函数要经 `Runtime.SetGlobal(name, map[string]any{"fn": moejs.NativeFunc(...)})` 注入全局对象；虚拟模块可以用 JS 包装该全局对象，例如 `globalThis.__mygo_host`。`moejs` 还有 `CompileTS`、`Importer`（动态 `import()`/`import.meta`），需要时单独配置 | §6.2/§7.2 明确“Resolver 解析 JS 模块源代码；NativeFunc 经 Runtime.SetGlobal 注入全局对象”，给出 bridge 虚拟模块包装 pattern；`RegisterModule` 描述改为“注入全局能力对象 + 虚拟模块包装”，并提醒全局可见性需要按 Session 绑定与权限隔离；Resolved 失败返回 `*moejs.ResolveError` |
| 7 | §6.2 / §9.3：事件循环 `Start / Stop / Interrupt`；超时用 `context.WithTimeout + Loop.Interrupt`（或 `RunContext`）；`MemoryLimit` | 实际：`eventloop.New(rt, Options) (*Loop,error)`；`Run(fn)`、`Start()`、`Stop()`、`StopNoWait()`、`Terminate()`、`Interrupt(v any)`、`RunOnLoop(fn func(*Runtime)) bool`、`Hold()`、`NewPromise()`；`Stop`/`Terminate` 不能在 loop 上调用；`Stop` 等待当前任务结束，`Terminate` 会中断、丢弃队列并等结束；`Interrupt` 后必须 `ClearInterrupt` 才能复用，`Run`/`Stop` 返回 `*moejs.InterruptedError`；`Runtime.RunContext(ctx, fn)` 适用于直接使用 Runtime（不唤醒空闲 loop）；运行中的 loop 用 `Loop.Interrupt`。`MemoryLimit` 是 `moejs.Options.MemoryLimit`（0 不限），`errors.Is(err, moejs.ErrMemoryLimit)`、`*moejs.MemoryLimitError` 在 `*InterruptedError.Value` 中；JS `catch` 不能吞掉；eventloop 默认在任务间 `RebaseAllocation`（预算覆盖整个 run/保留量），不是每任务重置（`ResetMemoryPerTask` 可恢复旧语义） | 用真实签名改写、补 `RunOnLoop`/`Terminate`/`ClearInterrupt`；明确超时实现路径与两种中断语义；补充内存错误类型、默认/重基语义及事后 `ClearInterrupt`/`ReleaseCallData` 或丢弃 runtime 的策略 |
| 8 | §6.2 末尾错误映射：`*SyntaxError` / `*Exception` / `*InterruptedError` / `*InternalError` | 名称存在；另有 `*moejs.ResolveError`、`*moejs.MemoryLimitError`、`moejs.ErrHookNotFound`、`ErrNotCallable`、`ErrForeign`；栈可用 `Runtime.StackTrace(exc *moejs.Exception)` | 补齐真实错误类型与来源阶段（Compile/Link/Resolve/Load/Call/Interrupt/Memory） |
| 9 | §7.1 版本校验：“不满足即返回 ProtocolError，不执行模块代码”；模块导出 `__mygo_tsx_meta__` | moejs 的 `Module.Exports()` 在 Load 前只返回导出名列表，不能读导出值；`Runtime.Load` 先执行模块顶层再能 `Export(name)` / `Call`。实测 `TestMetaNeedsEvaluation` | 在**执行前**校验需要构建产物在源码头部携带可静态扫描的元信息（如 `/* __MYGO_TSX_META__ {...} */` magic comment）或由 `ModuleSource`/CLI 附带 sidecar 元数据；导出对象可保留作运行时诊断，不能作为安全门。`minEngineVersion`/`protocolVersion` 校验必须在 `Compile/Link/Load` 前完成；需同步改 `@mygo-tsx/cli` 打包契约 |
| 10 | §6.3 / §8.2：`Close()` 的 UI 清理“若调用方就是 UI 线程则同步执行”；`batchCommit` 在 JS 微任务 flush 恰好一次 | MyGo 没有公开同步主线程调度或 `isMainThread`；`Context.Post`/`Window.Update` 都是异步投递；Tester 需 `Frame()` 才 run posted。moejs 每次同步调用/任务结束前会清空 promise jobs/microtasks，但 Go 无独立 JS 微任务钩子；可在 JS 侧调用 `batchCommit` 或 runtime 在每次 `RunOnLoop` 任务/调用末尾强制 flush | 明确 `Close()`：先在原子/互斥层立即失效 Handle 与丢弃迟到 op；终止并等待 JS loop；UI 节点/信号清理经 `Dispatcher.Post` 异步入队（不承诺同步完成；如需要可返回 `Done()`/`Wait` 或由宿主在 UI 线程下一次帧处理）；不要在 UI 线程回调里阻塞等待 `Post`。`batchCommit` 写明“JS 侧 flush 或 runtime 在任务返回时强制 flush”，去重合并可在 JS 侧完成 |
| 11 | §6.4：`属性写入映射到节点包装器持有的 ui.Signal`（暗示通用节点属性写） | `ui.Signal` 只能作为被支持属性的参数在构造时绑定；没有通用 `Element.SetProp` 反射 API。可绑定的属性种类见第 2 节；状态样式是常量 | adapter 节点包装器按控件类型创建并持有 MyGo `Signal`（文本、尺寸、可见性、disabled、value 等），批次只在 UI 主线程对信号 `Set/Update`；不能设的属性在构造时由 adapter 选用合适控件/方法，DevMode 报错或降级 |
| 12 | §6.4：`Input` 的 `onInput` 异步回调；`ui.Signal` 更新线程模型 | MyGo 是 `TextInput` / `TextArea`，不是 `Input`；`OnChange(func())` 仅用户改动时触发，值信号 `*Signal[string]`；IME 由原生 text input 托管，Tester 提供 `Compose` 模拟 | 改为 `TextInput/TextArea` + `OnChange` -> 异步事件到 JS；受控重置通过设置绑定 Signal 实现（但注意会覆盖用户输入，由 adapter 策略控制） |
| 13 | §8.1 / §8.2 线程表：MyGo UI 线程 1 个；JS goroutine 每 Instance 1 个；`Close` 可由任意非 JS goroutine 调；`eventloop.Post` | 事实基本成立但需注明：MyGo 用 `runtime.LockOSThread` 锁主 goroutine，`App.Run` 必须主 goroutine；Tester 的“UI 线程”是运行测试的 goroutine，`Frame()` drain `Context.Post`；moejs Runtime 必须同一时刻仅一个 goroutine 使用（`Start` 后只能在 `RunOnLoop` 任务里用 `rt.Call`）；`Stop/Terminate` 不能从 loop 上调用（回调里不能调 `Close`）；`eventloop.Post(l, task)` 与 `Loop.RunOnLoop` 都只用 task 队列；`Runtime.Interrupt` 在 loop 睡眠时不会唤醒 loop，必须 `Loop.Interrupt` | 按此更新线程规则表与关闭顺序；特别写明 JS 回调禁止调用 `Close`（会死锁）与 `Context.Post` 在 Tester/真实窗口都是异步的 |
| 14 | §10.2 动画：`enter`/`exit` → `s.Enter`/`s.Exit`；`animate` → `ui.Spring`/`ui.AnimateTo`；`matchId` → `Transition.Match` | 前三者存在；`Transition.Match` 是 `any` 字段；`ui.Spring`/`ui.AnimateTo` 签名如第 5 节；`ui.Animate(*Transition)` 在 `ui` 包；`s.Enter/Exit` 在 `style` 包 | 名称修正为 `ui.Animate(&ui.Transition{...})` 是 Style attr；`Transition.Match` 填任意唯一身份（建议自定义类型），配 `Fly`/`ScaleContent`；补充 `ui.Animation`/`SpringOptions` 真实字段 |
| 15 | §10.3 / §12：`ui.NewCanvas`、`ui.Path`、`Svg`、`ShaderBox`；组件表 `ui.Progress`、`ui.Input`、`Menu`/`Toast`、`TabsBase` 等 | `ui.NewCanvas`/`ui.Path`/`ParsePath`/`ui.SVG`/`ui.ParseSVG`/`ui/shader` 存在；没有 `ui.Svg`、`ui.ShaderBox`、`ui.Progress`（实际 `ui.ProgressBar[V FloatValue]`）、`ui.Input`（实际 `ui.TextInput`/`TextArea`）；`MenuButton`/`PopoverMenuButton`/`ContextMenu`、`Context.Toast`/`ToastViewport`、`ui.Shortcut`/`OnShortcut`/`OverlayShortcut` 是 API；`Grid` 是用 style grid 属性的 Box（另有 `ui.GridView`），不是 `ui.Grid` 构造函数；Image 实际接收 `ImageSource`（`*Bitmap`/`*SVG`/`*native.Texture`），不是文件路径字符串，file-path/base64 限制需 adapter 策略实现 | 按第 5 节 + §12 对照表重写组件映射；保留产品侧组件名（`Progress`、`Svg` 等）到真实原语的映射列；`Table/Tree/List/Tabs/Sidebar/Split/Select/Toggle/Switch/Icon/Image/Badge/Divider/ProgressBar/...` 给出真实签名/来源 |
| 16 | §17.1 参考 & §17.2 假设 | MyGo = `github.com/egoist/mygo v1.0.0-beta.17`；moejs = `github.com/MoeForge/moejs v0.1.1`（不是 `egoist/moejs`）；Go 1.27.3；esbuild 0.28.2；`ui.NewTester` 可驱动；`ui.Signal` 细粒度可验证；`moejs` 虚拟模块/事件循环/内存/中断可验证；但版本元信息执行前校验和“同步 UI 清理”假设失败/需改写 | 用实际结果更新 §17.1/§17.2，并链接 `docs/notes/dependencies.md`、`docs/notes/phase0-validation.md`、本文；删除已证伪的“ui.View 接口”“执行前读 JS meta 导出”“Launcher API”等表述 |

## 7. 核对结论

- **验证通过**：原生 UI 自绘、`ui.View` 整窗内容（概念可挂 `*ui.Content`）、builder 容器嵌入、`ui.Signal`/样式动态绑定、`style.Of`/`Palette`/状态、`ui.NewTester` 的文本/点击/输入/Show/For/Image、Canvas、Spring/AnimateTo/Transition.Match、`ui.Errored`、`ui.Shader`/SVG/Path、`plugins/terminal` 编译、`CGO_ENABLED=0` 构建。
- **需修正**：`ui.View` 类型误写、`RegisterWidget`/`terminal.View` 形态、Palette 字段名、moejs Resolver/SetGlobal 分工、eventloop 真实方法与中断/关闭语义、`Close` 同步清理假设、协议元信息执行前校验、组件真实名称（Progress/Input/Svg/ShaderBox/Menu/Toast/Shortcut）、Launcher 术语、错误边界名。
- 所有实验证据与逐项结论见 `docs/notes/phase0-validation.md`。
