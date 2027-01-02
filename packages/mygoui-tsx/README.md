# mygoui-tsx

mygoui（UIArc）风格的 TSX 组件库，按 **Headless 行为层 + UIArc 样式层** 双层组织，用 [mygo-tsx](../../README.md) 的 TSX 运行时重写，用于验证 mygo-tsx 的样式、主题、交互态、动画与无障碍能力。

> 非官方项目。受 [Cyenoch/mygoui](https://github.com/Cyenoch/mygoui)（MIT）启发并移植其 UIArc 设计 Token / 组件视觉规格；设计 Token 数值参考自 mygoui，其 `NOTICE.md` 同时注明 Arc design & motion tokens 来自 Elia Kuratli（MIT）；图标路径为 Lucide 兼容的 24×24 stroke path（Lucide，ISC）。详见 [`NOTICE.md`](./NOTICE.md) 与 [`LICENSE`](./LICENSE)。本包不复制 mygoui 的 Go 实现，也不把 mygoui 作为运行时依赖。

## 双层架构

| 层 | 入口目录 | 职责 | 导出 |
| --- | --- | --- | --- |
| **Theme / Appearance** | `src/theme/`、`src/appearance.ts`、`src/components/theme-provider.tsx` | Oklch/Oklab 调色（12 级中性色、8 个 accent 明暗表、语义 Token）、Typography/Radii/ControlHeights/Spacing/IconSizes/FocusRing/Shadow/Motion Token；`createAppearance` signals；`ThemeProvider` 映射原生 `palette`（焦点环/内置控件同步） | `Palette`、`Tokens`、`Spacing`、`IconSizes`、`FocusRing`、`MotionTokens`、`oklch/alpha/mix/mixOklab`、`createAppearance`、`currentAppearance`、`ThemeProvider` |
| **基础展示组件** | `src/components/` | UIArc 5 个基础组件（`Badge`、`Separator`、`Kbd`、`Spinner`、`Button`） | `Badge`、`Separator`、`Kbd`、`Spinner`、`Button`（`Button` 现为 `UIArcButton` 的向后兼容别名） |
| **Headless 行为层** | `src/headless/` | **只负责行为/状态/键盘/焦点/无障碍语义**：受控/非受控 Signal、Enter/Space/方向键/Home·End、roving focus、`role`/`aria-checked=mixed`/label/disabled，尽量不写固定外观；保留 `style`/props 透传与自定义渲染钩子 | 命名 `HeadlessButton`、`HeadlessCheckbox`、`HeadlessTriStateCheckbox`、`HeadlessCheckboxGroup`、`HeadlessSwitch`、`HeadlessToggle`、`HeadlessToggleGroup`、`HeadlessRadioGroup`、`HeadlessSlider`、`HeadlessToolbar` + Inputs & Forms 7、Pickers 4 + `HeadlessCalendar`/`RangeCalendar`/`DatePicker`/`DateRangePicker`/`TimePicker`/`ColorPicker`/`ColorWell`、Disclosure & Navigation 4、Overlays & Menus 10、Display 5、Collections 6、Commands & Panels 9 + `Headless` 聚合对象 |
| **UIArc 样式层** | `src/uiarc/` | **消费 Headless 行为 + Appearance/Token**：提供 mygoui 风格默认外观、variants/sizes、hover/pressed/focus-visible/disabled/checked 状态样式与弹簧/曲线过渡；内联 SVG 图标不依赖图标字体/网络 | 命名 `UIArcButton`、`UIArcCheckbox`、`UIArcTriStateCheckbox`、`UIArcCheckboxGroup`、`UIArcSwitch`、`UIArcToggle`、`UIArcToggleGroup`、`UIArcRadioGroup`、`UIArcSlider`、`UIArcToolbar`、`UIArcIcon` + 全部对应 `UIArc*` 样式组件（含 Calendar/Date/Time/Color Picker 与 Collections/Commands/Panels）+ `UIArc` 聚合对象（`UIArc.Button` … `UIArc.ColorWell`）、`UIARC_ICONS`（30 图标）、样式辅助（`uiarcMotion`/`uiarcInputFace`/`uiarcPanelFace`/`uiarcRowFace`/`uiarcIconButton`/picker 样式等） |
| **Blocks 组合模板** | `src/blocks/` | 基于现有核心/Headless/UIArc/主题 Token 的 22 个可复用业务区块（Analytics、Commerce & Finance、Workspace & Team、AI & Developer、Desktop Chrome），使用 `windowSize()` 响应式布局，无硬编码颜色；共享 `blocks/shared.tsx` 内部基元不进入公共桶 | `KpiDrilldownBlock`、`UptimeStatusBlock`、`MetricExplorerBlock`、`AccountHealthBlock`、`CohortRetentionBlock`、`UsageForecastBlock`、`PlanBillingBlock`、`RevenueWaterfallBlock`、`PricingCalculatorBlock`、`TeamAccessBlock`、`WorkspaceSettingsBlock`、`AuthOnboardingBlock`、`NotificationMatrixBlock`、`ReleaseReadinessBlock`、`AiCopilotPanelBlock`、`DeploymentsLogsBlock`、`ApiKeysWebhooksBlock`、`PromptStudioBlock`、`EnvSecretsManagerBlock`、`CodeReviewPanelBlock`、`DesktopShellInspectorBlock`、`CommandNotificationsBlock` + `*BlockProps` |
| **Screens 整屏模板** | `src/screens/` | 12 个完整应用界面模板（Dashboards、Projects、Calendars、Inbox & Support、People & Operations、Workspace & AI、Commerce），组合 Blocks 基元与 UIArc 控件、响应 `windowSize()`、颜色全部来自主题 Token | `MetricsDashboardScreen`、`MarketTerminalScreen`、`KanbanBoardScreen`、`ProjectOverviewScreen`、`GanttTimelineScreen`、`WeekCalendarScreen`、`InboxTriageScreen`、`HelpCenterScreen`、`TeamDirectoryScreen`、`AiWorkbenchScreen`、`DesktopSettingsScreen`、`InvoiceStudioScreen` + `*ScreenProps` |

**分层约定**：Headless 组件不硬编码颜色/圆角/阴影，默认只保留布局结构（如方向、gap、`w:"fit"`），外观交给调用方 `style` 或 UIArc 皮肤；UIArc 组件内部组合对应 `Headless*`，不重复实现键盘/焦点/a11y 逻辑。现有 `Button`/`ButtonProps` 导出保持兼容（指向 `UIArcButton`），新增 `UIArc*` 命名导出与 `UIArc` 命名空间避免与 `Headless*` 混淆。

## 主题底座与 Token

`src/theme/color.ts` 用标准 CSS Oklch/Oklab 公式实现 `oklch/alpha/mix/mixOklab` 并输出 `#rrggbb`/`#rrggbbaa`（mygo-tsx 运行时已支持 hex8，不引入 CSS 字符串语法）：

- 中性色 12 级 `NeutralScale`，8 个 `Accents`（Neutral/Violet/Blue/Green/Amber/Orange/Coral/Rose）明暗各 5 色阶 + Control Token（`on/glyph/track/trackHover/thumb/thumbOn/fill/onSubtle/thumbShadow`）；
- 明暗语义 Token：Background/Surface/SurfaceRaised/SurfaceMuted/SurfaceHover/SurfacePressed/Border*/Text*/Accent*/Focus/Tones/Success/Warning/Danger/Info；
- `Radii`（control 18/panel 26/surface 34/pill/checkbox 5/badge 6）、`ControlHeights`（36/44/50）、`TypeScale`（xs 12 … xl5 72、tracking/leading/weights）、`Spacing`（none…xl5）、`IconSizes`（xs 12…xl2 24）、`FocusRing`（width 2/offset 2）、`MotionTokens`（duration/ease/spring/stagger/blur）、三级 elevation `Shadows`；
- `ThemeProvider` 通过新增的 `palette` prop 同步原生 `ui.Theme`（颜色 + `focusRingWidth/focusRingOffset/radius/fontSize`），让原生控件与 TSX 组件共用同一套焦点环与明暗色。

## 目录与前端式多文件约定

```text
packages/mygoui-tsx/src/
  index.ts / index.tsx / exports.ts   # 统一公共入口与兼容 re-export
  appearance.ts                       # Appearance signals + activeAppearance
  theme.ts -> theme/{color,tokens,index}.ts
  types.ts
  shared/{reactive,render,style,types}.ts
                                      # 跨层共享纯工具：reactive 读取/文本、render-prop、样式合并/尺寸、Headless 状态类型
  utils.ts                            # 兼容 re-export（实现位于 shared/*）
  components/
    badge.tsx button.tsx kbd.tsx separator.tsx spinner.tsx theme-provider.tsx
    index.ts
  headless/
    types.ts utils.ts hooks.ts index.ts
    controls/{button,checkbox,tri-state-checkbox,checkbox-group,switch,toggle,
              toggle-group,radio-group,slider,toolbar}.tsx + index.ts
    inputs/{input,field,fieldset,form,number-field,otp-field,password-field}.tsx + index.ts
    pickers/{select,listbox,combobox,autocomplete,calendar,range-calendar,date-picker,
             date-range-picker,time-picker,color-picker,color-well}.tsx + index.ts
    disclosure/{accordion,collapsible,tabs,navigation-menu}.tsx + index.ts
    overlays/{dialog,alert-dialog,drawer,popover,preview-card,tooltip,toast,menu,context-menu,menubar}.tsx + index.ts
    display/{avatar,meter,progress,scroll-area,separator}.tsx + index.ts
  uiarc/
    icons.tsx styles.ts index.ts        # 内联 SVG 图标、状态/过渡辅助、barrel + UIArc 命名空间
    button.tsx checkbox.tsx checkbox-parts.tsx tri-state-checkbox.tsx checkbox-group.tsx
    switch.tsx toggle.tsx toggle-group.tsx radio-group.tsx slider.tsx toolbar.tsx
    input.tsx field.tsx fieldset.tsx form.tsx number-field.tsx otp-field.tsx password-field.tsx
    select.tsx listbox.tsx combobox.tsx autocomplete.tsx accordion.tsx collapsible.tsx tabs.tsx
    navigation-menu.tsx dialog.tsx alert-dialog.tsx drawer.tsx popover.tsx preview-card.tsx
    tooltip.tsx toast.tsx menu.tsx context-menu.tsx menubar.tsx avatar.tsx meter.tsx progress.tsx
    scroll-area.tsx separator.tsx
  blocks/
    shared.tsx                         # 内部组合基元（Surface/Inset/StatTile/BarRow/SparkBars/SelectableRow/MonoBlock）
    kpi-drilldown.tsx uptime-status.tsx metric-explorer.tsx account-health.tsx cohort-retention.tsx usage-forecast.tsx
    plan-billing.tsx revenue-waterfall.tsx pricing-calculator.tsx team-access.tsx workspace-settings.tsx
    auth-onboarding.tsx notification-matrix.tsx release-readiness.tsx ai-copilot-panel.tsx deployments-logs.tsx
    api-keys-webhooks.tsx prompt-studio.tsx env-secrets-manager.tsx code-review-panel.tsx
    desktop-shell-inspector.tsx command-notifications.tsx + index.ts
  screens/
    shared.tsx                         # 内部 ScreenFrame/PaneHeader
    metrics-dashboard.tsx market-terminal.tsx kanban-board.tsx project-overview.tsx gantt-timeline.tsx
    week-calendar.tsx inbox-triage.tsx help-center.tsx team-directory.tsx ai-workbench.tsx
    desktop-settings.tsx invoice-studio.tsx + index.ts
```

约定：

- 每个展示组件 / Headless 控件 / UIArc 控件一个 `.tsx` 文件；跨层纯工具在 `shared/{reactive,render,style,types}.ts`，共享行为 hook 在 `headless/hooks.ts`，共享类型在 `shared/types.ts`（`headless/types.ts`、`headless/utils.ts`、`utils.ts` 仅保留兼容 re-export），图标/标签等内部子组件放 `*-parts.tsx`（不进入 barrel）；UIArc 公共样式辅助在 `uiarc/styles.ts`。Headless 层不依赖 `appearance`/`theme`，`uiarcTheme()` 直接读取当前 Appearance 与 tokens。
- 内部使用**相对静态 import** 并走 barrel；Go CLI（`cmd/mygotsx`）的 esbuild 会把相对 import 的 `.ts`/`.tsx` 打包为单文件 `ui.js`。`mygoui-tsx` 是工作区包 / tsconfig `paths` 说明符，不是 npm 包；根 `tsconfig.json` 的 `paths` 将 `mygoui-tsx` 类型映射到 `index.d.ts`，include 覆盖 `src/**/*.ts(x)`。
- `.tsx` 内只使用原生语义 props + Token/hex8 样式，禁止 Tailwind / CSS class / CSS 字符串；动画用声明式 `animate`（MyGo 原生插值），无 JS 逐帧驱动。

## 使用（主题 + 基础组件）

```tsx
import { createAppearance, ThemeProvider, Badge, Separator, Kbd, Spinner, Button } from "mygoui-tsx";

export default function App() {
  const app = createAppearance({ dark: false, accent: "Violet" });
  return (
    <ThemeProvider appearance={app}>
      <Button variant="primary" onClick={() => app.dark.set(!app.dark.get())}>
        Toggle theme
      </Button>
      <Badge tone="success" dot>Ready</Badge>
      <Separator />
      <Kbd>Ctrl K</Kbd>
      <Spinner label="Loading" />
    </ThemeProvider>
  );
}
```

## 使用（UIArc 控件层）

```tsx
import { signal, Row, Text } from "@mygo-tsx/core";
import {
  Palette, UIArc, UIArcButton, UIArcCheckbox, UIArcSwitch,
  UIArcToggleGroup, UIArcSlider, UIArcIcon, UIARC_ICONS,
} from "mygoui-tsx";

const app = signal(false);
const saved = signal(false);
const view = signal("Grid");
const volume = signal(65);

<UIArcButton
  variant="primary"
  label={() => (saved.get() ? "Saved" : "Save draft")}
  text={() => (saved.get() ? "Saved" : "Save draft")}
  leading={<UIArcIcon svg={() => (saved.get() ? UIARC_ICONS.Check : UIARC_ICONS.Save)} size={16} tone="accentForeground" />}
  onClick={() => saved.set(true)}
/>
<UIArcCheckbox label="Include attachments" checked={app} markLabel="checkbox-mark" />
<UIArcSwitch label="Auto-save drafts" checked={app} trackLabel="switch-track" />
<UIArcToggleGroup
  label="Project view" mode="single"
  items={[{ value: "List", label: "List" }, { value: "Grid", label: "Grid" }, { value: "Board", label: "Board" }]}
  value={view}
/>
<UIArcSlider label="Volume" value={volume} min={0} max={100} step={1} format={(v) => Math.round(v) + "%"} />
// 也可使用命名空间：<UIArc.Button … /> / <UIArc.Icon … />
```

`UIArc*` 组件支持 `style` 覆盖默认外观、`description`/`icon` 等便利 props、受控 Signal 或 `value`+`onChange`/`defaultValue`，并在暗色与任意 accent 下自动跟随 `Palette`。

## 使用（Headless 行为层 + 自定义外观）

```tsx
import { Text } from "@mygo-tsx/core";
import { HeadlessToggle, Palette } from "mygoui-tsx";

const t = Palette(false, "Violet");
<HeadlessToggle
  label="Pin note"
  checked={pinned}
  style={{ px: 12, py: 7, radius: 8, bg: t.surfaceHover, checked: { bg: t.accentSubtle } }}
>
  <Text>Pin note</Text>
</HeadlessToggle>
```

Headless 层保留受控信号写回、键盘与无障碍语义。`HeadlessCheckboxGroup` 可用 `renderParent` / `renderItem` 自定义内容。单滑块 `HeadlessSlider` 和 `UIArcSlider` 共用原生交互；`UIArcRangeSlider` 复用核心 `RangeSlider` 的双手柄拖拽、独立按键焦点和区间写回。用 `sliderAppearance` 配置绘制，用 `style` / `controlStyle` / `labelStyle` / `valueStyle` 控制布局和文本。例如，同一套行为可用于紧凑横向控制条和竖向增益滑块：

```tsx
<HeadlessSlider label="Gain" orientation="vertical" defaultValue={50} step={10}
  showLabel={false} showValue={false} style={{ w: 40, h: 160 }}
  sliderAppearance={{ trackSize: 8, thumbSize: 16, thumbRadius: 3, thumbColor: "accent" }} />
```

## Controls、30 个新组件与 Gallery（2026-12-28 扩充）

- **新组件**：Inputs & Forms 7（Input/Field/Fieldset/Form/Number Field/OTP Field/Password Field）、Pickers 4（Select/Listbox/Combobox/Autocomplete）、Disclosure & Navigation 4（Accordion/Collapsible/Tabs/Navigation Menu）、Overlays & Menus 10（Dialog/Alert Dialog/Drawer/Popover/Preview Card/Tooltip/Toast/Menu/Context Menu/Menubar）、Display 5（Avatar/Meter/Progress/Scroll Area/Separator）。每个组件都有 Headless + UIArc 两层、`index.d.ts` 类型、Gallery 独立页面与真实交互/键盘/无障碍测试。
- **Pickers**：Calendar、Range Calendar、Date Picker、Date Range Picker、Time Picker、Color Picker、Color Well 同样提供 Headless + UIArc 两层、键盘/焦点/无障碍语义、`shared/{date,time,color-utils}.ts` 纯函数、`index.d.ts` 类型与 Gallery 独立页面/UIArc 预览页。
- **滚动条与 Gallery**：主内容/侧栏/代码块/抽屉全部使用原生 `ScrollView keepScrollbars` + 可见滚动条（`ScrollbarStyleSpec` 6px thumb/10px track）；Gallery 根 Column 高度由 `windowSize()` 绑定窗口，修复此前 `h:"fill"` 退化为内容高度导致无法滚动的问题。
- **Wave 3 组件**：新增 12 对导航/工作区/桌面外壳组件（Breadcrumb/Pagination/Steps/Document Tabs/Title Bar/Scaffold/Sidebar/Split Pane/ToolbarBar/StatusBar/ThemeUtilities/BlocksChrome 及对应 Headless workspace/commands 组件）、6 个 UIArc 图表（Line/Bar/Donut/Sparkline/Gauge/ActivityHeatmap）与 7 对手势/动效组件（Swipe Actions/Long Press/Pull to Refresh/Pan Zoom/Drop Zone/Motion Group/Text Morph），以及 Headless `UndoRedo` 历史栈。均有 `index.d.ts`、Gallery 页面与交互测试。`UIArcThemeUtilities` 按钮无障碍名称随可见文案更新；`UIArcThemeSwitch` 为 `togglebutton` 角色（Moon/Sun 图标跟随暗色）；`UIArcAccentSwatches` 默认渲染静态 accent pill 行，传 `interactive` 启用可选中按钮组（Gallery 页使用交互模式）。
- Gallery 顶栏 5 个 section tabs 各自切换侧栏数据集：Headless 13 组/86 页（**86/86 已实现**：Controls 9 + Wave 1/2 50 + Pickers 7 + Wave 3 20）、UIArc 12 组/121 页（**121/121 真实预览**：原 8 个 Controls 页 + 27 页映射 + Wave 1/2 68 页映射/独立页 + Wave 3 18 + Foundations）、Blocks 5 组/22 页（**22/22 已实现**：22 个 `*Block` 组合模板真实预览）、Screens 7 组/12 页（**12/12 已实现**：12 个 `*Screen` 整屏模板真实预览）、Icons 占位。Blocks/Screens 页面/预览由 `packages/mygoui-tsx` 导出的组合模板渲染，仅使用核心/Headless/UIArc/主题 Token（无硬编码颜色）、响应 `windowSize()` 并兼容明暗与 accent；部分高级交互（如可消费键盘/命令式焦点 G25、内容过渡 G24）以现有组件的基础静态/交互版本呈现。对照、差异、限制与历史验证证据索引见 [`docs/notes/README.md`](../../docs/notes/README.md)；当前运行时缺口登记见 [`docs/notes/mygoui-tsx-gaps.md`](../../docs/notes/mygoui-tsx-gaps.md)（G1–G31）。

## 使用（Blocks / Screens 组合模板）

```tsx
import { Row } from "@mygo-tsx/core";
import { KpiDrilldownBlock, MetricsDashboardScreen, ThemeProvider, createAppearance } from "mygoui-tsx";

const app = createAppearance({ dark: false, accent: "Violet" });

<ThemeProvider appearance={app}>
  <Row style={{ w: "fill", gap: 16, align: "start", wrap: true }}>
    <KpiDrilldownBlock style={{ maxW: 560 }} />
    <MetricsDashboardScreen style={{ maxW: 720 }} />
  </Row>
</ThemeProvider>
```

Blocks/Screens 是**组合示例/模板**而非新的原生原语：全部由现有 core 布局/文本、Headless 状态、UIArc 控件与主题 Token 组合，内部使用 `windowSize()` 在窄窗下重排；每个模板自带演示状态（区间切换、筛选、选择、对话框、输入、开关等）并接受 `style`/`label`/`key`。共享布局基元（`blocks/shared.tsx`、`screens/shared.tsx`）保持包内私有，不进入公共导出面。

## 已验证的 mygo-tsx 运行时缺口（增量）

在既有样式/主题/Headless 能力之后，本轮新增并测试了：

- G29：`ScrollView keepScrollbars` / `scrollbar`（`ScrollbarStyleSpec`）与 `nativePalette.scrollbar`；Gallery 窗口高度约束与滚动条视觉；
- G30：`Input password/multiline/search/maxLength/readOnly/rows` 映射原生 TextInput/TextArea；
- G31：`Popover/PopoverBase anchorStyle`、`DialogBase backdropStyle`、panel role 覆盖、`CommonProps.onClick`、adapter `applyAuxStyle` 动态非 style 样式编译；新增 EyeOff/Plus/ChevronLeft/ChevronUp/Lock/Info/CheckCircle/AlertTriangle 图标（合计 30 个内联 SVG）。

## 已验证的 mygo-tsx 运行时缺口（增量）

继承原先切片（`shadow`、`fontWeight`、长度关键字、`alignSelf`、`overflow`、`noWrap`、`focusVisible`/`checked` 状态、`italic`、原生 `Spinner`、`ThemeProvider.palette`、Headless base 原语、a11y/事件 props、受控 change 回写）之后，UIArc 样式层又补齐并测试了：

- `lineHeight`、`letterSpacing`、`fontFeatures`、`fontFamily`、`maxLines`、`wrap`、`cursor`、`placeholderColor` 样式属性（`adapter/mygo/style.go`、`packages/core/index.d.ts`、`adapter_test.go`、`mygoui_runtime_support_test.go::TestRuntimeTypographyAndLayoutStyles`）；
- `Spacing`/`IconSizes`/`FocusRing` Token 与内联 SVG 图标（22 个，含 X 清空过滤按钮）；Slider 原生绘制轨道厚度对齐 6px；
- `windowSize()` 原生窗口内容尺寸响应式 signal（`ui.Context.Size()` + `ui.Watch` → `__dispatchEvent`，无 JS 轮询/逐帧）与 `position`/`top`/`right`/`bottom`/`left`/`zIndex` 样式属性（`packages/core/src/index.ts`、`reconciler/session.go`、`adapter/mygo/{adapter.go,style.go}`、`runtime/bridge.js`；G28，Gallery 响应式抽屉/布局使用）；
- 仍延后的项（G12 的 margin 等、G13 reduce-motion 原生接入、G14 嵌套 ThemeScope/Context、G15 任意元素 range/aria 绑定、G16 compiler 嵌入 mygoui-tsx、G22 NoLoop/溢出菜单、G23 Slider 可组合部件、G24 内容过渡、G25 可消费键盘事件/Ref/pointer-enter 等）详见 Gap Register。
