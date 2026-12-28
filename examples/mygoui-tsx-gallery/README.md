# examples/mygoui-tsx-gallery

`mygoui-tsx` 最小垂直切片的 Gallery 示例：一个真实的 MyGo 窗口 + `@mygo-tsx/cli` 构建的 TSX，展示主题底座与 5 个基础组件。

- 主题：`ThemeProvider` + `createAppearance`（light/dark、8 个 accent 色阶、reduce-motion 开关）；Gallery 顶部有 Token 色板行实时跟随主题。
- 组件：`Badge`（全部 tone / 尺寸 / outline / pill / dot）、`Separator`（横/竖）、`Kbd`（base + subtle）、`Spinner`（14/18/24 三种尺寸持续旋转）、`Button`（4 个 variant、3 个尺寸、disabled、loading、hover/pressed/focus-visible 原生状态、按压缩放与 spring 过渡）。

## 构建与运行

```sh
npm install
npm run build:gallery
CGO_ENABLED=0 go run ./examples/mygoui-tsx-gallery
```

Windows PowerShell: `$env:CGO_ENABLED='0'`。

## 验证

```sh
# 无头测试：invoke @mygo-tsx/cli 构建 + ui.NewTester 渲染断言、像素/截图证据、交互、主题切换、清理
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v

# 可选：把无头测试生成的 PNG 截图保存到指定临时目录（不提交仓库）
$env:MYGO_TSX_GALLERY_EVIDENCE_DIR='C:\Users\<you>\AppData\Local\Temp\mygoui-gallery-evidence'
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryHeadless -count=1 -v

# 真实窗口 GPU 截图 + 自动化点击 smoke（有桌面显示环境时 opt-in；默认 skip）
$env:MYGO_TSX_GALLERY_WINDOW='1'
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s
```

无头测试覆盖：全部组件与状态文本、Spinner 可访问角色与持续旋转、Badge/Kbd/Separator 像素、hover/pressed 颜色变化、disabled/loading 点击拦截与宽度变化、light/dark 背景与 Badge 颜色切换、accent 色板切换、reduce-motion 开关、Close 后统计归零。截图写入 Go 测试临时目录（或 `MYGO_TSX_GALLERY_EVIDENCE_DIR`），不提交大二进制；验证记录见 [`docs/notes/mygoui-tsx-slice-validation.md`](../../docs/notes/mygoui-tsx-slice-validation.md)。
