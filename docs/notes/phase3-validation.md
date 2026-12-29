# Phase 3 · 视觉增强、开发者体验与分发验证记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 环境 | Windows 10 amd64（真实桌面会话可用）；Go 1.27.3；Node v23.11.1；npm 10.9.2；MyGo `v1.0.0-beta.17`；moejs `v0.1.1`；esbuild `0.28.2`；TypeScript `7.1.2` |
| 测试边界 | 无头：`ui.NewTester`（CPU 光栅/内存布局/虚拟时钟）；真实窗口：`examples/smoke-window` 与 `examples/visuals`（Windows 实机 + MyGo `plugins/automation`）；macOS/Linux 真实窗口未在本机运行，由 GitHub Actions 无头回归覆盖 |
| 关联文档 | `docs/01-requirements.md`、`docs/02-architecture.md`、`docs/03-roadmap.md`、`docs/AI_COMPONENT_SPEC.md`、`CHANGELOG.md`、`README.md` |

## 1. 完成项（P3-1 ~ P3-5）

| 工作项 | 状态 | 交付位置 / 说明 |
| --- | --- | --- |
| mygoui-tsx 最小垂直切片（v0.4 前置） | 完成（2026-12-28） | `packages/mygoui-tsx` 主题底座（UIArc token/Appearance/ThemeProvider）+ 5 基础组件（`Badge`/`Separator`/`Kbd`/`Spinner`/`Button`）；`examples/mygoui-tsx-gallery`（无头测试/像素/截图证据 + opt-in 真实窗口 smoke）；mygo-tsx 运行时补齐 `shadow`/`fontWeight`/长度关键字/`alignSelf`/`overflow`/`noWrap`/`focusVisible`/原生持续旋转 `Spinner`/`ThemeProvider.palette`/CLI 解析 workspace 包；验证与缺口见 [`docs/notes/mygoui-tsx-slice-validation.md`](./mygoui-tsx-slice-validation.md)、[`docs/notes/mygoui-tsx-gaps.md`](./mygoui-tsx-gaps.md) |
| P3-1 声明式动画 | 完成 | core：`packages/core/src/index.ts`（`enter`/`exit`/`animate`/`matchId` 合并进 style bundle，无 JS rAF/帧循环）；类型：`packages/core/index.d.ts`；adapter：`adapter/mygo/style.go`（`ui.Animate(&ui.Transition{...})`、`s.Enter`/`s.Exit`、`Transition.Match`、`SpringOptions`、`Easing`、姿势 `s.X/Y/Scale/Rotate/Blur/Collapse`）；测试：`phase3_animation_test.go`（Tester `Animating`/`Advance` Settle、enter/exit 清理与重新进入、spring 样式过渡、reduced motion、`matchId` 中段宽度/往返、DevMode 非法配置 `RenderError`）；示例：`examples/visuals` |
| P3-2 图形逃生舱 | 完成 | adapter：`adapter/mygo/graphics.go`、`adapter/mygo/renderer.go`、`adapter/mygo/adapter.go`；core：`Svg`/`Canvas`/`ShaderBox` 组件与类型；`Svg` = `ui.ParseSVG` + `ui.Image`；`Canvas` = 紧凑命令数组校验 + 离屏 `ui.NewCanvas` 缓存/卸载释放；`ShaderBox` = 白名单预设 `shimmer`/`wave`/`meshGradient`/`blur` + 安全 Uniforms + Go 注入 `Time`/限帧/`p.ReduceMotion()` + `blur` CPU 回退；自定义 Kage 源码仅 `EngineOptions.TrustCustomShaders` 且 ≤16 KiB；测试：`phase3_graphics_test.go`（`ui.NewTester` 像素断言、Canvas 缓存/重绘/清理计数、ShaderBox 像素随时间变化/reduced-motion 静止/DevMode 诊断/信任边界）+ `packages/core/test/core.test.mjs`；`Instance.Stats` 增加 `CanvasDraws`/`LiveCanvases` |
| P3-3 归档与 Ed25519 | 完成 | `archive/archive.go`（`.mygopkg` ZIP：`manifest.json` + `ui.js` + `resources/` + `signature.json`；`Create`/`Sign`/`Bytes`/`Write`/`WriteFile`/`Read`/`ReadFile`/`Verify`/`Open`；结构/大小/路径/重名/额外项/哈希/版本/签名校验；`*archive.Error` 映射 `protocol.CodeArchive="archive"`）；`archive/cli.go` + `cmd/mygopkg`（`pack`/`verify`/`keygen`，PEM 或 base64/hex 原始 Ed25519 密钥）；`mygotsx.go`：`ModuleSource.Archive`/`TrustedKeys`、`FromArchiveBytes`/`FromPackageFile`、`Load`/`Reload` 执行前校验与清单元信息衔接；测试：`archive/archive_test.go`（round-trip、确定性字节、缺签名、不受信任/空公钥、篡改模块/清单/资源、额外文件、路径穿越、缺失资源、版本不兼容、CLI 密钥/打包/校验/拒绝）+ `phase3_archive_test.go`（真实 TSX fixture 经归档加载/渲染/Reload/拒绝篡改保持旧 Session） |
| P3-4 开发者体验 | 完成 | 原生错误叠层（`adapter/mygo/renderer.go`）追加诊断上下文：错误类别、节点、组件路径、属性、编译位置、超时/内存摘要、截断 JS 调用栈（保留 `界面渲染错误`、原错误消息、`重新加载` 与既有可访问名称）；`Instance.Diagnostics()`（`ID`/`State`/`ErrCode`/`Error`/`Stats`）；`InstanceStats` 新增 `AppliedOps`/`Builds`/`Cleanups`/`Reloads`/`CanvasDraws`/`LiveCanvases`；完整 `.d.ts` 与 `docs/AI_COMPONENT_SPEC.md`；测试：`phase3_dx_test.go`（RenderError 路径/属性叠层、RuntimeError 栈摘录、Diagnostics active/error/closed 快照） |
| P3-5 稳定化与发布 | 完成 | 版本统一 `0.3.0`（`protocol.EngineVersion`/CLI `minEngineVersion`/core meta/package.json/package-lock）；`CHANGELOG.md`、README、AI 规范、架构/路线图/依赖说明更新；新增 `examples/visuals`（无头 + 真实窗口 opt-in）；依赖保持锁定（见第 5 节）；P2-11 再次评估后继续延后（见第 7 节）；本记录 |
| P2-11 原生控制流特化（可选） | 继续延后 | 见第 7 节 |

## 2. 关键设计与 API 说明

1. **动画映射**：`style` 或组件顶层 `enter` / `exit` / `animate` / `matchId` 由 core 合并进 style bundle（不向 Go 发送独立属性）。adapter 编译为 `s.Enter(...)` / `s.Exit(...)` / `ui.Animate(&ui.Transition{...})`：
   - 曲线：`duration`（毫秒）+ `easing`（`linear` / `easeIn` / `easeOut` / `easeInOut` / `bounce` / `[x1,y1,x2,y2]`）；
   - 弹簧：`spring` 预设 `smooth`/`snappy`/`bouncy` 或 `SpringOptions` 对象（`duration`/`bounce` 或物理 `mass`/`stiffness`/`damping`/`precision`），在 adapter 中拒绝 MyGo 会 panic 的混合配置并返回结构化 `RenderError`；
   - 动画作用域：`colors`/`opacity`/`radius`/`shadow`/`pose`/`position`/`size`/`width`/`height`/`clipInset`、`exitDuration`/`exitEasing`/`exitDelay`、`afterExits`/`flip`/`fly`/`scaleContent`、`delay`/`oklab`/`nonMotion`；
   - `matchId` 字符串/数字映射为 adapter 私有 `matchID` 类型写入 `Transition.Match`，避免与其他 Match 身份冲突；`matchId` 可单独声明（默认 `Smooth` transition）或与 `animate` 同用。
   - JS 侧只声明目标/意图，MyGo 在 paint frame 中推进 retained tracks；没有向 JS 暴露 requestAnimationFrame、逐帧坐标回调或帧循环。
2. **图形与安全边界**：
   - `Svg`：接受 `svg`/`content`/`src` 标记字符串，`ui.ParseSVG` 解析后交给 `ui.Image`，`fit` 与 `Image` 一致；不读文件/网络。
   - `Canvas`：`width`/`height` 为画布像素（1..2048 且面积 ≤ 4M 像素），`style` 的 `w`/`h` 为布局尺寸；命令上限 1024 条、嵌套 clip ≤ 8 层、路径 ≤ 64 KiB、文本 ≤ 4 KiB；支持 `rect`/`fill`、`line`、`circle`、`stroke`、`fillPath`、`text`、`clip`。命令或尺寸变化才调用 `cv.Draw` 重绘离屏 `ui.NewCanvas`；`Draw` 每帧只 `p.Image(cv.Bitmap(), r, ui.FillBox)` 复用缓存；节点卸载/Close 递减 `LiveCanvases` 并释放 canvas 引用。DevMode 非法命令返回 `RenderError`（`prop=commands`），Release 忽略。
   - `ShaderBox`：默认 `preset`（默认 `shimmer`）；Uniforms 白名单 `speed`、`amplitude`、`frequency`、`blur`、`colorA/B/C`、`tint`、`highlight` 并做范围/颜色校验；Go 在 `p.Draw` 注入 `Time = p.Now()-start`，以 `p.AnimationFrameRate(fps<=60)` 请求帧，`p.ReduceMotion()` 时停帧并固定 `Time=0`；`blur` 读取 `Options.BackdropBlur` 并使用 `backdropSample`，在 `!p.Accelerated()`（含 `ui.Tester`）回退为 `tint` 纯色填充；`fps` 超 60 截断；`shader` 自定义 Kage 源码需要 `EngineOptions.TrustCustomShaders=true`，单次 `shader.Compile` 后缓存，错误转为 `RenderError`。
3. **归档格式与安全模型**：
   - `.mygopkg` 是确定性 ZIP（固定条目顺序和时间戳）：`manifest.json`、可选 `signature.json`、`ui.js`、`resources/<path>`。`manifest.json` 严格解码（拒绝未知字段），含 `formatVersion=1`、`protocolVersion`、`minEngineVersion`、`moduleId`、`name`、`version`、`entry="ui.js"`、`moduleSha256`/`moduleSize`、排序的 `resources[{path, sha256, size}]`。`Create` 默认继承模块静态头中的 `minEngineVersion`/`moduleId` 并先校验模块头。
   - 签名消息为 `"mygo-tsx-package-v1\n" || manifest.json 原始字节`（Ed25519）；`signature.json` 含 `algorithm="ed25519"`、`keyId`（公钥 SHA-256 前 8 字节 hex）、base64 公钥与 64 字节签名。`Verify(trusted...)` 要求：签名存在且算法 Ed25519、公钥在宿主显式信任集合中（空集合拒绝）、签名有效、清单/模块元信息协议兼容、`ui.js` 与全部资源 SHA-256/大小匹配、无缺失/额外资源；`Read` 还限制 ZIP 条目数/解压总量/单文件上限，拒绝目录/符号链接/重复条目/路径穿越/盘符/反斜杠/未预期条目。错误实现 `protocol.StructuredError` 且 `CodeOf` 返回 `archive`。
   - 私钥不写入归档；CLI `pack --key` 仅读取调用方提供私钥，`verify` 必须显式提供一个或多个 `--key` 公钥；没有内嵌信任库/证书链。宿主信任策略通过 `ModuleSource.TrustedKeys` 或 CLI 参数提供。
   - `ModuleSource.Archive` 在 `Engine.Load`/`Instance.Reload` 的校验阶段（任何 JS 编译/执行前）解析验证，并从清单提取 `Name`/`Meta` 后走现有静态头校验；`Reload` 拒绝篡改归档并保留旧 Session。
4. **诊断输出**：`ShowError` 在原生错误卡片中追加 `formatErrorDetail(err)` 文本（muted 12px）；`Instance.Err()` 返回的原始结构化错误不变。`Instance.Diagnostics()` 为无副作用快照，`Diagnostics.Error` 仍可用 `protocol.CodeOf` / `errors.As` 检查。

## 3. 测试命令与结果

以下命令均在仓库根目录 `D:\mygo-tsx` 实际执行（最终提交前复跑）：

### 全量 Go 测试（`CGO_ENABLED=0`）

```sh
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s
```

结果：全部通过（`mygotsx`、`adapter/mygo`、`archive`、`cmd/mygopkg`（无测试）、`compiler`、`examples/{counter,custom-widget,launcher,smoke-window,visuals,workbench}`、`experiments/*`、`protocol`、`reconciler`、`registry`、`runtime`）。根包新增 Phase 3 测试均通过；全量测试在 Windows 首次运行偶尔受本机磁盘/实时扫描占用导致 CLI `dev` 文件轮询测试超过其 15s 等待（同一命令重跑稳定通过，单独运行 0.47s，CI 独立环境通过）。

### `-race`（测试用途 `CGO_ENABLED=1`）

```sh
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s
```

结果：全部通过，无数据竞争报告（含新归档并发/ Reload、动画事件、Canvas/ShaderBox 与 core 测试）。

### Go vet / gofmt / core 构建与类型检查

```sh
go vet ./...
gofmt -l .
npm run build:core        # 同步 runtime/core_virtual.js、runtime/jsx_runtime_virtual.js
npm run test:core         # 新增 Phase 3 动画合并 / 图形描述符单测
npm run typecheck:examples
npm run build:examples
```

结果：`go vet` 无输出；`gofmt -l .` 无输出；`core tests passed`；`tsc --noEmit` 无错误；CLI 构建全部成功（`npm run build:examples` 输出）：

```text
examples/counter/dist/ui.js        26515 bytes
examples/workbench/dist/ui.js      27548 bytes
examples/custom-widget/dist/ui.js  25740 bytes
examples/smoke-window/dist/ui.js   33057 bytes
examples/launcher/dist/ui.js       30773 bytes
examples/visuals/dist/ui.js        31322 bytes
```

### 归档专项

```sh
CGO_ENABLED=0 go test ./archive -count=1 -v -timeout 120s
```

结果：`TestArchiveCreateSignVerifyRoundTrip`、`TestArchiveRejectsUntrustedMissingAndTampered`、`TestArchiveCLIPackVerifyKeygen` 全部通过。根包 `TestArchiveModuleSourceLoadRenderAndReload`、`TestArchiveModuleSourceRejectionsBeforeExecution` 通过。

### 真实窗口 Smoke（Windows 实机）

```sh
MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowSmoke -count=1 -v -timeout 180s
```

结果：**PASS**（21 个步骤全部通过，耗时 9.07s）：真实窗口 GPU 截图（7 张）、pointer/key/text、中文 IME（`ceshi`→`测试`）、Reload Good/Broken、错误卡片（仍显示标题/消息/重新加载并保持可访问名）、Close Instance/Window、注册快捷键、Popover/Dialog/Menu/ScrollView。报告关键指标：初始可见 151 ms（JS load 9.81 ms、窗口创建 55.1 ms）、Reload Good 2.05 ms、idle 工作集 91.6 MiB / 私有 124.1 MiB / CPU 5.21%（1.5s 采样，含 MyGo 窗口/自动化插件开销）。

```sh
MYGO_TSX_VISUALS_WINDOW=1 go test ./examples/visuals -run TestRealWindowVisuals -count=1 -v -timeout 120s
```

结果：**PASS**（2.49s）：真实窗口发现（31.6 ms）、初始 GPU 截图 860x620（31,368 bytes，PNG 校验）、点击动画开关（exit/enter 状态与 panel 隐藏/恢复）、共享元素 `matchId` 切换详情、Canvas 命令更新、菜单 Quit 干净退出（89.8 ms）。

### 无头 Tester 验证范围（补充真实窗口边界）

- 动画：`TestAnimationEnterExitSettle`/`TestAnimationStyleChangeAndSpring`/`TestSharedElementMatchTransition` 用虚拟时钟 `tt.Advance` 确认 `tt.Animating()` 起止、enter/exit 卸载清理、spring 样式过渡、reduced-motion、`matchId` 中段宽度与往返归位；`TestAnimationConfigDiagnostics` 逐项确认非法配置返回结构化 `RenderError`。
- 图形：`TestSvgRendersWithTesterPixels` 像素断言红色 SVG；`TestCanvasCommandsOffscreenCacheAndCleanup` 像素断言 red/green/blue、命令未变时 `CanvasDraws` 不增长、卸载后 `LiveCanvases=0`；`TestShaderBoxPresetsAnimationAndCustomTrust` 像素断言与 `Advance` 后图像变化、reduced-motion 静止、blur CPU 回退可见；`TestGraphicsDiagnosticsAndShaderTrustBoundary` 覆盖非法 SVG/Canvas 命令/未知 preset/非白名单 Uniform/越界 Uniform/无信任自定义 shader 拒绝/受信任自定义 shader 绿色像素。
- 开发者体验：`TestErrorOverlayShowsStructuredDetails` 覆盖 RenderError 路径/属性与 RuntimeError 栈摘录、`Diagnostics` 状态转换；`TestDiagnosticsActiveSnapshot` 覆盖 active 统计。

## 4. 退出标准逐条核对（`docs/03-roadmap.md` Phase 3）

| 退出标准 | 证据 | 结论 |
| --- | --- | --- |
| 动画与图形组件在 Windows / macOS 实测帧率与内存达标 | Windows：`examples/visuals` 真实窗口 GPU 截图 + 动画/共享元素/Canvas/ShaderBox 交互 smoke 通过；`examples/smoke-window` 回归通过并记录 idle 内存/CPU；无头 Tester 虚拟时钟证明动画推进/Settle 与图形像素/缓存；ShaderBox 帧节奏由 MyGo `p.AnimationFrameRate(≤60)` 控制、`p.ReduceMotion()` 停帧。macOS：GitHub Actions 无显示环境仅能跑无头测试（通过）；**未在 macOS 本机测 GPU 帧率/内存**，且未加入逐帧 GPU FPS 基准探针（见第 6 节边界） | Windows 满足交互/渲染/内存回归；macOS 帧率测量受无显示 CI 限制（残留边界如实记录） |
| 签名归档包可校验通过 / 拒绝篡改产物 | `archive` 单测覆盖通过/篡改模块/篡改清单/篡改资源/额外文件/缺资源/路径穿越/缺签名/不受信任公钥/空信任集/版本不兼容；`Engine.Load`/`Reload` 在 JS 执行前拒绝并保留旧 Session；CLI `pack`/`verify`/`keygen` 单测通过 | 满足 |
| 发布 v0.3（或按语义化版本确定）并整理迁移说明 | 版本 `0.3.0`（protocol 仍 v1；`minEngineVersion` 默认 `0.3.0`）；`CHANGELOG.md` 含 0.3.0 变更与 v0.1.0→v0.3.0 迁移说明；README/AI 规范/架构/路线图已更新 | 满足 |

## 5. 依赖升级评估（P3-5）

`go list -m -versions github.com/egoist/mygo`、`go list -m -u github.com/egoist/mygo github.com/MoeForge/moejs`、`git ls-remote --tags`：

- MyGo 最新 tag/版本仍为 `v1.0.0-beta.17`；没有更新 beta 或 stable 可升级，继续保持锁定。
- moejs 最新稳定为 `v0.1.1`；`v0.2.0-alpha.1` ~ `alpha.7` 仅有 alpha 预发布，按「不盲目追 alpha/beta」原则不升级，保持 `v0.1.1`。
- esbuild `0.28.2`、TypeScript `7.1.2` 无升级；`go.mod`/`packages/*/package.json` 依赖不变，**未新增第三方依赖**（归档使用标准库 `crypto/ed25519`、`archive/zip`、`crypto/sha256`、`encoding/pem`/`x509`）。
- 核心构建仍不依赖 esbuild：`go list -deps . ./protocol ./runtime ./reconciler ./adapter/mygo ./registry ./archive` 不含 esbuild/compiler。

## 6. 性能、内存与二进制影响

- 同一开发机 `CGO_ENABLED=0 go test . -run TestPhase1Metrics -count=1 -v` 回归：冷 Load 约 `6.0 ms`；缓存编译 Load 约 `80 µs`；JS→UI 往返约 `10 µs/round`；UI 帧应用+布局+绘制 avg `5.0 µs` / p95 `50 µs`；空闲已加载 Session Go heap 约 `21.8 KB/instance`。与 Phase 2 记录（约 4.6ms / 86µs / 9.35µs / 4.3µs / 21.5KB）处于同一测量波动范围，未因 Phase 3 代码出现明显回退（Phase 3 动画/图形未在旧 fixture 路径上引入额外分配）。
- `TestPhase2ReloadMetrics`：约 `300 µs/次`（10 次缓存重建；存在计时粒度波动）；`compiler.TransformTSX` 约 `2.76 ms/次`（20 次内存编译）。
- 归档包开销：验证在加载/重载阶段进行一次 ZIP 解析 + SHA-256 + Ed25519 验签；单测/集成测试总耗时 < 0.2s（含文件 IO），未影响参与 NFR-P3 的运行期更新路径（校验发生在编译前，运行期更新不重复校验）。
- 示例二进制：`examples/visuals`（MyGo 窗口应用，未含 automation 插件，未 strip，`CGO_ENABLED=0`）为 `33,920,512 bytes`，与 Phase 2 示例同量级；`archive` 进入根包会增加少量标准库代码（ZIP/Ed25519），无外部动态库/新依赖。可选 `compiler/` 仍隔离，核心包不引入 esbuild。
- 图形/动画内存：离屏 Canvas 仅按需创建并在命令/尺寸变化时重建，节点卸载/Close 释放（`LiveCanvases` 可观测）；画布尺寸/面积上限防大分配；ShaderBox 预设全局编译一次共享 `*shader.Shader`；`Svg` 解析结果随 NodeRecord 生命周期回收；Canvas 命令解析结果以 Go 结构缓存，未每帧重新解析 JSON。
- 真实窗口 idle 内存/CPU 见第 3 节 smoke-window 数据（`examples/visuals` 因 ShaderBox 持续以 30fps 请求重绘，不用于 idle CPU 指标；真实窗口 visuals 测试结束于 2.49s）。

## 7. P2-11 原生控制流特化再次评估

- 现状未变：`Show`/`For`/`Dynamic` 仍通过 JS 子节点列表 + `insertChild` 锚点/移动 + `ui.For` 渲染；Phase 3 新增测试未发现桥接/帧成本瓶颈（往返约 10µs、帧约 5µs，远低于 NFR-P3 p95 < 5ms）。
- 原生 `ui.Show`/`ui.For`/`ui.DynamicOn` 特化仍需重做条件/列表状态订阅搬迁、keyed 行复用与 `matchId`/Exit 过渡边界、事件表与 `OnCleanup` 关联以及 NodeRecord 生命周期；Phase 3 的动画/共享元素依赖现有子列表 Signal + `ui.For` 行为，贸然特化会引入回归风险。
- 结论：**继续延后**；保留为未来在真实工作台性能剖析发现明确收益时的可选优化，不作为 Phase 3 遗留缺陷。README/路线图已更新说明。

## 8. 未验证边界与遗留问题

1. **跨平台真实窗口/帧率**：Windows 10 实机通过 `smoke-window` 与 `visuals` GPU/automation smoke；macOS/Linux 真实窗口与 GPU 帧率/内存未在本机测量，仅由 CI 无头测试覆盖；未加入逐帧 GPU FPS 基准（动画帧节奏由 MyGo 原生引擎控制，无头测试以虚拟时钟验证逻辑正确性）。
2. **ShaderBox CPU 渲染成本**：MyGo CPU/Tester 上 shader 逐像素解释器较慢，大尺寸 ShaderBox 在无 GPU/软件渲染环境会显著消耗 CPU；当前仅 `blur` 在 `!p.Accelerated()` 时显式回退 `tint`，其他预设仍执行 CPU shader（测试用小尺寸；真实窗口使用 GPU）。生产宿主在无 GPU 环境可按需限制 ShaderBox 尺寸或改用 Canvas/Svg。
3. **自定义 Kage Shader 风险**：`TrustCustomShaders` 即使开启，恶意/病态 shader 仍可能拖慢 GPU（TDR）或 CPU；当前有源码 ≤16 KiB、fps ≤60、预设编译复用与默认拒绝策略，但无源码静态循环/复杂度分析，仅建议对受信任作者启用。
4. **Canvas 子集**：只支持紧凑命令数组中的基础 2D 图元/路径/文本/clip；未暴露渐变、阴影、图片区域绘制、富文本/字形级布局、`DrawInstances` 或整体 `Animated` 数值绑定；`Canvas` 不接收子元素，文本度量能力有限。`Svg` 受 MyGo SVG 解析器支持子集限制（`SVG.Unsupported()` 可诊断）。
5. **动画子集**：未暴露 `ui.Timeline`/`ui.Keyframes`/`ui.Loop`/`ui.OnFrame`/`Draggable` 或 JS 数值 `Animated` 对象（刻意避免逐帧 JS 驱动）；`matchId` 共享元素只在同一帧出现/离开且有 Match 的元素间生效；`enter`/`exit` 仅支持常量属性子集；动画配置为声明式静态/合并入 style，不是独立可热切换的运行时对象。
6. **归档信任与分发**：无内建信任库/密钥轮换/吊销/证书链/签名时间戳；公钥信任完全由宿主提供；归档仅支持固定 `ui.js` 单入口 + `resources/`，无多模块依赖图或版本迁移逻辑；`.mygopkg` 证书/发布服务不在范围（SRS 明确不做插件商店）。
7. **诊断工具**：错误叠层展示截断栈（12 行/1200 字符）但未接入 source map/源码行高亮/交互式跳转；`Instance.Diagnostics` 是单次快照，无历史时间序列/Prometheus 导出；未新增独立调试 UI 面板（按缺口取舍，避免过度造工具）。
8. **命令行归档工具**：`mygopkg` 是 Go 小工具而非 `@mygo-tsx/cli` 子命令；未提供私钥生成密码保护（密钥文件权限 0600 仅由 OS 保护）。
9. **P2-11** 见第 7 节，继续延后。
10. **既有边界保持**：真实 `plugins/terminal`（`libghostty-vt` 运行期）仍未在本机验证（可选测试默认跳过）；`Image` 仅 data URL/SVG 标记；`Table` 列定义挂载时确定；`Dynamic` 最小静态实现；`Shortcut` 同窗口同键仅最后注册者生效等 Phase 1/2 边界不变。

## 9. 提交记录

Phase 3 按 Conventional Commits 分段提交（最终哈希以 `git log --oneline` 为准）：

- `c1a8061` `feat(phase3): add declarative animation, graphics escape hatches, signed archives and diagnostics`
- `05a039c` `feat(examples): add Phase 3 visuals example with headless and real-window smoke`
- `252742d` `test(phase3): cover animation, graphics, archives, diagnostics and CLI pack/verify`
- 发布文档提交：`docs(release): record Phase 3 validation, changelog and v0.3.0`（见最新 `git log`）
