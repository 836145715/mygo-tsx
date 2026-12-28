# mygoui-tsx Gallery 滚动条修复 + 30 个新组件（Headless + UIArc）对照记录

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 参考实现 | `Cyenoch/mygoui` v0.6.0（tag `v0.6.0` → commit `6347157e61fe2103cf151b6b5c0e9bf6e54df377`；MIT），源码位于本机临时参考目录 |
| 参考范围 | `headless/{input,field,fieldset,form,input_number,input_otp,input_password,picker_*,disclosure,menu_nav,overlay_dialog,overlay,menu,menu_bar,toast,display}.go`、`uiarc/{inputs,form,pickers,navigation,overlay,display,feedback,scrollarea,numeric}.go`、`internal/gallery/{headless.go,pages_*.go,headlessexamples/*}` |
| 本轮改动 | 1) Gallery 滚动条与独立滚动修复（G29 + Gallery 根高度修复）；2) 30 个新 Headless + 30 个新 UIArc 组件 + 30 个 Headless 真实 Gallery 页 + 35 个 UIArc 页映射；3) 运行时补 G29/G30/G31；4) 测试 `TestComponentLabPages`（30 子测试）+ `TestGalleryScrollAreas` + `TestGalleryCompactDrawerScroll` + `TestGalleryNewComponentPages` + 真实窗口 smoke 扩展 |
| 进展 | Headless 已实现 **39/86**（Controls 9 + Inputs & Forms 7 + Pickers 4 + Disclosure & Navigation 4 + Overlays & Menus 10 + Display 5）；UIArc 已接入 **35/121** 页面（原 8 + 新 27 页映射）；Blocks 0/22、Screens 0/12、Icons 占位不变 |
| 关联文档 | [`CURRENT.md`](./CURRENT.md)、[`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)、[`mygoui-tsx-gallery-nav-responsive.md`](./mygoui-tsx-gallery-nav-responsive.md)、[`mygoui-tsx-uiarc-controls-alignment.md`](./mygoui-tsx-uiarc-controls-alignment.md)、[`packages/mygoui-tsx/README.md`](../../packages/mygoui-tsx/README.md)、[`examples/mygoui-tsx-gallery/README.md`](../../examples/mygoui-tsx-gallery/README.md) |

## 1. Gallery 滚动条与滚动体验

### 1.1 根因与修复

1. **根因 1：Gallery 根 Column 高度未绑定窗口**。`App.tsx` 根 `<Column style={{ h:"fill" }}>` 在 `ThemeProvider`/窗口根包装内没有可解析的高度约束，MyGo `s.Fill` 退化到内容高度，导致 `Row`/`ScrollView` 的 `h:"fill"` 都按内容高度布局（实测 `gallery-main` 高 1740、`page-content` 1203 均超过 920×700 窗口）。`ScrollView` 文档明确“as high as content where parent has room”；没有窗口高度约束时 viewport 高度等于内容高度，滚轮自然无法滚动，窗口只显示被裁剪的一部分。
   - 修复：`App.tsx` 根 Column 使用 `windowSize()` 驱动的 `h: vp.height()`（`() => vp.height()` 每次窗口/缩放变化自动更新）；侧栏 `Sidebar` 与主内容 `ScrollView` 的父级均 `h:"fill", minH: 0`，恢复真实视口约束（920×700 下 `gallery-main` 610px、`gallery-nav-scroll` 503px）。
2. **根因 2：MyGo 默认滚动条只在悬停/拖动/滚动闪烁时显示**。`ui.ScrollView()` 默认不启用 `KeepScrollbars`，桌面未开启 AlwaysShowScrollbars 时静止即不可见。
   - 运行时补 **G29**：`ScrollView` 新 props `keepScrollbars`（原生 `KeepScrollbars(true)`）与 `scrollbar`（`ScrollbarStyleSpec`：thumbWidth/trackWidth/minLength/radius/square/flush/track/thumb/hover/active）；`nativePalette` 新增 `scrollbar` 颜色（`t.textMuted`，随 light/dark 主题更新）。
   - 主内容 `gallery-main`、侧栏 `gallery-nav-scroll`、抽屉内复用同一 Sidebar 滚动区域、代码块 `code-scroll` 均启用 `keepScrollbars` + 定制 6px thumb/10px track（主区页面 padding ≥12px、侧栏 px10、代码区 px10+，滚动条位于容器右侧 10px 轨道内，不遮挡内容）；`CodeBlock` 改为独立 `ScrollView`（桌面 `maxH:320`，手机 `maxH:220`，随主题色滚动条）。
   - 抽屉模式复用 `Sidebar` 的 `ScrollView`，其高度由 drawer `h:"fill"` + Sidebar `minH:0` 约束，同样可滚且显示滚动条。

### 1.2 布局行为

- 侧栏与主内容独立滚动：`TestGalleryScrollAreas` 在 920×700 下滚主区（`tt.Scroll(...,0,240)`）验证 `page-content.Y` 下移/上移而 `nav-button.Y` 不变；滚侧栏验证 `nav-button.Y` 上移而主内容不变。
- 代码块 `code-scroll` 独立滚动：切到 Code tab，静止即有可见 thumb（右侧 8px 列非背景像素），滚轮后视口区域像素变化。
- 窄窗/抽屉：`TestGalleryCompactDrawerScroll` 在 640×480 打开 `sidebar-drawer`，验证 `gallery-nav-scroll` 位于抽屉内、静止滚动条可见、滚轮滚动导航项。
- 无横向溢出：`TestGalleryResponsiveLayout` 既有 900px 各断言保持通过；根高度变化后 1280/900/640/360 响应式测试全部通过。
- API 表：继续按 `<840` 堆叠卡片、桌面列布局 + 长描述 `noWrap:false` 换行；长页面由主 ScrollView 承载。

### 1.3 测试证据

- `mygoui_runtime_support_test.go::TestRuntimeScrollViewKeepScrollbars`：`keepScrollbars` + 自定义红色 thumb 在指针离开时静止渲染像素断言、`tt.Scroll` 后行位置变化；`TestCompile...`/`adapter_test.go::TestParseScrollbarStyle` 覆盖样式字段与非法输入。
- `examples/mygoui-tsx-gallery/scroll_test.go`：`TestGalleryScrollAreas`、`TestGalleryCompactDrawerScroll`。
- `examples/mygoui-tsx-gallery/smoke_test.go::TestRealWindowGallery`：Windows 真实窗口 opt-in smoke 新增 "new components, scroll, dialog and text input" 步骤，校验 `gallery-main` 高度不超过窗口、真实 wheel 事件滚动主区使 `page-title` 上移、缩放到 compact 抽屉模式仍可导航。

## 2. 新增 30 个组件清单（Headless + UIArc + Gallery）

所有组件均为**真实可交互**实现（非占位/空壳）：Headless 位于 `packages/mygoui-tsx/src/headless/{inputs,pickers,disclosure,overlays,display}/<name>.tsx`，UIArc 位于 `packages/mygoui-tsx/src/uiarc/<name>.tsx`，Gallery 每页独立 `examples/mygoui-tsx-gallery/src/pages/controls/<id>.tsx`（Preview + Code + API + Keyboard + Accessibility + Related）。`pages/controls/index.ts` 汇总为 `CONTROL_PAGES`；`lab.tsx` + `lab_test.go` 用真实 CLI 产物逐组件交互/清理测试。

| # | 分组 | Headless 导出（文件） | UIArc 导出（文件） | Gallery Headless 页 id | UIArc 映射页 id | 行为/状态/键盘/无障碍要点 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Inputs & Forms | `HeadlessInput` (`inputs/input.tsx`) | `UIArcInput` (`uiarc/input.tsx`) | `input` | `text-input` | 受控/非受控字符串；原生 TextInput caret/IME；支持 `password`/`multiline`/`search`/`maxLength`/`readOnly`/`rows`（G30）；role=textbox |
| 2 | Inputs & Forms | `HeadlessField` (`inputs/field.tsx`) | `UIArcField` (`uiarc/field.tsx`) | `field` | `form-and-field` | label+description+control+error；`validate` 同步校验；错误 role=alert；group 命名；自定义 control 槽 |
| 3 | Inputs & Forms | `HeadlessFieldset` (`inputs/fieldset.tsx`) | `UIArcFieldset` (`uiarc/fieldset.tsx`) | `fieldset` | — | legend 可见文本 + role=group 名称；卡片表面 |
| 4 | Inputs & Forms | `HeadlessForm` (`inputs/form.tsx`) | `UIArcForm` (`uiarc/form.tsx`) | `form` | `bound-form` | role=form；submit 触发 onSubmit；status role=status/alert；自定义 submit 槽；HTML 风格校验由 Field 组合 |
| 5 | Inputs & Forms | `HeadlessNumberField` (`inputs/number-field.tsx`) | `UIArcNumberField` (`uiarc/number-field.tsx`) | `number-field` | `number-input` | 有界数值；Decrease/Increase 原生按钮 Enter/Space；直接文本输入解析并 clamp；min/max/step/precision/tnum；group 命名 |
| 6 | Inputs & Forms | `HeadlessOTPField` (`inputs/otp-field.tsx`) | `UIArcOTPField` (`uiarc/otp-field.tsx`) | `otp-field` | `otp-input` | 1..12 个单字符 slot；多字符粘贴分发后续槽；filter/onComplete；每槽 Digit N role=textbox；无自动前进（G25） |
| 7 | Inputs & Forms | `HeadlessPasswordField` (`inputs/password-field.tsx`) | `UIArcPasswordField` (`uiarc/password-field.tsx`) | `password-field` | `password-input` | 原生 Password 掩码 + 联动 reveal toggle（aria-expanded）；受控/非受控 revealed；toggle 自定义槽（eye 图标） |
| 8 | Pickers | `HeadlessSelect` (`pickers/select.tsx`) | `UIArcSelect` (`uiarc/select.tsx`) | `select` | `select` | combobox trigger + aria-expanded + 旋转换箭头；listbox/option role + selected；Enter/Space/click 切换与选择；options 响应式 `For` |
| 9 | Pickers | `HeadlessListbox` (`pickers/listbox.tsx`) | `UIArcListbox` (`uiarc/listbox.tsx`) | `listbox` | `listbox` | 持久 listbox + focusGroup 方向键移动焦点；Enter/Space 选中；单选/多选；selected 状态 |
| 10 | Pickers | `HeadlessCombobox` (`pickers/combobox.tsx`) | `UIArcCombobox` (`uiarc/combobox.tsx`) | `combobox` | `combobox` | 查询文本与已选值分离；输入实时过滤并打开；Enter 接受首项；点击项回写 query 并关闭；空态 “No options” |
| 11 | Pickers | `HeadlessAutocomplete` (`pickers/autocomplete.tsx`) | `UIArcAutocomplete` (`uiarc/autocomplete.tsx`) | `autocomplete` | `autocomplete` | 自由文本 + 建议候选；focus/输入打开；Enter 补全首项；点击补全；保留任意输入值 |
| 12 | Disclosure & Nav | `HeadlessAccordion` (`disclosure/accordion.tsx`) | `UIArcAccordion` (`uiarc/accordion.tsx`) | `accordion` | `accordion` | items/open 受控；单/多开；aria-expanded 按钮；Chevron 旋转；面板 region 命名；Space/Enter 切换 |
| 13 | Disclosure & Nav | `HeadlessCollapsible` (`disclosure/collapsible.tsx`) | `UIArcCollapsible` (`uiarc/collapsible.tsx`) | `collapsible` | `collapsible` | open 受控/非受控；aria-expanded；panel 条件挂载；Chevron 旋转；Space/Enter 切换 |
| 14 | Disclosure & Nav | `HeadlessTabs` (`disclosure/tabs.tsx`) | `UIArcTabs` (`uiarc/tabs.tsx`) | `tabs` | `tabs` | role=tablist/tab/tabpanel；aria-selected；水平 FocusGroup 方向键移焦点；Enter/Space 选择；pill tray 高亮 active |
| 15 | Disclosure & Nav | `HeadlessNavigationMenu` (`disclosure/navigation-menu.tsx`) | `UIArcNavigationMenu` (`uiarc/navigation-menu.tsx`) | `navigation-menu` | `navigation-menu` | role=navigation/menubar/menubutton/region/menu/menuitem；直链 + 分组面板；aria-expanded；水平 FocusGroup；激活关闭面板 |
| 16 | Overlays & Menus | `HeadlessDialog` (`overlays/dialog.tsx`) | `UIArcDialog` (`uiarc/dialog.tsx`) | `dialog` | `dialog` | 原生 `Dialog` 模态层（焦点保持/背景隐藏/焦点返回）；Escape/backdrop 关闭；title/description/close/actions；triggerLabel |
| 17 | Overlays & Menus | `HeadlessAlertDialog` (`overlays/alert-dialog.tsx`) | `UIArcAlertDialog` (`uiarc/alert-dialog.tsx`) | `alert-dialog` | `alert-dialog` | role=alertdialog（G31 panel role）；confirm/cancel 显式按钮；destructive danger 样式；Escape 无动作关闭；triggerLabel |
| 18 | Overlays & Menus | `HeadlessDrawer` (`overlays/drawer.tsx`) | `UIArcDrawer` (`uiarc/drawer.tsx`) | `drawer` | `drawer` | `DialogBase` + `backdropStyle`（G31）边对齐 right/left/bottom；焦点约束/Escape/backdrop；真实窗口测试 right + Escape；swipe 未接（G31） |
| 19 | Overlays & Menus | `HeadlessPopover` (`overlays/popover.tsx`) | `UIArcPopover` (`uiarc/popover.tsx`) | `popover` | `popover` | 原生 `PopoverBase` 锚定层；Escape/外部点击由原生层关闭（实测 Escape）；`anchorStyle` 样式化文字触发（G31）；title/body |
| 20 | Overlays & Menus | `HeadlessPreviewCard` (`overlays/preview-card.tsx`) | `UIArcPreviewCard` (`uiarc/preview-card.tsx`) | `preview-card` | `hover-card` | 显式 trigger aria-expanded；Enter/Space/点击切换；绝对定位面板 + zIndex 20 浮层；面板 group 命名；hover-open 需要 pointer-enter（G25 扩展） |
| 21 | Overlays & Menus | `HeadlessTooltip` (`overlays/tooltip.tsx`) | `UIArcTooltip` (`uiarc/tooltip.tsx`) | `tooltip` | `tooltip` | focus/激活显示 role=tooltip；失焦隐藏；Info 图标 trigger；绝对浮层 zIndex 20；hover-only 延迟未接（G25 扩展） |
| 22 | Overlays & Menus | `HeadlessToast` (`overlays/toast.tsx`) | `UIArcToast` (`uiarc/toast.tsx`) | `toast` | — | `Show` 生命周期挂载原生 MyGo `Toast`（title/description/type/timeout/id）；关闭/卸载清理并回写 open；原生 toast 外观随 palette（限制见 §3） |
| 23 | Overlays & Menus | `HeadlessMenu` (`overlays/menu.tsx`) | `UIArcMenu` (`uiarc/menu.tsx`) | `menu` | `menu` | 原生 popup menu：上下键/Enter/Escape/外部关闭、separator/disabled/checked/danger；触发按钮样式化；选择回传 value/item |
| 24 | Overlays & Menus | `HeadlessContextMenu` (`overlays/context-menu.tsx`) | `UIArcContextMenu` (`uiarc/context-menu.tsx`) | `context-menu` | `context-menu` | 焦点 target（Box role=button focusable）+ Enter/Space 观察开面板 + 真实右键 pointer button 1 打开；role=menu/menuitem/menuitemcheckbox/separator；zIndex 30 浮层；选择关闭；Escape 未接（G25） |
| 25 | Overlays & Menus | `HeadlessMenubar` (`overlays/menubar.tsx`) | `UIArcMenubar` (`uiarc/menubar.tsx`) | `menubar` | `menubar` | role=menubar/group + menubutton aria-expanded；水平 FocusGroup 左右移焦点；Enter/Space 开合；role=menu 面板 + menuitem；一次只开一个；Tab 进入面板（G25） |
| 26 | Display | `HeadlessAvatar` (`display/avatar.tsx`) | `UIArcAvatar` (`uiarc/avatar.tsx`) | `avatar` | `avatar` | name 派生 initials；src + status loading/loaded/error 切换图片/首字母；group 命名、装饰 initials accessHidden；圆形容器/尺寸 |
| 27 | Display | `HeadlessMeter` (`display/meter.tsx`) | `UIArcMeter` (`uiarc/meter.tsx`) | `meter` | `progress-and-meter` | role=meter 名称；value/min/max/ratio 格式化；响应式 Grid `fr` 分割填充条；label/value 行；无原生 Range 绑定（G15） |
| 28 | Display | `HeadlessProgress` (`display/progress.tsx`) | `UIArcProgress` (`uiarc/progress.tsx`) | `progress` | — | role=progressbar 名称；0..1 分数 + 百分比文本；响应式 Grid 填充条；无原生 Range 绑定（G15） |
| 29 | Display | `HeadlessScrollArea` (`display/scroll-area.tsx`) | `UIArcScrollArea` (`uiarc/scroll-area.tsx`) | `scroll-area` | `scroll-area` | 包装原生 `ScrollView`；默认 `keepScrollbars` + 6px thumb 样式；vertical/horizontal/both 轴；真实滚轮/拖动滚动条；无 scroll offset JS signal |
| 30 | Display | `HeadlessSeparator` (`display/separator.tsx`) | `UIArcSeparator` (`uiarc/separator.tsx`) | `separator` | `separator` | role=separator + orientation；水平/垂直结构默认；主题边框 token 细线 |

> 计数：Headless 新增 30 个真实交互页（Controls 原有 9）；UIArc 新增 30 个对应样式组件导出，UIArc tab 映射接入新 27 页（`text-input`/`password-input`/`number-input`/`otp-input`/`form-and-field`/`bound-form`/`select`/`listbox`/`combobox`/`autocomplete`/`accordion`/`collapsible`/`tabs`/`navigation-menu`/`dialog`/`alert-dialog`/`drawer`/`popover`/`hover-card`/`tooltip`/`menu`/`context-menu`/`menubar`/`avatar`/`progress-and-meter`/`separator`/`scroll-area`）。

## 3. 与 mygoui v0.6.0 的差异 / 受限实现（已记录）

1. **组合 API 无 JSX Context**：因 G14 未实现 Context/Provider 栈，Accordion/Tabs/NavigationMenu/Select/Menubar/AlertDialog 等用 data props（`items`/`tabs`/`menus`/`options`）而非 compound parts children，另提供 `renderX` 槽（如 `renderTrigger/renderPanel/renderIndicator/submit/toggle`）。Headless 仍保持行为/状态/键盘/a11y 与 style 透传，UIArc 组合 Headless + Token。
2. **键盘消费能力（G25）**：`onKeyDown` 仍为观察型，不能消费。因此自定义浮层（Select/Combobox/Autocomplete 列表、NavigationMenu 分组、ContextMenu/Menubar、PreviewCard/Tooltip）不能拦截 Escape 或外部点击自动关闭；通过显式选项/触发按钮/失焦关闭（Dialog/AlertDialog/Drawer 使用原生模态层支持 Escape/backdrop；Popover/Menu 使用原生层支持 Escape/outside）。Tabs/Accordion 的方向键移动焦点由 `FocusGroup` 提供，激活仍用 Enter/Space/click。OTP 不自动前进聚焦；NumberField 直接输入即时 clamp（不保留中间文本状态）。
3. **浮层与边界（G31）**：Popover 使用原生 `PopoverBase`，触发文案为文字（可用 `anchorStyle` 定制外观，不能传入任意子节点）；Drawer 基于 `DialogBase` + `backdropStyle` 实现 left/right/bottom 对齐，未接 swipe dismiss/snap points；Toast 使用 MyGo 原生 toast 层（卡片视觉随 palette，尚未自定义 UIArc Toast 卡片/操作按钮）；Menu 使用原生 popup 面板样式（未逐像素对齐 UIArc Menu 卡片）；HoverCard 的 hover-open、Tooltip 的 hover 延迟仍需 pointer-enter 事件（G25 扩展），当前为显式/焦点触发。
4. **无障碍范围绑定（G15）**：Field label 通过名称/group 关联（无 LabelledBy prop）；Meter/Progress 仅暴露 role + label + 可见文本，未绑定原生 Range/Value/Step；Toggle/Select 等 aria 状态使用已有的 role/accessSelected/accessExpanded/checked props。
5. **响应式菜单/Tab 面板键盘**：Menubar/ContextMenu 面板内没有自定义 bounded menu keys（依赖 Tab 到 menuitem + Enter/Space），属 G22/G25 后续范围。
6. **滚动区**：`ScrollArea` 不向 JS 暴露 scroll offset signal（原生滚动/滚动条拖动/滚轮全部在 MyGo 内），因此没有“滚动到顶部/底部”按钮或自定义虚拟滚动；但使用原生 ScrollView、可见滚动条和键盘滚动入视野。

## 4. 运行时/核心改动（G29–G31）

- **G29**：`ScrollView` props `keepScrollbars`（原生 `KeepScrollbars`）与 `scrollbar`（`ScrollbarStyleSpec`，解析 hex 颜色/宽度/圆角/minLength/square/flush）；`nativePalette` 增加 `scrollbar`；Gallery 根高度用 `windowSize()` 显式绑定窗口高度，修复内部 `h:"fill"` 按内容高度退化的布局问题。
- **G30**：`Input` props `password`/`multiline`/`search`/`maxLength`/`readOnly`/`rows`，映射到原生 `TextInput.Password/Search/MaxLength/ReadOnly` 与 `TextArea.Lines/ReadOnly/OnSubmit`；支持响应式 password/readOnly 绑定。
- **G31**：`Popover/PopoverBase` 新增 `anchorStyle`（样式化文字触发）；`DialogBase` 新增 `backdropStyle`（边对齐/遮罩）；`panelCommon` 支持 `role` 覆盖（AlertDialog=`alertdialog`，Drawer=`dialog`）；核心 `CommonProps` 类型补 `onClick` 允许 Box/Column/Row 作为可点击 target；adapter 新增 `applyAuxStyle` 把动态非 style prop 的原始样式 spec 编译进内部 aux style ID。
- 新增内联 Lucide 兼容图标：`EyeOff`、`Plus`、`ChevronLeft`、`ChevronUp`、`Lock`、`Info`、`CheckCircle`、`AlertTriangle`；`UIArcIconName` 类型同步。
- 未改动 UIArc 既有 Controls 9 组、Gallery tabs/响应式/Foundations；未引入 Tailwind/CSS class/JS 帧循环；未把 mygoui 作为依赖。

## 5. 测试与验证证据（本地执行，不跑 CI）

- `TestComponentLabPages`（`examples/mygoui-tsx-gallery/lab_test.go` + `src/lab.tsx`）：一次 CLI 构建打包全部 30 页，`MountOptions.Props{page}` 逐页挂载；每页验证初始文本、role/a11y、点击、键盘（Enter/Space/方向键/Home/Esc 等）、受控信号/键盘/状态变化、UI 视觉像素（Avatar 照片切换、滚动条可见、Separator 像素）、以及 `Close` 后 `Stats()` Nodes/Styles/Callbacks/PendingOps 归零（清理）。30/30 通过。
- `TestGalleryScrollAreas` / `TestGalleryCompactDrawerScroll`：headless Gallery 真实 CLI 产物中验证侧栏/主区/Code 代码块/抽屉独立滚动、静止滚动条可见、滚轮滚动、`gallery-main` 高度受窗口约束。
- `TestGalleryNewComponentPages`：Gallery 路由验证新 Headless 页面（Input）、过滤对话框页真实 Dialog + Escape、UIArc tab 映射页（`text-input`、`hover-card`）在真实 Gallery 外壳下的 Preview/交互与面包屑。
- `TestGalleryHeadless` / `TestGalleryTabNavigationDatasets` / `TestGalleryResponsiveLayout`：既有 Controls/主题/dark-Blue/标签数据集/1280–360 响应式回归全部通过（更新占位页进度文案为 39/86 与 35/121）。
- 运行时：`TestRuntimeScrollViewKeepScrollbars`、`TestRuntimeInputModes`（multiline/password/readOnly/search/maxLength）、`adapter_test.go::TestParseScrollbarStyle`。
- 真实窗口 opt-in：`MYGO_TSX_GALLERY_WINDOW=1 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -v` 在本机 Windows 真实窗口通过（含新步骤：主区高度约束 + wheel 滚动改变 page-title 位置、Filter Dialog 真实模态 Escape、Filter Accordion 展开、Input 清空并用真实 text 事件输入、compact 抽屉导航）。
- 其余快照命令（`test:core` / `test:mygoui` / `typecheck:examples` / `build:examples` / `CGO_ENABLED=0 go test ./...` / `CGO_ENABLED=1 go test -race ./...` / `go vet` / `gofmt`）结果见最终交付记录与 `CURRENT.md` §5。

## 6. 剩余占位与限制

- Blocks 5 组/22 页、Screens 7 组/12 页、Icons 仍为占位；Headless 其余 7 组（Workspace/Collections/Commands/Gestures/Editing/Panels/Motion）共 47 页仍为导航占位；UIArc 其余 86 页仍为占位。
- 上述 §3 的 G15/G25/G31 受限项（自定义浮层 Escape/外部关闭、hover-enter 延迟、Toast 卡片、Menu 面板视觉、Drawer swipe、原生 Range 绑定等）已登记在 Gap Register，后续需运行时补可消费键事件/Ref/pointer-enter 能力。
