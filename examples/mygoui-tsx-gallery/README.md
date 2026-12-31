# examples/mygoui-tsx-gallery

mygoui Gallery（UIArc 外观）：真实 MyGo 窗口（默认 920×700，最小 360×480），默认在进程内把 `src/ui.tsx` 编译为低内存单文件 bundle，并监听源码变化做完整重载（无需预构建 `dist/ui.js`）；需要按模块增量 HMR 时设置 `MYGO_TSX_GALLERY_HMR=1`（HMR 模块注册表占用更多 JS/字节码内存）。

- **5 个顶部 section tabs 联动左侧导航（对齐 mygoui v0.6.0 `internal/gallery/chrome.go`）**：
  - `Headless`：13 组 / 86 个示例（**86/86 已实现**：Controls 9、Inputs & Forms 7、Pickers 4、Disclosure & Navigation 4、Overlays & Menus 10、Display 5、Workspace 10、Collections 6、Commands & Search 9、Gestures & Drop 5、Editing & Pickers 10、Panels & Activity 5、Motion 2；无 TODO 占位页）。
  - `UIArc`（源码 Components）：12 组 / 121 个组件页（**121/121 接入真实预览**：原 8 个 Controls 页 + 27 页映射 + Forms/Inputs 与 Feedback/Display/Content 独立预览页 + Overlays/Menus 与 Data/Collections 独立预览页 + Dates & Color 7 页映射 + Charts 6 页独立预览 + Navigation/Desktop & Shell 11 页独立预览 + Motion & Media/Text morph 独立预览；无 TODO 占位页），另有固定 `Foundations` 入口保留原 Token + 5 基础组件回归页。
  - `Blocks`：5 组 / 22 页（**22/22 已实现**：全部由 `packages/mygoui-tsx/src/blocks/` 中的可复用组合模板渲染）；`Screens`：7 组 / 12 页（**12/12 已实现**：全部由 `packages/mygoui-tsx/src/screens/` 中的整屏模板渲染）；`Icons`：动态图标浏览器占位分组。
  - 每个 tab 独立侧栏分组/计数/过滤/折叠状态；切换 tab 更换导航数据集并恢复该分区上次选中页，当前 tab 高亮（`role=tab`/`accessSelected`）。
- **响应式布局**：由 `@mygo-tsx/core` `windowSize()` 原生窗口尺寸 signal（`ui.Context.Size()` + `ui.Watch` → bridge `__dispatchEvent`）驱动，无 JS 轮询/逐帧。断点：
  - `<640` phone：顶栏图标化/30px、隐藏品牌文字、Search 仅图标、页面 `pt14/px12`、标题 26、预览卡 `p11/minH148/radius16`、API 表堆叠、键盘表纵向、代码块紧凑；
  - `<780` compact：侧栏变为 `Toggle sidebar` 控制的绝对定位抽屉 + 遮罩，内容区占满宽度；
  - `<=900` narrowBar：Next accent / Toggle motion 变 34×34 图标按钮（保留可访问标签），Search 148；
  - `<1000` stackedTabs：tabs 移到顶栏第二行（`gallery-mobile-tabs`）；
  - `>=1100` wide：248px 侧栏（900–1099 232px，780–899 216px）；内容列 `maxW 860` 居中；`<840` API 表转堆叠卡片，页面间距/标题/预览卡按 `<600` / `<1024` / 默认三档缩放。
- **Controls 9/9 本轮新增 30 页 + 滚动条**：Controls、Inputs & Forms、Pickers、Disclosure & Navigation、Overlays & Menus、Display 页面使用 UIArc 样式层组件展示；页面含面包屑、标题/摘要、下划线 `Preview` / `Code` tabs（`role=tab`）、圆角预览卡片、带行号等宽代码块（`Equivalent TSX (mygoui-tsx UIArc)`）、`API reference`、`Keyboard interactions`、`Accessibility`、`Related`。主内容 `gallery-main`、侧栏 `gallery-nav-scroll`、抽屉侧栏、代码块 `code-scroll` 均使用原生 `ScrollView keepScrollbars` + 可见滚动条（6px thumb/10px track）；Gallery 根 Column 高度由 `windowSize()` 绑定窗口，侧栏/主区/代码/抽屉独立滚动，窗口缩放/窄屏抽屉下仍可滚。
- **UIArc Foundations 页**：保留 Token 色板与 5 个基础组件（`Badge`、`Separator`、`Kbd`、`Spinner`、`Button`）回归展示。

对照/响应式细节、差异与历史测试证据摘要见 [`docs/notes/README.md`](../../docs/notes/README.md)；当前运行时缺口登记见 [`docs/notes/mygoui-tsx-gaps.md`](../../docs/notes/mygoui-tsx-gaps.md)。

## 多文件组织（前端式）

```text
examples/mygoui-tsx-gallery/src/
  ui.tsx                     # 唯一挂载入口：只渲染 <App />
  App.tsx                    # Appearance/分区 tab/侧栏抽屉/响应式布局/页面切换
  catalog.ts                 # 纯数据：5 个 section 导航定义（Headless/UIArc/Blocks/Screens/Icons）
  responsive.ts              # 断点、页面布局指标、侧栏/抽屉宽度（读取 windowSize()）
  signals.ts                 # Gallery 示例共享 signals 类型与创建函数
  components/
    TopBar.tsx               # 顶栏（品牌/5 个 section tabs/响应式 Search/外观控件/侧栏切换）
    Sidebar.tsx              # 侧栏（按 section 数据集的过滤/折叠分组/高亮/计数/footer）
    ControlsPage.tsx         # Controls 页模板（面包屑/标题/PreviewTabs/区块）
    PreviewTabs.tsx          # 下划线 Preview/Code tabs + 响应式预览卡片
    CodeBlock.tsx            # 带行号的代码块卡片（窄屏紧凑换行）
    ApiTable.tsx             # API reference 表（窄屏堆叠卡片/桌面列布局）
    KeyboardTable.tsx        # Keyboard interactions 键帽表（窄屏纵向）
    SectionTitle.tsx         # 响应式区块标题
  pages/
    FoundationsPage.tsx      # UIArc 5 组件 + Token 色板页
    PlaceholderPage.tsx      # 非实现页占位（按 section 显示面包屑/TODO/进度）
    gallery-page.ts          # Blocks/Screens 页面定义辅助（元数据 + 组合预览）
    registry.ts              # 合并 Headless/UIArc/Blocks/Screens 页面模块
    blocks/                  # 22 个 Block 页面（每页一文件 + index.ts）
    screens/                 # 12 个 Screen 页面（每页一文件 + index.ts）
    controls/
      button.tsx checkbox.tsx checkbox-group.tsx switch.tsx toggle.tsx
      toggle-group.tsx radio-group.tsx slider.tsx toolbar.tsx
      input.tsx field.tsx fieldset.tsx form.tsx number-field.tsx otp-field.tsx password-field.tsx
      select.tsx listbox.tsx combobox.tsx autocomplete.tsx accordion.tsx collapsible.tsx tabs.tsx
      navigation-menu.tsx dialog.tsx alert-dialog.tsx drawer.tsx popover.tsx preview-card.tsx
      tooltip.tsx toast.tsx menu.tsx context-menu.tsx menubar.tsx avatar.tsx meter.tsx progress.tsx
      scroll-area.tsx separator.tsx
      types.ts preview-context.ts index.ts
  lab.tsx                    # 30 新组件 lab 测试入口（Props.page 选择）
```

滚动/组件测试文件：`scroll_test.go`（滚动条像素 + 独立滚动）、`lab_test.go`（30 组件交互/清理）、`newpages_test.go`（新页路由/UIArc 映射）、`blocks_screens_test.go`（34 个 Blocks/Screens 页面渲染与关键交互 + 窄屏响应式）、`smoke_test.go`（真实窗口 opt-in）。

约定：

- 入口 `ui.tsx` 只挂载；`App.tsx` 负责状态/布局/分区切换；导航数据纯数据；通用 UI 放 `components/`；响应式指标集中在 `responsive.ts`；每个 Controls 示例的预览、代码片段与 API/键盘/无障碍/Related 元数据在各自 `pages/controls/<id>.tsx`，`pages/controls/index.ts` 汇总为 `CONTROL_PAGES`。
- 页面使用**相对静态 import** 与各目录 barrel；运行时由 `internal/gallerydev` 调用 Go esbuild 内存编译（工作区 `mygoui-tsx` 通过 `PackageSource` 打包，不是 npm 包）；也可用 Go CLI（`cmd/mygotsx build`）预编译单文件产物。
- 样式只用原生语义 props + `Palette`/Token/hex8（含 `letterSpacing`/`lineHeight`/`fontFeatures`/`fontFamily`/`wrap`/`cursor`/`placeholderColor`/`position`/`top`/`right`/`bottom`/`left`/`zIndex` 等运行时能力），不使用 Tailwind/CSS class。

## 构建与运行

```sh
go run ./examples/mygoui-tsx-gallery
```

- 默认从当前目录 / 仓库根 / 可执行文件目录定位 `src/ui.tsx` 并在进程内编译为 HMR 产物，监听 `src/` 与工作区 `packages/mygoui-tsx/src/`（轮询 watcher，无 Node）；保存源码后增量 `HotUpdate`，编译或 HMR 失败保留旧 UI 并打印错误。
- `MYGO_TSX_GALLERY_SRC` 指定源码目录（或入口 `.tsx` 文件）；`MYGO_TSX_GALLERY_WATCH=0` 关闭自动监听；`MYGO_TSX_UI` 或 `MYGO_TSX_GALLERY_UI` 改为加载预编译产物（例如用 `go run ./cmd/mygotsx build examples/mygoui-tsx-gallery/src/ui.tsx --outfile examples/mygoui-tsx-gallery/dist/ui.js` 生成的 `dist/ui.js`）。
- 修改 `packages/core/src` 后仍需 `go run ./cmd/build-core` 同步内嵌虚拟模块。

Go-only 工具链：无需 npm install / Node。

Windows PowerShell：`$env:CGO_ENABLED='0'`。

## 验证

```sh
# 无头测试：Go CLI 构建（进程内 + os.TempDir 内容寻址缓存）+ ui.NewTester 渲染/交互/键盘/无障碍/像素/Tab 数据集/多视口响应式/主题/清理
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v
# 可选：MYGO_TSX_GALLERY_UI / MYGO_TSX_UI 指定预编译 Gallery 产物复用；MYGO_TSX_GALLERY_LAB_UI 指定 lab 产物

# 可选：把无头测试生成的 PNG 截图保存到指定临时目录（不提交仓库）
$env:MYGO_TSX_GALLERY_EVIDENCE_DIR='C:\Users\<you>\AppData\Local\Temp\mygoui-uiarc-evidence'
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryHeadless -count=1 -v

# 真实窗口 GPU 截图 + 自动化点击 + SetContentSize 缩放/抽屉 smoke（有桌面显示环境时 opt-in；默认 skip）
$env:MYGO_TSX_GALLERY_WINDOW='1'
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s
```

无头测试覆盖：`TestGalleryHeadless` 保留 9 个 Controls 页的点击/Space·Enter/方向键/Home·End/指针拖动/受控信号/无障碍/像素/主题/清理与 Foundations 回归，并适配 UIArc tab/Foundations 入口；`TestGalleryTabNavigationDatasets` 校验 Headless 13 组计数、UIArc 12 组计数/过滤/复用预览（进度 86/86 与 121/121；Undo and Redo 历史预览交互）、Headless↔UIArc 状态保留、Blocks 22 页/Screens 12 页真实组合页面、Icons 占位与 tab 高亮；`TestGalleryBlocksAndScreensPages`（`blocks_screens_test.go`）逐页打开 22 个 Blocks 与 12 个 Screens，校验摘要/无占位文案/无 DevMode 错误，覆盖 KPI 范围与指标、Plan dialog、通知矩阵、发布清单、Copilot、部署日志、API key、Code review、命令面板、看板、甘特、日历、收件箱、帮助中心、团队目录、AI Workbench、设置、发票等交互，并检查 360px 窄屏下页面与预览卡不横向溢出；`TestGalleryResponsiveLayout` 在 1280×800、900×700、640×480、360×640 与 `Tester.Resize` 往返中校验侧栏显隐/宽度/抽屉、堆叠 tabs、图标顶栏、标题/卡片缩放、API/键盘/代码不横向溢出、抽屉导航与交互仍可用；`TestGalleryScrollAreas` / `TestGalleryCompactDrawerScroll` 校验主区/侧栏/代码块/抽屉静止滚动条像素与滚轮独立滚动；`TestGalleryNewComponentPages` 校验新组件页与 UIArc 映射在 Gallery 外壳下的路由/Dialog Escape/Preview Card 交互；`TestGalleryPickerPages`、`TestComponentLabPickerPages`、`TestComponentLabUIArcPickerPages` 覆盖 Calendar/Range Calendar/Date Picker/Date Range Picker/Time Picker/Color Picker/Color Well 的 Headless 与 UIArc 页面交互/键盘/无障碍；`TestComponentLabPages`（`lab_test.go`）、`TestGalleryOverlayWavePages`/`TestOverlayComponentLabPages` 与 `TestGalleryCollectionLabPages`/`TestGalleryCollectionPagesRoute` 用缓存的 Go CLI 构建 lab 产物逐页验证 Wave 1 与 Wave 2 组件的交互/键盘/无障碍/视觉像素/Close 清理归零。真实窗口 smoke 实机验证 640×480↔1040×720 缩放、抽屉导航、新组件输入/Dialog/Accordion/主区滚轮滚动与滚动条。截图写入测试临时目录（或 `MYGO_TSX_GALLERY_EVIDENCE_DIR`），不提交大二进制。
