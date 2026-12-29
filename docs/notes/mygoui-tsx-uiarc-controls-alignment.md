# mygoui-tsx UIArc 双层 + Gallery 外壳与 Controls 组视觉对齐记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 参考实现 | `Cyenoch/mygoui` v0.6.0（tag `v0.6.0` → commit `6347157e61fe2103cf151b6b5c0e9bf6e54df377`；MIT） |
| 参考源码 | `uiarc/tokens.go`、`uiarc/controls.go`、`uiarc/checks.go`、`uiarc/choices.go`、`uiarc/provider.go`、`uiarc/titlebar.go`、`uiarc/desktop.go`、`internal/gallery/{chrome.go,chrome_test.go,stage.go,doc_sections.go,headless.go}`、`internal/gallery/headlessexamples/*.go`、`docs/headless.md` |
| 对齐范围 | Headless / UIArc 双层拆分；UIArc Token/基础样式/图标；Gallery 顶栏+侧栏+页面结构；Controls 组 9 个示例页（Button、Checkbox、Checkbox Group、Switch、Toggle、Toggle Group、Radio Group、Slider、Toolbar） |
| 不在范围 | 其余 12 组 / 77 页保持导航占位；未新增组件组实现 |
| 交付位置 | `packages/mygoui-tsx/src/{uiarc,theme,headless,components}/`、`packages/mygoui-tsx/index.d.ts`、`packages/mygoui-tsx/{README,NOTICE}.md`、`examples/mygoui-tsx-gallery/src/`、`adapter/mygo/{style.go,renderer.go,adapter_test.go}`、`packages/core/index.d.ts`、`mygoui_runtime_support_test.go` |
| 关联文档 | [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)、[`mygoui-tsx-controls-parity.md`](./mygoui-tsx-controls-parity.md)、[`mygoui-tsx-slice-validation.md`](./mygoui-tsx-slice-validation.md)、[`../../packages/mygoui-tsx/README.md`](../../packages/mygoui-tsx/README.md)、[`../../examples/mygoui-tsx-gallery/README.md`](../../examples/mygoui-tsx-gallery/README.md) |

## 1. 完成项

### 1.1 Headless 与 UIArc 双层拆分

- **Headless 行为层**（`src/headless/controls/*.tsx` + `hooks.ts`/`utils.ts`/`types.ts`）继续保持行为/状态/键盘/焦点/无障碍语义：
  - 受控/非受控 Signal、`checked`/`value`/`defaultChecked`/`onChange`、`disabled`、`role`/`checked`/`mixed`/`orientation`/`focusGroup` 等 props 全部保留。
  - 清理固定外观：`HeadlessCheckboxGroup` 默认只渲染未样式化的 `CheckboxBase + Text`（不再内置 18px 色块/圆角/hover 颜色），`HeadlessSlider` 默认只保留方向/gap/w fill 结构（不再内置 `maxW:360`/`px:10`/`control focused 背景`/字体色），`HeadlessToggleGroup`/`HeadlessRadioGroup`/`HeadlessToolbar` 移除默认颜色动画；`renderParent`/`renderItem`、`style`/`controlStyle`/`labelStyle`/`valueStyle` 透传保留。
  - 导出与 `Headless` 聚合对象不变，既有 Headless 行为测试全部通过。
- **UIArc 样式层**（`src/uiarc/`，独立入口、命名导出 + `UIArc` 命名空间）：
  - 组件：`UIArcButton`、`UIArcCheckbox`、`UIArcTriStateCheckbox`、`UIArcCheckboxGroup`、`UIArcSwitch`、`UIArcToggle`、`UIArcToggleGroup`、`UIArcRadioGroup`、`UIArcSlider`、`UIArcToolbar`、`UIArcIcon`；聚合对象 `UIArc = { Button, Checkbox, TriStateCheckbox, CheckboxGroup, Switch, Toggle, ToggleGroup, RadioGroup, Slider, Toolbar, Icon }`（`UIArc.Button` 已在 Gallery 顶栏 `Toggle motion` 实际使用并构建/测试）。
  - 每个 UIArc 控件内部组合对应 `Headless*`（不重复实现键盘/焦点/a11y），只有默认外观/变体/状态/动效采用 Token；`style`/props 可覆盖默认外观。
  - 向后兼容：`Button` / `ButtonProps` 导出保留为 `UIArcButton` / `UIArcButtonProps` 别名；`Button` 新增 `leading`/`trailing`/富 children 槽位；`src/components/button.tsx` 仅 re-export。
  - 公共样式辅助：`src/uiarc/styles.ts`（`uiarcMotion`、`uiarcIndicatorMotion`、`uiarcOptionRow`、`uiarcMarkStyle`、`uiarcFocusVisible`、`uiarcTrayStyle`、`uiarcTrayItemStyle`）；`index.d.ts` 完整同步类型（含 `UIArcIconName/Size/Tone`、`UIArc*Props`、`UIARC_ICONS`、`UIArc` 命名空间）。
- **内联 SVG 图标**（`src/uiarc/icons.tsx`，不依赖外部图标字体/网络）：
  - `UIARC_ICONS` 提供 Save、Check、Minus、RotateCcw、Search、SlidersHorizontal、Sun、Moon、ChevronRight/ChevronDown、X、PanelLeftClose/Open、Eye、Code、Bold、Italic、Underline、List、LayoutGrid、Kanban、Brand 共 22 个 24×24 视图盒图标；`stroke="currentColor"` 跟随父级文字色，`Brand` 使用固定彩色 `<svg>` 由核心 `Svg`（`ui.Image`）保留彩色。
  - `UIArcIcon` 支持 `name`/反应式 `svg`、`size`（数字或 `IconSizes` 名）、`tone`（inherit/foreground/secondary/muted/accent/accentForeground/danger/success/warning/inverse）、`label`；未命名时 `accessHidden` 装饰隐藏。已在 Button（Save→Check、RotateCcw）、顶栏（Sun/Moon、Search、PanelLeftClose/Open、Brand）、侧栏 Chevron、Preview/Code tabs（Eye/Code）、代码块（Code）中使用。
  - 归属更新：`packages/mygoui-tsx/NOTICE.md` 补充 Lucide 兼容 24×24 stroke 图标（ISC/MIT）说明。

### 1.2 UIArc Token / 基础样式补齐

- 按 `uiarc/tokens.go` 复核保留：Oklch 12 级中性色与 8 accent 明暗表、语义 Token（Background/Surface*/Border*/Text*/Accent*/Focus/Tones/Shadows/Control）、`Radii`、`ControlHeights`、`TypeScale`（字号/字重/tracking/leading）、`MotionTokens`。`ControlTokens.On/Glyph/Track/TrackHover/Thumb/ThumbOn/Fill/OnSubtle/ThumbShadow` 在 `theme/tokens.ts` 已有。
- 新增 Token（`theme/tokens.ts` + `index.d.ts` + `test/theme.test.mjs`）：
  - `Spacing`（`none 0 / xxs 2 / xs 4 / sm 6 / md 8 / lg 12 / xl 16 / xl2 20 / xl3 24 / xl4 32 / xl5 48`）；
  - `IconSizes`（`xs 12 / sm 14 / md 16 / lg 18 / xl 20 / xl2 24`）；
  - `FocusRing`（`width 2 / offset 2`，同步 `nativePalette.focusRingWidth/Offset` 与 `focus` 颜色）；
  - `Tokens.spacing/icons/focusRing` 挂到 `Palette` 对象，供组件/页面背景读取。
- 交互态/过渡：UIArc 控件统一使用声明式 `hover/pressed/focused/focusVisible/checked/disabled` + `animate`（spring snappy 颜色/pose/opacity/shadow；indicator 160ms easeOut；`reduceMotion` 时停用位移/时长）；按钮按压 scale 0.97（reduceMotion 为 1）；原生焦点环来自 `ThemeProvider.palette`（2px focus / offset 2）。
- 运行时缺口修复（G26）：
  - `adapter/mygo/style.go` 新增样式属性：`lineHeight`（≥0 倍率）、`letterSpacing`（DIP tracking）、`fontFeatures`（OpenType tags，如 `tnum`）、`fontFamily`（如 `monospace`）、`maxLines`（非负整数）、`wrap`（Row 多行布局）、`cursor`（`pointer/default/text/move/ew-resize/...` 白名单）、`placeholderColor`（原生 Input 占位色）。均支持在基础样式与状态中编译（`styleModeState` 同样生效），非法值结构化报错。
  - `packages/core/index.d.ts` `StyleSpec` / `ConstantStyleSpec` 同步字段。
  - 适配器 Slider 原生绘制轨道厚度从 4px 调整为 6px（对齐参考 SliderTrack 高度 6、radius 3；thumb 保持 18px + 2px Background 边框）。
  - Gallery 代码块/API 表用 `fontFamily:"monospace"`、`lineHeight`、`fontFeatures:"tnum"`；页标题用 `letterSpacing:-0.9`/`lineHeight:1.15`；`cursor:"pointer"` 用于按钮/导航/选项；`wrap:true` 用于 Header/API 等；`placeholderColor` 修复侧栏搜索浅色占位不可见。
  - 回归测试：`adapter/mygo/adapter_test.go::TestCompileStyleExtendedProperties`（新字段合法值 + 11 个非法值拒绝）；根包 `mygoui_runtime_support_test.go::TestRuntimeTypographyAndLayoutStyles`（字距加宽、行高增高、wrap 换行、tnum/fontFamily/maxLines/cursor 挂载）。

### 1.3 Gallery 外壳视觉对齐

按 `internal/gallery/chrome.go` / `uiarc/titlebar.go` / `uiarc/desktop.go` 重写 `App.tsx`、新增 `TopBar.tsx`、重写 `Sidebar.tsx`：

- **顶栏**（52px + 1px 底边框，`background` 底色，与参考 TitleBar 53px/边框一致）：
  - 左侧：侧栏折叠图标按钮（`Toggle sidebar`，PanelLeftClose/Open 16px）、品牌按钮（彩色 inline SVG 标记 22×19 + `mygoui-tsx Gallery` 15px Medium letterSpacing -0.35 + `UIArc` Badge）、`Headless` / `UIArc` 分栏 tabs（34px 高、radius 9、active `SurfaceMuted` + `Foreground`，非 active `TextSecondary` + hover）。
  - 右侧：Search 触发外观（150×34、radius 10、1px Border、Search 14px 图标 + `Search` + `Kbd subtle Ctrl K`，深色用 SurfaceMuted 底）、主题切换图标按钮（Sun/Moon 16px，34×34、radius 10）、`Next accent` / `Toggle motion` 紧凑 Secondary 小按钮（34px 高、radius 10、13px Medium）。保留 `Toggle theme` / `Next accent` / `Toggle motion` 可访问标签，兼容旧查询/真实窗口 smoke。
  - 去掉旧版占空间的大 hero 标题/副标题；状态行 `theme: light / accent: Violet / reduce-motion: off` 移到侧栏 footer。
- **侧栏**（248px，`background` 底色 + 1px 右分隔线，对齐参考 248px / Border）：
  - 顶部搜索头：Search 14px 图标 + 真实可用 `Input`（`Filter Headless`，label/placeholder，radius 10、34px 高、`placeholderColor`、可输入过滤 page title/id/group title） + 右侧可见数量（11px `tnum`，过滤时动态变化）。
  - 搜索过滤会自动展开/隐藏分组与页面；`Show` 仅渲染匹配项；查询非空时右侧显示 22px `Clear filter` 图标按钮（X 12px），点击清空恢复全部导航。
  - 分组：`UIArcIcon ChevronRight` 旋转（open 90°）+ 12px Medium `TextMuted` 标题 + 右侧 12px `tnum` 计数（不再用绿色 Badge，改为参考的紧凑计数）；点击分组头折叠/展开，默认打开 Controls、Inputs & Forms、Pickers、Disclosure & Navigation、Overlays & Menus、Display（与 `headlessCategories` 的 `Open: true` 一致），其余默认折叠；保留 `nav-group-<title>`、`nav-count-<id>` 标签。
  - 页面行：30px 高、px 10、radius 8、14px；当前页 `SurfaceMuted` 底 + `Foreground` + 500 字重，其余 `TextSecondary`/400 + hover `SurfaceHover`；未实现页右侧 10px `TODO` 标记；保留 `nav-<id>` / `nav-foundations` 标签。
  - footer：1px `BorderSubtle` 上分隔 + 11px `TextSecondary` 状态行 + 11px `TextMuted` `v0.3.0 · MyGo beta.17 · UIArc layer`。
- **页面结构**（`ControlsPage` / `PreviewTabs` / `CodeBlock` / `ApiTable` / `KeyboardTable` / `SectionTitle` / `PlaceholderPage` / `FoundationsPage`）：
  - 内容列 `maxW:860`、居中、`pt:28 / pb:56 / px:28 / gap:28`（参考 stageMaxWidth 860 / docSectionGap 32 的 920 窗口适配版）。
  - 头部：12px Breadcrumb（`Headless / Controls / <page>`）+ 32px 标题（500、letterSpacing -0.9、lineHeight 1.15）+ 15px 摘要（lineHeight 1.5、maxW 680）。
  - Preview/Code：下划线 tabs（Eye/Code 14px 图标 + 14px Medium 标签 + 2px Foreground 底条，h38）替代旧 pill tabs；Preview 卡片 `radius:22 / minH:240 / p:28 / border:1`，light `SurfaceMuted`，dark `mixOklab(Background, Surface, .65)`（同参考 `stage.go`）；Code 页签为带文件名/语言/`UIArc` Badge 的代码块卡片（等宽字体 12.5、lineHeight 1.55、行号 11.5 `TextMuted`、header 1px 下分隔），caption 为 `Equivalent TSX (mygoui-tsx UIArc)`（替换原 Headless 文案并同步测试）。
  - API reference：22px 标题（500、letterSpacing -0.5、lineHeight 1.25）；表 `radius:16 / border:1`、header `SurfaceMuted` 11×14 + 1px `BorderSubtle` 行分隔；Prop 12.5px 等宽 Medium Foreground；Type/Default 为 `SurfaceMuted` + `BorderSubtle` 圆角 6 代码 pill（12px 等宽，Default muted）；Description 14px lineHeight 1.48。
  - Keyboard interactions：`radius:16` 卡片内逐行分隔，按键按参考 `strings.Fields` 语义拆成 `Kbd` 键帽（`or`/`+`/`/` 为 muted 文本，190px 键帽列 + wrap），描述 14px lineHeight 1.45。
  - Accessibility：22px 标题 + 4px 风格 `•` 要点 + 14px lineHeight 1.55；Related：Badge small 行 wrap。
  - Placeholder 页复用同一头部/面包屑与 22px 圆角卡片结构，保留 `TODO`、`Progress: 9/86 ...` 与原文案。
  - Foundations 页切换为新头部/面包屑与紧凑 Token 色板/Badge/Inline/Button 回归区块，保证 920×700 内旧测试控件可点击。

### 1.4 Controls 组 9 个示例页（UIArc 外观）

所有页面预览均从 `Headless*` 切换为 `UIArc*`（行为/信号/无障碍仍由 Headless 层提供），代码片段同步更新：

| # | 示例 | UIArc 页面实现 / 对齐视觉（对照 `headlessexamples/*.go` + `uiarc/{controls,checks,choices,numeric}.go`） |
| --- | --- | --- |
| 1 | **Button** | `UIArcButton` primary + leading `UIArcIcon`（`saved ? Check : Save` 16px accentForeground）+ `text` Save draft→Saved，禁用后 0.45 opacity；Undo ghost + `RotateCcw` 16px：h40/minW130/px18/radius20/600 字重，accent 底/hover accentStrong；Undo radius9 bg SurfaceHover/hover SurfacePressed；保留按压 scale .97（reduceMotion=1）、Enter/Space/click、`saved:` 状态行。 |
| 2 | **Checkbox** | `UIArcCheckbox` + `UIArcTriStateCheckbox`（保留旧 TriState 回归项）：行 gap9/p7/px9/radius8 对齐 headlessexample；18px radius5 box 未选透明底 + TextMuted 边框，选中/混合 accent 底 + accent 边框，内联 `Check`/`Minus` 14px accentForeground 带 enter/exit 缩放淡入；`markLabel` 保留 `checkbox-box`/`tristate-box` 像素查询。 |
| 3 | **Checkbox Group** | `UIArcCheckboxGroup`：`HeadlessCheckboxGroup` 行为 + UIArc 父/子行（gap9/p7/px9/radius8 + hover SurfaceHover，18px box + All files 混合 Check/Minus、indent 18），保留 `RoleCheckBox All files` Mixed/Checked 与 `selection:` 状态。 |
| 4 | **Switch** | `UIArcSwitch`：38×22 p3 radius11 轨道，thumb 16px radius8；未选 TextMuted 底 + Background thumb，选中 accent 底 + accentForeground thumb，justify start/end + 160ms easeOut oklab 过渡（reduceMotion 0ms）；`trackLabel="switch-track"` 保留像素查询与 Space/Enter/click。 |
| 5 | **Toggle** | `UIArcToggle`：alignSelf start / px12 py7 / radius8 / bg SurfaceHover、hover SurfacePressed、pressed scale .98（reduce=1）、checked accent alpha .22，Text label；保留 RoleToggleButton checked 与像素断言。 |
| 6 | **Toggle Group** | `UIArcToggleGroup`：segmented tray（gap4 p4 radius12 bg SurfaceHover、alignSelf start）+ 项 px12 py7 radius8 透明底、hover SurfacePressed、checked accent alpha .22、spring 颜色/pose；保留单选不可清空（AllowEmpty=false）、roving focus、Space/Enter/Home/End 与 `view:` 状态。 |
| 7 | **Radio Group** | `UIArcRadioGroup`：行 gap9/p7/px9/radius8 hover；18px 圆环 p3 border1 TextMuted→accent，选中内点 10px radius5 accent 带 enter/exit 0.5 缩放淡入（exit 160 easeOut / reduce 0）；保留 RoleRadioGroup/RoleRadio、箭头/Home/End 与 `digest:` 状态。 |
| 8 | **Slider** | `UIArcSlider`：根 maxW360 px10 gap8；control h36 radius8 focused SurfaceHover；label 600 Foreground、value TextMuted；原生 `SliderBase` 绘制 6px 轨道（SurfacePressed/accent）+ 18px accent thumb + 2px Background 边框；保留 RoleSlider/`volume: 65%`/键盘/指针拖动。 |
| 9 | **Toolbar** | `UIArcToolbar` tray（gap4 p4 radius12 bg SurfaceHover）+ `UIArcToggle` Bold/Italic / `UIArcButton` ghost Clear 共用 tray 项样式（px12 py7 radius8 透明底、hover SurfacePressed、checked accent alpha .22、pressed scale .98）；`Field notes` 18px 粗/斜体随状态切换 + `format:` 状态。 |

## 2. 参考截图对照与差异

同窗口尺寸 920×700、同主题（light/dark + Violet / dark Blue）下，`TestGalleryHeadless` 用 `ui.NewTester` 生成 PNG（临时目录，不提交）；本次实际查看的截图路径为 `C:\Users\admin\AppData\Local\Temp\mygoui-uiarc-evidence\`：

| 截图 | 主题/页面 | 结构/颜色/间距核对 |
| --- | --- | --- |
| `gallery-button-light.png` | light / Button | 53px 顶栏、248px 侧栏、右侧 divider、面包屑/32px 标题/15px 摘要、下划线 tabs、radius22/minH240 预览卡、accent 主按钮 + Save 图标、Undo RotateCcw 图标、API 表头/代码 pill/hover 样式与参考阶段卡片一致；相关/键盘/无障碍区块在下方顺序一致。 |
| `gallery-code-light.png` | light / Button Code | 代码块卡片 radius16、header `button.tsx` + `tsx` + `UIArc` Badge、1px 分隔、等宽行号与代码；长行按卡片宽度换行（参考为代码块横向滚动/复制按钮，见差异）。 |
| `gallery-checkbox-light.png` | light / Checkbox | 18px accent 选中框 + 白色 Check SVG、TriState Mixed 的 Minus；行左对齐/间距/状态文案正常；额外 TriState 行保留回归覆盖（参考单 Checkbox 示例无此行）。 |
| `gallery-toggle-group-light.png` | light / Toggle Group | 分段 tray List/Grid/Board 布局、间距与 active 选中态（交互后变 accent tint）；light 下 tray 底色 SurfaceHover 与阶段底 SurfaceMuted 同为 N[2] 故托盘边视觉较弱（与 Token 定义一致，dark 更明显）。 |
| `gallery-slider-light.png` | light / Slider | 360px 内的 6px 轨道 + accent 填充 + 18px 圆 thumb + 2px 白边；下方 Volume/65% 行与状态行；焦点/控件高度 36。 |
| `gallery-toolbar-light/dark.png` | light+dark / Toolbar | tray radius12、Bold/Italic checked accent tint、Field notes 粗/斜体、状态行；dark 下 tray/checked 对比清晰。 |
| `gallery-foundations-light/dark.png` | light+dark / Foundations | 旧 5 组件与 Token 色板全部保留；新页头/面包屑与暗色主题 (Violet) 切换色板正确。 |
| `gallery-controls-dark.png` | dark Blue / Checkbox | 深色背景 `mixOklab(Background, Surface, .65)`、checkbox 选中像素 `#6ba3ff`（accent 而非 Control.On `#3b82f6`，为保留既有像素断言采用 `Palette.accent`）。 |

### 已接受的差异 / 平台与实现边界

- **字体/平台**：Windows 上 MyGo 默认字体回退与参考截图（Go 同机也可能因版本 `v1.0.0-beta.17` 与参考窗口差异）细微字形宽度不同；代码块使用 `fontFamily:"monospace"`，字号/行高/tracking 按 Token 对齐，但无代码高亮、复制按钮/Toast、横向滚动条（长 TSX 行换行显示）。
- **品牌与顶栏**：参考使用官方 `MyGo` 彩色标记 + UI 徽标 + 命令面板 Search 按钮/Appearance popover + GitHub/Tooltip；本项目用自绘 `Brand` inline SVG + `mygoui-tsx Gallery` + `UIArc` Badge，保留原 `Toggle theme`/`Next accent`/`Toggle motion` 三个可访问控件（无 popover/density/reveal 选项/GitHub 按钮），顶栏 Search 为静态外观，真实可用过滤在侧栏（原生 `Input`，而非 UIArc `SearchInput`；MyGo `Input` 外观与参考 SearchInput 略有差异）。
- **额外回归元素**：为保留旧测试查询，部分页面保留参考 headlessexample 没有的状态文本行（`saved:`、`checkbox:`、`tri-state:`、`switch:`、`toggle:`、`view:`、`digest:`、`volume:`、`format:`）和 Checkbox 页的 TriState 行；它们使用统一 stateStyle（12px TextMuted）置于预览左下，不改变主示例的视觉层级。
- **Toggle/Toolbar 托盘**：light 下 SurfaceHover 与 SurfaceMuted 同为 N[2]，托盘与预览卡底色相同而边界几乎不可见（Token 忠实移植）；hover/pressed/checked 仍有明确反馈。参考 `ToggleGroup/Toolbar` 还支持 `NoLoop`、溢出菜单/分组分隔线（延后 G22）。
- **Slider**：轨道/指示器/thumb 由原生适配器按 Theme/Palette 绘制（厚度 6px、18px thumb 对齐参考），未暴露 mygoui `Track()/Indicator()/Thumb()` TSX 部件、`OnCommit`/`dragging`/Shift+Arrow（延后 G23）；focus 背景为 control 层 `focused` state。
- **图标**：覆盖本次 Gallery/Controls 所需 22 个 inline Lucide 兼容图标；MyGo `Icon` 对固定 fill 图标会用 currentColor 单色化，故彩色 `Brand` 用核心 `Svg`（`ui.Image`）渲染；未引入完整 mygoicons/lucide 库。
- **动画**：使用 enter/exit + animate spring/eased 近似参考的 `ContentTransition`/`IndicatorMotion`/`PositionMotion`（无图标 morph/共享文本变形）；JS `Appearance.reduceMotion` 仍只驱动 scale/时长，不接管 MyGo 原生 MotionSystem（G13/G24）。
- **控件状态细节**：Switch 采用 38×22/p3/thumb16（headlessexample 视觉）而非 `uiarc/checks.go` 的 42×24/thumb18；Checkbox/Toggle/Toolbar checked 使用 `Palette.accent` alpha（保留既有像素断言与 headlessexample 配色）而非 `Control.On`；Button 页面主按钮以 accent 覆写 UIArc `primary`（参考按钮为自定义 `#5945D8`，这里用主题 accent 而非硬编码 hex，随 accent 切换）。
- **侧栏**：分组默认展开集合按 `headlessCategories` 的 `Open: true`（6 组），其余折叠；页行没有参考的 typeahead/keyboard tree 语义（仍是可点击 `ButtonBase` 列表 + 折叠头），底部状态行保留两行（参考为单行版本号）；无缩放控件/Inspector/右侧 TOC/列表滚动渐隐。
- **其他 12 组**：仍为占位页（`TODO` + `Progress: 9/86`），只对齐外壳/页头/卡片视觉。

## 3. 运行时缺口修复摘要（详见 Gap Register）

| 编号 | 能力 | 实现 | 证据 |
| --- | --- | --- | --- |
| G26 | `lineHeight`/`letterSpacing`/`fontFeatures`/`fontFamily`/`maxLines`/`wrap`/`cursor`/`placeholderColor` 样式属性 | `adapter/mygo/style.go` 编译为 MyGo `s.LineHeight/LetterSpacing/Font/FontFeatures/MaxLines/Wrap/Cursor/PlaceholderColor`；`packages/core/index.d.ts` 类型同步；非法值（负行高/非整数 maxLines/空 fontFamily/未知 cursor/非法 placeholderColor 等）在 DevMode 报错 | `adapter/mygo/adapter_test.go::TestCompileStyleExtendedProperties`；`mygoui_runtime_support_test.go::TestRuntimeTypographyAndLayoutStyles`（字距宽度、行高高度、wrap 行高、tnum/cursor 挂载）；Gallery 截图与 `TestGalleryHeadless` |
| G27 | Slider 轨道厚度对齐参考 SliderTrack 6px | `adapter/mygo/renderer.go` Slider `thTrack 4→6`（thumb 18px + 2px Background 描边不变） | `gallery-slider-light.png` 证据；`TestGalleryHeadless` slider 键盘/指针/像素区域交互；根 `TestHeadlessRuntimeCapabilities` Slider |

## 4. 测试与本地验证证据

均在 `D:\mygo-tsx` 本地执行，**未运行/触发/等待 GitHub Actions CI**：

| 命令 | 结果 |
| --- | --- |
| `npm run test:core` | PASS：`core tests passed`（未改 core 运行时宿主；core host 描述符仍通过） |
| `npm run test:mygoui` | PASS：`mygoui-tsx theme tests passed`（新增 Spacing/IconSizes/FocusRing 与 Palette token 断言） |
| `npm run typecheck:examples` | PASS：`tsc -p tsconfig.json` 无错误（含新 `src/uiarc/**`、`index.d.ts`、Gallery 拆分文件） |
| `npm run build:examples` | PASS：7 个示例全部构建；gallery `dist/ui.js` 177,846 bytes（UIArc 命名空间/图标/页面源码打包进单文件） |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | PASS：全部包 `ok`（含 adapter/mygo、根包、compiler、examples，gallery 2.0s） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | PASS：全部包 `ok`，无数据竞争报告 |
| `go vet ./...` / `gofmt -l .` | PASS：无输出 |
| `CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryHeadless -count=1 -v` | PASS（约 2.1s）：真实 CLI 构建 + `ui.NewTester` 920×700 + `DevMode: true`；覆盖 13 组 / 86 页导航与数量、顶栏/tab/品牌标记、侧栏折叠/展开、真实 Input 输入 `Motion` 过滤 + 点击 `Clear filter` 清空、侧栏显示切换、当前页高亮像素、Button Save 图标像素、9 个 UIArc Controls 页交互/键盘/受控 Signal/无障碍/像素/主题切换、Preview/Code（UIArc 代码块）、占位页、Foundations 旧回归、dark + Blue + reduce-motion、Close 统计归零 |
| `MYGO_TSX_GALLERY_WINDOW=1 CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s` | PASS（Windows 桌面实机，约 2.6s）：窗口发现 65ms、初始 920×700 GPU 截图、点击 Increment/Toggle theme/Next accent、Start/Stop load、菜单 `Gallery → Quit` 干净退出 |

### 新增/更新的测试断言摘要

- `TestGalleryHeadless`：
  - 保留：初始 `mygoui-tsx Gallery`、`theme: light / accent: Violet / reduce-motion: off`、`saved: no`、摘要、13 组导航 `nav-group-*`/`nav-count-*`、Controls 9 页与占位页/Foundations 交互与无障碍/像素断言、dark + Blue + reduceMotion 全 Controls 页重挂载与 checkbox `#6ba3ff` 像素、Close 统计归零。
  - 新增：`gallery-topbar` / `brand-mark` / `tab-Headless` / `tab-UIArc` / `sidebar-divider` / `nav-filter-count` 存在；当前页高亮像素与侧栏背景不同；Controls 折叠隐藏 `nav-button` 再展开恢复；Motion 组默认折叠；`Filter Headless` 输入 `Motion` 后 `nav-motion-group` 出现且 `nav-button`、`nav-context-actions` 隐藏（确认完整查询生效），点击 `Clear filter` 后恢复；`Toggle sidebar` 隐藏/恢复侧栏；按钮 leading Save SVG 图标在按钮左侧区域至少有 4 个浅色像素；Code tab 文案 `Equivalent TSX (mygoui-tsx UIArc)` + `UIArcButton`；截图证据新增/更新 `gallery-button-light`、`gallery-code-light`、`gallery-checkbox-light`、`gallery-toggle-group-light`、`gallery-slider-light`、`gallery-toolbar-light/dark`。
- `packages/mygoui-tsx/test/theme.test.mjs`：新增 `Spacing`/`IconSizes`/`FocusRing` 值及 `Palette` 上引用一致断言。
- `adapter/mygo/adapter_test.go`：扩展样式合法字段与非法字段拒绝列表。
- `mygoui_runtime_support_test.go::TestRuntimeTypographyAndLayoutStyles`：新样式属性的真实渲染几何断言（`w:"fit"` 下 letterSpacing 加宽、lineHeight 增高、wrap 行高 >30）。

## 5. 仍存在的差异与后续

- **G12 剩余**：`margin` 等布局简写/`textAlign`/更多文本属性仍未添加（换行/字距/行高/tnum/等宽/placeholder/cursor 已由 G26 补齐）；必要时按 G26 模式继续补。
- **G13/G24 motion**：JS `Appearance.reduceMotion` 未接入 MyGo MotionSystem；无限循环/关键帧与 `ContentTransition`/`IndicatorMotion` 完整预设仍延后（目前用 enter/exit + animate spring/ease 近似；Spinner 原生旋转）。
- **G15 无障碍**：任意元素的 `LabelledBy`/`DescribedBy`/`Range`/`Value`/`Step` 仍走原生控件；`Separator` 仍可显式 `role="separator"`；Button loading spinner 合并 leaf。
- **G16**：`compiler.LoadTSX` 仍未内嵌 `mygoui-tsx`；Gallery 用 `@mygo-tsx/cli build` 真实构建。
- **G22/G23/G25**：ToggleGroup/Toolbar `NoLoop` 仍忽略、无溢出菜单/分组；Slider 未暴露 `Track/Indicator/Thumb` 可组合部件、`OnCommit`/`dragging`/Shift+Arrow；`onKeyDown` 为观察型不可消费、无 Ref/命令式 `Focus()`/`SetChanged()`。侧栏折叠/过滤/键盘导航为 UIArc Gallery 层自行实现，未引入通用 tree/keyboard 控件。
- **Gallery 未做的参考外围功能**：Appearance popover（density/reveal/theme transition 预设）、Search command palette、Preview viewport/全屏/Reset、代码块复制/语法高亮/Toast、GitHub 按钮/Tooltip、缩放/Inspector/右侧 TOC、真实 `ThemeScope` 嵌套；其余 12 组仍占位。
- **图标/品牌**：仅本次所需的 22 个内联 SVG；如需完整图标库可后续新增 `uiarc/icons` 分文件导出，保持无外部字体/网络依赖。

## 6. 滚动条补充（2026-12-28 扩充，G29）

本轮把 Gallery 根 Column 高度改为 `windowSize()` 绑定窗口（修复 `h:"fill"` 退化为内容高度导致 ScrollView 无法滚轮滚动），并在主内容 `gallery-main`、侧栏 `gallery-nav-scroll`、抽屉 Sidebar、代码块 `code-scroll` 启用原生 `ScrollView keepScrollbars` 可见滚动条与 6px thumb/10px track；`CodeBlock` 改为独立 ScrollView（`maxH`）。Controls 9 页与新 30 页页面内容都受益：长 API reference/Keyboard/Accessibility/Related 页面主区独立滚动，侧栏保持固定，代码长块可独立滚动，窄窗抽屉内也可滚动。补充证据：`scroll_test.go::TestGalleryScrollAreas`、`TestGalleryCompactDrawerScroll`、`Mygoui_runtime_support_test.go::TestRuntimeScrollViewKeepScrollbars`、`TestRealWindowGallery` 新步骤；详细见 [`mygoui-tsx-components-expansion.md`](./mygoui-tsx-components-expansion.md)。
