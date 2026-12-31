# 平台通用能力缺口矩阵（第一批）

> 日期：2026-12-31 · 分支：`836145715/feat-capability-completion`（基线 `main` 0c51199）
> 范围：只覆盖 core / schema / adapter / 组件通用层；不改具体组件页面，不合并 `main`。
> 目标：盘点组件 1:1 还原所需通用平台能力，并交付最高杠杆的第一批实现（动效底座 + 样式效果）。

## 1. 能力缺口矩阵

状态口径：✅ 已支持并有用例 · 🟡 部分支持/有边界 · ❌ 未支持。

### 1.1 动效底座

| 能力 | 状态 | 现状与证据 | 待补 / 优先级 |
| --- | --- | --- | --- |
| `animate` 过渡/曲线/spring | ✅ | `duration`/`easing`（含 cubic-bezier）/`spring`（preset 或物理参数）；`adapter/mygo/style_motion.go`；`phase3_animation_test.go` | — |
| `enter`/`exit`/`matchId`/`collapse` | ✅ | `enter`/`exit` 样式 + `ui.Animate`；`matchId` 共享元素；`collapse` 布局折叠；`TestAnimationEnterExitSettle` / `TestSharedElementMatchTransition` | — |
| 状态插值与中断衔接 | ✅ | `hover`/`pressed`/`focused`/`focusVisible`/`checked`/`disabled`/`groupHover`/`groupPressed`/`groupFocusWithin`/`focusWithin`/`invalid` + `animate.colors/pose/opacity/shadow/radius/...`；MyGo 重定向保留速度并在中途平滑衔接；新增 `TestStateTransitionsInterpolateAndRetarget` | 仅被 `animate` 显式开启的属性参与插值（MyGo 设计） |
| keyframe 循环（pulse/spin/shimmer/呼吸） | ✅ **本批新增** | 样式键 `keyframes` + 同名 shorthand prop；通道 `opacity`/`rotate`/`scale`/`x`/`y`；`repeat` 支持 `"forever"`/次数、`alternate`、`delay`、`repeatDelay`、逐帧 `easing`、`nonMotion`；adapter `parseKeyframeSpec` + `applyKeyframes` 映射 `ui.Keyframes` + `ui.LiveOpacity`/`ui.LivePose`（原生帧时钟，无 JS rAF）；schema-first 生成 `style.generated.d.ts`/dispatch/测试 | 颜色/渐变/阴影关键帧（见下） |
| reduce-motion | ✅ 已有，本批补测 | `ThemeProvider motion/reduceMotion` + `host.window.preferences().reduceMotion`；MyGo 在减弱动效下跳过位移类过渡/循环（`nonMotion:true` 的透明度循环仍播放）；`Tester.SetReduceMotion`；`TestKeyframeLoopsDeterministicAndReduceMotion` | 逐组件静态回退仍由组件通用层消费（后续迁移） |
| 确定性测试时钟 | ✅ 已有，本批补测 | `Tester.Advance/Now/Animating/SetReduceMotion`；注意 `Tester.Frame` 末尾推进 16ms refresh；测试用 `advanceToElapsed` 精确对齐绝对时间做循环回绕断言；`TestKeyframeLoopsDeterministicAndReduceMotion` / `TestKeyframeCleanupAndValidation` | — |
| 循环生命周期清理 | ✅ **本批验证** | `ui.Keyframes` 随视图 owner 清理；卸载 `Show` 分支后 `Tester.Animating()` 归零；样式切换/循环参数变化通过 `keyframes` 指纹触发节点重建 | 动态仅改其他样式不重建、循环保持连续（已有指纹区分） |
| 颜色/渐变/shadow keyframe 与 `AnimatedColor` | ❌ | 当前 `keyframes` 仅支持数值通道 `opacity/rotate/scale/x/y`；背景色、前景色、渐变角度/stop 不能原生循环 | P1：adapter 暴露 `ui.AnimatedColor`/Draw 颜色轨道，或新增 `colors` 通道 |
| 内容过渡 / 指示器 morph（G24） | ❌ | MyGo `ContentTransition` 未封装为 core prop；图标 morph/文本共享字形/指示器逐帧位移仍用近似方案 | P2 |
| 逐项 stagger 声明式辅助 | 🟡 | 目前用 `animate.delay` + `For` 索引或 `keyframes.delay` 手写；`UIArcTextReveal` 已验证可行 | P2：可选 `stagger` 语法糖（非必须） |

### 1.2 样式效果

| 能力 | 状态 | 现状与证据 | 待补 / 优先级 |
| --- | --- | --- | --- |
| 多图层阴影 | ✅ 已有 | `shadow: ShadowSpec \| ShadowSpec[]`（x/y/blur/spread/color/inset），支持状态、`enter/exit`、`animate.shadow`；`G1` + `TestCompileStyleExtendedProperties` | — |
| 逐角圆角 | ✅ **本批新增** | `radius` 从 number 扩展为 `CornersValue`：number \| `[topLeft, topRight, bottomRight, bottomLeft]` \| `{ topLeft?, topRight?, bottomRight?, bottomLeft? }`（缺省角为 0）；`encodeStyleRadius` 映射 `s.Radius(tl,tr,br,bl)`；schema-first 生成；`TestStyleCornersGradientsAndFocusRing` 像素断言 | 百分比圆角（MyGo 无此模型） |
| 圆角裁剪 | ✅ 已有，本批验证 | `overflow: "clip"` + `radius` 由 MyGo `pushClipRadii` 按四角裁剪子树与边框；新增像素用例验证圆角外子节点被裁掉 | 独立 `clipInset` 样式键未暴露（MyGo `s.ClipInset` 已有）→ P2 |
| 渐变背景/边框 | ✅ **本批新增** | `bgGradient` → `ui.GradientFill`；`borderGradient` → `ui.BorderGradient`；支持 `kind: "linear" \| "radial" \| "conic"`、2–32 个 stop（`at`/`color`）、`from/to`、`angle/start/end`、`centerX/centerY/radius`、`oklab`；颜色走 Token/hex/`ld:` 解析；schema-first 生成；`TestStyleCornersGradientsAndFocusRing` 像素断言 | 渐变间插值过渡、单元素多渐变叠加层（P2） |
| 背景/边框叠加 | 🟡 | 已有 `bg` + `bgGradient` 叠加、`borderColor` + `borderGradient` 叠加、多阴影叠加；单元素只能有一个渐变填充/边框 | P2：多图层 paint/mask/pattern（复杂场景可走 `Draw`） |
| 逐元素焦点环控制 | ✅ **本批新增** | 样式键 `focusRing`: `false` 隐藏原生环、`true` 保持、`{ color?, offset? }` 覆盖颜色/偏移（映射 `Element.FocusRing/FocusRingColor/FocusRingOffset`）；主题级 `palette.focusRingWidth/focusRingOffset` 已有；`styleFlags` 驱动变更重建；像素用例验证隐藏与自定义颜色/偏移 | 逐元素环宽 `width`（MyGo 仅主题级 `FocusRingWidth`）→ P3 |
| 逐边边框颜色 | ❌ | MyGo 样式仅单一 `borderColor`（schema 明确拒绝逐边色）；可用 `Draw` 自绘或子节点覆盖 | P3 / 按组件需要提供 `borderLayers` |
| 其它已对齐样式 | ✅ | `fontWeight/lineHeight/letterSpacing/fontFeatures/fontFamily/maxLines/singleLine/ellipsis/wrap/cursor/placeholderColor/textAlign/aspectRatio/columns/basis/alignContent/underline/strikethrough/tabSize/noShrink/breakAll/balance/pretty/position/top/right/bottom/left/zIndex/transform`（`G1`–`G6`、`G12`、`G18`、`G26`、`G28`） | `margin` 简写已有；仍无 CSS class/字符串语法（设计原则） |

### 1.3 Overlay / portal 定位与焦点

| 能力 | 状态 | 现状与证据 | 待补 / 优先级 |
| --- | --- | --- | --- |
| 定位/翻转/边距/箭头/matchWidth | ✅ | `Overlay`/`Popover`/`PopoverBase`/`DialogBase` 使用 MyGo `ui.Placement`（side/align/offset/edgeMargin/flip/matchWidth）；`anchorStyle`/`backdropStyle`；`overlay_host_runtime_test.go` | 尺寸约束/自动 maxHeight（P2） |
| anchor 重建/跟踪与关闭策略 | ✅ | `OverlayTrigger`/节点引用、anchor 版本等待器、`closeOnScroll`/`closeOnResize`、`swallowOutside` | 窗口外锚点裁剪边界、动态滚动跟随箭头重算（P3） |
| hover intent 浮层 | ✅ | `triggerMode: "hover"`、`hoverDelay`/`leaveDelay`/`safeHoverArea`；`overlay_host_runtime_test.go` | — |
| Modal / 焦点陷阱 / 恢复 / autoFocus | ✅ | `modal`/`focusTrap`/`autoFocus`/`backdrop`、Escape、原生焦点恢复；`overlay_host_runtime_test.go`、`overlay_host_test.go` | 自定义非原生浮层的焦点 scope 栈（P2） |
| 浮层动效 | ✅ | `motion` 属性编译为 `ui.Animate` + enter/exit（scale/x/y/opacity/flip/spring）；减弱动效自动跳过位移；“shimmer 扫光”可用 `bgGradient` + `keyframes.x` 实现 | 与内容过渡统一（P2） |
| 任意 portal 宿主 / 跨层 z-order | 🟡 | 原生 layer 实现浮层；普通绝对定位用 `position/zIndex`；无通用“把节点提升到窗口独立层”的 JS API | P2：按真实组件需求评估原生 layer 直通 |
| 点击外部/Escape 自定义逻辑 | 🟡 | 原生 modal/overlay 默认支持；自定义非原生浮层依赖 `onKeyDown`/`onPointer` 事件观察与 `defaultPrevented` 消费（keydown 已支持 consume） | 可补 outside-pointer 统一事件（P2） |

### 1.4 滚动 / 虚拟化指标

| 能力 | 状态 | 现状与证据 | 待补 / 优先级 |
| --- | --- | --- | --- |
| ScrollView 指标与事件 | ✅ | `scrollOffset/viewportSize/contentSize/edges` 信号回写、`onScroll/onScrollMetrics/onEdgesChange/onViewportChange/onContentChange`；`NodeHandle.getScrollMetrics()`；`scroll_observe_test.go` | — |
| 程序化滚动 | ✅ | `NodeHandle.scrollTo/scrollBy/scrollIntoView`；`ScrollView.followEnd`；边缘渐隐 `fadeEdges`；`keepScrollbars` + `scrollbar` 样式 | — |
| 虚拟化辅助指标 | ❌ | 仅有容器级 offset/viewport/content；没有单项测量、可见区间、scrollToIndex/overscan 的通用原语（headless `virtual-list` 目前自行估算） | P1/P2：按组件线实际缺口补 `measureItem`/范围计算或原生 `VirtualList` 指标 |
| 滚动吸附 / sticky | 🟡 | `position: "sticky"` 已暴露；MyGo `snapAlign*` 样式键未进 schema | P3 |
| 滚动条样式 | ✅ | `keepScrollbars`、`ScrollbarStyleSpec`（thumb/track/radius/square/flush/track 色等）；`G29` | — |

### 1.5 文本测量 / 换行

| 能力 | 状态 | 现状与证据 | 待补 / 优先级 |
| --- | --- | --- | --- |
| 换行与排版样式 | ✅ | `wrap/noWrap/maxLines/singleLine/ellipsis/lineHeight/letterSpacing/fontFeatures/fontFamily/textAlign/balance/pretty/breakAll/tabSize/underline/strikethrough/italic`；`G12`/`G26`/`TestRuntimeTypographyAndLayoutStyles` | 富文本行内混合测量（P2） |
| 节点布局测量 | ✅ | `NodeHandle.bounds()`（上一布局帧窗口 DIP）；`bounds.go` + AfterFrame 缓存；仅按需测量节点 | — |
| 独立文本测量 API | ❌ | 没有 `measureText(text, style, maxWidth)` 一次性返回宽高/行数/基线/首行宽度；无法不挂载节点测量 | **P1**：对 tooltip 宽度、虚拟行高、文本截断、图表标签、编辑器 caret 很关键 |
| 行盒 / 字形范围 / 内在宽度查询 | ❌ | 无行盒列表、min/max-content 宽度查询、caret rect（`Tester.TextCaret` 仅测试侧原生能力） | P2 |
| 文本选区/高亮 | 🟡 | `selectable/unselectable` 容器选择；`RichText` runs/链接；无查询/设置选区 API（富文本与输入见下） | P2 |

### 1.6 输入光标 / 选区与焦点

| 能力 | 状态 | 现状与证据 | 待补 / 优先级 |
| --- | --- | --- | --- |
| Input 原生模式 | ✅ | `password/multiline/search/maxLength/readOnly/rows/placeholder/onSubmit/onChange`；`G30` + `TestRuntimeInputModes` | — |
| 输入 IME / 光标 / 键盘/选区原生行为 | ✅ 原生侧 | MyGo `TextInput/TextArea` 提供 caret/selection/IME/快捷键；Tester `TextInputState/TextCaret` 可测；交互回归 `interaction_runtime_test.go` 等 | JS 侧不可读写 |
| JS 侧选区/光标 API | ❌ | `NodeHandle` 仅有 `focus/setChanged/bounds/scroll*/getScrollMetrics`；无 `getSelection/setSelection/selectAll/insertText`、无 caret 屏幕矩形、无 undo/redo 命令 | **P1**：自动前进 OTP、搜索高亮、编辑器工具条、组合框全选等需要 |
| 命令式焦点与事件 | ✅ | `NodeHandle.focus(FocusOptions /* preventScroll/focusVisible/noRing */)`；`onFocusChange`；`focusGroup`/`orientation` 原生 roving；`ref` 挂载/卸载 | 跨原生层的焦点 scope 栈（P2） |
| 焦点所在/键盘模态查询 | 🟡 | 原生提供 `FocusVisible` 样式与焦点环；JS 侧没有 `isFocused()`/当前焦点元素查询 | P2 |

### 1.7 其它通用能力（已具备，记录避免重复建设）

| 能力 | 状态 | 备注 |
| --- | --- | --- |
| 通用 `Context/Provider/useContext`、`ThemeScope/tokens/extendPalette` | ✅ | `context.ts`/`theme-context.ts`；`theme_scope_runtime_test.go` |
| `windowSize()` 响应式窗口尺寸 | ✅ | `G28` |
| Host actions（clipboard/URL/file picker/drop/window preferences/zoom） | ✅ | `host.ts` + `host_actions_integration_test.go` |
| `Draw`/`DrawOver` 矢量绘制（渐变/阴影/路径/原生 motion） | ✅ | `adapter/mygo/draw*.go`、`draw_vector_test.go` |
| `Canvas`/`Svg`/`ShaderBox`/`Spinner` 原生图形/动画 | ✅ | 既有相位与 `Phase3` 测试 |
| 共享元素 `matchId`、`Show` enter/exit | ✅ | `phase3_animation_test.go` |

## 2. 第一批已交付（3 项，均含实现、类型、生成物与测试）

### 2.1 动效底座：声明式 `keyframes` 原生循环

**API**（`StyleSpec.keyframes` 与所有组件同名 shorthand prop；合并进 style bundle，不经 JS 每帧）：

```tsx
// pulse / 呼吸：opacity 往返，减弱动效下仍可播放（nonMotion）
<Box style={{
  w: 80, h: 40, bg: "surface",
  keyframes: {
    duration: 900, repeat: "forever", alternate: true,
    easing: "easeInOut", opacity: [1, 0.52], nonMotion: true,
  },
}} />

// spin：线性旋转
<Box keyframes={{ duration: 1000, repeat: "forever", easing: "linear", rotate: [0, 360] }} />

// shimmer：渐变扫光（被父级圆角裁剪），x 平移 + bgGradient
<Box style={{ position: "relative", overflow: "clip", radius: 8 }}>
  <Box style={{
    position: "absolute", top: 0, left: 0, w: 80, h: "fill",
    bgGradient: {
      kind: "linear", angle: 90,
      stops: [
        { at: 0, color: "#00000000" },
        { at: 0.5, color: "accent" },
        { at: 1, color: "#00000000" },
      ],
    },
    keyframes: { duration: 1400, repeat: "forever", x: [-80, 240] },
  }} />
</Box>
```

- 通道：`opacity`、`rotate`、`scale`、`x`、`y`（至少一个）。每个通道是数值数组（0→1 均匀时间）或 `{ at, value, easing? }[]`（`at` 归一化 0..1，首帧 0、末帧 1）。
- 时间：`duration` 必填（ms，正数）；`easing` 默认线性；`repeat: "forever"` 或非负整数；`alternate` 往返；`delay`/`repeatDelay`；`nonMotion` 控制减弱动效下是否继续。
- 实现：`adapter/mygo/style_keyframes.go` 编译期校验并按元素创建 `ui.Keyframes` + `ui.LiveOpacity`/`ui.LivePose`，循环随 MyGo 视图 owner 清理；`styleFlags.keyframesKey` 指纹用于样式变化决定是否重建。schema 入口 `schema/native/styles.json` → `go run ./cmd/stylegen`；shorthand 进入 `schema/native/props.json` 与 `packages/core/src/host/props.ts`。
- 错误：非法 spec 在 DevMode 下返回 `*protocol.RenderError`（duration/channel/frames/repeat/easing 等有明确子串）。
- 用例：`TestKeyframeLoopsDeterministicAndReduceMotion`（opacity/rotate/scale/x、精确时钟回绕、减弱动效静止与 `nonMotion`）、`TestKeyframeCleanupAndValidation`（卸载清理 + RenderError）、`TestStateTransitionsInterpolateAndRetarget`（hover 过渡插值 + 中途反向重定向不跳变）、`adapter/mygo/style_effects_test.go`。

### 2.2 逐角圆角与圆角裁剪

```tsx
<Box style={{ radius: [14, 14, 0, 0], bg: "surface" }} />          // 顶部圆角
<Box style={{ radius: { topLeft: 12, bottomRight: 12 }, bg: "accent" }} /> // 缺省角为 0
<Box style={{ radius: 16, overflow: "clip" }}>...</Box>            // 子节点按圆角裁剪
```

- `radius` 兼容原 number；新增 4 元数组（CSS 顺序）与对象；`encodeStyleRadius` 映射 MyGo `s.Radius(tl,tr,br,bl)`。
- 圆角裁剪验证原有 `overflow:"clip"` + `radius` 已按四角裁剪子树，无需新增属性；`TestStyleCornersGradientsAndFocusRing` 像素断言圆角外透出背景、方角区域保持填充。

### 2.3 渐变填充/边框与焦点环控制

```tsx
<Box style={{
  w: 120, h: 40, radius: 12,
  bg: "surface",
  bgGradient: { kind: "linear", angle: 90, from: "accent", to: "#0000ff", oklab: true },
  borderWidth: 2,
  borderGradient: { kind: "conic", stops: [{ at: 0, color: "accent" }, { at: 1, color: "warning" }] },
}} />

<ButtonBase style={{ focusRing: false }}>no native ring</ButtonBase>
<ButtonBase style={{ focusRing: { color: "#ff00ff", offset: 4 } }}>custom ring</ButtonBase>
```

- `bgGradient`/`borderGradient`：`linear`（`angle`/`from`/`to`/`start`/`end`/`stops`/`oklab`）、`radial`（`centerX`/`centerY`/`radius`/`stops`/`oklab`）、`conic`（`centerX`/`centerY`/`angle`/`stops`/`oklab`）；stop 2–32 个、`at` 0..1 非递减；颜色支持语义 Token/hex/`ld:` 明暗对。
- `focusRing`：`false` 隐藏原生环；`true` 保持；`{ color?, offset? }` 自定义颜色/外扩偏移（负值向内）；主题级宽度仍由 `ThemeProvider palette.focusRingWidth/focusRingOffset` 控制。
- 实现：`adapter/mygo/style_gradients.go`、`style_encoders.go`、`style.go`/`renderer.go`；schema-first 生成 `packages/core/src/style.generated.d.ts`、`adapter/mygo/style_generated.go` 与生成测试、`packages/core/src/props.generated.d.ts`。
- 用例：`TestStyleCornersGradientsAndFocusRing`（渐变左右/中部像素、边框渐变、focusRing:false 无环、自定义颜色/偏移环）、`adapter/mygo/style_effects_test.go`、生成表驱动用例（radius/gradient/focusRing/keyframes 合法与非法）。

### 2.4 测试与验证结果

- 生成器：`go run ./cmd/stylegen`、`go run ./cmd/nativegen`、`go run ./cmd/build-core`（同步 `runtime/*_virtual.js`）。
- 专项：`go test ./adapter/mygo -count=1`、`go test . -run 'TestStyleCornersGradientsAndFocusRing|TestKeyframeLoopsDeterministicAndReduceMotion|TestKeyframeCleanupAndValidation|TestStateTransitionsInterpolateAndRetarget' -count=1`、`go test ./packages/core/test -count=1` 全部通过。
- 门禁：`go run ./cmd/check-drift`（11/11 通过）、`go run ./cmd/verify fast`（12 步全部通过：drift/typecheck/typed-bindings/core-tests/mygoui-tests/drift-tests/bindings/vet/gofmt/示例构建/core 包测试）；未触发 CI。

## 3. 其余待补清单（按下一批优先级）

| 优先级 | 缺口 | 原因 / 触发场景 | 建议方案 |
| --- | --- | --- | --- |
| P0/P1 | 独立文本测量 `measureText`（宽高/行数/基线/maxWidth） | Tooltip 自适应宽度、虚拟行高、截断判定、图表标签、表单 helper 无法不挂载测量 | adapter 用 MyGo text layout 暴露 host/bridge 查询；返回 JSON 尺寸与行盒 |
| P0/P1 | 输入选区/光标 API | OTP 自动前进聚焦、搜索高亮、全选、编辑器工具条、caret 定位浮层 | bridge 增加 `inputSelection/inputSetSelection/inputSelectAll/inputCaretRect/inputInsertText`，`NodeHandle` 封装 + 测试 |
| P1 | 颜色/渐变 keyframe 与内容过渡 | 脉冲色、渐变流动、图标 morph/数字滚动（G24） | 接入 MyGo `ui.AnimatedColor`/Draw 颜色轨道；评估 `ContentTransition` core 封装 |
| P1 | 焦点 scope 栈 / 自定义非原生浮层陷阱 | 非原生 layer 的自定义浮层无法锁焦点/恢复 | JS/core 或原生公开 push/pop focus trap + outside pointer 事件 |
| P1 | 虚拟化指标辅助 | 大列表行高/可见区间/scrollToIndex | 基于已有 ScrollView 指标 + `bounds()` 补行测量与区间工具，或暴露原生 virtual 指标 |
| P2 | 多图层 paint / mask / `clipInset` / 逐元素环宽 | 复杂背景叠加、内缩裁剪、紧凑焦点环 | 按组件线实际缺口逐个 schema-first 增补 |
| P2 | 逐边边框颜色 / 圆角百分比 | MyGo 样式限制；可用 Draw 绕过 | 需求确认后再设计 Draw 辅助或 adapter 扩展 |
| P2 | 滚动吸附 `snapAlign*` / sticky 验证 | 轮播、分页滚动 | schema 暴露 MyGo snap 属性 + 回归 |
| P2 | 组件通用层采纳本批能力 | `UIArcSkeleton`/`UIArcStatusDot` 仍用 JS 定时器切换 opacity/pulse；`UIArcTextShimmer` 依赖 ShaderBox；分组按钮/抽屉还需逐角圆角 | 后续组件线任务迁移到 `keyframes`/`radius`/`bgGradient`，删除 JS 定时器循环（不改变页面示例） |

## 4. 维护约定

- 本文件为能力补齐会话的活文档：每批把新补能力从“待补”移入对应矩阵并补测试证据；组件线发来的缺口直接登记到矩阵表并标注触发组件/场景。
- 样式/字段变更一律 schema-first：改 `schema/native/{styles,props}.json` → 运行 `stylegen`/`nativegen`；core 改动同步 `build-core`；生成物禁止手改。
- 动效保持“JS 只声明目标/时长/曲线，原生帧时钟执行”：不允许新增 JS `requestAnimationFrame` 或逐帧桥接。
