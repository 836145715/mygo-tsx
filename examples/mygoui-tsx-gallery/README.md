# examples/mygoui-tsx-gallery

mygoui Headless 对照 Gallery（UIArc 外观）：真实 MyGo 窗口（920×700）+ `@mygo-tsx/cli` 构建的 TSX。

- **Gallery 外壳对齐 mygoui v0.6.0 `internal/gallery/chrome.go`**：紧凑 52px 顶栏（品牌 SVG 标记 + `mygoui-tsx Gallery` + `UIArc` 徽标、`Headless` / `UIArc` 分栏 tabs、顶部 Search 触发外观与 `Ctrl K` 提示、侧栏折叠按钮、主题切换/Next accent/Toggle motion 紧凑控件）；左侧 248px 侧栏（真实可用的 `Filter Headless` 搜索过滤 + 可见数量、查询非空时 `Clear filter` X 按钮、可折叠分组与计数、当前页高亮、TODO 占位行、底部版本与 Appearance 状态）。
- **Controls 9/9 使用 UIArc 样式层组件**：Button、Checkbox（含 TriState）、Checkbox Group、Switch、Toggle、Toggle Group、Radio Group、Slider、Toolbar。页面含面包屑、标题/摘要、带下划线的 `Preview` / `Code` tabs、22px 圆角预览卡片、带行号等宽字体的代码块（`Equivalent TSX (mygoui-tsx UIArc)`）、`API reference` 表、`Keyboard interactions` 键帽表、`Accessibility` 要点与 `Related` 徽标。
- **UIArc Foundations 页**：保留原有 Token 色板与 5 个基础组件（`Badge`、`Separator`、`Kbd`、`Spinner`、`Button`）的回归展示。
- **其余 12 组**：77 页为导航占位（`TODO` + `Progress: 9/86`），不提前实现。

对照详情、差异与测试证据见 [`docs/notes/mygoui-tsx-uiarc-controls-alignment.md`](../../docs/notes/mygoui-tsx-uiarc-controls-alignment.md)、[`docs/notes/mygoui-tsx-controls-parity.md`](../../docs/notes/mygoui-tsx-controls-parity.md) 与 [`docs/notes/mygoui-tsx-gaps.md`](../../docs/notes/mygoui-tsx-gaps.md)。

## 多文件组织（前端式）

```text
examples/mygoui-tsx-gallery/src/
  ui.tsx                     # 唯一挂载入口：只渲染 <App />
  App.tsx                    # Appearance/导航/侧栏显示 + 顶栏/主区布局
  catalog.ts                 # 纯数据：13 组 / 86 页导航定义
  signals.ts                 # Gallery 示例共享 signals 类型与创建函数
  components/
    TopBar.tsx               # 顶栏（品牌/tabs/Search/外观控件/侧栏切换）
    Sidebar.tsx              # 侧栏（过滤/折叠分组/高亮/footer 状态）
    ControlsPage.tsx         # Controls 页模板（面包屑/标题/PreviewTabs/区块）
    PreviewTabs.tsx          # 下划线 Preview/Code tabs + 预览卡片
    CodeBlock.tsx            # 带行号的代码块卡片
    ApiTable.tsx             # API reference 表（monospace pill 代码样式）
    KeyboardTable.tsx        # Keyboard interactions 键帽表
    SectionTitle.tsx         # 22px 区块标题
  pages/
    FoundationsPage.tsx      # UIArc 5 组件 + Token 色板页
    PlaceholderPage.tsx      # 非 Controls 占位页（TODO/进度）
    controls/
      button.tsx checkbox.tsx checkbox-group.tsx switch.tsx toggle.tsx
      toggle-group.tsx radio-group.tsx slider.tsx toolbar.tsx
      types.ts preview-context.ts index.ts
```

约定：

- 入口 `ui.tsx` 只挂载；`App.tsx` 负责状态/布局/页面切换；导航数据纯数据；通用 UI 放 `components/`；每个 Controls 示例的预览、代码片段与 API/键盘/无障碍/Related 元数据在各自 `pages/controls/<id>.tsx`，`pages/controls/index.ts` 汇总为 `CONTROL_PAGES`。
- 页面使用**相对静态 import** 与各目录 barrel；共享示例 signals 放 `signals.ts`，预览 Token 辅助放 `pages/controls/preview-context.ts`；`@mygo-tsx/cli` 的 esbuild 自动打包为单文件 `dist/ui.js`。
- 样式只用原生语义 props + `Palette`/Token/hex8（含 `letterSpacing`/`lineHeight`/`fontFeatures`/`fontFamily`/`wrap`/`cursor`/`placeholderColor` 等运行时能力），不使用 Tailwind/CSS class。

## 构建与运行

```sh
npm install
npm run build:core
npm run build:gallery
CGO_ENABLED=0 go run ./examples/mygoui-tsx-gallery
```

Windows PowerShell：`$env:CGO_ENABLED='0'`。

## 验证

```sh
# 无头测试：真实 CLI 构建 + ui.NewTester 渲染/交互/键盘/无障碍/像素/主题/清理
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryHeadless -count=1 -v

# 可选：把无头测试生成的 PNG 截图保存到指定临时目录（不提交仓库）
$env:MYGO_TSX_GALLERY_EVIDENCE_DIR='C:\Users\<you>\AppData\Local\Temp\mygoui-uiarc-evidence'
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryHeadless -count=1 -v

# 真实窗口 GPU 截图 + 自动化点击 smoke（有桌面显示环境时 opt-in；默认 skip）
$env:MYGO_TSX_GALLERY_WINDOW='1'
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s
```

无头测试覆盖：13 组导航与数量标签、顶栏/侧栏折叠与过滤（真实 Input 输入 `Motion` 过滤并自动展开，点击 `Clear filter` 清空恢复）、当前页高亮像素、Button Save draft 内联 SVG 图标像素、9 个 Controls 页的挂载/点击/Space·Enter/方向键/Home·End/指针拖动、受控信号状态文本、AccessByRole 角色与 Checked/Mixed、Checkbox/Switch/Toggle 像素、Preview/Code 切换（UIArc 代码块）、占位页进度、UIArc Foundations 回归、dark + Blue + reduce-motion 下所有 Controls 页重新挂载与 checkbox `#6ba3ff` 像素、Close 后统计归零。截图写入测试临时目录（或 `MYGO_TSX_GALLERY_EVIDENCE_DIR`），不提交大二进制；证据截图包含 `gallery-button-light`、`gallery-code-light`、`gallery-checkbox-light`、`gallery-toggle-group-light`、`gallery-slider-light`、`gallery-toolbar-light/dark`、`gallery-foundations-light/dark`、`gallery-controls-dark`。
