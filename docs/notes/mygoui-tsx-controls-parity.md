# mygoui Headless 对照 Gallery — Controls 组对齐记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 参考实现 | `Cyenoch/mygoui` v0.6.0（tag `v0.6.0` → commit `6347157e61fe2103cf151b6b5c0e9bf6e54df377`；MIT） |
| 对照范围 | Gallery 框架（13 组导航镜像）+ Headless **Controls** 组 9 个示例（行为层）；其 UIArc 皮肤、Gallery 外壳与页面视觉对齐见 [`mygoui-tsx-uiarc-controls-alignment.md`](./mygoui-tsx-uiarc-controls-alignment.md)；其余 12 组 / 77 页仅导航占位 |
| 交付位置 | `packages/mygoui-tsx/src/{theme,components,headless,uiarc}/`、`packages/mygoui-tsx/index.d.ts`、`examples/mygoui-tsx-gallery/src/`、`packages/core`、`adapter/mygo` |
| 关联文档 | [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)、[`mygoui-tsx-uiarc-controls-alignment.md`](./mygoui-tsx-uiarc-controls-alignment.md)、[`mygoui-tsx-slice-validation.md`](./mygoui-tsx-slice-validation.md)、[`../../packages/mygoui-tsx/README.md`](../../packages/mygoui-tsx/README.md)、[`../../examples/mygoui-tsx-gallery/README.md`](../../examples/mygoui-tsx-gallery/README.md) |

本文记录 mygoui Gallery 中 Headless → Controls 组的 9 个示例（以 Gallery 导航与 `headless.go` 源码为准：Button、Checkbox、Checkbox Group、Switch、Toggle、Toggle Group、Radio Group、Slider、Toolbar）在 mygo-tsx 里的 TSX 对照实现、差异、测试证据和 Gallery 的启动/测试方式。参考源码目录：

- `internal/gallery/headless.go`（13 个分组、Controls 9 页的标题/摘要/API/键盘/无障碍与顺序）
- `internal/gallery/headlessexamples/{button,checkbox,checkboxgroup,switch,toggle,togglegroup,radiogroup,slider,toolbar}.go`
- `headless/controls.go`、`headless/menu_toolbar.go`、`headless/range_slider.go`、`docs/headless.md`

## 1. Gallery 框架与当前进度

`examples/mygoui-tsx-gallery/src/` 已改为数据驱动的对照 Gallery，并按前端式多文件组织：

- `ui.tsx`：唯一挂载入口，仅渲染 `<App />`。
- `App.tsx`：Appearance 状态、导航状态、顶部栏与主区布局、页面切换、Foundations/Controls/Placeholder 分支。
- `catalog.ts`：纯数据，完整的 13 个 Headless 分组与 86 个示例条目（名称、数量与 mygoui Gallery 一致）。`Controls` 标记为实现，其余 12 组 / 77 页为占位。
- `signals.ts`：Controls 示例共享 signals 的类型与 `createGallerySignals()`。
- `components/`：`Sidebar.tsx`（13 组导航 + Foundations）、`ControlsPage.tsx`（页面标题/区块模板）、`PreviewTabs.tsx`（Preview / Code 切换与预览容器）、`ApiTable.tsx`、`KeyboardTable.tsx`、`SectionTitle.tsx` 各自一文件。
- `pages/controls/<id>.tsx`：9 个示例每页一个文件（`button.tsx`、`checkbox.tsx`、`checkbox-group.tsx`、`switch.tsx`、`toggle.tsx`、`toggle-group.tsx`、`radio-group.tsx`、`slider.tsx`、`toolbar.tsx`），内含各自预览、等价 TSX 代码片段、API reference、Keyboard interactions、Accessibility、Related；`pages/controls/preview-context.ts` 共享预览 Token 辅助，`pages/controls/types.ts` 共享元数据类型，`pages/controls/index.ts` barrel 汇总 `CONTROL_PAGES`。
- `pages/FoundationsPage.tsx`（原 5 个基础组件 + Token 色板回归页）、`pages/PlaceholderPage.tsx`（`TODO` + 进度占位）。
- 多文件约定：入口只挂载、页面每示例一文件、通用 UI 归 `components/`、纯导航数据归 `catalog.ts`、共享示例状态归 `signals.ts`；内部一律相对静态 import 并走 barrel，`@mygo-tsx/cli` 的 esbuild 自动把相对 import 的 `.tsx`/`.ts` 打包进单文件 `ui.js`。`packages/mygoui-tsx/src` 同样按 `theme/` + `appearance.ts` + `types.ts` + `utils.ts` + `components/<name>.tsx` + `headless/{types,utils,hooks}.ts` + `headless/controls/<name>.tsx` + `index.ts`/`exports.ts` 拆分（`index.tsx`/`theme.ts` 兼容 re-export）。
- 数据驱动：新增一个分组只需在 `catalog.ts` 增加 `GroupEntry` 并把 `implemented` 设为 `true`，再添加对应页面模块并挂载到 `App.tsx`/`CONTROL_PAGES`；Controls 9 页共用 `ControlsPage` 模板。
- **UIArc 双层与外壳对齐（后续切片）**：`headless/controls/*` 现保持纯行为/状态/键盘/焦点/a11y（CheckboxGroup/Slider 默认无固定外观，可 `render*`/`style` 定制）；新增 `packages/mygoui-tsx/src/uiarc/` 样式层（`UIArcButton`/`UIArcCheckbox`/`UIArcTriStateCheckbox`/`UIArcCheckboxGroup`/`UIArcSwitch`/`UIArcToggle`/`UIArcToggleGroup`/`UIArcRadioGroup`/`UIArcSlider`/`UIArcToolbar`/`UIArcIcon` + `UIArc` 命名空间 + `UIARC_ICONS` 内联 SVG），消费 Headless 行为 + Token/Appearance；`Button` 保留为 `UIArcButton` 兼容别名。9 个 Controls 页已改用 `UIArc*` 展示，Gallery 顶栏/侧栏/下划线 tabs/22px 预览卡/代码块/API 表/键盘表/无障碍/Related 与占位页按 mygoui 参考视觉对齐（顶栏 `TopBar.tsx`、代码块 `CodeBlock.tsx`；侧栏真实 Input 过滤 + X 清空/折叠/高亮/footer 状态）。视觉对照、已接受差异与新增 G26/G27 运行时修复见 [`mygoui-tsx-uiarc-controls-alignment.md`](./mygoui-tsx-uiarc-controls-alignment.md)。下表保留 Headless 行为层逐示例对照，当前 Gallery 外观以 UIArc 为准。

进度：**Controls 9/9 完成**；其余 12 组 77 页仅导航占位（Inputs & Forms 7、Pickers 4、Disclosure & Navigation 4、Overlays & Menus 10、Display 5、Workspace 10、Collections 6、Commands & Search 9、Gestures & Drop 5、Editing & Pickers 10、Panels & Activity 5、Motion 2）。原有 `Badge`/`Separator`/`Kbd`/`Spinner`/`Button` 展示保留在 `UIArc → Foundations` 页，旧像素/交互/主题测试全部迁移保留。

### 启动与测试

```sh
npm install
npm run build:core                 # 同步 core virtual modules
npm run build:gallery              # 构建 examples/mygoui-tsx-gallery/dist/ui.js
CGO_ENABLED=0 go run ./examples/mygoui-tsx-gallery

# 无头 Gallery 交互测试（真实 CLI 构建 + ui.NewTester 920x700 + DevMode）
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryHeadless -count=1 -v

# 可选截图证据目录（临时目录，不提交）
# PowerShell: $env:MYGO_TSX_GALLERY_EVIDENCE_DIR='C:\Users\admin\AppData\Local\Temp\mygoui-controls-evidence'
MYGO_TSX_GALLERY_EVIDENCE_DIR=/tmp/mygoui-controls-evidence CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryHeadless -count=1 -v

# 真实窗口 opt-in smoke（Windows 桌面实机）
# PowerShell: $env:MYGO_TSX_GALLERY_WINDOW='1'
MYGO_TSX_GALLERY_WINDOW=1 CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s
```

真实窗口 smoke 流程：启动真实 MyGo 窗口（920×700）→ 验证初始 Button 页与导航 → 点击 `nav-foundations` → GPU 截图 → `btn-increment` / `Toggle theme` / `Next accent` / `Start load` / `Stop load` → 菜单 `Gallery → Quit` 干净退出。

## 2. Controls 9 个示例逐项对照

| # | 示例 | mygoui 参考行为 / API | mygoui-tsx TSX 实现 | 差异 / 未对齐点 | 参考源码 | 测试证据 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Button** | `headless.Button(label).OnClick(...).Disabled(saved)`；`ButtonBase` 角色/焦点/Enter·Space；示例 Save draft → Saved（禁用）；Undo 复位；图标 morph + 文本 `ContentTransition`；按压 scale `.97` | `HeadlessButton`（`ButtonBase`）支持 `label` 响应式、`disabled`、`onClick`、`style`；示例实现 Save draft/Saved 禁用切换、Undo 复位、✓/↓ 图标文字指示、`pressed.scale`（reduce-motion 时为 1）、Enter/Space 激活 | 未实现 MyGo `ContentTransition`/图标 morph 与 `ActionButton` 阶段机；用文字图标近似；`reduceMotion` 仅影响 scale/transition，不接管系统 motion | `internal/gallery/headlessexamples/button.go`、`headless/controls.go` | `gallery_test.go`：点击/Enter 保存、保存后 `Saved` Disabled、Undo 点击与 Space、Code/Preview 切换；`mygoui_headless_runtime_test.go::TestHeadlessRuntimeCapabilities`（ButtonBase 纳入 runtime） |
| 2 | **Checkbox** | `headless.Checkbox(checked, label)` → `CheckboxBase`（RoleCheckBox、`Checked` 样式态、Space/Enter/点击）；`TriStateCheckbox` mixed；示例圆角方框 + 勾选图标 + hover 行 | `HeadlessCheckbox`（原生 `CheckboxBase`）支持 `checked`/`value`/`defaultChecked`、`mixed`、`onChange`、Signal 受控/非受控、builder children（`HeadlessControlState`）；`HeadlessTriStateCheckbox` 支持 off/on/mixed（mixed→on）；示例自绘 18px 圆角框 + ✓ 缩放/淡入 | 勾选进/退场使用 `Show` + `enter/exit` 近似 IndicatorMotion；无 `CheckClosed` icon 库；`HeadlessCheckbox` 默认 unstyled（需 children 绘制） | `internal/gallery/headlessexamples/checkbox.go`、`headless/controls.go`（Checkbox/TriStateCheckbox） | `gallery_test.go`：初始 on（checked 像素 `#7747ff`）、点击/Space/Enter 切换、AccessByRole Checked/Mixed、背景像素变化；TriState mixed→on→off→Space on；`TestHeadlessRuntimeCapabilities`（mixed/checked/accessHidden/键盘事件） |
| 3 | **Checkbox Group** | `headless.CheckboxGroup(model, label)`；`Parent` 混合态 RoleCheckBox（mixed/全部选中/全部清除）；`Item` 独立 checkbox；示例 All files + 缩进三项，初始 Photos | `HeadlessCheckboxGroup`（`items`/`label`/`parentLabel`/`value` Signal 或 `defaultValue`/`onChange`/`renderParent`/`renderItem`）；父项 `CheckboxBase` + `mixed` 暴露 `aria-checked=mixed`，点击全部选中/清除，忽略 disabled；子项独立 `CheckboxBase`；默认自绘行/方框/✓/− | 未移植 mygoui `selection.Model[K]`（`Sync`/`CheckState`/`ToggleAllVisible`）与 `SyncDisabled` 模型，改为 `string[]` 值 + items；`renderParent/renderItem` 覆盖接口替代直接 `group.Parent/Item` 部件 | `internal/gallery/headlessexamples/checkboxgroup.go`、`headless/controls.go`（CheckboxGroupParts） | `gallery_test.go`：初始混合（access Mixed）、点击 All files 全选/清除、单项点击、Photos/Documents Space、最终 parent Checked；暗色下保留选择状态；`TestHeadlessRuntimeCapabilities`（accessMixed） |
| 4 | **Switch** | `headless.Switch(on, label)` → `SwitchBase`（RoleSwitch、Checked 样式、Space/Enter/点击）；自定义 38×22 track + 16px thumb，checked 时 justify end + accent + PositionMotion 160ms easeOut | `HeadlessSwitch`（原生 `SwitchBase`）支持 checked/value/defaultChecked/onChange/Signal、builder children；示例自绘 track/thumb、justify 切换、thumb 颜色与 `animate {duration:160, easeOut, oklab, colors, pose}` | MyGo 基础仅原生过渡；track 宽度/内距布局变化不保证像 PositionMotion 一样逐帧位移（近似）；无 `AccentText` 假名（使用 `accentForeground`） | `internal/gallery/headlessexamples/switch.go`、`headless/controls.go`（Switch） | `gallery_test.go`：初始 on、点击关（track 像素变化）、Space 开、Enter 关、AccessByRole RoleSwitch Checked；`TestHeadlessRuntimeCapabilities`（RoleSwitch + checked 信号） |
| 5 | **Toggle** | `headless.Toggle(on, label)` → `ToggleBase`（RoleToggleButton、Checked 样式、Space/Enter/点击）；示例 bg SurfaceHover、hover SurfacePressed、checked `Accent.Alpha(.22)` | `HeadlessToggle`（原生 `ToggleBase`）支持 checked/value/defaultChecked/onChange/Signal 与 `checked` 样式态；示例使用动态 Token `checked: { bg: alpha(accent,.22) }` + hover/pressed | 未暴露 `group-hover`/多选模型；视觉相同，动画 spring 由 MyGo 原生过渡 | `internal/gallery/headlessexamples/toggle.go`、`headless/controls.go`（Toggle） | `gallery_test.go`：初始 off、点击 on（背景像素变化）、Space off、Enter on、RoleToggleButton Checked；`TestHeadlessRuntimeCapabilities`（checked 样式像素 `#00ff00`） |
| 6 | **Toggle Group** | `headless.ToggleGroup(model, label, axis)` → `Row` `RoleGroup` + `Orientation` + `FocusGroup(axis)`；`Item` 为 RoleToggleButton、Checked、roving focus（箭头不改变选择，Space/Enter 切换）；示例 List/Grid/Board 单选 `DisallowEmpty` | `HeadlessToggleGroup`（`Row`/`Column` + `role=group` + `focusGroup`/`orientation`）支持 `mode=single/multiple`、`value` Signal/受控、`allowEmpty`、`defaultValue`、`onChange`、`items`/`renderItem`、`itemStyle`；单选默认不可清空 | 未实现 `NoLoop`（MyGo `FocusGroup` 默认环形）；未移植 `ToggleSignals`/`selection.Model`，改为 `string | string[]` 受控值；无 `selection.Model` 事件观测 | `internal/gallery/headlessexamples/togglegroup.go`、`headless/controls.go`（ToggleGroupParts） | `gallery_test.go`：点击 Grid、重复点击保持、Right 焦点到 Board（选择不变）、Space 选 Board、Home → List、Enter 选 List；暗色保留状态 |
| 7 | **Radio Group** | `headless.RadioGroup(value, label, children)` → `RadioGroup`（RoleRadioGroup、一个 Tab 停靠、箭头/Home/End 选择）；`RadioBase`（RoleRadio、Checked、箭头选中）；示例圆点 + 选中内圆点 IndicatorMotion | `HeadlessRadioGroup`（原生 `RadioGroup`/`RadioBase`）支持 `value` Signal/受控/`defaultValue`、`items`、`renderItem(item, {selected,value,select})`、`orientation`、`itemStyle`；示例 18px 圆框 + 10px 内圆点 enter/exit 缩放淡入 | 未提供直接 `<RadioBase>` TSX 子组件（由 `items + renderItem` 组合）；`select()` 编程选择可用；IndicatorMotion 近似；group 必须使用 string key | `internal/gallery/headlessexamples/radiogroup.go`、`headless/controls.go`（RadioGroup） | `gallery_test.go`：初始 Daily 选中、点击 Weekly、Down 选 No emails、Home/End、AccessByRole RoleRadioGroup/RoleRadio Checked；`TestHeadlessRuntimeCapabilities`（RadioBase/RadioGroup、箭头选择、checked 样式） |
| 8 | **Slider** | `headless.Slider(signal,label,{Min,Max,Step,Format,Orientation,...})`；`SliderBase` 指针拖动/箭头/Page/Home/End；`Track/Indicator/Thumb/Label/Value` 自定义部件；示例 65 默认、step1、`%.0f%%` | `HeadlessSlider` 组合 core `Slider`（原生 `SliderBase` + 适配器自绘 track/indicator/thumb，使用当前 `ui.Theme`/Palette Token）与可见 Label/Value 行；支持 `value` Signal/受控/`defaultValue`、min/max/step、orientation、format、showLabel/showValue、onChange、style/controlStyle/labelStyle/valueStyle | 未暴露 mygoui 的 `Track()/Indicator()/Thumb()` 独立子部件与自定义绘制钩子（当前由适配器用主题 Token 绘制圆角 track + accent thumb + thumb border）；未暴露 `Shift+Arrow` LargeStep/OnCommit/dragging 信号（依赖 SliderBase 默认步进）；`SliderBase` 的 thumb 视觉为合理近似 | `internal/gallery/headlessexamples/slider.go`、`headless/range_slider.go`（对照范围）、`headless/slider.go` | `gallery_test.go`：初始 65%、Right→66%、End→100%、Home→0%、指针点击中心→50%、AccessByRole RoleSlider；`TestHeadlessRuntimeCapabilities`（Slider 键盘/指针/受控信号） |
| 9 | **Toolbar** | `headless.Toolbar(label)` → `RoleToolbar` + `FocusGroup(axis)`；`Toggle`/`Button` 项；示例 Bold/Italic + Clear 按钮 + 粗体/斜体文本预览 | `HeadlessToolbar`（`Row`/`Column` + `role=toolbar` + `focusGroup`/`orientation`）支持 `label`、`orientation`、`disabled`、`children`；示例使用 `HeadlessToggle`/`HeadlessButton`、checked 背景、Bold/Italic 状态文本（`fontWeight` + `italic` 样式） | 未实现 mygoui `ToolbarOptions.NoLoop`、`Toolbar.Item` 自定义注册、Toolbar 溢出菜单/分组分隔线（`OverflowToolbar`）；`noLoop` prop 仅为 API 兼容占位；箭头/Home/End 由一个 Tab 停靠的 `FocusGroup` 提供 | `internal/gallery/headlessexamples/toolbar.go`、`headless/menu_toolbar.go` | `gallery_test.go`：初始 Bold on / Italic off、点击 Italic、Right→Italic→Clear、Space Clear 复位、Home→Bold、Enter Bold on、RoleToolbar/RoleToggleButton Checked；`TestStyleCheckedAndItalicCompile`（`italic` 样式编译） |

## 3. 实现与运行时缺口修复摘要

Controls 组需要的能力大部分由 MyGo 1.0 的原生 base（`ButtonBase`/`CheckboxBase`/`SwitchBase`/`ToggleBase`/`RadioGroup`/`RadioBase`/`SliderBase`）提供；mygo-tsx 之前没有暴露这些原语、事件对象、无障碍状态/样式态等。本次在运行时补齐（详见 gap register G17–G21）：

1. **核心 host 原语**（`packages/core/src/index.ts`、`index.d.ts`、`adapter/mygo/renderer.go`）：
   - `CheckboxBase`、`SwitchBase`、`ToggleBase`（保留 children，绑定 `checked` 信号并派发 change）。
   - `RadioGroup` + `RadioBase`（组内共享选择值，`watchNative` 派发 change）。
   - `Slider`（`SliderBase` + 适配器用 `Painter`/`ui.Theme` 绘制 track/indicator/thumb；监听 value change + Repaint）。
   - 新原语在 `TestHeadlessRuntimeCapabilities` 中验证角色、checked/mixed、键盘、指针、受控信号。
2. **受控值回写**（`packages/core/src/index.ts`）：原生 change 事件后清空 JS 侧对应 prop mirror，使受控模型（含“禁止清空”的单选 ToggleGroup）可把权威值写回原生控件；配套 `tick` 信号刷新。
3. **样式新增**（`adapter/mygo/style.go`）：`checked` 状态（`s.Checked`，用于 Toggle/Checkbox/Radio/ToggleGroup/Toolbar item/Box）与 `italic` 属性（`s.Italic`，Toolbar 示例文本）；DevMode 嵌套校验与编译测试在 `adapter_test.go::TestCompileStyleExtendedProperties`。
4. **通用无障碍/状态 props**（`adapter/mygo/adapter.go`/`renderer.go`）：`role`、`checked`、`mixed`、`accessSelected`、`accessExpanded`、`accessHidden`、`orientation`、`focusGroup`、`focusable`、`group`；映射到 MyGo `Role`/`Checked`/`AccessMixed`/`AccessSelected`/`Expanded`/`AccessHidden`/`Orientation`/`FocusGroup`/`Focusable`/`Group`。`TestHeadlessRuntimeCapabilities` 验证 group/checkbox mixed/switch/togglebutton/radiogroup/slider 角色与 `accessHidden`。
5. **键盘/指针/焦点事件**（`adapter/mygo/headless_helpers.go`）：`onKeyDown`（`{key, mods, repeat}`，观察型，返回 false 不吞键）、`onPointer`（`{kind, button, x, y, windowX, windowY, clicks, mods}`）、`onFocusChange`（`{value}`）；原语 `TestHeadlessRuntimeCapabilities` 验证 key/pointer/focus 载荷。
6. **主题 Token 增补**（`packages/mygoui-tsx/src/theme/tokens.ts`、`index.d.ts`）：增加 `Tokens.surfacePressed`（light/dark）以对齐 mygoui hover/checked 视觉；控件全部动态读 `Palette`，无硬编码组件色值。
7. **Headless 组件导出**（`packages/mygoui-tsx/src/headless/controls/*.tsx` + `headless/hooks.ts`/`utils.ts`/`types.ts`/`index.ts`、`index.d.ts`）：`HeadlessButton`、`HeadlessCheckbox`、`HeadlessTriStateCheckbox`、`HeadlessCheckboxGroup`、`HeadlessSwitch`、`HeadlessToggle`、`HeadlessToggleGroup`、`HeadlessRadioGroup`、`HeadlessSlider`、`HeadlessToolbar` 以及 `Headless` 命名空间对象；支持 TS/TSX props 类型与受控（Signal/`value`+`onChange`）和非受控（`defaultChecked`/`defaultValue`）用法。

8. **UIArc 样式层与 Token 增补**（`packages/mygoui-tsx/src/uiarc/*`、`theme/tokens.ts`、`index.d.ts`、`adapter/mygo/{style.go,renderer.go}`）：
   - `UIArcButton`/`UIArcCheckbox`/`UIArcTriStateCheckbox`/`UIArcCheckboxGroup`/`UIArcSwitch`/`UIArcToggle`/`UIArcToggleGroup`/`UIArcRadioGroup`/`UIArcSlider`/`UIArcToolbar`/`UIArcIcon` 及 `UIArc` 命名空间；`Button` 兼容 alias。
   - `Spacing`/`IconSizes`/`FocusRing` Token + 22 个内联 SVG 图标；Gallery Controls 9 页切换为 UIArc 展示。
   - 运行时 G26：`lineHeight`/`letterSpacing`/`fontFeatures`/`fontFamily`/`maxLines`/`wrap`/`cursor`/`placeholderColor` 样式属性（adapter + core 类型 + 测试）；G27：原生 Slider 轨道厚度 4→6px。详见 [`mygoui-tsx-uiarc-controls-alignment.md`](./mygoui-tsx-uiarc-controls-alignment.md)。

## 4. 仍存在的差异与平台限制（延后项）

- **NoLoop**：`HeadlessToggleGroup`/`HeadlessToolbar` 的 `noLoop` prop 目前仅接受不报错，MyGo `FocusGroup` 固定环形移动；Toolbar 溢出菜单、工具分组分隔线未实现（延后 G22）。
- **Selection model**：mygoui 的 `selection.Model[K]` / `ToggleSignals` / `SyncDisabled` / `CheckState` 没有移植为 TS 模型；TSX 以字符串键数组/单值 + `items`/`renderItem` 表达。`CheckboxGroup` 的 parent 混合状态、ToggleGroup 单选 `DisallowEmpty` 行为已对齐。
- **Slider 子部件**：mygoui 暴露 `Track()/Indicator()/Thumb()/Label()/Value()` 可自定义；本实现由原生 `SliderBase` + 适配器按主题 Token 绘制（G27 已将轨道厚度对齐 6px + 18px thumb），`HeadlessSlider`/`UIArcSlider` 提供样式 props 与内置 Label/Value 行，未暴露 Go 式部件对象；Shift+Arrow、OnCommit/dragging 未透出（延后 G23）。
- **UIArc 皮肤与 Gallery 外壳视觉**：已按参考源码与截图对齐（见新文档），仍接受字体/平台差异、静态顶栏 Search/无 Appearance popover、代码块无语法高亮/复制、light 下 tray 与阶段底同色、额外 state 文案/Checkbox TriState 行、使用 accent 而非 Control.On 保留旧像素断言等；详见 [`mygoui-tsx-uiarc-controls-alignment.md`](./mygoui-tsx-uiarc-controls-alignment.md) §2/§5。
- **过渡动画**：`ContentTransition`（图标 morph/文本 morph）、`IndicatorMotion`/`PositionMotion` 的完整 MyGo 预设未透出；Controls 示例用 `enter`/`exit` + `animate`（spring 或 duration+easing）近似，并受 JS `reduceMotion` 影响按压/过渡时长；系统 reduced-motion 仍由 MyGo 原生处理（延后 G13/G24）。
- **键盘/焦点高级 API**：`onKeyDown` 为观察型，JS 不能消费按键或返回 true 阻断原生处理；没有 Ref/命令式 `Focus()`/`SetChanged()`；roving focus/激活全部由原生 base/FocusGroup 承担（延后 G25）。`onPointer` 同样不阻断原生行为。
- **无障碍覆盖**：通用 props 已覆盖 role/checked/mixed/selected/expanded/hidden/focusable/group/orientation/focusGroup；未暴露 `LabelledBy`/`DescribedBy`/`Range`/`Value`/`Step` 的任意元素绑定（原生控件自带 Range/Value/Step/Label），`Separator` 等仍为视觉组件（可显式 `role="separator"`）。
- **其他 12 组**：仅导航占位，未提前实现。

## 5. 本地验证证据

以下在 `D:\mygo-tsx` 本地实际执行（不触发 GitHub Actions）：

| 命令 | 结果 |
| --- | --- |
| `npm run test:core` | PASS：`core tests passed`（含新 host 描述符 `CheckboxBase`/`SwitchBase`/`ToggleBase`/`RadioGroup`/`RadioBase`/`Slider`） |
| `npm run test:mygoui` | PASS：`mygoui-tsx theme tests passed` |
| `npm run typecheck:examples` | PASS：`tsc -p tsconfig.json` 无错误（含 `packages/mygoui-tsx/src/theme/`、`components/`、`headless/` 及拆分后的 Gallery） |
| `npm run build:examples` | PASS：7 个示例构建成功；gallery `dist/ui.js` 135,740 bytes（多文件相对 import 由 esbuild 打包进单文件） |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | PASS：全部包 `ok` |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | PASS（本地执行，见交付报告） |
| `go vet ./...` / `gofmt -l .` | PASS：无输出 |
| `go test ./examples/mygoui-tsx-gallery -run TestGalleryHeadless -count=1 -v` | PASS：真实 CLI 构建 + `ui.NewTester` 920×700 + `DevMode: true`；覆盖 9 个 Controls 示例交互/键盘/受控信号/无障碍/像素/主题切换、占位页、Foundations 旧回归、清理统计归零 |
| `MYGO_TSX_GALLERY_WINDOW=1 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s` | PASS（Windows 实机，约 8.4s）：初始 Button 页、导航 Foundations、GPU capture 920×700、点击 Increment/主题/accent/loading、Quit 干净退出 |
| `go test . -run 'TestHeadlessRuntimeCapabilities|TestStyleCheckedAndItalicCompile' -count=1 -v` | PASS：新原语、事件、a11y、`checked`/`italic` 样式编译与像素 |
| **UIArc 对齐切片（本次）** `npm run test:core` / `npm run test:mygoui` / `npm run typecheck:examples` / `npm run build:examples` | PASS：core tests passed；theme tests passed（含 Spacing/IconSizes/FocusRing 断言）；tsc 无错误；7 示例构建成功（gallery `ui.js` 177,846 bytes） |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` / `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` / `go vet ./...` / `gofmt -l .` | PASS：全部包 ok；race 无数据竞争；vet/gofmt 无输出 |
| `CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryHeadless -count=1 -v` | PASS（约 2.1s）：在既有 9 页/占位/Foundations 覆盖上新增顶栏/tab/品牌/侧栏折叠与真实 Input 过滤、侧栏显隐、高亮像素、Button 图标像素、UIArc 代码块文案与截图证据（`gallery-button-light`、`gallery-code-light`、`gallery-checkbox-light`、`gallery-toggle-group-light`、`gallery-slider-light`、`gallery-toolbar-light/dark` 等） |
| `MYGO_TSX_GALLERY_WINDOW=1 CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s` | PASS（Windows 实机，约 2.6s）：初始树含新顶栏/侧栏标签、GPU capture 920×700、Increment/主题/accent、loading、Quit 干净退出 |
| 新增详情 | 见 [`mygoui-tsx-uiarc-controls-alignment.md`](./mygoui-tsx-uiarc-controls-alignment.md) §4 |

### Gallery 无头测试覆盖清单（`examples/mygoui-tsx-gallery/gallery_test.go`）

- 初始：标题、Appearance 状态、13 个分组导航标题及数量标签（Controls 9 / Inputs & Forms 7 / Pickers 4 / Disclosure & Navigation 4 / Overlays & Menus 10 / Display 5 / Workspace 10 / Collections 6 / Commands & Search 9 / Gestures & Drop 5 / Editing & Pickers 10 / Panels & Activity 5 / Motion 2）、Controls 9 页与占位页导航入口、Foundations 入口。
- Button：`Save draft`→`Saved`（disabled）+ Undo 点击/Space + Enter 保存 + Code/Preview 标签切换。
- Checkbox：checked 像素（Violet `#7747ff`）、点击/Space/Enter、AccessByRole `RoleCheckBox` Checked、取消后背景变化；`HeadlessTriStateCheckbox` mixed→on（aria-checked mixed→checked）→off→Space on。
- Checkbox Group：初始 Photos + parent Mixed、All files 全选/清空、单项点击、Photos/Documents Space、parent Checked。
- Switch：初始 on、track 像素随 off 变化、Space/Enter、RoleSwitch Checked。
- Toggle：checked 背景像素变化、点击/Space/Enter、RoleToggleButton Checked。
- Toggle Group：Grid 选择、重复点击保持、Right roving 焦点不改变选择、Space/Board、Home→List、Enter。
- Radio Group：RoleRadioGroup/RoleRadio、点击 Weekly、Down→No emails、Home/End、Daily 回选。
- Slider：初始 65%、Right 66%、End 100%、Home 0%、指针点击中心 50%、RoleSlider。
- Toolbar：RoleToolbar/RoleToggleButton、Italic 点击、Right→Italic→Clear、Space Clear 复位、Home→Bold、Enter Bold；`format: ...` 状态文本与 italic/bold 样式。
- 占位页：`Input` 页显示 `Progress: 9/86 ...`、TODO、占位说明。
- Foundations（旧覆盖保留）：Violet swatch 像素、Badge success/danger 区分、Kbd base/subtle 像素、横/竖 Separator 尺寸与像素、Spinner RoleProgress/18×18/Advance 旋转、Increment/disabled/loading 宽度与拦截、hover/pressed 颜色、light/dark 背景、Blue dark accent `#6ba3ff`、reduce-motion、切回 light；9 个 Controls 页在 dark/Blue 下重新挂载并校验状态标记与 checkbox `#6ba3ff` 像素。
- 清理：`ins.Close()` + `tt.Frame()` + `Done`；`Err()` 正常；`Stats().Nodes/Styles/Callbacks/PendingOps` 归零。
