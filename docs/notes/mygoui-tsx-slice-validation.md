# mygoui-tsx 最小垂直切片验证记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 环境 | Windows 10 amd64 桌面实机；Go 1.27.3；Node v23.11.1；npm 10.9.2；MyGo `v1.0.0-beta.17`；moejs `v0.1.1`；esbuild `0.28.2`；TypeScript `7.1.2` |
| 参考实现 | `Cyenoch/mygoui` v0.6.0（tag `v0.6.0` → commit `6347157e61fe2103cf151b6b5c0e9bf6e54df377`，MIT；`uiarc/tokens.go`、`uiarc/provider.go`、`uiarc/controls.go`、`uiarc/display.go`、`uiarc/feedback.go`、`uiarc/motion.go`） |
| 交付范围 | `packages/mygoui-tsx`（主题底座 + `Badge` / `Separator` / `Kbd` / `Spinner` / `Button`）+ `examples/mygoui-tsx-gallery` + 运行时缺口修复 + 文档/Gap Register |
| 关联文档 | [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)、[`../README.md`](../../README.md)、[`../../packages/mygoui-tsx/README.md`](../../packages/mygoui-tsx/README.md)、[`../../examples/mygoui-tsx-gallery/README.md`](../../examples/mygoui-tsx-gallery/README.md) |

## 1. 完成项

| 要求 | 状态 | 交付位置 / 说明 |
| --- | --- | --- |
| 包骨架与主题/Token 底座 | 完成 | `packages/mygoui-tsx` workspace 包（`package.json`、`index.d.ts`、`src/theme.ts`、`src/index.tsx`、`LICENSE` MIT、`NOTICE.md` 归属声明、`README.md`）。`src/theme.ts` 按 mygoui 源码移植：`NeutralScale` 12 级 Oklch 中性色、8 个 `Accents`（Neutral/Violet/Blue/Green/Amber/Orange/Coral/Rose）明暗各 5 色阶+控制色、light/dark `Tokens`（Background/Surface/SurfaceRaised/SurfaceMuted/SurfaceHover/BorderSubtle/Border/BorderStrong/Foreground/TextSecondary/TextMuted/Accent*/Focus/Tones/Success/Warning/Danger/Info/Shadows/Control）、`Radii`、`ControlHeights`、`TypeScale`、`MotionTokens`、`Palette()`、`nativePalette()`、`oklch/alpha/mix/mixOklab`。`Appearance`（`dark`/`accent`/`reduceMotion`/`spacing` signals + `createAppearance`）与 `ThemeProvider`（映射原生 `ThemeProvider` 的 `theme/palette/spacing`）。 |
| 5 个基础组件 | 完成 | `Badge`（`BadgeWith`：tone 12 种 / size small·medium·large / outline / pill / dot；Oklab 混色、颜色过渡）；`Separator`（`BorderSubtle` 1px，无 orientation 时按父容器自适应，支持显式 horizontal/vertical）；`Kbd`（`KbdText` + subtle 对应 `KbdSubtle`）；`Spinner`（14/18/24；原生 `ui.Spinner` 持续旋转 + RoleProgress）；`Button`（primary/secondary/ghost/danger，small/medium/large，disabled/loading，核心 ButtonBase 语义角色，hover/pressed/focusVisible 状态、按压 scale、spring 颜色/姿势/阴影/宽度过渡）。每个组件导出 props 类型在 `packages/mygoui-tsx/index.d.ts`；`tsconfig` include 覆盖包源码与 `.d.ts`。 |
| 运行时能力检查与补齐 | 完成 | 发现并修复：阴影 `shadow`、字重 `fontWeight`、长度关键字 `w/h/min*/max*`（fit/fill/auto/minContent/maxContent）、`alignSelf`、`overflow`、`noWrap`、`focusVisible` 交互态、无限持续旋转 `Spinner` 核心组件、`ThemeProvider.palette`（语义色 + `focusRingWidth/focusRingOffset/radius/fontSize`）、CLI 解析 `mygoui-tsx` workspace TSX + tsconfig paths。均带 Go/Node 回归测试（详见第 4 节与 gap register）。 |
| Gallery 示例 + 自动化验证 | 完成 | `examples/mygoui-tsx-gallery`：`main.go`（真实窗口，920×700，菜单 Gallery→Quit，60s watchdog，`MYGO_TSX_UI`/`MYGO_TSX_GALLERY_TIMEOUT_MS`）、`src/ui.tsx`（主题切换/8 accent/Token 色板、Badge 全部 tone/尺寸/变体、Separator 横竖、Kbd base/subtle、Spinner 三尺寸、Button 4 变体/3 尺寸/disabled/loading/点击计数/Start·Stop load/reduce-motion 开关）、`gallery_test.go`（真实 `@mygo-tsx/cli` 构建 + `ui.NewTester` 无头测试 + PNG 截图证据断言）、`smoke_test.go`（opt-in 真实窗口 automation smoke）、`README.md`。`package.json` 新增 `build:gallery`（并纳入 `build:examples`）；CI 在 Windows+macOS 上运行新的 `test:mygoui` 与全部 gallery 无头测试（`go test ./...` 包含）。 |
| Gap register | 完成 | [`docs/notes/mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)：G1-G10 已修/确认（运行时/工具链改动+回归测试位置），G11-G12 合理绕过/延后，G13-G16 延后（reduce-motion 接入、嵌套 ThemeScope/Context、通用 role/aria、compiler 解析 workspace 包），每条含发现场景、需要能力、处理、证据/测试。 |
| 文档/回归/提交 | 完成 | 根 `README.md`、`tsconfig.json`、`docs/02-architecture.md`、`docs/03-roadmap.md`、`docs/AI_COMPONENT_SPEC.md`、`docs/notes/phase3-validation.md`、`CHANGELOG.md`、`packages/mygoui-tsx/{README,LICENSE,NOTICE}.md`、`examples/mygoui-tsx-gallery/README.md`、本记录；Conventional Commits 分段提交并推送 `main`。 |

## 2. 如何运行 Gallery / 测试

```sh
npm install
npm run build:core                 # 同步 core virtual modules（新增 Spinner 后必须）
npm run test:core
npm run test:mygoui                # mygoui-tsx 主题 Token/Oklab 混色单测
npm run typecheck:examples         # 示例 + packages/mygoui-tsx 源码类型检查
npm run build:examples             # 含 build:gallery
npm run build:gallery
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s
go vet ./... && gofmt -l .
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v

# 无头测试保存截图到临时目录（不提交）
# PowerShell: $env:MYGO_TSX_GALLERY_EVIDENCE_DIR='C:\Users\admin\AppData\Local\Temp\mygoui-gallery-evidence'
MYGO_TSX_GALLERY_EVIDENCE_DIR=/tmp/mygoui-gallery-evidence CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryHeadless -count=1 -v

# opt-in 真实窗口 smoke（有桌面显示环境）
# PowerShell: $env:MYGO_TSX_GALLERY_WINDOW='1'
MYGO_TSX_GALLERY_WINDOW=1 CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s
```

## 3. 实际验证结果与证据

以下均在仓库根 `D:\mygo-tsx` 实际执行：

| 命令 | 结果 |
| --- | --- |
| `npm run test:core` | PASS：`core tests passed` |
| `npm run test:mygoui` | PASS：`mygoui-tsx theme tests passed`（Oklab 混色与 MyGo 测试一致 red+blue=140/83/162、oklch、alpha hex8、accents、nativePalette 字段） |
| `npm run typecheck:examples` | PASS：`tsc -p tsconfig.json` 无错误（含 `packages/mygoui-tsx/src/index.tsx`/`theme.ts` 与 gallery） |
| `npm run build:examples` | PASS：7 个示例产物均构建成功；`examples/mygoui-tsx-gallery/dist/ui.js` 58,456 bytes（带 `mygoui-tsx` 源码打包进单文件 ESM） |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | PASS：全部包 `ok`（含 `mygotsx`、`adapter/mygo`、`archive`、`compiler`、`examples/mygoui-tsx-gallery`、其余 examples/experiments/protocol/reconciler/registry/runtime） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | PASS：全部包 `ok`，无数据竞争报告 |
| `go vet ./...` / `gofmt -l .` | PASS：无输出 |
| `CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v` | PASS：`TestGalleryHeadless`（真实 CLI 构建 + `ui.NewTester` 920×700 + `DevMode: true`） |
| `MYGO_TSX_GALLERY_EVIDENCE_DIR=... go test ... -run TestGalleryHeadless -v` | PASS：写出 `gallery-light.png` 920×700 57,211 bytes、`gallery-dark.png` 920×700 59,814 bytes（临时目录，未提交）；PNG 头与尺寸校验通过，目视检查 light/dark 布局、Badge tone、Kbd、Spinner、Button 状态均正常 |
| `MYGO_TSX_GALLERY_WINDOW=1 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 180s`（Windows 桌面实机） | PASS（4.63s）：window discovery 36.8ms；初始 GPU capture 920×700 57,220 bytes；点击 increment / Toggle theme / Next accent 523.9ms；Start/Stop load 5.7ms；菜单 Gallery→Quit 干净退出 28.6ms |

### 无头测试图像/交互断言清单（`gallery_test.go`）

- 初始文本：标题、theme/accent/reduce-motion 状态、clicks/loading、Badge 各 tone、Kbd/Separator/Spinner 标签、Button 变体/尺寸/禁用/loading 文本；
- 无障碍角色：`tt.AccessByRole(ui.RoleProgress, "spinner-small"/"spinner-medium"/"spinner-large")` 均存在；`Spinner` 矩形 14/18/24；
- 像素断言：light 背景近白（luminance ≥700）；`swatch-accent` = `#7747ff`（Violet）；success/danger Badge 背景不同且不等于页面背景；Kbd base 与 subtle 像素不同；横向 Separator 矩形 860×1 且像素≠背景；纵向 Separator 1×28；Spinner `Advance(250ms)` 前后整图像素变化（持续旋转）；
- 交互：`Increment` → `clicks: 1`；disabled 点击不改变计数；`Hover("btn-primary")` 后像素按 spring 变亮且与 base 不同；`Press` 后像素与 hover 不同；`Start load` → `loading: yes`，按钮为 spinner 加宽（>+8px）且点击不增加计数，`Stop load` 恢复 idle 宽度；`Toggle theme` → dark 背景变暗且 success Badge 颜色变化；`Next accent` → Blue dark swatch 像素 `#6ba3ff`；`Toggle motion` → reduce-motion on；最后切回 light 背景完全恢复；
- 清理：`ins.Close()` + `tt.Frame()` + `Done`，`ins.Err()` 无错误，`Ins.Stats().Nodes/Styles/Callbacks/PendingOps` 全部归零。

### 截图证据说明

- 无头截图为 `ui.NewTester` 渲染的 920×700 PNG，保存到 `MYGO_TSX_GALLERY_EVIDENCE_DIR`（本次为 `C:\Users\admin\AppData\Local\Temp\mygoui-gallery-evidence\gallery-light.png` 57,211 bytes、`gallery-dark.png` 59,814 bytes）；测试默认落盘在 Go `t.TempDir()` 并在日志打印路径，不进入仓库/不提交大二进制。
- 真实窗口 capture 由 MyGo `plugins/automation` 的 GPU `CapturePage` 返回 PNG（920×700，57,220 bytes），仅在 opt-in smoke 日志中校验 PNG 头与尺寸，不落盘提交。
- 目视检查：light/dark 两套主题完整，Header 三按钮/Toggle 状态、11 色 Token 色板、Badge 10 tone 行 + 5 变体行、Inline 行（Kbd base/subtle、竖直 Separator、三尺寸 Spinner）、Button 4 变体/3 尺寸/Disabled/Disabled click/Loading action/Start/Stop/Increment 与状态文本均清晰无溢出（截图见临时目录）。

## 4. 发现并修复的 mygo-tsx 缺口（摘要）

逐条细节/证据见 [`mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md)。本切片真实改动位于 `adapter/mygo/style.go`、`adapter/mygo/adapter.go`、`adapter/mygo/renderer.go`、`packages/core/src/index.ts`、`packages/core/index.d.ts`、`packages/cli/src/cli.mjs`、`tsconfig.json`：

1. **G1 阴影**：`shadow` 单/多图层 `BoxShadow`（适配 `hover/pressed/focusVisible/disabled/enter/exit` 与 `animate.shadow`）→ `s.Shadow`；回归 `TestCompileStyleExtendedProperties`、`TestRuntimeStyleGaps` 红色阴影像素。
2. **G2 字重**：`fontWeight`（数字/命名）→ `s.FontWeight`；同上测试。
3. **G3 长度关键字**：`w/h/minW/minH/maxW/maxH` 支持 `"fill"|"fit"|"auto"|"minContent"|"maxContent"`；测试 `"fit"` 按钮宽 <300 与 gallery 布局。
4. **G4 alignSelf**：`s.AlignSelf`；测试 `Row alignSelf:"start"` 不拉伸 + Separator 拉伸断言。
5. **G5 overflow/noWrap**：`s.Overflow` / `s.NoWrap`；adapter 单测 + Badge clip/Kbd noWrap 截图。
6. **G6 focusVisible 交互态**：`s.FocusVisible`；`TestRuntimeStyleGaps` Tab 后背景红→绿像素。
7. **G7 无限旋转动画缺口**：新增核心 host `Spinner` → MyGo 原生 `ui.Spinner()`（原生帧时钟持续旋转、RoleProgress、无 JS rAF）；测试 spinner Advance 图像变化/gallery 三尺寸与角色；通用 JS loop/keyframes 延后（G13）。
8. **G8 ThemeProvider 语义调色板覆盖**：新增 `palette` prop → `applyThemePalette` 写派生 `ui.Theme`（含 focusRingWidth/Offset/radius/fontSize，支持动态 getter）；adapter 单测 + `TestRuntimeStyleGaps` palette-box 像素 + gallery 原生 Themed 背景。
9. **G9 workspace 包解析**：CLI 解析 `mygoui-tsx` TSX 源码 + tsconfig paths/include + package-lock link；typecheck/build gallery/test:mygoui 验证。
10. **G11 颜色**：hex（含 `#rrggbbaa`）运行时已支持；Oklch/Oklab/alpha 混色在 `packages/mygoui-tsx/src/theme.ts` 以标准公式实现并输出 hex，组件动态读 `Palette`（无硬编码色值），`test:mygoui` 校验与 MyGo Oklab 结果一致。

## 5. 与 mygoui 的差异与未做项

### 设计/实现方式差异

- **非官方、TSX 重写**：保留 mygoui 与 Arc token 的 MIT 归属（`packages/mygoui-tsx/LICENSE` + `NOTICE.md` + README）；不复制 mygoui Go 源码、不引入 mygoui Go 依赖。
- **主题机制**：mygoui 用 `KitProvider`（窗口 Appearance + 原生 `ui.Theme`）+ `ThemeScope`（子树动态 `*ui.Theme` + `TokensOf`）；本切片以 `createAppearance()` signals + 根 `ThemeProvider` 映射原生 `ThemeProvider(theme/accent/spacing/palette)`，TS 侧 `Palette(dark, accent)` 动态计算；`nativePalette` 同步原生控件/焦点环。**未实现嵌套 ThemeScope/JSX Context**（G14）。
- **组件差异**：
  - `Badge`：与 `BadgeWith` 对齐（12 tone / 3 尺寸 / outline / pill / dot / 颜色过渡）；未提供 `Override`/`Leading`/`Trailing`/`BadgeAnchor` 等通用覆盖槽与锚点组件（切片外）。
  - `Separator`：视觉对齐（1px BorderSubtle + 自适应轴），底层用 `Box` 而非 `headless.Separator`，缺少 separator 无障碍 role（G15）；未提供 `style` 外部任意 `style.Attr` 覆盖（改为 `style` 合并样式对象）。
  - `Kbd`：`KbdText`/`KbdSubtle` 视觉对齐（22 高、圆角、SurfaceMuted/Border/TextMuted、subtle 透明）；未实现 `ui.KeyShortcut` 格式化参数（直接接受文本）和 `tnum` fontFeatures（G12）。
  - `Spinner`：三尺寸 14/18/24、RoleProgress、label 对齐；连续旋转用 MyGo 原生 `ui.Spinner()`（无 JS 帧循环）；**reduced-motion 不切换静态图标**（MyGo 原生 spinner 在系统 reduced motion 下仍旋转；mygoui 会显示静态 LoaderCircle），JS `Appearance.reduceMotion` 未接入原生 MotionSystem（G13）；未引入 lucide 图标。
  - `Button`：4 variant / 3 size / disabled / loading 对齐视觉（原生状态、按压 scale、spring 过渡、focus ring 来自原生 Theme+Focused/FocusVisible）；`loading` 是本切片新增的合理 prop（mygoui 中加载态在 `ActionButton`，普通 `Button` 无）；未实现 `ActionButton` 阶段机、图标槽/带动画宽度 morph 的 `FitLabel`（仅用 `animate.width` 过渡按钮宽度），无 `Override`/icon-only 逻辑。
- **样式子集**：通过本次修复已覆盖本切片所需，仍不含 `fontFeatures`/`letterSpacing`/`lineHeight`/`margin`/`wrap`/任意 CSS（G12）；`shadow` 仅 BoxShadow 列表（无渐变 DSL，渐变仍走 Canvas/ShaderBox/Svg）。

### 未做项（本切片外）

- mygoui 其余组件（Card/Tag/Avatar/Input/Select/Checkbox/Switch/Dialog/Popover/Menu/Toast/Tooltip/Tabs/Sidebar/List/Table/Tree/Command/Charts 等）均未实现；本切片严格只做 5 个基础组件 + 主题底座。
- 通用 JS 声明式无限循环/关键帧动画 API（`ui.Loop`/`ui.Keyframes` 映射到样式 props）未新增（仅原生 `Spinner`）。
- 嵌套 `ThemeScope`/JSX Context（G14）、通用 role/aria/range/a11y props（G15）、`compiler.LoadTSX` 解析 workspace TSX 包（G16）、`Appearance.reduceMotion` 接入原生 MotionSystem（G13）。
- Gallery 的 `theme toggle`/`accent`/`motion` 均为运行时信号切换；未做持久化/跨窗口同步（超范围）。

## 6. 提交记录

- `fd66d4c` `feat(style): add shadow, layout and focus states plus native Spinner`
- `a337f75` `feat(mygoui-tsx): add UIArc theme foundation, base components and gallery`
- 文档与 CI 提交：`docs(mygoui-tsx): record slice validation, gap register and CI coverage`（见最新 `git log`）

推送 `origin/main` 后确认 GitHub Actions（windows-latest + macos-latest）最新 main CI 结果（见交付报告/最新 run）。
