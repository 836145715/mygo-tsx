# examples/mygoui-tsx-gallery

mygoui Headless 对照 Gallery：真实 MyGo 窗口（920×700）+ `@mygo-tsx/cli` 构建的 TSX。

- **导航框架**：左侧镜像 mygoui Gallery 的 13 个 Headless 分组与 86 个示例（名称、数量、顺序与 `internal/gallery/headless.go` 一致）；顶部 Appearance（light/dark、8 accent、reduce-motion）；主区含标题/摘要、`Preview` / `Code` 切换、`API reference` 表、`Keyboard interactions`、`Accessibility`、`Related`；未实现页面给出 `TODO` 与 `Progress: 9/86` 占位。
- **Controls 9/9 已实现**：Button、Checkbox、Checkbox Group、Switch、Toggle、Toggle Group、Radio Group、Slider、Toolbar（使用 `packages/mygoui-tsx` 的 `Headless*` 组件，真实点击/键盘/受控 Signal 交互与主题响应）。
- **UIArc Foundations 页**：保留原有主题 Token 色板与 5 个基础组件（`Badge`、`Separator`、`Kbd`、`Spinner`、`Button`）的展示与回归测试覆盖。
- **其余 12 组**：77 页均为导航占位，不提前实现；后续按 `src/catalog.ts` 的 `GroupEntry` + `ControlsPage` 模板逐组扩充。

对照详情、差异与测试证据见 [`docs/notes/mygoui-tsx-controls-parity.md`](../../docs/notes/mygoui-tsx-controls-parity.md) 与 [`docs/notes/mygoui-tsx-gaps.md`](../../docs/notes/mygoui-tsx-gaps.md)。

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
$env:MYGO_TSX_GALLERY_EVIDENCE_DIR='C:\Users\<you>\AppData\Local\Temp\mygoui-controls-evidence'
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryHeadless -count=1 -v

# 真实窗口 GPU 截图 + 自动化点击 smoke（有桌面显示环境时 opt-in；默认 skip）
$env:MYGO_TSX_GALLERY_WINDOW='1'
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s
```

无头测试覆盖：13 组导航与数量标签、Controls 9 页的挂载/点击/Space·Enter/方向键/Home·End/指针拖动、受控信号状态文本、AccessByRole 角色与 Checked/Mixed、Toggle/Checkbox 主题像素、Code/Preview 切换、占位页进度、UIArc Foundations 旧回归（Badge/Kbd/Separator/Spinner/Button）、dark + Blue + reduce-motion 下所有 Controls 页重新挂载与 checkbox `#6ba3ff` 像素、Close 后统计归零。截图写入测试临时目录（或 `MYGO_TSX_GALLERY_EVIDENCE_DIR`），不提交大二进制。
