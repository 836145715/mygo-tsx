# 平台通用能力缺口矩阵（第一、二批汇总）

> 日期：2026-12-31 · 分支：`836145715/feat-capability-completion`（基线 main `958fcb6`；第一批 `25125b7`，第二批见本分支后续提交）
> 范围：只覆盖 core / schema / adapter / 原生事件与 bridge / 组件通用层；不改具体组件页面，不合并 `main`。
> 目标：盘点并补齐 mygoui v0.6.0 组件 1:1 还原所需通用平台能力；当前矩阵中可实现的通用能力已全部落地，不可行/需设计决策项单列在 §5。

## 1. 能力缺口矩阵（当前状态）

状态口径：✅ 已支持并有用例 · 🟡 部分支持/有边界 · ❌ 未支持（含原因见 §5）。

### 1.1 动效底座

| 能力 | 状态 | 现状与证据 | 备注 / 待补 |
| --- | --- | --- | --- |
| `animate` 过渡/曲线/spring | ✅ | `duration`/`easing`（含 cubic-bezier）/`spring`（preset 或物理参数）；`style_motion.go`；`phase3_animation_test.go` | — |
| `enter`/`exit`/`matchId`/`collapse` | ✅ | `enter`/`exit` 样式 + `ui.Animate`；`matchId` 共享元素；`collapse` 布局折叠 | — |
| 状态插值与中断衔接 | ✅ | `hover/pressed/focused/focusVisible/checked/disabled/group*/invalid` + `animate.colors/pose/opacity/shadow/radius/...`；`TestStateTransitionsInterpolateAndRetarget` | 仅 `animate` 显式开启属性参与插值 |
| 数值 keyframe 循环 | ✅ 第一批 | `keyframes` style + shorthand；`opacity/rotate/scale/x/y`；`repeat`/`alternate`/`delay`/`repeatDelay`/逐帧 `easing`/`nonMotion`；`ui.Keyframes` + `LiveOpacity`/`LivePose`；`TestKeyframeLoopsDeterministicAndReduceMotion` | — |
| 颜色 keyframe 循环 | ✅ 第二批 | `keyframes.bg`/`fg`/`borderColor`：颜色数组或 `{at,color,easing}`；`oklab`；原生 `ui.Keyframes` 进度 + `s.Background/TextColor/BorderColor` 颜色绑定逐帧混合；`TestKeyframeColorAndGradientLoops` | 主题 token 按活动窗口 theme 解析（嵌套 ThemeScope 建议传 hex，同 MyGo AnimatedColor 限制） |
| 渐变 keyframe 循环 | ✅ 第二批 | `keyframes.bgGradient`/`borderGradient`：渐变数组或 `{at,gradient,easing}`；要求各帧同 `kind` 且同 stop 数量；线性/径向/锥形参数与 stop 颜色插值；`s.Dynamic` 原生绑定逐帧重建 `ui.GradientFill/BorderGradient`；`TestKeyframeColorAndGradientLoops` | 渐变状态切换（非 keyframes）仍为瞬时（MyGo Transition 不插值 Gradient） |
| 帧同步事件派发（click/pointer/文本编辑 change 时序） | ✅ item 175/192/193 | `schema/native/events.json` 的 `frameSync: true`（`click`/`pointer` 非 move/`pointerenter`/`pointerleave`/`press`/`pressoutside`/`pressinside`/`longpress`/`complete`/`trigger`/文件拖入离开）→ adapter `SetOnEventFrameSync` → `Session.DispatchEventSync`（同步调用 JS 循环并 drain microtask/job，受 `ExecTimeout` 约束；UI 仍走 `Dispatcher.Post`）；`change` 由 adapter `eventFrameSyncEligible` 按节点类型收窄到文本编辑控件（`Input`/TextArea、`OneTimeCodeInput`、`ComboboxBase`），使 `Tester.Type`/原生文本编辑的 JS `onChange`/筛选/popup 状态在 0ms capture 帧生效并回写受控 value；Switch/Slider/Split/Select 等非文本控件 `change` 以及 `pointer` move、`pointermove`/scroll/drag 保持异步 | 测试：`TestFrameSyncClickAndPointerStateUpdateCommitsInSameFrame`、`TestConfirmMorphArmMotionTiming`、`TestNativeChangeFrameSyncInputTiming`、`TestNativeChangeFrameSyncTagInputOpenAtZero`、`TestNativeChangeFrameSyncTextEditOnly`、`TestSessionDispatchEventSyncFlushesMicrotasksAndOps`、`TestSessionDispatchEventSyncChangeTimeoutBounded`、`TestSessionDispatchEventSyncReportsCallbackErrors`、`TestEventFrameSyncDeliveryRouting`、`TestSwitchThumbAnimationAndReducedMotion`、`TestOverlayComponentLabPages/floating-panel`、`TestWave3CFloatingPanelPageParity`；高负载 handler 可能占用 UI 至 ExecTimeout，仅文本编辑 change 与离散 pointer/click 使用同步路径 |
| 一次性下一帧提交钩子 `afterNextFrame(fn)` | ✅ | `@mygo-tsx/core` `afterNextFrame(fn): () => void` 一次性回调（无 JS 帧循环），返回取消函数；`schema/bridge.json` `subscribeAfterFrame`/`unsubscribeAfterFrame` → adapter 永久 `ui.AfterFrame` 钩子（`RequestAfterFrame` 重绘唤醒窗口）+ `Session.DispatchAfterFrame`（快照/清空 pending 后按注册顺序同步调用 JS 循环并 drain microtask，ops 经 `Dispatcher.Post` 在下一帧 motion tick/layout 前提交，触发后自动退订）；组件 owner 卸载/`Close`/`Reload` 清理 pending，HMR 安全；测试 `after_frame_runtime_test.go`、`reconciler/after_frame_test.go`、`adapter/mygo/after_frame_test.go`、`packages/core/test/afterframe.test.mjs` | 用于参考 mygoui `ui.AfterFrame` 式一帧延迟布局/深度重排（如 ToastStack 行深同步）；不暴露帧号/重复帧循环 |
| `reduce-motion` | ✅ | `ThemeProvider motion/reduceMotion` + `host.window.preferences().reduceMotion`；数值循环默认静止，`nonMotion:true` 保持透明度/颜色类循环；`Tester.SetReduceMotion` | 具体组件静态回退由组件层消费 |
| 确定性测试时钟 | ✅ | `Tester.Advance/Now/Animating/SetReduceMotion`；`advanceToElapsed` 精确对齐；`TestKeyframe*` / `TestPortal*` | `Tester.Frame` 末尾推进 16ms refresh（测试 helper 已处理） |
| 循环生命周期清理 | ✅ | `ui.Keyframes` 随视图 owner 清理；卸载 `Show` 后 `Tester.Animating()` 归零；`keyframes` 指纹变化触发重建 | — |
| 内容过渡（morph/numeric/fade） | ✅ 第二批 / item 223 | `contentTransition` common prop：`true` 或 `{numeric?, morph?, animation?, format?}`；非文本数值映射 `Element.ContentTransition`，Text/Button/Badge 的 `numeric: true` 在原生帧时钟插值数值文本并按 `format`（decimals/prefix/suffix/grouping/separators/locale）或目标文本推断格式输出（默认 400ms smooth spring；减弱动效吸附；卸载清理；ARIA 名称跟随中间文本）；`animatedNumber(target, { animation?, initial? })` 返回原生帧驱动 `Signal<number>`（桥 `createAnimatedNumber/setAnimatedNumberTarget/destroyAnimatedNumber`，值回调帧同帧同步更新 signal，可用于 Text/ARIA 与 Draw/样式阈值；默认 400ms smooth spring；减弱动效吸附；owner 卸载销毁；无 JS 帧循环）；`TestCapabilityEventsAndContentTransition`、`TestAnimatedNumericContentTransitionRuntime`、`TestAnimatedNumberValueRuntime`、`adapter/mygo/animated_number_test.go`、`adapter/mygo/animated_value_test.go`、`reconciler/animated_value_test.go`、`packages/core/test/core.test.mjs` | `matchId` 可与 morph 配合（MyGo Transition.Match）；非数值文本回退瞬时显示 |
| stagger/分段辅助 | 🟡 | 用 `animate.delay` 或 `keyframes.delay` + `For` 索引实现；`UIArcTextReveal` 已验证 | 非阻塞，可选语法糖 |

### 1.2 样式效果

| 能力 | 状态 | 现状与证据 | 备注 |
| --- | --- | --- | --- |
| 多图层阴影 | ✅ | `shadow: ShadowSpec \| ShadowSpec[]`（x/y/blur/spread/color/inset），支持状态、enter/exit、`animate.shadow`；`TestCompileStyleExtendedProperties` | — |
| 逐角圆角 | ✅ 第一批 | `radius: number \| [tl,tr,br,bl] \| {topLeft?..}`；`encodeStyleRadius` → `s.Radius(tl,tr,br,bl)`；`TestStyleCornersGradientsAndFocusRing` | — |
| 圆角裁剪 | ✅ | `overflow:"clip"` + `radius` 按四角裁剪子树/阴影；像素断言 | — |
| `clipInset`（clip-path inset） | ✅ 第二批 | `clipInset`: number / `[t,r,b,l]` / `{top?,right?,bottom?,left?,percent?,radius?}` → `s.ClipInset(s.Inset)`；支持 `percent:true`；`TestAdditionalStyleCapabilities` | 参考实现 image-compare wipe 已可用 |
| 渐变背景/边框 | ✅ 第一批 | `bgGradient`/`borderGradient` linear/radial/conic、2–32 stop、Token/hex/`ld:`、`oklab`、angle/center/radius；像素断言 | 叠加在 `bg`/`borderColor` 上 |
| 逐元素焦点环 | ✅ 第一批 | `focusRing: false \| true \| {color?, offset?}` → `Element.FocusRing/FocusRingColor/FocusRingOffset`；主题级 `palette.focusRingWidth/focusRingOffset` | 逐元素 `width` 见 §5（MyGo 仅主题级） |
| ColorEffect 字形扫光（`colorEffect`，capability 224） | ✅ | style 键/顶层 shorthand `{ kind: "shimmer", base?, highlight?, duration?, repeat?, phase?, active?, inactiveColor?, reducedColor? }` → 内置白名单 text shimmer `ui/shader` ColorEffect（无需 `TrustCustomShaders`，拒绝自定义 Kage）+ 原生线性 phase 0..1 循环（默认 1800ms、forever）；Token/hex 随活动主题解析；`active:false` 移除效果回退静态前景，`ReduceMotion` 移除效果回退静态 `reducedColor`；卸载/关闭清理；schema `styles.json`/`props.json` + `stylegen`/`nativegen`；测试 `adapter/mygo/style_color_effect_test.go`（`TestParseColorEffectSpecDefaultsAndValidation`、`TestColorEffectShimmerLoopDeterministicAndReduceMotion`、`TestColorEffectFiniteRepeatSettlesAndInactiveToggles`、`TestColorEffectTokenColorsFollowTheme`、`TestColorEffectInactiveCleanupOnClose`）、`color_effect_runtime_test.go`、`packages/core/test/core.test.mjs` | shimmer 内置为唯一 kind；后续可按需扩展白名单 kind |
| 百分比长度 | ✅ 第二批 | `LengthValue` 扩展 `{ percent: number }`（自适应 `w/h/minW/minH/maxW/maxH/top/right/bottom/left/insetStart/insetEnd/basis`）；`asLength` → `s.Percent`；`TestAdditionalStyleCapabilities` | 字符串 CSS 仍禁止 |
| 零数值长度编码（item 201） | ✅ | 数值长度统一经 `s.Px`（sizing：`w/h/minW/minH/maxW/maxH/basis/size`，0/负值 → 显式 `lengthZero`）与 `s.Offset`（insets：`top/right/bottom/left/insetStart/insetEnd`，保留负偏移）转换，避免 Go 零值 `Length(0)` 被 MyGo `lenConst` 当“未设置”丢弃；schema 标注 inset `adapterEncoder: asOffsetLength` 并由 `stylegen` 生成；测试 `adapter/mygo/style_length_zero_test.go`（属性生成 + `minW:0` flex 收缩不换行/不重叠） | `{ percent: 0 }` 仍走 `s.Percent(0)`；显式 `auto` 保持未设置语义 |
| `size` 简写 | ✅ 第二批 | `size`: 单长度（正方形）/\|[w,h]\|/{w?,h?} → `s.Size`；`TestAdditionalStyleCapabilities` | 与 Split 的 `size` prop 不冲突（style 键） |
| `fixedLineHeight` | ✅ 第二批 | non-negative number → `s.FixedLineHeight`（代码块固定行高） | — |
| `hitSlop` | ✅ 第二批 | number / 4 边数组 / `{all?,x?,y?,top?,right?,bottom?,left?,start?,end?}` → `s.HitSlop*`；`TestAdditionalStyleCapabilities` 证明框外点击命中 | — |
| 逻辑边 `insetStart/insetEnd/marginStart/marginEnd` | ✅ 第二批 | 映射 `s.InsetStart/InsetEnd/MarginStart/MarginEnd`；RTL 逻辑边由 MyGo 处理 | `insets` 简写未加，可用 top/right/bottom/left 组合 |
| `snapAlign`/`snapAlignX`/`snapAlignY` + `scrollSnap` | ✅ 第二批 | 样式对齐点 + ScrollView `scrollSnap: "mandatory"|"proximity"|"paged"|"none"` → `Element.ScrollSnap`；`TestDraggableLongPressAndScrollSnap` 验证滚轮后吸附 | — |
| 变换 `origin`/`translatePercent` | ✅ 第二批 | `origin: [x,y]\|{x,y}`（0..1）→ `s.Origin`；`translatePercent: [x,y]\|{x,y}` → `s.TranslatePercent`（enter/exit 边缘滑入）；`TestAdditionalStyleCapabilities` 像素断言 | — |
| `attach` 锚定定位 | ✅ 第二批 | `attach: {at, self?}` anchor 名称 → `s.Attach`；像素/几何断言右下角对齐 | — |
| 文本匹配高亮 | ✅ 第二批 | `highlightText: {terms, current?, color?, currentColor?}` → `Element.HighlightText(&ui.TextHighlight)`；reactive terms/current 通过节点信号更新；`TestHighlightTextProp` 像素断言 | 匹配计数/FindBar 可后续按需补 reader |
| 背景/边框叠加 | 🟡 | `bg` + `bgGradient`、`borderColor` + `borderGradient`、多阴影叠加；复杂多层 paint/mask 走 `Draw` | 单元素仅一个渐变填充/边框；多图层 mask 不单独进 schema |
| 逐边边框颜色 | ❌ | MyGo 样式仅单一 `borderColor`（schema 明确拒绝） | §5：需 MyGo 引擎扩展或用 `Draw` 自绘 |
| 逐元素焦点环宽度 | ❌ | MyGo `Element.FocusRing*` 无宽度参数，宽度仅主题级 | §5：需 MyGo API；可主题 scope 或自定义 shadow 近似 |

### 1.3 Overlay / Portal / 焦点

| 能力 | 状态 | 现状与证据 | 备注 |
| --- | --- | --- | --- |
| 锚定浮层定位/翻转/箭头/matchWidth | ✅ | `Overlay`/`Popover`/`PopoverBase` 用 `ui.Placement`（side/align/offset/edgeMargin/flip/matchWidth）；`overlay_host_runtime_test.go` | 尺寸约束/自动 maxHeight 由面板 maxH 控制 |
| hover intent / 关闭策略 | ✅ | `triggerMode:"hover"`、`hoverDelay`/`leaveDelay`/`safeHoverArea`、`closeOnScroll`/`closeOnResize`、`swallowOutside` | — |
| Modal/焦点陷阱/恢复/autoFocus | ✅ | `modal`/`focusTrap`/`autoFocus`/`backdrop`、Escape、原生焦点恢复 | — |
| 自定义 Portal 与可复用焦点 scope | ✅ 第二批 | 新增 `Portal` 组件（host `"Portal"`）：`ui.Overlay` + `ui.Show` + `ui.Box`，`modal` 调用原生 `Element.Modal()` 实现焦点锁入/Tab 循环/背景 inert/关闭后焦点恢复，`backdrop`/`backdropStyle`、Escape（默认开）、outside press、autoFocus、命令式 ref open/close/toggle/isOpen；`TestPortalFocusScopeAndDismiss` 验证 Tab 不逃逸、遮罩阻断下层点击、outside/Escape 关闭、焦点恢复、handle 关闭 | 非模态焦点陷阱见 §5（MyGo Modal 仅模态语义） |
| 自定义浮层事件基础 | ✅ 第二批 | `onPressOutside`/`onPressInside`（MyGo `OnPressOutside/Inside`）、`onDragging/onDragEnd/onSettle`、`onLongPress`；`TestCapabilityEventsAndContentTransition` / `TestPortal...` | — |
| 浮层动效 | ✅ | `Overlay`/`DialogBase` `motion`；Portal 内容可用 `enter/exit/animate`；渐变扫光用 `bgGradient`+`keyframes.x` | — |
| 任意 portal/跨层 z-order | ✅ | `Portal` 即窗口级 `ui.Overlay` 层；普通绝对定位仍可用 `position/zIndex` | — |
| 非模态焦点陷阱 / focus scope 栈 | ❌ | MyGo `Element.Modal()` 是模态层语义；非模态层无原生 trap | §5：需要 MyGo 非模态 focus scope 原语；当前用模态 Portal 或键盘拦截 |

### 1.4 滚动 / 虚拟化 / 手势

| 能力 | 状态 | 现状与证据 | 备注 |
| --- | --- | --- | --- |
| ScrollView 指标/写回信号/事件 | ✅ | `scrollOffset/viewportSize/contentSize/edges`、`onScroll/onScrollMetrics/onEdgesChange/onViewportChange/onContentChange`；`NodeHandle.getScrollMetrics`；`scroll_observe_test.go` | — |
| 程序化滚动/边缘渐隐/滚动条 | ✅ | `scrollTo/scrollBy/scrollIntoView`、`followEnd`、`fadeEdges`、`keepScrollbars`、`scrollbar`；`G28`/`G29` | — |
| 滚动吸附 | ✅ 第二批 | `scrollSnap` + 子元素 `snapAlign*`；`TestDraggableLongPressAndScrollSnap` 像素验证 | — |
| 虚拟化布局辅助 | ✅ 第二批 | 核心纯函数 `buildVirtualOffsets(count, size)`、`virtualRange({offset,viewport,count,itemSize|offsets,overscan})`、`virtualGridRange(...)`、`virtualScrollToIndex(index, {align, currentOffset,...})`；`packages/core/test/core.test.mjs` 覆盖固定/变高/网格/对齐/边界 | 面向组件层复用；不引入 JS 帧循环 |
| 原生手势事件/数学 | ✅ 第二批 | `onPinch`（`{x,y,scale,rotation}`）；`onLongPress`；`onWheel`（返回/consume 可吞滚动）；`onPress`（down/up）；`onKeyUp`；`projectVelocity`、`rubberBand`、`nearestPoint` 纯函数；`TestCapabilityEventsAndContentTransition` / `TestDraggable...` | 高频拖动优先用原生 Draggable |
| 原生 Draggable | ✅ 第二批 | `draggable: true \| DraggableSpec`（axis/bounds/rigid/snap/animation）+ `dragOffset` 受控写入 + `onDragging/onDragEnd/onSettle`；`TestDraggableLongPressAndScrollSnap` 验证拖动位移、速度事件、settle、JS 归位 | 逐帧 Shown 信号未桥接（避免高频 JS 桥接） |
| 原生虚拟列表/网格数据绑定 | 🟡 | MyGo `ui.List/GridView` 已有原生虚拟化，但 mygo-tsx 核心 `List`/`Grid` 仍是静态 items/children；headless 组件层用纯 JS 窗口 + ScrollView 指标 | 组件层可用新虚拟化辅助；如需原生虚拟化渲染槽需另设组件线协议 |
| `observeInput` 复合输入观察 | ❌ | 未暴露 `Element.ObserveInput` 的复合事件 | §5：keydown/keyup/pointer/press/wheel 已独立暴露，覆盖常用场景 |

### 1.5 文本测量 / 换行 / 高亮

| 能力 | 状态 | 现状与证据 | 备注 |
| --- | --- | --- | --- |
| 换行与排版样式 | ✅ | `wrap/noWrap/maxLines/singleLine/ellipsis/lineHeight/fixedLineHeight/letterSpacing/fontFeatures/fontFamily/textAlign/balance/pretty/breakAll/tabSize/underline/strikethrough/italic`；`TestRuntimeTypographyAndLayoutStyles` | — |
| 节点布局测量 | ✅ | `NodeHandle.bounds()`（上一帧窗口 DIP）；AfterFrame 缓存 | — |
| 独立文本测量 API | ✅ 第二批 | `measureText(text, {style?, maxWidth?})` 同步原生 `ui.ShapeText`：返回 `{width,height,lineCount,truncated,lines:[{x,y,width,height,baseline,ascent,descent,start,end}]}`；JS 侧 256 条 LRU 缓存 + 深拷贝防污染；style 可传普通对象/getter/Signal；bridge `measureText` 新增；`TestMeasureTextAPI`、core.test.mjs | 支持换行/截断/字体/行盒；不依赖显示器 |
| 文本匹配高亮 | ✅ 第二批 | `highlightText` prop；`TestHighlightTextProp` | — |
| 文本着色效果 `colorEffect` | ✅ Wave 12A | Text common prop `{ kind?: "shimmer", active?, duration?, baseColor?, highlightColor? }`：`adapter/mygo/color_effect.go` 编译 ColorEffect Kage shader，经 `Element.Effect(ui.ShaderEffect)` + 原生 `ui.NewAnimated` 循环驱动 Phase；重建/停用停旧循环、卸载清理；`active:false` 可省略颜色以移除效果；`TestParseColorEffectValidation`、`TestColorEffectLifecycle`、`feedback.test.mjs` | 当前仅 `kind:"shimmer"`；`UIArcTextShimmer` 已迁移至此（reduce→静态 TextSecondary） |

### 1.6 输入选字/光标/编辑

| 能力 | 状态 | 现状与证据 | 备注 |
| --- | --- | --- | --- |
| Input 原生模式 | ✅ | `password/multiline/search/maxLength/readOnly/rows/maxRows/placeholder/onSubmit/onChange`；`TestRuntimeInputModes` | `rows` 仅给固定行数（`Lines(rows, rows)` 兼容旧行为）；`rows` + `maxRows` 自动增长至上限后滚动（`TextArea.Lines(min, max)`，省略 `rows` 时 min=3），支持动态更新/重置；`TestTextAreaLineGrowthCapability` |
| 原生 OTP 单编辑器（OneTimeCodeInput） | ✅ item 181 | 新增 core `OneTimeCodeInput` host（node type `OneTimeCodeInput`）→ adapter `buildOneTimeCodeInputNode` 映射 MyGo `ui.OneTimeCodeInput`：单 `RoleTextField`（label/value/focus/disabled/invalid/password）、原生 boxes 绘制、键盘/粘贴/IME/autofill；props `value/length/groups/alphanumeric/validation/accept/masked` + `onChange/onComplete/onSubmit`（`complete` 事件 frameSync）；`HeadlessOTPField`/`UIArcOTPField` 改为消费该原生节点（`inputStyle`，`slotStyle` 别名兼容；无 Digit-slot `Input` 伪造）；测试 `TestOneTimeCodeInputRuntime`、`TestUIArcOTPFieldUsesNativeOneTimeCodeInput`、`packages/core/test` OneTimeCodeInput descriptor、`controls-form-parity` OTP 断言 | `filter` 仅支持 ASCII 可打印集合（渲染期在 JS 求值后传 `accept`）；`validation` 支持 numeric/alpha/alphanumeric/none（alpha/accept 走 `Accept`，键盘 trait 见实现说明）；`OneTimeCodeElement` 无公开 caret rect/selection API，仍用 `measureText` 近似；`HeadlessOTPField` 不再提供逐 Digit 槽位焦点；Wave 5 验收 fixture 若仍查找 `Digit 1` 需同步为单字段 `Two-factor code` |
| 选区/光标读写 API | ✅ 第二批 | bridge `inputSelection/inputSetSelection/inputSelectAll/inputReplaceText/inputInsertText`；`NodeHandle.getSelection()`（缓存上一帧 rune 选区，首查标记测量）、`setSelection(start,end?)`、`setCaret(i)`、`selectAll()`、`replaceText(start,end,text)`、`insertText(text)`；适配器 Input/TextArea 绑定原生 `TextSelection/SetTextSelection/ReplaceText`；`TestInputSelectionAndEditingAPI` | 写入为异步 UI 动作，测试/调用后下一帧缓存更新 |
| 光标屏幕矩形 | ❌ | MyGo `TextInputElement` 未导出 caret rect（仅 Tester 测试侧 `TextCaret`） | §5：需 MyGo 公开 input caret rect API；当前可用 `measureText` + `bounds()` 近似 |
| 撤销/重做命令桥接 | ❌ | `ReplaceText` 自身进入原生 undo 栈，但 JS 无 undo/redo 命令 | §5：可选补 bridge 命令 |
| 富文本/自绘编辑器 `TextInputClient` | ❌ | 未暴露 `Element.TextClient/TextInputClient` 供自绘编辑器接 IME | §5：组件线需要代码编辑器/富文本编辑时再按需补 |

### 1.7 其它通用基础（已具备）

| 能力 | 状态 | 备注 |
| --- | --- | --- |
| `Context/Provider/useContext`、`ThemeScope/tokens/extendPalette` | ✅ | `context.ts`/`theme-context.ts`；`theme_scope_runtime_test.go` |
| `windowSize()` 响应式窗口尺寸 | ✅ | `G28` |
| Host actions（clipboard/URL/file picker/drop/window prefs/zoom） | ✅ | `host.ts` + `host_actions_integration_test.go` |
| `Draw`/`DrawOver` 矢量绘制（渐变/阴影/路径/原生 motion） | ✅ | `draw*.go`、`draw_vector_test.go` |
| `Canvas`/`Svg`/`ShaderBox`/`Spinner` | ✅ | 既有相位与 `Phase3` 测试 |
| 通用 flags：`keepFocus`/`tabStop`/`busy`/`passThrough`/`ignoreInput` | ✅ 第二批 | 映射 `Element.KeepFocus/TabStop/Busy/PassThrough/IgnoreInput`；applyProp 与 resetProp 支持 |
| 焦点/按键/指针/按压/滚轮/捏合/长按/拖拽事件 | ✅ 第二批 | `onKeyUp/onPress/onPressOutside/onPressInside/onLongPress/onPinch/onWheel/onDragging/onDragEnd/onSettle`；`events.json` 生成类型与测试 |
| 组件式 `Shortcut` 全局快捷键 | ✅ | 现有 `Shortcut` 组件；元素级 `onShortcut` 未单独封装（可用 `onKeyDown`） |
| 节点级文件/数据拖入离开事件 | ✅ item 183 | `onFileDragOver`（`filedragover`，payload `{value:boolean}`）映射 MyGo `Element.OnFileDragHover`，被动 hover 不抢 drop；`onDataDragOver`（`datadragover`，payload `{value:boolean, offer:{formats,operations,suggested,files}}`）映射 `Element.OnDataDragOver` + 内置格式 `OnDataDrop` 目标；`frameSync` 同帧提交；事件移除/节点销毁清理 MyGo observer/drop target；`file_drag_runtime_test.go` / `adapter/mygo/file_drag_test.go`（`Tester.DragFiles/DragFilesOut/DragData/DragDataOut` + ARIA + 清理） | `host.onFileDrop` 仍是唯一文件 drop 路径且能力门禁不变；`offer.files` 仅 `EnableHostActions` 开启时非空；`onDataDragOver` 仅匹配内置格式（Text/HTML/URIList/FileList/PNG/Markdown），自定义格式待平台提供格式列表 prop |
| 通用 `aria-activedescendant` 绑定 | ✅ item 189 | `activeDescendant` reactive prop（`Reactive<NodeReference \| null>`）由 `schema/native/aria.json` + `nativegen` 生成 TS/Go 表；adapter 维护 `activeDescendantID`、支持目标未构建队列 flush、目标卸载清理、reset/节点动作清除；core 将引用 ref 的 getter 延后到整树挂载后绑定并随高亮信号更新；`NodeHandle.setActiveDescendant(target?)` 经 bridge `setActiveDescendantNode` → MyGo `Element.ActiveDescendant(child)`；容器保持真实键盘 focus、选项无需 `focusable`，高亮选项 `AccessInfo.Focused=true`；测试 `TestAdapterActiveDescendantLifecycle`、`TestActiveDescendantRuntime`、reconciler actions、`core.test.mjs` | 仅接受单个目标节点引用（字符串/多目标拒绝）；目标滚动 reveal 仍由组件层按需 `scrollIntoView`；目标卸载后需由 reactive prop/action 指向新节点重新建立关系 |

## 2. 第二批新增能力与 API 用法

### 2.1 文本测量

```tsx
import { measureText } from "@mygo-tsx/core";

const m = measureText("Long label that wraps", {
  style: { fontSize: 14, maxLines: 2, ellipsis: "…" },
  maxWidth: 180,
});
// m = { width, height, lineCount, truncated, lines: [{x,y,width,height,baseline,ascent,descent,start,end}] }
```

- 同步、确定性、无帧循环；结果在 JS 侧按 `maxWidth|styleJSON|text` LRU 缓存 256 条；返回副本。
- `style` 支持 `StyleSpec`、getter 或 `Signal`（widget 内调用 getter 可读响应式）；bridge 方法 `measureText(text, styleJSON?, maxWidth?)`。
- 不适配 window/theme 颜色；排版使用系统字体/样式字段。

### 2.2 输入选区/光标/编辑

```tsx
const inputRef = createRef();
<Input ref={inputRef} value={() => v.get()} onChange={(e) => v.set(String(e.value ?? ""))} />
// 选区读取（上一帧缓存；首次查询触发一次测量帧）
const sel = inputRef.current?.getSelection(); // {start, end} rune offsets; start==end = caret
inputRef.current?.setSelection(0, 3);
inputRef.current?.setCaret(5);
inputRef.current?.selectAll();
inputRef.current?.replaceText(0, 1, "Hi"); // 可撤销原生编辑
inputRef.current?.insertText("!");         // 替换当前选区/在光标插入
```

- `getSelection()` 首次调用标记节点；AfterFrame 快照 `TextSelection()` 与设置动作均经 bridge/NodeActionHost（`inputSelection/inputSetSelection/inputSelectAll/inputReplaceText/inputInsertText`）。
- 写入为异步 UI 动作；调用后至少一帧再读取，或依赖 `onChange` 更新 value。

### 2.3 颜色/渐变关键帧

```tsx
// 颜色循环（sRGB 或 oklab 混色）
<Box style={{
  w: 80, h: 40,
  keyframes: { duration: 1200, repeat: "forever", alternate: true, bg: ["#ff0000", "#0000ff"], oklab: true },
}} />

// 渐变循环（各帧同 kind/stop 数）
<Box style={{
  w: 160, h: 48,
  keyframes: {
    duration: 1600, repeat: "forever", alternate: true,
    bgGradient: [
      { kind: "linear", angle: 90, stops: [{ at: 0, color: "#ff0000" }, { at: 1, color: "#ffff00" }] },
      { kind: "linear", angle: 90, stops: [{ at: 0, color: "#0000ff" }, { at: 1, color: "#00ff00" }] },
    ],
  },
}} />
```

- 通道：`bg/fg/borderColor` 颜色轨与 `bgGradient/borderGradient` 渐变轨；颜色轨显式 stop `{at,color,easing?}`，渐变轨 `{at,gradient,easing?}`；`oklab` 控制混色空间。
- 渐变帧不匹配（kind/stop 数不同）在样式编译期返回结构化 RenderError。
- 混合主题 token 时按活动窗口 theme 解析；嵌套 ThemeScope 建议传该 scope 的 hex 色值。

### 2.4 内容过渡

```tsx
<Text contentTransition={{ numeric: true, animation: { duration: 220, easing: "easeOut" } }}>
  {() => String(count.get())}
</Text>
<Text contentTransition={{ numeric: true, format: { decimals: 0, prefix: "$", grouping: true } }}>
  {() => "$" + formatMoney(count.get())}
</Text>
<Text contentTransition={{ morph: true }} matchId="title">{() => title.get()}</Text>

// 原生帧驱动的数值信号：Text/ARIA/样式/Draw 阈值都能同步读取当前帧值
const sweep = animatedNumber(() => ratio.get(), { animation: { spring: "smooth" } });
<Text>{() => formatPercent(sweep.get())}</Text>
<Box style={() => ({ bg: sweep.get() >= 0.75 ? "#dc2626" : "#16a34a" })} />
```

- `contentTransition: true` 默认淡入淡出；`{numeric, morph, animation}` 映射 `ui.ContentTransition{Numeric, Morph, Animation}`；Text/Button/Badge 的 `numeric: true` 对可解析数值文本在原生帧时钟插值（如 `$49,585 -> $51,420`、`17.9 ms -> 16.7 ms`），按目标文本自动推断或由 `format` 指定小数位/前后缀/千分位/分隔符/`locale`（默认 400ms smooth spring，减弱动效直接吸附，ARIA 文本随显示值逐帧更新）；`matchId` 配合 morph 做共享字形迁移；减弱动效下 MyGo 仅淡入淡出。
- `animatedNumber(target, { animation?, initial? })` 返回 `Signal<number>`：目标变化经 `setAnimatedNumberTarget` 重定原生 `ui.OnFrame` 弹簧/曲线轨道，每帧变化的值回调到 JS 并同步更新 signal；回调产生的 props/style/Draw ops 在当前帧 layout/paint 前内联应用，因此 Text/ARIA 状态名与 Draw 阈值颜色帧一致；默认 400ms smooth spring（`nonMotion` 保留减弱动效下动画），减弱动效直接吸附，owner 卸载调用 `destroyAnimatedNumber` 停帧，无 JS rAF/timer/帧循环。

### 2.5 Portal / 自定义浮层焦点 scope

```tsx
<Portal
  open={() => open.get()}
  onChange={(e) => open.set(Boolean(e.value))}
  modal backdrop={() => "#00000060"}
  dismissOnEscape dismissOnOutside autoFocus
  style={{ w: 320, p: 16, radius: 14, bg: "surface" }}
>
  ...panel content...
</Portal>
```

- 组件 props：`open/defaultOpen/onChange/onOpenChange`、`modal`（`focusTrap` 别名）、`autoFocus`、`backdrop/backdropStyle`、`dismissOnEscape`（默认 true）、`dismissOnOutside`（modal 默认 true，非 modal 默认 false；`Overlay` modal 同样支持 `dismissOnOutside={false}`，遮罩吸收外点并保留为全窗口 group 无障碍节点）、`ref` 返回 `OverlayHandle`（open/close/toggle/isOpen + NodeHandle）。
- 实现：`ui.Show` + `ui.Overlay` + 全窗口 stage；modal 调用 `Element.Modal()`（焦点锁入、Tab 循环、AT/背景 inert、关闭焦点恢复），Escape 用 `OverlayShortcut`，outside 用 `OnPressOutside`/背景点击；非 modal stage `PassThrough(true)` 让空白区点击穿透。

### 2.6 Draggable 与手势/输入事件

```tsx
<Box draggable={{
  axis: "both", rigid: true,
  bounds: { x: -120, y: 0, width: 240, height: 60 },
  snap: [{ x: 0, y: 0 }, { x: 200, y: 0 }],
  animation: { duration: 240, easing: "easeOut" },
}}
dragOffset={() => offset.get()}
onDragging={(e) => ...} onDragEnd={(e) => { target = projectVelocity(e.offset?...) }} onSettle={(e) => offset.set(e.offset)} />
```

- `onDragEnd` 载荷 `{velocity:{x,y}}`；`onSettle` 载荷 `{offset:{x,y}}`；`onDragging` `{value:boolean}`；JS 写 `dragOffset` 经 watcher 写入原生 offset signal（可动画归位）。纯函数 `projectVelocity/rubberBand/nearestPoint` 与原生数学一致。
- 事件：`onKeyUp`（可返回 true/consume）、`onPress`（down/up）、`onPressOutside`/`onPressInside`、`onLongPress`（原生触摸/系统长按）、`onPinch`（`{x,y,scale,rotation}`）、`onWheel`（`{dx,dy,precise,momentum,phase,mods}`，返回 true/consume 吞滚动）。

### 2.6.1 节点级文件/数据拖入离开事件

```tsx
const over = signal(false);
<ButtonBase
  label="Browse files"
  style={() => ({ borderColor: over.get() ? "#2563eb" : "#cccccc", animate: { duration: 160, colors: true } })}
  onFileDragOver={(e) => over.set(Boolean(e.value))}
>
  Drop files here
</ButtonBase>
```

- `onFileDragOver` → `filedragover`，payload `{ type, target, value: boolean }`；映射 MyGo `Element.OnFileDragHover`（被动观察元素或后代上的文件拖入/离开/被遮挡/禁用/丢弃后清除，不接管文件，不影响 `host.onFileDrop` 或 `Tester.DragFiles` 的接受结果）。`Tester.DragFiles(p)` 进入为 `true`，`Tester.DragFilesOut()`/`Tester.DropFiles(p, ...)` 为 `false`。
- `onDataDragOver` → `datadragover`，payload `{ type, target, value: boolean, offer: { formats, operations, suggested, files } }`；映射 MyGo `Element.OnDataDragOver`（`offer.operations` 为 `["copy"]`/`["move"]` 子集，`suggested` 为 `"copy"|"move"|""`）。MyGo 只为接受数据的节点回传 hover，因此适配器临时以内置格式（Text/HTML/URIList/FileList/PNG/Markdown，copy|move）注册 `OnDataDrop` 目标；`offer.files` 仅在 `EnableHostActions` 开启时返回路径，否则为空数组。
- 两者 `frameSync: true` 同帧提交状态（与离散 pointer/click 一致）；事件注册在 `adapter/mygo/file_drag.go`，节点销毁或 `OpRemoveEvent` 时清理 MyGo observer/drop target；`OpAddEvent` 到已构建节点会触发重建重新绑定。
- `file-dropzone` 组件线消费方式：在可交互区域节点上接 `onFileDragOver={(e) => dragOver.set(Boolean(e.value))}`，用 `dragOver()` 切换 `zoneStyle` 的 `active` 视觉（边框/背景/动效用现有 Token + `animate`）；drop 仍走现有 `host.onFileDrop` + `host.pickFiles`。

### 2.6.2 通用 `aria-activedescendant` 绑定

```tsx
const options = [createRef(), createRef()];
<Box
  role="listbox"
  focusable
  activeDescendant={() => options[highlight.get()]?.current ?? null}
>
  <Box ref={options[0]} role="option" label="Alpha" />
  <Box ref={options[1]} role="option" label="Beta" />
</Box>
// 或者命令式：
listRef.current?.setActiveDescendant(options[1].current);
listRef.current?.setActiveDescendant(null); // 清除
```

- `activeDescendant` 是 common ARIA prop（`Reactive<NodeReference | null>`）：接受 `NodeHandle`、`RefObject`、数字节点 ID 或 `null`；字符串/多目标在 DevMode 报渲染错误。getter 延后到整树挂载后首次求值（能读取子/兄弟/弹层内 ref），并订阅其中信号随高亮变化 reactive 更新。
- Adapter 在目标尚未构建时入队，目标元素构建后经 `flushRelations` 挂到 MyGo `Element.ActiveDescendant(target)`；目标卸载或 prop reset/action 传 0/null 会清除关系并回收队列项。容器保持真实 focus，选项保持 `focusable=false`，无障碍树把 `AccessInfo.Focused=true` 交给高亮选项。
- `NodeHandle.setActiveDescendant(target?)` 为命令式动作（bridge `setActiveDescendantNode` + `NodeActionHost.SetActiveDescendantNode`），适合在事件/Effect 中直接设置或清除；与 reactive prop 共用同一状态。目标滚动 reveal 不在平台层强制，组件层可按需调用 `scrollIntoView`。

### 2.7 样式新增

```tsx
<Box style={{
  size: 24,                                  // w+h 简写，或 [w,h]
  w: { percent: 50 },                        // 百分比长度
  clipInset: { right: 50, percent: true },   // clip-path inset（可带 radius）
  fixedLineHeight: 18,                       // 固定行高
  hitSlop: { x: 8, y: 6 },                   // 扩大命中区
  marginStart: 8, insetEnd: 4,               // 逻辑边（RTL 原生处理）
  snapAlign: "start",                        // 滚动吸附点
  origin: [0, 0], translatePercent: [-50, -50],
  attach: { at: "bottomRight", self: "bottomRight" },
  highlightText: { terms: ["needle"], current: 0 },
}} />
```

### 2.8 虚拟化辅助与手势数学

```ts
const lay = buildVirtualOffsets(count, 32); // 或 (i) => heights[i]
const win = virtualRange({ offset: y.get(), viewport: vh.get(), count, offsets: lay.offsets, overscan: 2 });
// win = { start, end, visibleStart, visibleEnd, top, bottom, total, offset, maxOffset }
// 列表顶部放 top 高度占位，渲染 [start,end)，底部放 bottom 占位
const grid = virtualGridRange({ offset: y.get(), viewport: vh.get(), itemCount: n, columns: 3, rowHeight: 84, overscan: 1 });
const target = virtualScrollToIndex(i, { count, viewport: vh.get(), itemSize: 32, align: "center", currentOffset: y.get() });
```

- 全部为纯函数（无帧循环/bridge），与 ScrollView 原生指标组合使用；`measureText` 可提供文本行高以估算变高行。

## 3. 测试与验证结果

- 生成器同步：`stylegen`（124 StyleSpec keys / 115 properties）、`nativegen`（137 props / 54 components / 35 events / 20 ARIA props / 73 roles）、`bridgegen`（44 methods: 38 sync + 6 async）、`build-core`；`check-drift` 11/11。
- 新增/扩展测试：
  - `platform_capabilities_test.go`：`TestStyleCornersGradientsAndFocusRing`、`TestKeyframeLoopsDeterministicAndReduceMotion`、`TestKeyframeCleanupAndValidation`、`TestStateTransitionsInterpolateAndRetarget`、`TestAdditionalStyleCapabilities`、`TestCapabilityEventsAndContentTransition`、`TestDraggableLongPressAndScrollSnap`、`TestKeyframeColorAndGradientLoops`、`TestMeasureTextAPI`、`TestInputSelectionAndEditingAPI`、`TestHighlightTextProp`、`TestPortalFocusScopeAndDismiss`。
  - `event_frame_sync_test.go`（item 175）：`TestFrameSyncClickAndPointerStateUpdateCommitsInSameFrame`（click→state→motion 首帧 t=0 与 pointer press/release 同帧状态更新）、`TestConfirmMorphArmMotionTiming`（ConfirmMorph arm-0/50/100ms 归一化进度对齐 mygoui v0.6.0 参考时序）；`reconciler/events_test.go`：`TestSessionDispatchEventSyncFlushesMicrotasksAndOps`、`TestSessionDispatchEventSyncReportsCallbackErrors`；`adapter/mygo/event_delivery_test.go`：`TestEventFrameSyncDeliveryRouting`、`TestEventFrameSyncFallsBackToAsyncHook`。
  - `onetimecode_runtime_test.go`（item 181）：`TestOneTimeCodeInputRuntime`（原生单 RoleTextField/268x42 几何/键盘输入/Backspace/Enter submit/OnComplete/动态 groups+length/masked/invalid/disabled）、`TestUIArcOTPFieldUsesNativeOneTimeCodeInput`（Headless/UIArc OTP 消费原生节点、无 Digit-slot ARIA、error/masked）。
  - `native_change_frame_sync_test.go`（item 192/193）：`TestNativeChangeFrameSyncInputTiming`（`Tester.Type` 同帧 `onChange`/受控 value 回写/派生文本/Show/popup/ARIA value/t=0 动效，连续输入与 Backspace 帧内更新）；`TestNativeChangeFrameSyncTagInputOpenAtZero`（真实 `UIArcTagInput` Escape 关闭后 `Tester.Type` 同帧过滤并重开 suggestion popup、聚焦保持与 ARIA value）；`reconciler/events_test.go`：`TestSessionDispatchEventSyncChangeTimeoutBounded`（文本编辑 change 同步投递受 ExecTimeout 约束）；`adapter/mygo/event_delivery_test.go`：`TestNativeChangeFrameSyncTextEditOnly`（仅 Input/OneTimeCodeInput/ComboboxBase 的 change 走 frameSync，Switch/Slider/Split/Select 等保持异步）与 `TestEventFrameSyncDeliveryRouting`；`examples/mygoui-tsx-gallery`：`TestSwitchThumbAnimationAndReducedMotion`、`TestOverlayComponentLabPages/floating-panel`、`TestWave3CFloatingPanelPageParity` 回归通过。
  - `aria_activedescendant_runtime_test.go`（item 189）：`TestActiveDescendantRuntime`（reactive prop 初次挂载/高亮更新/选项卸载清理/目标重挂/目标卸载清理；键盘保持容器真实 focus + 选项不可聚焦 + 高亮选项 Focused + 命令式 setActiveDescendant）；`adapter/mygo/aria_activedescendant_test.go`：`TestAdapterActiveDescendantLifecycle`（队列 flush、reactive setProp、null reset、NodeActionHost action、目标卸载清理与 pending 回收）；`reconciler/actions_test.go` `callSetActiveDescendant` bridge 路由；`packages/core/test/core.test.mjs` deferred prop/action stub。
  - `adapter/mygo/style_effects_test.go`、`adapter/mygo/style_color_effect_test.go`（capability 224：`parseColorEffectSpec` 默认/校验/白名单/指纹/嵌套拒绝、shimmer 效果应用/移除、相位推进/1800ms 回绕/有限次数 settle、减弱动效静态 `reducedColor` 与恢复、主题 Token 颜色、卸载与关闭清理）、`adapter/mygo/style_length_zero_test.go`（item 201：零数值长度属性生成与 `minW:0` flex shrink/no-overlap）、`adapter/mygo/style_gradients.go`/`style_keyframes.go`/`style_color_effect.go`/`style_specs.go`/`capabilities.go`/`measure.go`/`input_selection.go`/`portal.go`；生成表驱动样式/props 用例。
  - `color_effect_runtime_test.go`（capability 224）：`TestColorEffectStyleRuntimeActiveReduceMotionAndThemeTokens`、`TestColorEffectShorthandUnmountCleanupAndInvalidKind`。
  - `packages/core/test/core.test.mjs`：colorEffect shorthand 合并与动态 style 切换、keyframes shorthand、measureText（缓存/副本/参数）、input selection/editing stub 调用、虚拟化辅助、手势数学、Portal descriptor。
- 最终门禁：`go run ./cmd/check-drift` 11/11、`go run ./cmd/verify fast` 12/12（含类型检查、drift 自测、core/mygoui tests、vet/gofmt、示例构建、Go 核心包）；未触发 CI。

## 4. 参考审查结论（mygoui v0.6.0）

对 reference `uiarc/`、`headless/` 源码做过系统扫描：

- **样式属性**：参考使用的 `s.*` 已全部覆盖；新增 `clipInset`、`fixedLineHeight`、`hitSlop`、逻辑边、`snapAlign*`、`origin`、`translatePercent`、`size`、`attach`。`s.Pad/Insets` 为辅助构造函数；`top/right/bottom/left` 组合已完成等价覆盖（`insets` 简写非必要）。
- **元素方法**：参考用到的 `Draggable`、`OnPressOutside/Inside`、`OnLongPress`、`OnPinch`、`OnScroll`、`OnKeyUp`、`OnDragEnd/Settle`、`KeepFocus`、`TabStop`、`Busy`、`PassThrough`、`Modal`、`ContentTransition`、`HighlightText`、`ScrollSnap`、`OverlayShortcut`、`AttachTo` 能力已分别由 Draggable/事件/Portal/样式/控件覆盖；`ObserveInput`、富文本 `TextInputClient`、部分只读 reader（`InView`/`Truncated`/`HighlightText.Count`）未做通用暴露，列为按需项。
- **绘制/图形**：参考的渐变/阴影/自定义 shader/绘制动画已有 `Draw/Canvas/Svg/ShaderBox` 与 keyframes 覆盖；参考 `ui.Effect` 的进度类逐帧重绘可由 `Draw.motion`/keyframes/渐变 keyframes 表达；字形 `ColorEffect` 扫光由 `colorEffect` 通用白名单能力覆盖。

## 5. 不可行 / 需设计决策项与后续待补

| 项 | 原因 / 现状 | 后续方案 |
| --- | --- | --- |
| 逐元素焦点环宽度 | MyGo `Element.FocusRing*` 无 width 参数，宽度只在 `Theme`（`FocusRingWidth`） | 需要 MyGo 暴露逐元素 ring width；当前可用 ThemeScope palette 或自定义 `focusVisible` 样式/阴影近似 |
| 逐边边框颜色 | MyGo 样式只有一个 `borderColor`，schema 显式拒绝逐边色 | 需要 MyGo 引擎扩展；复杂边框可走 `Draw` 自绘 |
| 渐变 state→state 动画 | MyGo `ui.Transition` 不插值 `Gradient`，`animate` 只支持已列属性 | 用 `keyframes.bgGradient/borderGradient` 做循环/帧动画；或需要 MyGo 渐变过渡支持 |
| 输入光标屏幕矩形 | `TextInputElement` 只公开 `TextSelection/SetTextSelection/ReplaceText`，无 caret rect；Tester 测试侧才有 `TextCaret` | 需要 MyGo 公开 caret rect；当前可结合 `bounds()` + `measureText` 近似（多行滚动时不准） |
| 非模态焦点陷阱 | `Element.Modal()` 只有模态层语义（焦点锁入+背景 inert+焦点恢复）；无非模态 trap | 需要 MyGo 非模态 focus scope 原语；当前用 Portal `modal` 或 `onKeyDown` 拦截 Tab |
| 颜色 keyframe 嵌套 ThemeScope | keyframe 颜色按活动窗口 theme 解析（同 MyGo `AnimatedColor` 限制） | 嵌套 scope 传 hex；或等待 MyGo 元素级主题解析 hook |
| 原生虚拟化 List/GridView 数据绑定 | 核心 `List/Grid` 为静态 items/children；MyGo 原生虚拟化未透出渲染槽协议 | 组件层用 `virtualRange/virtualGridRange` + ScrollView 指标；如需原生虚拟行渲染需设计槽协议 |
| `ObserveInput` / 元素级 `OnShortcut` | 复合输入观察/带修饰键的局部快捷键未单独封装 | 已有 `onKeyDown/onKeyUp/onWheel/onPress*`、全局 `Shortcut` 组件；按组件缺口再补 |
| 富文本/自绘编辑器 `TextInputClient` | 未暴露 `Element.TextClient/TextInputClient` 供自绘编辑器接 IME | 组件线需要代码/富文本编辑器时补桥接 |
| `highlightText.Count` reader / `InView` / `Truncated` | 只读状态 reader 未封装 | 按 FindBar/虚拟列表需要再补信号读取 |
| Draggable `Shown` 逐帧反馈 | 逐帧回调到 JS 违反高频桥接红线 | 用原生移动 + `onDragEnd/onSettle`；需要 Shown 视觉效果时用原生 Draw/motion |
| 组件通用层迁移 | 本批只改 core/schema/adapter；`UIArcSkeleton`/`UIArcStatusDot` 仍走 JS 定时器；`UIArcTextShimmer` 已在 Wave 12A 迁至原生 `colorEffect`；抽屉/Toast 尚未接 Draggable，自定义浮层未迁 Portal | 后续组件线任务按新 API 迁移（不改页面示例，只改组件通用层） |

## 6. 维护约定

- 本文件为能力补齐会话活文档：新缺口登记到 §5，解决后移回 §1–§3 并附测试证据。
- 样式/字段/bridge 变更一律 schema-first：`schema/native/{styles,props,events}.json` + `schema/bridge.json` → 运行 `stylegen/nativegen/bridgegen`；events 的 `frameSync` 由 nativegen 生成 `nativeEventSpec.FrameSync`（离散 pointer/click 同帧投递；`change` 由 adapter 策略仅对文本编辑节点同步，非文本控件与 pointermove/scroll/drag 保持异步）；core 改动同步 `build-core`；`runtime/bridge.js` 手写桥接函数保持与 bridge.json 同步；生成物禁止手改。
- 动效保持“JS 只声明目标/时长/曲线/关键帧，原生帧时钟执行”：不新增 JS `requestAnimationFrame` 或逐帧桥接。
