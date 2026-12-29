# mygoui-tsx Gallery — 顶部 Tab 联动左侧导航 + 窗口缩放响应式

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 参考实现 | `Cyenoch/mygoui` v0.6.0（tag `v0.6.0` → commit `6347157e61fe2103cf151b6b5c0e9bf6e54df377`；MIT） |
| 参考源码 | `internal/gallery/{route.go,registry.go,headless.go,chrome.go,blocks.go,screens.go,icons.go,stage.go,gallery.go}`、`internal/gallery/pages_*.go`、`internal/gallery/{blocks_*,screens_*}.go` |
| 交付位置 | `packages/core/{src/index.ts,index.d.ts,test/*}`、`reconciler/session.go`、`adapter/mygo/{adapter.go,style.go,adapter_test.go}`、`mygotsx.go`、`runtime/{bridge.js,core_virtual.js,jsx_runtime_virtual.js}`、`examples/mygoui-tsx-gallery/{src,main.go,gallery_test.go,smoke_test.go}`、`mygoui_runtime_support_test.go` |
| 关联文档 | [`mygoui-tsx-uiarc-controls-alignment.md`](./mygoui-tsx-uiarc-controls-alignment.md)、[`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)、[`CURRENT.md`](./CURRENT.md) |

## 1. 参考源码核对结果

### 1.1 顶部 Tabs（`internal/gallery/chrome.go` `renderTabs` + `route.go` `sectionLabel`）

源码顺序为 `Headless`、`Components`（`sectionLabel("Components")` 返回显示名 `UIArc`）、`Blocks`、`Screens`、`Icons` 五个 tab。Tab 使用 `RoleTab`/`RoleTabList`，`stackedTabs` 在窗口内容宽度 `< 1000` 时把 tabs 移到顶栏下方独立一行（字号 12 / 内边距 3）。

本次实现与参考一致：5 个 tab `tab-Headless` / `tab-UIArc` / `tab-Blocks` / `tab-Screens` / `tab-Icons`，`role="tab"` + `accessSelected` + 外层 `role="tablist"`；宽度 `< 1000` 时渲染第二行 `gallery-mobile-tabs`；Headless 初始页仍为 `Controls / Button`，UIArc 初始页为源码 Components 首项 `Controls / Button`。

### 1.2 各 Tab 侧栏导航数据集（以 v0.6.0 源码 dump 为准）

Headless（`internal/gallery/headless.go` `headlessCategories()`）：**13 组 / 86 页**，与旧镜像一致：

| 分组 | 页数 | 默认展开 |
| --- | --- | --- |
| Controls | 9 | 是 |
| Inputs & Forms | 7 | 是 |
| Pickers | 4 | 是 |
| Disclosure & Navigation | 4 | 是 |
| Overlays & Menus | 10 | 是 |
| Display | 5 | 是 |
| Workspace | 10 | 否 |
| Collections | 6 | 否 |
| Commands & Search | 9 | 否 |
| Gestures & Drop | 5 | 否 |
| Editing & Pickers | 10 | 否 |
| Panels & Activity | 5 | 否 |
| Motion | 2 | 否 |

UIArc（`registry.go` 的 `Categories`，`pages_*.go` 12 个列表函数）：**12 组 / 121 组件页**（旧文档“约 12 组”核实为 12 组 121 页）：

| 分组 | 页数 | 默认展开 |
| --- | --- | --- |
| Controls | 16 | 是 |
| Inputs & Form | 16 | 是 |
| Pickers | 6 | 是 |
| Dates & Color | 7 | 否 |
| Tables & Lists | 7 | 是 |
| Overlays & Menus | 14 | 否 |
| Display & Feedback | 18 | 否 |
| Navigation | 7 | 否 |
| Developer | 4 | 是 |
| Motion & Media | 11 | 是 |
| Charts | 6 | 是 |
| Desktop & Shell | 9 | 否 |

已接入真实交互预览的 UIArc 页面（复用现有 Controls 页实现，按 UIArc 分组标题/UIArc 面包屑渲染，共 **8/121**）：Controls 组 `Button`、`Checkbox`、`Checkbox group`、`Switch`、`Toggle`、`Toggle group`、`Radio group`；Inputs & Form 组 `Slider & Range`。其余 113 页为带 `TODO` 标记与 UIArc 进度的占位页。另外 `Foundations` 作为 UIArc 侧栏固定入口（`nav-foundations`）保留原有 Token + 5 基础组件回归页，不改变控件页数量。

Blocks（`blocks.go` `buildBlockCategories()` + `blocks_*.go`）：**5 组 / 22 页**：Analytics 6、Commerce & Finance 3、Workspace & Team 5、AI & Developer 6、Desktop Chrome 2（前两组默认展开）。

Screens（`screens.go` `buildScreenCategories()` + `screens_*.go`）：**7 组 / 12 页**：Dashboards 2、Projects 3、Calendars 1、Inbox & Support 2、People & Operations 1、Workspace & AI 2、Commerce 1（参考全部展开）。

Icons：参考 `icons.go` 为动态 Lucide 图标浏览器（All/Favorites/Recent/Legacy/Collections 与图标分类动态数据，非静态 doc catalog）。本切片仅提供占位分组 `Icons` + `Browse Icons` 占位页，并在代码/文档注明数据来源差异；没有伪造图标清单。

### 1.3 Tab 状态与导航联动

- 每个 section 独立保存 `{group, page}`（`App.tsx` `saved`）；切换 tab 时保存当前 section 选中项并恢复目标 section 上次选中页（初次切到 Blocks/Screens/Icons 使用该 section 首项）。当前页/分组高亮、面包屑、分组计数随 section 切换；`activeTab` 重置为 `preview`。
- 切换 tab 会卸载旧 Sidebar 并挂载新 section 的 Sidebar；过滤输入与折叠状态在各自 section 内重新初始化（与参考独立 query/折叠 signal 类似但不持久化 query）。过滤占位符按参考：`Filter Headless` / `Filter components` / `Filter blocks` / `Filter screens` / `Filter icons`。
- 页签名稳定：`nav-<page-id>` / `nav-group-<title>` / `nav-count-<group-id>`；Headless 页 id 保持旧值（含 `motion-group` 等），UIArc/Blocks/Screens 为源码 PascalCase/Title 转 kebab-case（如 `CopyButton` → `copy-button`、`KpiDrilldown` → `kpi-drilldown`）。

## 2. 窗口缩放响应式方案

### 2.1 运行时能力（G28）

- `@mygo-tsx/core` 新增 `windowSize(): Signal<{width,height}>`（`packages/core/src/index.ts` + `index.d.ts` + `runtime/core_virtual.js`）。浏览器/JS 不轮询尺寸，不运行逐帧回调。
- Go 侧：`ui.Context.Size()`（MyGo 原生 `reactive.NewSignal(Size)`）由 `adapter/mygo/adapter.go::bindWindowSize` 在 `Render` 首次绑定 Context 时读取并以 `ui.Watch(size.Get, ...)` 响应窗口缩放/缩放缩放；最新尺寸经互斥量保存在 Adapter（`WindowSize()` 供 JS 同步查询）。
- Bridge：`runtime/bridge.js` 新增 `windowSize()` / `subscribeWindowSize(cbId)`；`reconciler/session.go` 暴露对应 host 函数，`Options.WindowSize` 回调同步查询 `{"width","height","ready"}`，`Session.DispatchWindowSize(w,h)` 以现有 `__dispatchEvent` 异步投递到 JS；`mygotsx.go` 将 Adapter 尺寸回调接到当前 active Session，`Load`/`Reload` 时 `PushWindowSize()` 重放当前尺寸。JS 侧首次调用缓存并订阅单例 signal；Context 尚未绑定时回退 920×700，首帧即更新为真实尺寸。
- 同批补充 MyGo 原生布局能力（供抽屉/遮罩使用）：样式 `position`（`relative`/`absolute`/`sticky`）、`top`/`right`/`bottom`/`left`（长度）与 `zIndex`（整数），`adapter/mygo/style.go` 编译为 `s.Position`/`s.Top/Right/Bottom/Left`/`s.ZIndex`，`packages/core/index.d.ts` 同步，DevMode 校验非法值。
- 窗口设置：`main.go` 使用 `mygo.WindowOptions{MinWidth: 360, MinHeight: 480, UseContentSize: true}`；root 布局由旧固定 `w:920,h:700` 改为 `w:"fill",h:"fill"`，真正跟随内容区 DIP 尺寸（DPI/逻辑像素由 MyGo 处理）。

### 2.2 断点与行为（对齐参考 `stage.go`/`chrome.go`/`gallery.go` 并文档化）

| 断点 | 范围 | 行为 |
| --- | --- | --- |
| phone | `< 640` | 顶栏 `px8/gap4`、侧栏/主题/Next accent/Toggle motion 按钮 30×30、品牌隐藏文字与徽标只留 SVG 标记、Search 34×34 仅图标、tabs 字号 11/padding 5、页面 `pt14/pb32/px12/gap20`、标题 26、SectionTitle 18、预览卡 `p11/minH148/radius16`、API 表堆叠、Keyboard 表改纵向（键位列换行到描述上方）、代码块 `px10/py8`、字号 11、行号列 18 |
| compact | `< 780` | 侧栏脱离文档流：默认隐藏，顶栏 `Toggle sidebar` 打开 `sidebar-drawer` 绝对定位抽屉（宽 `min(296, max(220, width-32))`）+ 遮罩 `sidebar-backdrop`；点击抽屉导航项或遮罩关闭；内容区/ScrollView 占满全宽。Search 触发缩为 84px（仅保留 Search 文案，隐藏 `Ctrl K` Kbd） |
| narrowBar | `<= 900` | Next accent / Toggle motion 变为 34×34 图标按钮（保留可访问标签 `Next accent`/`Toggle motion`），Search 宽 148；900×700 为参考测试视口 |
| stackedTabs | `< 1000` | 顶栏五个 section tabs 移到第二行 `gallery-mobile-tabs`（高 36px + 1px 分隔），主栏高 52，总高约 89；`>= 1000` 恢复主栏内 inline tabs |
| wide | `>= 1100` | 侧栏 248px（900–1099 为 232px，780–899 为 216px） |
| pageLayout | `< 600` / `< 1024` / 默认 | 页面 padding/gap：14/12/20、22/24/40/24（gap24）、28/28/56/28（gap28）；标题 26↓/28/32，tracking -0.7/-0.8/-0.9；预览卡 padding 11/20/24/28、minH 148/200/220/240、radius 16/18/20/22；API 表在 `< 840` 切为堆叠卡片（Prop/Type/Default 行 + 描述），否则保留列布局并按 `<1000` 缩窄列宽；内容列 `maxW 860` 居中 |

- 顶栏品牌文字/`UIArc` Badge 在 phone 以下隐藏但按钮保留 `label="mygoui-tsx Gallery"`；tab `role=tab` + `accessSelected`；Preview/Code 同样使用 `role=tab`/`tablist`。
- 宽屏不设右侧 Inspector/TOC 栏（参考 `showInspector` 在 `>=1180` 显示）；内容保持 `maxW:860` 居中，多余宽度留白而非拉伸文本行，符合参考 stage 最大宽度设计。
- **滚动条与独立滚动（2026-12-28 补充，G29）**：根 Column 高度改为 `windowSize()` 驱动 `h: vp.height()`，修复 `h:"fill"` 退化为内容高度导致 `gallery-main`/侧栏 viewport 等于内容无法滚轮滚动的问题；`gallery-main`/`gallery-nav-scroll`/抽屉 Sidebar/`code-scroll` 均 `keepScrollbars` + 6px thumb/10px track（`nativePalette.scrollbar` 随主题），侧栏与主内容、代码块独立滚动，窄窗抽屉内也可滚且滚动条可见；`CodeBlock` 独立 ScrollView（`maxH` 桌面 320 / 手机 220）。测试见 `scroll_test.go::TestGalleryScrollAreas` / `TestGalleryCompactDrawerScroll` 与 `TestRealWindowGallery` 新步骤。

## 3. 差异与未做项

- **UIArc 页面覆盖**：8 个易复用页接入真实预览（Button 等 Controls 8 页 + Slider）；本轮扩充后另有 27 页映射接入（Inputs & Form 6 + Pickers 4 + Overlays & Menus 9 + Display 3 + Navigation 3 + Controls tabs + Desktop scroll-area），共 **35/121** 页真实预览，其余 86 页仍为占位；新组件页共用 `pages/controls/<id>.tsx` 预览与元数据（`UIARC_MODULE_MAP` 映射，UIArc breadcrumb 显示对应页/组标题），并非逐页照搬 `pages_*.go` 的 UIArc Summary/API。
- **Blocks/Screens 概览**：参考默认显示 Overview 概览网格/卡片；本切片默认落在第一组第一页（Blocks `Analytics/KPI drilldown`、Screens `Dashboards/Metrics dashboard`），侧栏无 `Overview` 快捷项，均为占位页；未实现 Thumbnail/Screen 画布。
- **Icons**：仅占位分组，未实现 Lucide 图标浏览器/收藏/最近/集合/绘制/筛选。
- **侧栏尺寸**：参考使用可拖拽 `SplitPane`（210–320）与 `SplitPane` 面板持久化；这里使用响应式固定宽度（248/232/216）+ 窄屏抽屉，无拖拽调整与宽度持久化。
- **参考辅助功能未做**：Appearance popover（density/reveal/reveal 预设）、Command palette、预览 viewport/全屏/Reset/缩放、Inspector “On this page”、代码复制/高亮/Toast、侧栏列表滚动渐隐、URL 路由/历史、Appearance 偏好持久化。
- **窄屏抽屉动画**：使用 `Show` 直接挂载/卸载 + 绝对定位（无遮罩淡入/抽屉滑入动画）；点击外部/导航可关闭，Escape 关闭未实现（缺全局键消费，G25）；抽屉内导航仍可滚轮/拖动滚动条滚动（`TestGalleryCompactDrawerScroll`）。
- **测试边界**：`ui.NewTester` 覆盖 1280×800、900×700、640×480、360×640 与 `Tester.Resize` 动态往返；真实窗口 opt-in smoke 通过 `Gallery → Resize compact / Resize desktop` 菜单调用 `Window.SetContentSize(640×480 / 1040×720)` 实际验证窗口缩放与抽屉导航（Windows 桌面实机）。macOS/Linux 真实窗口缩放未在本机验证。

## 4. 测试与本地验证证据

均在 `D:\mygo-tsx` 本地执行，**未运行/触发/等待 GitHub Actions CI**；`package.json` 原有未提交 `packageManager` 改动未纳入提交。

| 校验 | 结果 |
| --- | --- |
| `npm run build:core` | PASS：同步 `runtime/core_virtual.js`、`runtime/jsx_runtime_virtual.js`（`windowSize` bridge + signal） |
| `npm run test:core` | PASS：`core tests passed`，新增 windowSize 缓存/订阅/`__dispatchEvent` resize/非法 payload 忽略 |
| `npm run test:mygoui` | PASS |
| `npm run typecheck:examples` | PASS |
| `npm run build:examples` | PASS（7 示例 + gallery 单文件 `dist/ui.js`） |
| `go test ./adapter/mygo ./reconciler` | PASS：新增 `position`/`top`/`right`/`bottom`/`left`/`zIndex` 与 windowSize bridge |
| `CGO_ENABLED=0 go test . -run TestRuntimeWindowSizeAndPosition` | PASS：`windowSize()` 初始 600×420 → `Tester.Resize(420,300)` 更新；绝对定位/inset/zIndex 几何与像素 |
| `CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v` | PASS：`TestGalleryHeadless`（保留旧流程并适配 UIArc tab/Foundations 入口）、`TestGalleryTabNavigationDatasets`、`TestGalleryResponsiveLayout`；真实窗口默认 skip |
| `MYGO_TSX_GALLERY_WINDOW=1 CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s` | PASS（Windows 桌面实机约 2.8s）：初始树含 5 个 tab 标签；点击 `tab-UIArc` 后 UIArc 侧栏出现 `Charts`/`Inputs & Form`/`nav-foundations`；Foundations 交互/主题/accent/loading；`Gallery → Resize compact` 调用 `SetContentSize(640,480)` 后树中 `gallery-nav`/`sidebar-divider` 消失且 `gallery-mobile-tabs` 存在；`Toggle sidebar` 打开抽屉、点击 `nav-checkbox` 导航并关闭抽屉；`Gallery → Resize desktop`（1040×720）后侧栏恢复且 `gallery-mobile-tabs` 消失；菜单 `Gallery → Quit` 干净退出 |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | PASS：全部包 `ok`（含 adapter/mygo、reconciler、runtime、compiler、archive、examples；gallery 3.4s） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | PASS：全部包 `ok`，无数据竞争报告 |
| `go vet ./...` / `gofmt -l .` | PASS：无输出 |

### 新增测试断言摘要

- `TestGalleryTabNavigationDatasets`：Headless 13 组计数（9/7/4/4/10/5/10/6/9/5/10/5/2）与 Headless 不出现 `nav-foundations`/Motion 默认折叠；切换到 UIArc 后 12 组计数（16/16/6/7/7/14/18/7/4/11/6/9）且 Headless 特有组消失、`Filter components` 输入 `Calendar` 自动展开 `Dates & Color`/清空恢复折叠；当前页 UIArc Button 真实预览、`nav-copy-button` 占位进度 `8/121`、UIArc `nav-slider` 复用 Slider 预览；Headless/UIArc 来回切换保留各自选中页与状态；Blocks（5 组 22 页）默认 KPI drilldown 占位、点击 `nav-plan-billing`；Screens（7 组 12 页）默认 Metrics dashboard 占位；Icons 占位页；品牌首页返回 Headless Controls/Button；tab 激活像素在 Headless/UIArc 间切换。
- `TestGalleryResponsiveLayout`：1280×800 侧栏 248/顶栏 52/无 mobile tabs/文本按钮/`Ctrl K`；`Tester.Resize(900,700)` 侧栏 232、tabs 下移、顶栏约 89、Next accent 缩为图标、API header 存在、内容/API/键盘/预览卡/Code 全部在 900px 内、Code/Preview 可交互；`Resize(640,480)` 侧栏消失、内容占满 640、顶栏≥80 不重叠、标题高度小于宽屏、API header 隐藏且堆叠、预览卡紧凑、API/键盘/预览/Code 不横向溢出；Save draft/Undo 交互仍工作；抽屉打开宽度≤310 且不越界、关闭可切换、点击 `nav-checkbox` 页面切换且抽屉关闭、页面继续不溢出；`Resize(1280,800)` 侧栏 248 与 inline tabs 恢复。360×640 额外验证 phone 顶栏/5 tabs 不溢出、Search 34、品牌仅图标、堆叠表/代码、抽屉导航。
- `TestGalleryHeadless`（更新）：初始改为 5 tabs 检查；在进入 Foundations 前点击 `tab-UIArc` 等待 UIArc 数据集；主题扫描前切回 `tab-Headless` 恢复 Headless 导航；其余 9 个 Controls 页交互/像素/无障碍/深色/清理断言全部保留。
- Core/Go 新增：`packages/core/test/core.test.mjs` windowSize 测试；`adapter/mygo/adapter_test.go` 新样式字段合法/非法；`mygoui_runtime_support_test.go::TestRuntimeWindowSizeAndPosition`。

## 5. Gap Register 更新

新增 **G28（已修）**：`windowSize()` 原生尺寸响应式信号 + `position`/`top`/`right`/`bottom`/`left`/`zIndex` 样式，证据见上表与 [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md) §1 G28。
