# mygo-tsx

[![CI status](https://github.com/836145715/mygo-tsx/actions/workflows/ci.yml/badge.svg)](https://github.com/836145715/mygo-tsx/actions/workflows/ci.yml)

基于 MyGo 1.0（纯 Go GPU 自绘 UI）与 moejs（纯 Go JS 沙箱引擎）的跨平台原生 TSX 动态 UI 运行时与开发工具链。

目标：为 Go 桌面应用（类 uTools 启动器、模块化工作台、热更新插件宿主、AI 生成界面）提供无 WebView、零 CGO、支持 TSX 编写与热加载的动态原生界面能力。

## 核心原则

- 零浏览器内核、零 CGO
- 细粒度响应式直驱（无 Virtual DOM Diff）
- 控制面与数据面分离（高频交互、IME、大列表留在 Go 宿主侧）
- Session 级 Handle 表隔离与内存回收
- 微内核 + 可插拔注册表

## 当前状态

当前版本 **v0.3.0**（协议 v1，变更见 [`CHANGELOG.md`](./CHANGELOG.md)）。

**Phase 0（技术验证）、Phase 1（最小闭环 MVP）、Phase 2（复杂工作台与扩展生态）与 Phase 3（视觉增强、开发者体验与分发）已完成**：

```text
TSX / 编译器子包 → 静态元信息校验 → moejs 沙箱加载 → NodeRecord 渲染器（含动画/图形映射）→ MyGo 原生渲染 → 交互更新 → Reload / Close 回收
签名归档包 .mygopkg → Ed25519 校验/信任公钥 → ModuleSource.Archive → 同一加载链路
```

- **Phase 2 组件与叠加**：`Grid`、`Split`、`Tabs`/`TabsBase`、`Sidebar`、`List`、`Table`、`Tree`、`Select`/`ComboboxBase`、`Toggle`/`Checkbox`/`Switch`、`Icon`、`Image`、`Badge`、`Divider`、`Progress`、`Popover`/`PopoverBase`、`Dialog`/`DialogBase`、`Menu`、`Toast`、`Shortcut`、`ButtonBase`、`ThemeProvider`，以及全部 props/样式类型（见 [`docs/AI_COMPONENT_SPEC.md`](./docs/AI_COMPONENT_SPEC.md) 与 [`packages/core/index.d.ts`](./packages/core/index.d.ts)）。
- **Phase 3 声明式动画**：`enter`/`exit`（MyGo `s.Enter`/`s.Exit`）、`animate`（`duration`+`easing` 曲线或 `spring` 预设/物理参数，映射 `ui.Animate(&ui.Transition{...})`/`ui.SpringOptions`）、`matchId` 共享元素过渡（`ui.Transition.Match` + `position`/`size`/`fly`）；JS 只声明目标/过渡意图，插值全在原生层完成，无 JS rAF。支持 `style` 内或组件顶层属性。
- **Phase 3 图形逃生舱**：`Svg`（`ui.ParseSVG` + `ui.Image`）、`Canvas`（紧凑绘图命令数组 + 离屏 `ui.NewCanvas` 缓存/尺寸与命令上限/清理）、`ShaderBox`（白名单预设 `shimmer`/`wave`/`meshGradient`/`blur` + 安全 Uniforms + Go 注入 `Time`/限帧；自定义 Kage 源码仅 `TrustCustomShaders` 显式受信任模式）。
- **Phase 3 签名归档分发**：`.mygopkg` ZIP（`manifest.json` + `ui.js` + 可选 `resources/` + `signature.json`）、Ed25519 签名/校验（`archive` 包 + `mygopkg` CLI + `ModuleSource.Archive`/`TrustedKeys` + `FromArchiveBytes`/`FromPackageFile`）；篡改/缺签名/不受信任公钥在 JS 执行前拒绝，错误码 `archive`。
- **Phase 3 开发者体验**：原生错误叠层展示错误类别、节点/组件路径/属性、编译位置、超时/内存摘要与截断 JS 栈（保留原总结/消息/重新加载与可访问名称）；`Instance.Diagnostics()` 状态/错误码/统计快照；`Instance.Stats()` 增加 `AppliedOps`/`Builds`/`Cleanups`/`Reloads`/`CanvasDraws`/`LiveCanvases`。
- **扩展机制**：`RegisterWidget` 完整生命周期（响应式 props、`Emit` 事件、`OnDispose`、多 Engine 隔离、TSX `widget("Name")`）；`RegisterModule` 按 Session 绑定 + `HostSession.OnCleanup`；`Engine.NewStream()` 高频数据面通道（`streamId`/`sourceId` 整数句柄，Go 直推控件，不经过 moejs）。
- **热重载**：`Instance.Reload(ctx, src)` 重建 Session 与视图（旧 Handle 立即失效、旧资源清理、可继续交互）；`mygo-tsx dev` 文件监听 + 重建 + manifest / `--on-reload` 回调通知。
- **错误与诊断**：原生 ErrorBoundary 错误卡片（错误摘要 + 重新加载按钮，实例错误不影响其他实例）；DevMode 严格校验未知组件/属性/Token（错误含组件路径与节点上下文），Release 合理降级。
- **可选编译器**：`compiler/` 子包用 esbuild Go API 在内存中编译 TSX（`TransformTSX` / `LoadTSX`），内置虚拟 `@mygo-tsx/core`，返回结构化 `CompileError` 诊断；禁止相对/绝对文件路径与 file/URL 导入（不读本地文件系统），源码上限 2 MiB 并支持上下文取消；核心包不依赖 esbuild。
- **示例**：`examples/counter`（MVP）、`examples/workbench`（Sidebar + Tabs + List + Dialog + 自定义控件的工作台 demo）、`examples/custom-widget`（自定义控件 + stream 直通 + MyGo terminal 插件挂接）、`examples/smoke-window`（真实窗口 + automation 端到端 smoke：GPU 截图/真实输入/中文 IME/Reload/Close/错误卡）、`examples/launcher`（最小启动器 / 插件宿主 dogfooding）、`examples/visuals`（Phase 3：声明式动画 + Svg + 离屏 Canvas + ShaderBox 预设，无头测试 + 真实窗口 opt-in smoke）。
- **CI**：GitHub Actions `ci.yml` **仅支持手动触发**（`workflow_dispatch`，不随 push/PR 自动运行），在 `windows-latest` 与 `macos-latest` 上执行 npm ci、core 构建同步检查、core/mygoui 单测、示例 typecheck/build、gofmt、go vet 与 `CGO_ENABLED=0 go test ./...`（真实窗口测试默认 opt-in skip）。日常开发与发布前按「无头测试与验收命令」在本地验证，不触发/不等待 CI。
- **验证记录**：Phase 1 见 [`docs/notes/phase1-validation.md`](./docs/notes/phase1-validation.md)；Phase 2 见 [`docs/notes/phase2-validation.md`](./docs/notes/phase2-validation.md)；Phase 3 完成项、测试命令、退出标准核对、性能/安全边界与遗留问题见 [`docs/notes/phase3-validation.md`](./docs/notes/phase3-validation.md)；Windows 实机真实窗口 smoke 见 [`docs/notes/real-window-smoke.md`](./docs/notes/real-window-smoke.md)（Phase 3 visuals 真实窗口验证记录见 Phase 3 验证文档）；Launcher dogfooding 见 [`docs/notes/dogfooding.md`](./docs/notes/dogfooding.md)；mygoui-tsx 最小垂直切片见 [`docs/notes/mygoui-tsx-slice-validation.md`](./docs/notes/mygoui-tsx-slice-validation.md)，Headless Controls 对照与差异见 [`docs/notes/mygoui-tsx-controls-parity.md`](./docs/notes/mygoui-tsx-controls-parity.md)，UIArc 双层 + Gallery 外壳/Controls 视觉对齐见 [`docs/notes/mygoui-tsx-uiarc-controls-alignment.md`](./docs/notes/mygoui-tsx-uiarc-controls-alignment.md)，缺口登记 [`docs/notes/mygoui-tsx-gaps.md`](./docs/notes/mygoui-tsx-gaps.md)，滚动条 + 30 新组件对照 [`docs/notes/mygoui-tsx-components-expansion.md`](./docs/notes/mygoui-tsx-components-expansion.md)；**后续任务精简入口先读 [`docs/notes/CURRENT.md`](./docs/notes/CURRENT.md)**。
- **mygoui-tsx 最小垂直切片**（新增 workspace 包 `packages/mygoui-tsx`，非官方，受 [Cyenoch/mygoui](https://github.com/Cyenoch/mygoui) 启发，MIT）：移植 UIArc 主题底座（light/dark Appearance、8 accent 色阶、Oklch 中性色、明暗语义 Token、阴影/圆角/字号/动效预设与 `ThemeProvider` + 原生 `palette` 覆盖），实现 5 个基础组件 `Badge`、`Separator`、`Kbd`、`Spinner`、`Button`，并新增 `examples/mygoui-tsx-gallery`（主题/变体/尺寸/状态/动画展示 + 无头像素断言/截图证据 + opt-in 真实窗口 smoke）。切片同时补齐了运行时样式缺口：`shadow`、`fontWeight`、长度关键字 `w/h:"fit"|"fill"|...`、`alignSelf`、`overflow`、`noWrap`、`focusVisible` 状态、原生持续旋转 `Spinner` 组件与 `ThemeProvider.palette`，均有回归测试（详见缺口登记与切片验证文档）。
- **mygoui Headless 对照 Gallery（Controls 组）**：`examples/mygoui-tsx-gallery` 改造为 13 个 Headless 分组 / 86 个示例的对照 Gallery（左侧导航名称与数量镜像 mygoui v0.6.0；当前已实现 39/86 页：Controls 9/9 + 新增 30 个 Inputs & Forms/Pickers/Disclosure & Navigation/Overlays & Menus/Display 组件页，其余为 TODO 占位；页面含 Preview/Code、API reference、Keyboard interactions、Accessibility、Related；原 5 个基础组件保留在 UIArc Foundations 页）。`packages/mygoui-tsx` 新增 `HeadlessButton`/`HeadlessCheckbox`/`HeadlessTriStateCheckbox`/`HeadlessCheckboxGroup`/`HeadlessSwitch`/`HeadlessToggle`/`HeadlessToggleGroup`/`HeadlessRadioGroup`/`HeadlessSlider`/`HeadlessToolbar`；运行时补齐无样式 base 原语（`CheckboxBase`/`SwitchBase`/`ToggleBase`/`RadioGroup`/`RadioBase`/`Slider`）、`checked`/`italic` 样式、通用 a11y/状态 props（`role`/`checked`/`mixed`/`accessSelected`/`accessExpanded`/`accessHidden`/`orientation`/`focusGroup`/`focusable`/`group`）、`onKeyDown`/`onPointer`/`onFocusChange` 事件与受控 change 回写，均有 Go/Node 回归测试与逐示例对照记录（[`docs/notes/mygoui-tsx-controls-parity.md`](./docs/notes/mygoui-tsx-controls-parity.md)）。
- **mygoui-tsx UIArc 样式层 + Gallery 外壳/Controls 视觉对齐**：`packages/mygoui-tsx` 保持 Headless 行为层纯粹可复用（清理 CheckboxGroup/Slider 默认皮肤，保留 `render*`/`style` 透传），新增 `src/uiarc/` 样式层：`UIArcButton`/`UIArcCheckbox`/`UIArcTriStateCheckbox`/`UIArcCheckboxGroup`/`UIArcSwitch`/`UIArcToggle`/`UIArcToggleGroup`/`UIArcRadioGroup`/`UIArcSlider`/`UIArcToolbar`/`UIArcIcon`、`UIARC_ICONS` 22 个内联 SVG 图标（含 X，无外部字体/网络）、`UIArc` 命名空间与样式辅助；`Button` 保留为 `UIArcButton` 兼容别名。Token 增补 `Spacing`/`IconSizes`/`FocusRing`；运行时再补 **G26** `lineHeight`/`letterSpacing`/`fontFeatures`/`fontFamily`/`maxLines`/`wrap`/`cursor`/`placeholderColor` 与 **G27** Slider 6px 轨道。Gallery 顶栏（品牌 SVG 标记/`UIArc` Badge、Headless/UIArc tabs、Search 外观、主题图标/Next accent/Toggle motion）、248px 侧栏（真实 Input `Filter Headless` 过滤+数量、折叠分组/计数/高亮/TODO/footer 状态）、下划线 Preview/Code tabs、22px 圆角预览卡、带行号等宽代码块、mono pill API 表、键盘键帽/无障碍/Related 均按 mygoui v0.6.0 参考对齐；Controls 9/9 页全部改用 `UIArc*` 展示（Button Save/Check/Undo 内联 SVG 等）；详见 [`docs/notes/mygoui-tsx-uiarc-controls-alignment.md`](./docs/notes/mygoui-tsx-uiarc-controls-alignment.md)。
- **Gallery 顶部 Tab 联动导航 + 窗口响应式**：Gallery 顶栏实现 5 个真实分区 tabs（`Headless` / `UIArc` / `Blocks` / `Screens` / `Icons`，`role=tab`，`<1000` 时 tabs 移到第二行），每个 tab 拥有独立侧栏导航数据集并按源码核对：Headless 13 组 / 86 页（已实现 39/86）、UIArc 12 组 / 121 页（已接入 35/121 预览页 + `Foundations` 固定入口，其余占位）、Blocks 5 组 / 22 页、Screens 7 组 / 12 页、Icons 占位；切换 tab 时侧栏、计数、过滤占位符、当前页高亮与各分区上次选中页正确切换。响应式通过新增 `@mygo-tsx/core` `windowSize()` 原生信号（`ui.Context.Size()` + `ui.Watch` → `__dispatchEvent`，无 JS 轮询/逐帧）与断点 `<640` phone / `<780` 抽屉侧栏 / `<=900` 图标顶栏动作 / `<1000` 堆叠 tabs / `>=1100` 248px 侧栏实现；页面标题/间距/预览卡/API 表（`<840` 堆叠）/键盘表/代码块自适应，窗口最小 360×480。运行时新增 **G28**：`windowSize()` + `position`/`top`/`right`/`bottom`/`left`/`zIndex` 样式；新增 Gallery `TestGalleryTabNavigationDatasets`、`TestGalleryResponsiveLayout`（1280×800/900×700/640×480/360×640 + `Tester.Resize`）与真实窗口 opt-in smoke 实机 `SetContentSize` 缩放/抽屉导航验证；详见 [`docs/notes/mygoui-tsx-gallery-nav-responsive.md`](./docs/notes/mygoui-tsx-gallery-nav-responsive.md)。
- **Gallery 滚动条修复 + 30 个新组件（Headless + UIArc，前置完成切片）**：Gallery 根 Column 高度改用 `windowSize()` 绑定窗口，修复 `h:"fill"` 退化为内容高度导致长页面无法滚轮滚动的问题；主区/侧栏/抽屉/代码块启用原生 `ScrollView keepScrollbars` 可见滚动条（`ScrollbarStyleSpec` 6px thumb/10px track）并各自独立滚动（G29）。新增 30 对 Headless + UIArc 组件：Inputs & Forms 7（Input/Field/Fieldset/Form/Number Field/OTP Field/Password Field）、Pickers 4（Select/Listbox/Combobox/Autocomplete）、Disclosure & Navigation 4（Accordion/Collapsible/Tabs/Navigation Menu）、Overlays & Menus 10（Dialog/Alert Dialog/Drawer/Popover/Preview Card/Tooltip/Toast/Menu/Context Menu/Menubar）、Display 5（Avatar/Meter/Progress/Scroll Area/Separator）；每组件独立 `.tsx` + Headless/UIArc 导出 + Gallery 真实页面（Preview/Code/API/Keyboard/Accessibility/Related）+ `index.d.ts`；Gallery Headless 已实现 39/86，UIArc 35/121。运行时补 G30（`Input password/multiline/search/maxLength/readOnly/rows`）与 G31（`anchorStyle`/`backdropStyle`/panel role 覆盖/`CommonProps.onClick`/aux style 编译）；新增 `TestComponentLabPages`（30 子测试真实 CLI lab 产物）、`TestGalleryScrollAreas`/`TestGalleryCompactDrawerScroll`、`TestGalleryNewComponentPages`、`TestRuntimeScrollViewKeepScrollbars`/`TestRuntimeInputModes`/`TestParseScrollbarStyle`，并扩展真实窗口 opt-in smoke 验证滚动/缩放/Dialog/Accordion/Input 真实输入；详见 [`docs/notes/mygoui-tsx-components-expansion.md`](./docs/notes/mygoui-tsx-components-expansion.md)。
- **Gallery 性能优化轮次 2**：完整 Gallery Session 边际内存 7.28–7.33 → **3.26 MiB**（−55.5%，仍超 2 MiB；分项归因/预算见记录），主题切换 p95 5–6 → **1.5–2.0 ms**、accent 5.0 → **0.57–1.0 ms**、Button↔Input 页面切换 p95 10–10.5 → **3.1–3.75 ms**（三项延迟达 NFR-P3 <5 ms）；Launcher 边际 544.5 → **356.2 KiB**、stress UI 1.76 → **0.69 MiB**，launcher 延迟/重载稳定。优化：Go adapter `NodeRecord` 信号/map 懒分配、mygoui 原生主题 Token（`themedTokens`/`ThemeProvider` 原生 palette 模式 + `ld:` 浅/深色对 + token 感知颜色数学）、@mygo-tsx/core 单批 `bridgeCommit`/本地节点 ID/`Dynamic` 清单（静态 getter 不建 JS Effect 与 MyGo reactive 绑定，旧宿主模块缺省保持动态兼容）+ 核心对象/Owner 合并与懒分配、Gallery 持久 `ControlsPage` 壳（仅预览子树重建，API/Keyboard/Related/PreviewTabs 响应式 `For`）+ Sidebar 可见分组/页 `For` 与每项 active signal、Engine 按内容哈希共享 reload 源码字节；可重复 opt-in 基准 `TestGalleryMetrics*`（memory/breakdown/latency/page cost）。详见 [`docs/notes/code-quality-performance-round2.md`](./docs/notes/code-quality-performance-round2.md)。
- **简化轮次 3（低冲突清理与去重）**：`tsconfig.json` 纳入 core 源并启用 `noUnusedLocals`/`noUnusedParameters`，新增 `packages/core/src/bridge.d.ts` 并清理 Go/TS 未使用代码与死字段；UIArc 共享 `uiarcTheme()`/`withOverrides()` 与面板/输入/行/图标按钮样式 builder（35 个 UIArc 组件去重、`index.d.ts` 同步）；Gallery 页面改用 `defineControlPage(meta, Preview)` 工厂（39 页迁移、`ControlsPage`/`PreviewTabs` 去除重复 JSX、预览统一 `themedTokens`）；无头测试集中 `internal/testwait` 与 Gallery `test_helpers_test.go`（`ClickAndWait`/`WaitFrames`/`WaitClose`/`buildGalleryUI`/`openPage` 等），Gallery 产物 406,656 → 401,578 B（−1.25%）；验证与临时状态见 [`docs/notes/simplification-round3.md`](./docs/notes/simplification-round3.md)。
- **Typed Go Service Bindings（Wails 风格）**：新增 `Engine.RegisterService(specifier, factory)`，按 Session 反射绑定普通 Go struct 的导出方法为 `host:<name>` 虚拟模块导出（参数/返回值经严格 JSON 形状校验，Go `error` 变为 JS 可捕获异常，不支持签名在 Load/Reload 明确报错）；支持 `Close()`/`Dispose()`/`HostSession.OnCleanup` 生命周期、多实例隔离、Reload 重建。新增 `cmd/mygotsx-bindings` 从 Go 源码（`// mygotsx:service host:<name>` 标记或 `--bind`）自动生成 `.d.ts`（方法 JSDoc、递归 struct interface、json tag/omitempty/pointer/time.Time 映射，不支持类型报错，`--check` 门禁），并新增 `examples/typed-bindings`（无头测试覆盖成功/错误/多实例/Reload/Close）。详见 [`docs/typed-bindings.md`](./docs/typed-bindings.md) 与 [`docs/notes/typed-bindings-validation.md`](./docs/notes/typed-bindings-validation.md) 以及合并记录 [`docs/notes/merge-typed-bindings.md`](./docs/notes/merge-typed-bindings.md)。
- **依赖锁定**：MyGo 仍为 `v1.0.0-beta.17`（当前最新 tag）、moejs `v0.1.1`（`v0.2.0` 只有 alpha，未升级）、esbuild `0.28.2`、TypeScript `7.1.2`；依据见 [`docs/notes/phase3-validation.md`](./docs/notes/phase3-validation.md) 与 [`docs/notes/dependencies.md`](./docs/notes/dependencies.md)。样式始终是原生语义 props + Token（mygoui-tsx 的 Oklch/Oklab 调色在 TS 主题模块计算并输出 hex/hex8），不提供 CSS 字符串或工具类语法。

## 快速开始

前置：Go 1.27.3、Node 23 / npm（仅构建 TSX 产物或运行 CLI 时需要；运行时不需要 Node 或 `node_modules`）。

```sh
npm install                        # 安装 esbuild 0.28.2、typescript 7.1.2（node_modules 不提交）
npm run build:core                 # 构建 @mygo-tsx/core 并同步 runtime 内嵌虚拟模块源码
npm run build:examples             # 构建 counter / workbench / custom-widget / smoke-window / launcher / visuals / mygoui-tsx-gallery / typed-bindings 的 TSX 产物
npm run build:gallery              # 单独构建 mygoui-tsx 对照 Gallery 产物（5 分区导航 + Headless 39 页 + UIArc 35 页预览 + 滚动条 + Foundations + 响应式外壳）
npm run build:typed-bindings       # 单独构建 examples/typed-bindings 的 TSX 产物
npm run generate:typed-bindings    # go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts
npm run typecheck:examples         # 所有示例（含 typed-bindings 生成的 host-bindings.d.ts）与 packages/mygoui-tsx 源码 TSX 类型检查
CGO_ENABLED=0 go build -o bin/counter.exe ./examples/counter
./bin/counter.exe                  # 需要图形显示环境；无头验证见下
```

> PowerShell 设置环境变量：`$env:CGO_ENABLED='0'`。示例的 Go 测试会自动调用 `@mygo-tsx/cli` 构建到临时文件并用 `ui.NewTester` 驱动交互，无需提前构建 `dist/`。
>
> 仓库根 `tsconfig.json` 固定 `jsx: react-jsx`、`jsxImportSource: @mygo-tsx/core` 并通过 `paths` 映射 `@mygo-tsx/core` / `@mygo-tsx/core/jsx-runtime` 到 `packages/core/*.d.ts`：VS Code TS Server 直接打开示例 TSX 即可正确解析 JSX 类型（无 `TS2875`），`npm run typecheck:examples` / `typecheck:example` 也直接使用该配置（无需命令行参数，无 `node_modules` 时 paths 仍可解析）。

### 前端式多文件组织约定

`packages/mygoui-tsx` 与 `examples/mygoui-tsx-gallery` 按写前端应用的组件/页面拆分方式组织，避免把组件、页面与示例堆进单个文件：

- **workspace 组件库**（`packages/mygoui-tsx/src/`）：`components/<name>.tsx` 每个展示组件一文件（`badge`/`button`/`kbd`/`separator`/`spinner`/`theme-provider`）；`headless/controls/<name>.tsx` 每个 Headless 控件一文件（`button`/`checkbox`/`tri-state-checkbox`/`checkbox-group`/`switch`/`toggle`/`toggle-group`/`radio-group`/`slider`/`toolbar`）；`uiarc/` 每个 UIArc 样式层控件一文件（`button`/`checkbox`/`switch`/`toggle`/`radio-group`/`slider`/`toolbar` + `icons`/`styles`/`index` 命名空间）；共享状态 hook 在 `headless/hooks.ts`、工具在 `utils.ts`、类型在 `types.ts`；主题拆到 `theme/color.ts` + `theme/tokens.ts` + `theme/index.ts`；Appearance 在 `appearance.ts`；统一由 `src/index.ts`（`exports.ts` barrel）re-export，`src/index.tsx`/`src/theme.ts` 保留兼容。
- **Gallery 示例**（`examples/mygoui-tsx-gallery/src/`）：`ui.tsx` 只做挂载 `<App />`；`App.tsx` 负责 Appearance/分区 tab/侧栏抽屉/响应式布局/页面切换；`catalog.ts` 保持纯导航数据（5 个 section 数据集）；`responsive.ts` 集中断点与页面布局指标（`windowSize()`）；`signals.ts` 放示例共享 signals；`components/` 放 `TopBar`/`Sidebar`/`ControlsPage`/`PreviewTabs`/`CodeBlock`/`ApiTable`/`KeyboardTable`/`SectionTitle` 等通用 UI；`pages/controls/<id>.tsx` 每个 Controls 示例一文件（含 UIArc 预览、代码片段与 API/键盘/无障碍/Related 元数据），由 `pages/controls/index.ts` 汇总为 `CONTROL_PAGES`；`pages/FoundationsPage.tsx` 与 `pages/PlaceholderPage.tsx` 单独成页（按 section 显示面包屑/进度）。
- **模块约定**：内部一律使用相对静态 import（`../utils`、`./components/Sidebar` 等）并走目录 barrel（`components/index.ts`、`headless/controls/index.ts`、`pages/controls/index.ts`）；`index.d.ts` 继续作为包级类型入口并随导出同步；`@mygo-tsx/cli` 的 esbuild 打包相对 import 的所有 `.ts`/`.tsx` 到单文件 `ui.js`，因此多文件拆分无需额外打包配置，`npm run typecheck:examples` 覆盖全部拆分源码。

### 无头测试与验收命令

```sh
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s        # 全部 Go 测试（含示例、compiler、CLI dev、mygoui-tsx-gallery）
npm run test:core                                          # @mygo-tsx/core 响应式/组件单测
npm run test:mygoui                                        # mygoui-tsx 主题 Token/Oklab/组件行为单测
npm run typecheck:examples                                 # 示例 + mygoui-tsx 源码 TSX 类型检查（含 typed-bindings 的生成的 .d.ts）
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 360s   # 竞态检查（测试用 CGO）
go vet ./... && gofmt -l .

# Typed Go service bindings 生成器与示例（无头；不触发 CI）
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check
CGO_ENABLED=0 go test ./bindinggen ./cmd/mygotsx-bindings ./examples/typed-bindings -count=1 -v

# 真实窗口 smoke（仅在有桌面显示环境手动开启；无 env 时默认 skip，不影响无头 CI）
npm run build:smoke-window
CGO_ENABLED=0 go build -o bin/smoke-window ./examples/smoke-window
# Windows PowerShell: $env:MYGO_TSX_SMOKE_WINDOW='1'
MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindow -count=1 -v -timeout 180s

# Launcher 示例（真实窗口 smoke 与性能/长稳测量同样 opt-in；无 env 时默认 skip）
npm run build:launcher
MYGO_TSX_LAUNCHER_WINDOW=1 go test ./examples/launcher -run TestRealWindowLauncher -count=1 -v -timeout 180s
MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v -timeout 180s

# Phase 3 visuals 示例（动画 / Svg / Canvas / ShaderBox；真实窗口 opt-in）
npm run build:visuals
MYGO_TSX_VISUALS_WINDOW=1 go test ./examples/visuals -run TestRealWindowVisuals -count=1 -v -timeout 120s

# mygoui-tsx 对照 Gallery（无头测试默认运行：Tab 联动/多视口响应式/Controls/主题/清理；真实窗口 smoke + resize opt-in；截图写临时目录）
npm run build:gallery
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v
# Windows PowerShell: $env:MYGO_TSX_GALLERY_WINDOW='1'
MYGO_TSX_GALLERY_WINDOW=1 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s
# Gallery 性能/内存 opt-in 基准（默认 go test 自动 skip；可选 MYGO_TSX_GALLERY_PPROF=<heap 文件>）
MYGO_TSX_GALLERY_METRICS=1 go test ./examples/mygoui-tsx-gallery -run TestGalleryMetrics -count=1 -v -timeout 300s

# 归档包工具（.mygopkg，Ed25519 签名/校验）
go run ./cmd/mygopkg keygen --private private.pem --public public.pem
go run ./cmd/mygopkg pack --module examples/visuals/dist/ui.js --out visuals.mygopkg --module-id visuals --key private.pem
go run ./cmd/mygopkg verify --package visuals.mygopkg --key public.pem
```

## 使用方式（Go 宿主）

```go
src, err := mygotsx.FromFile("dist/ui.js")
if err != nil { /* ... */ }

engine := mygotsx.NewEngine(mygotsx.EngineOptions{
    MaxMemoryBytes:  32 << 20,       // 单实例 JS 内存上限；0=默认 32 MiB，负值=不限
    ExecTimeout:     2 * time.Second, // 单次同步任务（load/mount/事件回调）超时
    DevMode:         false,          // true: 未知组件/属性/Token/动画与图形配置返回含组件路径的 RenderError
    DisableEval:     false,
    TrustCustomShaders: false,       // 默认仅允许 ShaderBox 白名单预设；true 才允许自定义 Kage 源码
})
inst, err := engine.Load(ctx, src, mygotsx.MountOptions{
    ID:    "counter",
    Props: map[string]any{"streamId": float64(stream.ID())}, // 传给 __mygo_mount(props) / App(props)
})
if err != nil { /* 结构化错误：CompileError / ProtocolError / ... */ }
defer inst.Close()

mygo.NewWindow(mygo.WindowOptions{
    Title:   "Counter",
    Width:   480,
    Height:  420,
    Content: inst.Content(), // *ui.Content（内部 ui.View(func(){ inst.Render() })）
})
```

- 容器内嵌入：在 MyGo view 构建上下文（`ui.Current()` 有效）调用 `inst.Render()`，返回 `ui.Element` 包装器；`inst.Render()` 首次调用会捕获当前 `ui.Context` 作为 UI 线程调度入口（`Context.Post`）。
- `inst.Close()`：立即失效 Handle、终止并等待 JS eventloop、异步 `Post` UI 清理；`inst.Done()` / `inst.Wait(ctx)` 等待清理完成（Tester 中调用 `Frame()` 后完成）。禁止在 JS 回调中调用 `Close()`。
- `inst.Reload(ctx, newSrc)`：默认整棵重建（新 Session/根视图，旧 Handle 立即失效，旧 Session 清理先于新批次投递；旧视图被安全替换后新视图可继续交互）。编译/元信息错误时保留旧 Session 与 UI；运行期错误卡片上的“重新加载”按钮会重载最近一次成功加载的源码。
- `inst.Err()` 返回结构化错误；运行期错误（回调抛错、超时、内存超限、渲染错误）在实例区域显示原生错误卡片（含错误类别/组件路径/属性/编译位置/栈摘要等诊断上下文），其他实例不受影响。
- `inst.Stats()` 返回当前 Session 的 handles/计数快照（`Nodes`/`Styles`/`Callbacks`/`PendingOps`/`DroppedOps`/`Batches` 及 Phase 3 新增的 `AppliedOps`/`Builds`/`Cleanups`/`Reloads`/`CanvasDraws`/`LiveCanvases`；Close 后归零），供宿主诊断与长稳测试使用。
- `inst.Diagnostics()` 返回一致的状态/错误/统计快照（`ID`/`State`/`ErrCode`/`Error`/`Stats`），适合日志与 AI 修复循环。

### 签名归档包（`.mygopkg`）

```go
import (
    "crypto/ed25519"
    mygotsx "mygotsx"
    "mygotsx/archive"
)

// 打包/签名（构建工具侧；私钥不进入归档）
pkg, err := archive.Create(archive.CreateMeta{
    ModuleID: "demo.plugin", Name: "Demo", Version: "1.0.0", MinEngineVersion: "0.3.0",
}, jsBytes, map[string][]byte{"icons/a.svg": svgBytes})
err = pkg.Sign(privateKey) // ed25519.PrivateKey
err = pkg.WriteFile("demo.mygopkg")

// 宿主加载：信任公钥由宿主显式提供
src, err := mygotsx.FromPackageFile("demo.mygopkg", trustedPublicKeys...)
// 或 ModuleSource{Name:"demo.mygopkg", Archive: data, TrustedKeys: trustedPublicKeys}
inst, err := engine.Load(ctx, src, mygotsx.MountOptions{})
```

- 归档为 ZIP：`manifest.json`（版本/兼容字段、`ui.js` 与资源的 SHA-256/大小）、`ui.js`、可选 `resources/...`、`signature.json`。签名覆盖带域分隔符的 `manifest.json` 字节，清单绑定模块与所有资源哈希；篡改清单/产物/资源、缺失签名、不受信任/空公钥集合、非法路径/额外文件都会在 JS 执行前返回结构化 `archive` 错误（`protocol.CodeOf(err) == "archive"`）。
- 不存私钥；信任策略完全由宿主公钥集合决定。`mygopkg` CLI：`pack` / `verify` / `keygen`（私钥仅 `pack` 读取，支持 PKCS#8/PKIX PEM 或 base64/hex 原始 Ed25519 密钥）。`Instance.Reload` 会重新校验同一归档来源，拒绝篡改并保留旧 Session。

### 扩展注册表：Widget / Module / Service / Stream

```go
// 1) 宿主业务模块（按 Session 绑定虚拟 JS 模块，无需 node_modules）
err := engine.RegisterModule("host:add", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
    sess.OnCleanup(func() { /* Session 关闭或 Reload 时清理 */ })
    return map[string]mygotsx.HostFunc{
        "add": func(args []any) (any, error) { /* 校验参数、返回 Go 值 */ },
    }, nil
})

// 2) 数据面流：Go 直接推送，不经过 moejs；流属于单个 Engine
stream := engine.NewStream() // ID() 为 1,2,... 整数句柄

// 3) 自定义原生控件（响应式 props / Emit 事件 / OnDispose / 流订阅）
err = engine.RegisterWidget("StreamProbe", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
    label := ctx.PropSignal("label") // *ui.Signal[any]，可绑定到原生属性
    ctx.OnProp("label", func(v any) { /* UI 线程属性更新 */ })
    ctx.OnDispose(func() { /* 卸载/Close 清理 */ })
    count := ui.NewSignal(0)
    ok := ctx.SubscribeStream(uint32(ctx.PropInt("streamId")), func(data []byte) {
        count.Update(func(n int) int { return n + 1 }) // 已在 UI 线程
    })
    return func() mygotsx.Element {
        if !ok { return ui.Text("no-stream") }
        return ui.Text(func() string { return fmt.Sprintf("%v:%d", label.Get(), count.Get()) })
    }, nil
})

// 4) Typed Go service：普通 struct 方法直接导出为 host:xxx 的 JS 函数
type Calculator struct{ /* 未导出字段 */ }
func (c *Calculator) Add(a, b int) int { return a + b }
func (c *Calculator) Divide(a, b float64) (float64, error) { /* 返回 error 时 JS 抛异常 */ }
func (c *Calculator) Close() error { /* 生命周期钩子，不导出给 JS；Reload/Close 自动清理 */ }

err = engine.RegisterService("host:calc", func(sess mygotsx.HostSession) any {
    // factory 每个 Session 调用一次（实例隔离）；也可在这里调用 sess.OnCleanup
    return &Calculator{}
})
```

TSX 侧：

```tsx
import { widget, Show, Column, Text, signal } from "@mygo-tsx/core";
import { add } from "host:add"; // 需宿主 RegisterModule("host:add", ...)
import { Add } from "host:calc"; // 需宿主 RegisterService("host:calc", ...)

const StreamProbe = widget("StreamProbe"); // 自定义标签：Go RegisterWidget 的名字

export default function App(props: any) {
  const n = signal(add(20, 22)); // 22→42
  return (
    <Column>
      <Text>{"result: " + n.get() + " / " + Add(1, 2)}</Text>
      <StreamProbe streamId={props.streamId} label="probe" onPing={(e) => console.log(e)} />
    </Column>
  );
}
```

- 数据面：`stream.Push([]byte)` / `stream.PushString(...)` 可从任意 goroutine 调用；控件通过 `SubscribeStream` 在 UI 线程接收；TSX 只传整数 `streamId`/`sourceId`。
- 自定义控件的 props（包括 `label`）是控件自己的数据，可用 `ctx.PropSignal("label")` 读取；适配器不会再把 `label` prop 当作无障碍名称覆盖控件返回元素的文本。若控件需要显式无障碍名称，在返回的 `ui.Element` 上调用 `.Label(...)`。
- 注册表归属 `Engine`：不同 Engine 的 Widget、Module、Service、Stream 互相隔离；未注册模块在 Load 链接期返回 `CompileError`。service specifier 与 module 共用命名空间，重复或跨类型冲突在注册时报错；service 方法名导出为 Go 导出方法名原样，生成器与运行时一致。
- 权限/线程约定：宿主函数只应做参数校验与权限限制；JS 回调中禁止调用 `Close`/`Reload`；`HostFunc` 返回值/参数必须是 JSON 兼容值。Host module 的能力表只在被 `import` 时按 Session 随机全局名临时安装，虚拟模块在顶层捕获并删除它，未 import 的模块不会出现在 `globalThis` 上；由于同一 Engine 的所有已注册模块 specifier 在链接期可见，模块权限的最终边界仍在 `HostFunc` 自身的会话/身份校验。
- Typed Go service 边界：`RegisterService` 反射绑定导出方法（未导出方法/字段忽略），只接受 JSON 形状安全签名（基础类型/`[]T`/`map[string]T`/json tag struct/单层指针/`time.Time` + 可选末尾 `error`）；不支持签名在 Load/Reload 报清晰错误；`Close`/`Dispose` 生命周期钩子不导出、由 Session 关闭/Reload 自动清理，也可用 `sess.OnCleanup`；参数校验/错误传播（Go `error` → JS 可捕获异常）由运行时统一完成；调用为**同步**，不支持 Promise/context/事件订阅（耗时/推送请继续使用 `RegisterModule`/`Stream`）。生成器 `cmd/mygotsx-bindings` 与 `examples/typed-bindings` 的完整规则、类型映射与示例见 [`docs/typed-bindings.md`](./docs/typed-bindings.md)。

### 错误与 DevMode

`DevMode: true` 时未知组件、未知/非法属性、非法样式 Token 返回 `*protocol.RenderError`（含 `NodeType`、`NodeID`、`Prop`、`Path` 如 `Column > Button` 与消息）。Release 模式未知组件降级为占位错误卡片、非法属性/样式忽略。所有结构化错误：`CompileError`、`ProtocolError`、`RuntimeError`、`TimeoutError`、`MemoryLimitError`、`BridgeError`、`RenderError`（`protocol.CodeOf(err)` 可分类）。

## TSX 编写（`@mygo-tsx/core`）

组件、props、语义 Token、受控值、事件、自定义控件/宿主模块约束、禁止事项的精简契约见 [`docs/AI_COMPONENT_SPEC.md`](./docs/AI_COMPONENT_SPEC.md)；完整 TypeScript 类型见 [`packages/core/index.d.ts`](./packages/core/index.d.ts)。

```tsx
import { signal, Show, Column, Row, Text, Button, Input } from "@mygo-tsx/core";

export default function App() {
  const count = signal(0);
  const name = signal("");
  return (
    <Column style={{ p: 16, gap: 12, bg: "background" }}>
      <Text style={{ fontSize: 20, fg: "fg" }}>mygo-tsx Counter</Text>
      <Row style={{ gap: 8 }}>
        <Button style={{ bg: "accent", fg: "accentText", p: 8, radius: 6, hover: { bg: "accentHover" } }} onClick={() => count.update((n) => n + 1)}>
          Increment
        </Button>
      </Row>
      <Text>Count: {() => count.get()}</Text>
      <Show when={() => count.get() > 0} fallback={<Text style={{ fg: "muted" }}>还没有点击</Text>}>
        <Text style={{ fg: "accent" }}>条件显示: 计数大于 0（{() => count.get()}）</Text>
      </Show>
      <Input value={() => name.get()} onChange={(e) => name.set(e.value || "")} placeholder="输入名字" />
      <Text>Hello, {() => name.get() || "world"}</Text>
    </Column>
  );
}
```

- 响应式原语：`signal(initial)` → `{ get, peek, set, update }`；`memo`、`effect`、`batch`、`onCleanup`。
- 组件函数只在挂载时执行一次；属性 getter（`{() => count.get()}`、`value={() => ...}`、`style={() => ...}`）自动订阅并只发对应 `setProp`；`Signal` 对象也会自动转成 getter（含 `Text`/`Button`/`Badge`/`UIArcButton` 的文本 children 与 `text`）。`StyleSpec` 字段也支持 getter（如 `style={{ h: () => open() ? 40 : 20 }}`），在同一条样式 effect 内求值并自动订阅；动态 getter 返回 `undefined` 时恢复组件默认状态（如 `disabled` 回 `false`、动态 `style` 清除为 0）。
- 受控组件：`Input(value)`、`Select(value)`、`Toggle/Checkbox/Switch(checked)`、`Tabs(selected)`、`Sidebar/List/Table/Tree(selected)`、`Split(size)`、`Popover/Dialog/Menu(open)` 在原生交互后触发 `onChange(e)`，JS 更新 signal 后回流到原生。原生 change 事件携带单调 revision，JS 写回携带所回答的 revision；UI 侧丢弃落后于最新原生编辑的旧写回，JS 侧在拒绝/变换写回时按当前模型值权威重同步，避免快速输入丢字与受控拒绝失效。
- 样式：逻辑像素与语义 Token；交互态 `hover/pressed/focused/disabled` 内仅常量样式；静态样式内容哈希去重。
- 声明式动画：`enter`/`exit`/`animate`（曲线或 spring）/`matchId`，既可在 `style` 内也可作为顶层属性；JS 不跑逐帧回调，过渡插值在 MyGo 原生引擎完成；`matchId` 配合 `position`/`size`/`fly` 跨分支共享元素动画。
- 图形逃生舱：`Svg`（SVG 标记原生渲染）、`Canvas`（紧凑命令数组 + 离屏缓存，命令/尺寸有界）、`ShaderBox`（`shimmer`/`wave`/`meshGradient`/`blur` 预设 + 安全 Uniforms；自定义 Kage 源码需宿主显式 `TrustCustomShaders`）。
- 布局组件：`Box/Column/Row/ScrollView/Grid/Split/Tabs/Sidebar`；数据组件：`List/Table/Tree`；表单元件：`Input/Select/ComboboxBase/Toggle/Checkbox/Switch`；视觉/反馈：`Icon/Image/Svg/Canvas/ShaderBox/Badge/Divider/Progress/Toast/Shortcut`；叠加：`Popover/PopoverBase/Dialog/DialogBase/Menu`；无样式原语：`ButtonBase/TabsBase/ComboboxBase/PopoverBase/DialogBase`；主题：`ThemeProvider`。

## CLI 与热重载

```sh
# 构建单文件 ESM（esbuild 0.28.2，jsx automatic，内联 core，静态协议头）
node packages/cli/bin/mygo-tsx.mjs build <entry.tsx> --outfile dist/ui.js [--module-id <id>]

# 开发监听：文件变化→重建→manifest / --on-reload 回调通知宿主
node packages/cli/bin/mygo-tsx.mjs dev <entry.tsx> --outfile dist/ui.js \
  [--manifest dist/manifest.json] [--on-reload "node scripts/reload.mjs"]
```

- `build` 产物源码首行写入静态协议元信息 magic comment：

```text
/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.3.0"} */
```

  `protocol.ValidateSource` 在任何 Compile/Link/Load 之前校验；`ModuleSource.Meta` 可作 sidecar（冲突报 `ProtocolError`）；产物同时导出 `__mygo_tsx_meta__` 仅作诊断。
- 裸说明符（不是相对/绝对路径、也不是 `@mygo-tsx/core*`）保持 external 交给运行时 Resolver，因此 `import { x } from "host:add"` 可由 `Engine.RegisterModule` 提供。
- `dev` 监听入口所在目录（支持递归时连同导入的本地模块），去抖重建，失败时保留上次成功产物并写 manifest `{ok:false, error}`；成功后更新 `{generation, ok:true, outfile, entry, moduleId, builtAt}` 并执行 `--on-reload <command>`，环境变量为 `MYGO_TSX_RELOAD_FILE`、`MYGO_TSX_RELOAD_GENERATION`、`MYGO_TSX_RELOAD_ENTRY`（及 `MYGO_TSX_RELOAD_MODULE_ID`）。宿主重读 outfile 后调用 `Instance.Reload(ctx, FromFile(...))`。最小自动化流程见 `TestCLIDevWatchRebuildNotifyManifest`。
- 产物导出：`__mygo_mount(props)`、`__mygo_dispatch(cbId, payloadJSON)`、`__mygo_tsx_meta__`、默认导出。

## 可选运行时编译器（`compiler/`）

```go
import (
    mygotsx "mygotsx"
    "mygotsx/compiler"
)

js, diags, err := compiler.TransformTSX("ui.tsx", tsxSource) // 内存编译（含静态协议头）
ins, err := compiler.LoadTSX(ctx, engine, "ui.tsx", tsxSource, mygotsx.MountOptions{})
```

- `TransformTSX` / `TransformTSXContext` 使用 esbuild Go API（锁定 `v0.28.2`）把 `@mygo-tsx/core` 与 `@mygo-tsx/core/jsx-runtime` 作为内置虚拟模块打包，外部仅保留虚拟 `__mygo_bridge` 与宿主模块说明符；编译错误返回 `[]Diagnostic`（File/Line/Column/Text）与 `*protocol.CompileError`。相对/绝对路径与 `file:`/`http:`/`data:` 导入被插件的 `OnResolve` 明确拒绝为 `CompileError`（不读取本地文件、不泄漏文件内容）；源码上限 `MaxTransformSourceBytes`（2 MiB），`TransformTSXContext`/`LoadTSX` 响应 `ctx` 取消。
- `LoadTSX` 编译后交给 `Engine.Load`；TSX 字符串 → 编译 → 加载 → 渲染由 `compiler/compiler_test.go` 验证（含本地 import 拒绝与安全负例）。
- **核心不依赖 esbuild**：`go list -deps . ./protocol ./runtime ./reconciler ./adapter/mygo ./registry` 不包含 esbuild/compiler；esbuild 仅在导入 `mygotsx/compiler` 时进入二进制。Phase 2 选择同模块 + 独立子包（未拆子模块）的理由与二进制体积增量见 `docs/notes/phase2-validation.md`。

## Go 包结构

- `protocol/` — 协议常量、Op/Meta、静态元信息解析校验、结构化错误（含 `RenderError.Path`、`CodeArchive`）
- `runtime/` — moejs 封装：编译/link 缓存、虚拟模块 Resolver（`__mygo_bridge`、内嵌 `@mygo-tsx/core`、宿主注册模块）、独占 eventloop、内存/超时/中断、错误映射
- `reconciler/` — Session、Handle 表、指令校验、op 缓冲 + `batchCommit`、锚点插入/子树移除、事件表与异步派发、`Close`/`Done`/`Wait`、`InitialProps`
- `adapter/mygo/` — 唯一依赖 MyGo 的渲染适配层：NodeRecord 描述符、全部 Phase 2/3 组件映射、`s.Dynamic` 样式、`ui.For`/`DynamicOn`/`ui.OnCleanup`、错误卡片与诊断上下文、动画（`ui.Animate`/`s.Enter`/`s.Exit`/`Match`）、`Svg`/`Canvas` 离屏缓存/`ShaderBox` 预设、Widget 响应式上下文/流/事件、主题映射
- `registry/` — Engine 级 Widget/Module/Service 注册表 + Stream 数据面通道 + typed Go service 反射绑定/校验/生命周期（多 Engine 隔离）
- `archive/` — `.mygopkg` 归档格式、Ed25519 签名/校验、安全限制与 `mygopkg` CLI 实现
- `cmd/mygopkg/` — `mygopkg pack|verify|keygen` 小工具入口
- `cmd/mygotsx-bindings/` — `mygotsx-bindings --pkg <pkg> --out <file.d.ts> [--check] [--bind host:name=Type]` typed Go service `.d.ts` 生成器入口
- `bindinggen/` — typed Go service TypeScript 声明生成库（`go list` + `go/parser` + `go/types` + `go/importer`，无额外 Go 依赖）
- `compiler/` — 可选子包：esbuild Go API 内存 TSX 编译（`TransformTSX` / `LoadTSX`）
- `mygotsx.go` — 公开 API：`Engine`/`EngineOptions`、`RegisterWidget`/`RegisterModule`/`RegisterService`/`NewStream`、`Load`、`ModuleSource`（含 `Archive`/`TrustedKeys`、`FromArchiveBytes`/`FromPackageFile`）、`MountOptions.Props`、`Instance`（`Content`/`Render`/`Reload`/`Close`/`Done`/`Wait`/`Err`/`Stats`/`Diagnostics`）
- `packages/core` — `@mygo-tsx/core`（TSX 运行时、响应式原语、全部组件、动画/图形 props、类型声明）
- `packages/mygoui-tsx` — `mygoui-tsx`（非官方；mygoui UIArc 风格主题底座 + `Badge`/`Separator`/`Kbd`/`Spinner`/`Button` + Headless Controls 组件 `Headless*` + UIArc 样式层 `UIArc*`/`UIArc` 命名空间/内联 SVG 图标，含 MIT LICENSE/NOTICE 归属声明；`src/index.ts` 统一 barrel + `src/components/*.tsx` + `src/headless/controls/*.tsx` + `src/uiarc/*.tsx` + `src/theme/` + `src/appearance.ts` + `index.d.ts`；`src/index.tsx`/`src/theme.ts` 保留兼容 re-export）
- `packages/cli` — `@mygo-tsx/cli`（`build` / `dev`，支持打包 `mygoui-tsx` workspace TSX 源码）
- `examples/counter` — Phase 1 MVP 示例
- `examples/workbench` — Phase 2 工作台 demo（Sidebar/Tabs/List/Dialog/自定义控件）
- `examples/custom-widget` — 自定义控件 + stream 数据面 + MyGo terminal 插件挂接示例（含无头测试）
- `examples/smoke-window` — 真实 MyGo 窗口 + automation 插件端到端 smoke（GPU 截图、真实输入、系统中文 IME、Reload/Close/错误卡；测试 opt-in）
- `examples/launcher` — 启动器 / 插件宿主 dogfooding（双实例、RegisterModule、Popover 详情、RegisterWidget + stream、无头/真实窗口/性能长稳测试）
- `examples/visuals` — Phase 3 动画 + Svg + Canvas + ShaderBox 示例（无头测试 + `TestRealWindowVisuals` opt-in）
- `examples/mygoui-tsx-gallery` — mygoui Gallery（UIArc 外观；`src/ui.tsx` 仅挂载 + `App.tsx` 布局/分区 tab/抽屉 + `responsive.ts` 断点 + `components/` TopBar/Sidebar/ControlsPage/PreviewTabs/CodeBlock/ApiTable/KeyboardTable/SectionTitle + `pages/controls/<example>.tsx` 每示例一页 + `catalog.ts` 纯数据（Headless 13 组/86、UIArc 12 组/121、Blocks 5 组/22、Screens 7 组/12、Icons 占位）；已实现 Headless 39/86 页（Controls 9/9 + 30 个新增组件页）与 UIArc 35/121 预览页，其余占位；原 5 组件展示保留在 `pages/FoundationsPage.tsx`；窗口 360×480 最小尺寸 + 真实 `windowSize()` 响应式；无头交互/过滤/折叠/无障碍/键盘/像素/主题/Tab 数据集/多视口 `Tester.Resize`/清理测试 + `TestRealWindowGallery` opt-in（含真实窗口 `SetContentSize` 缩放/抽屉 smoke））
- `examples/typed-bindings` — Typed Go Service Bindings 示例（`bindings/` 两个 service struct：Calculator `Close` + Store `OnCleanup`；`main.go` 用 `Engine.RegisterService` 注册；`src/host-bindings.d.ts` 由 `cmd/mygotsx-bindings` 生成；`src/ui.tsx` 直接 `import { ... } from "host:calculator"` / `"host:store"`；`typed_bindings_test.go` 无头验证成功/错误/非法参数/多实例隔离/Reload/Close 清理）
- `scripts/` — `build-core.mjs`（同步 `runtime/*_virtual.js`）、`test-core.mjs`、`test-mygoui.mjs`（mygoui-tsx 主题 Token 与组件行为单测）
- `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js` — 由 `npm run build:core` 生成并 `go:embed` 的虚拟模块源码（随仓库提交）

## 文档

- [**CURRENT — 精简交接入口**](./docs/notes/CURRENT.md)（后续任务请先读此文件：定位/版本/结构/验证命令/进度/约定/缺口索引）
- [需求规格说明书（SRS）](./docs/01-requirements.md)
- [架构设计说明书（SAD）](./docs/02-architecture.md)
- [实施路线图与验收计划](./docs/03-roadmap.md)
- [AI 组件规范](./docs/AI_COMPONENT_SPEC.md)
- [Typed Go Service Bindings（Wails 风格）：用法、类型映射、生成器与限制](./docs/typed-bindings.md)
- [变更日志（CHANGELOG）](./CHANGELOG.md)
- [Phase 0 依赖锁定](./docs/notes/dependencies.md)
- [MyGo API 核对](./docs/notes/mygo-api-check.md)
- [Phase 0 技术验证记录](./docs/notes/phase0-validation.md)
- [P1-5a 渲染器 spike 实测](./docs/notes/p1-5a-renderer-spike.md)
- [Phase 1 验证记录与性能基线](./docs/notes/phase1-validation.md)
- [Phase 2 验证记录与性能/未验证边界](./docs/notes/phase2-validation.md)
- [Phase 3 验证记录：动画/图形/归档/开发者体验/发布](./docs/notes/phase3-validation.md)
- [真实窗口 Smoke 验证记录（Windows 实机）](./docs/notes/real-window-smoke.md)
- [Launcher Dogfooding、性能与长稳记录](./docs/notes/dogfooding.md)
- [代码质量审查报告](./docs/notes/code-quality-review.md) · [轮次 1 修复记录](./docs/notes/code-quality-fixes-round1.md) · [性能优化轮次 2 记录](./docs/notes/code-quality-performance-round2.md) · [简化轮次 3 记录](./docs/notes/simplification-round3.md) · [typed-bindings 合并记录](./docs/notes/merge-typed-bindings.md)
- [mygoui-tsx 最小垂直切片验证记录](./docs/notes/mygoui-tsx-slice-validation.md)
- [mygoui Headless Controls 对照与差异记录](./docs/notes/mygoui-tsx-controls-parity.md)
- [mygoui-tsx UIArc 双层 + Gallery 外壳/Controls 视觉对齐记录](./docs/notes/mygoui-tsx-uiarc-controls-alignment.md)
- [mygoui-tsx Gallery 顶部 Tab 联动导航 + 窗口响应式记录](./docs/notes/mygoui-tsx-gallery-nav-responsive.md)
- [mygoui-tsx 移植缺口登记（Gap Register）](./docs/notes/mygoui-tsx-gaps.md)
- 示例说明：[counter](./examples/counter/README.md) · [workbench](./examples/workbench/README.md) · [custom-widget](./examples/custom-widget/README.md) · [smoke-window](./examples/smoke-window/README.md) · [launcher](./examples/launcher/README.md) · [visuals](./examples/visuals/README.md) · [mygoui-tsx-gallery](./examples/mygoui-tsx-gallery/README.md) · [typed-bindings](./docs/typed-bindings.md)
- 验证记录：[typed-bindings 实现/测试证据与限制](./docs/notes/typed-bindings-validation.md)
- 组件库包：[`packages/mygoui-tsx`](./packages/mygoui-tsx/README.md)（LICENSE / NOTICE 见包内）

## 已知边界

- 真实窗口 / GPU / 系统中文 IME 已在 Windows 10 amd64 桌面实机验证（`examples/smoke-window`、`examples/launcher` 真实窗口 smoke 与 [`docs/notes/real-window-smoke.md`](./docs/notes/real-window-smoke.md)、[`docs/notes/dogfooding.md`](./docs/notes/dogfooding.md)）；macOS/Linux 真实窗口仍未在本机验证。真实窗口测试默认 opt-in（`MYGO_TSX_SMOKE_WINDOW=1` / `MYGO_TSX_LAUNCHER_WINDOW=1`），默认无头测试与 CI 中自动 skip；GitHub Actions workflow 仅 `workflow_dispatch` 手动触发，日常验证按 README 本地命令执行；`mygo build` 发布构建会剥离 automation 插件。
- MyGo 的全局 `Shortcut` 在同一窗口只触发最后注册的匹配快捷键：多个 Instance 同时注册相同 `Shortcut` 会互相遮蔽（launcher 改用原生 `List` 聚焦后的 Up/Down 键盘导航规避，详见 [`docs/notes/dogfooding.md`](./docs/notes/dogfooding.md)）。
- `examples/custom-widget` 的 **自定义控件 + stream 直通** 已由无头测试验证；`plugins/terminal` 依赖运行期加载 `libghostty-vt` 的原生库，当前环境未验证终端运行期（仅在 `MYGO_TSX_TEST_TERMINAL=1` 且原生库可用时运行可选测试；`main.go` 的 `terminal.New`/`terminal.View` 已通过编译与 API 对接）。未安装原生库时 `Terminal` 控件显示内联错误卡片。
- `Image` 只接受 `data:` URL 或原始 SVG 标记（不读取本地文件路径；大图需宿主自行缩放/解码后通过自定义控件提供）。
- `Sidebar` 的 `icon` 与 `Icon`/`Image`/`Svg` 的 SVG 在 UI 线程同步解析；`Table` 的列定义在挂载时确定（更新 items/selection 实时生效）。
- `Dynamic` 仍为最小静态实现；P2-11（`Show`/`For`/`Dynamic` 原生 `ui.Show`/`ui.For`/`ui.DynamicOn` 特化）在 Phase 3 再次评估后继续延后：现有更新往返/帧成本远低于 NFR-P3，且特化会重做 NodeRecord 生命周期/keyed 行复用/事件与清理语义，收益未证明、风险高（见 Phase 2/3 验证记录）。
- 动画能力以 MyGo 声明式 `Transition`（`ui.Animate`/`s.Enter`/`s.Exit`/`Match`）与 `SpringOptions` 为准：支持样式/姿势/位置/尺寸/进出场/共享元素动画和 reduced-motion；未暴露逐帧 JS 回调、时间轴/关键帧编排 API（`ui.Timeline`/`ui.Keyframes`）或 `Draggable` 手势，避免 JS 逐帧驱动。`matchId` 仅在共享元素同时出现在同一帧（例如 `Show` 分支切换）时生效，元素必须有相等的 `matchId` 与 `Transition`（`animate`/`matchId` 会生成）。动画在 `ui.NewTester` 无头验证含帧推进/Settle/清理；真实窗口帧率未做自动化基准，仅 `examples/visuals` 真窗口 GPU 截图/交互 smoke 通过。
- 图形逃生舱：`Canvas` 命令上限 1024 条/8 层 clip/路径 64 KiB/文本 4 KiB，画布尺寸 1..2048 且面积 ≤ 4M 像素（防内存/绘制炸弹）；离屏 `ui.Canvas` 按节点缓存并在卸载/Close 释放。`Svg` 只解析标记字符串，不读取外部文件/网络。`ShaderBox` 默认只允许四个白名单预设与安全 Uniforms 白名单，Go 注入 `Time` 并限帧 ≤60fps、尊重 reduced-motion；`blur` 在非 GPU/无头环境退化为 `tint` 填充；自定义 Kage `shader` 仅在 `EngineOptions.TrustCustomShaders=true` 时编译且源码 ≤16 KiB（仍建议只对受信任作者开放，避免 GPU TDR）。没有暴露 `ui.OnFrame` 帧循环、`DrawInstances` 或源码级自定义 shader 的默认通道。
- 归档包：`.mygopkg` 使用 ZIP + `manifest.json`（`formatVersion=1`）+ 固定 `ui.js` + 可选 `resources/` + `signature.json`；Ed25519 只验证宿主显式传入的公钥集合，不内嵌信任库/证书链/吊销；归档不存私钥；校验在 JS 执行前完成，篡改/缺签名/不受信任公钥/非法路径/额外文件均拒绝（错误码 `archive`）。`archive` 包只提供单文件模块 + 资源，不提供依赖图/多入口。
- 依赖版本保持锁定：MyGo `v1.0.0-beta.17`（当前最新 tag，仍为 beta）、moejs `v0.1.1`（`v0.2.0` 仅有 alpha）、esbuild `0.28.2`、TypeScript `7.1.2`；未盲目追 beta/alpha，证据见 [`docs/notes/phase3-validation.md`](./docs/notes/phase3-validation.md)。
- 样式子集：逻辑像素 + 语义 Token + 已列原生 props（含姿势 `x/y/scale/rotate/blur`、`enter/exit/animate/matchId`、`shadow`、`fontWeight`、`alignSelf`、`overflow`、`noWrap`、`position`/`top`/`right`/`bottom`/`left`/`zIndex`、长度关键字 `w/h:"fit"|"fill"|"auto"` 与交互态 `focusVisible`）；不支持任意 CSS 字符串、CSS class / 工具类写法、渐变/阴影语法（阴影用 `shadow` BoxShadow，渐变可通过 Canvas/ShaderBox/Svg 原生绘制）。`mygoui-tsx` 的 Oklch/Oklab 调色在 TS 主题模块计算并输出 hex/hex8，不引入 CSS 表达式。
- Typed Go service bindings：仅同步调用（不支持 Promise/async/context/事件订阅/长耗时取消；耗时或推送请用 `RegisterModule`/`Stream`）；导出名固定为 Go 导出方法名原样；`Close`/`Dispose` 仅作为生命周期钩子不导出；支持基础类型、`[]T`、`map[string]T`、单层指针、`time.Time`（RFC3339 字符串/Date）、同包 json-tag struct（不支持 embedded/跨包 struct/数组/函数/channel/interface/变参等，明确报错）；整数参数限制在 JS 安全整数 ±(2^53-1)，大整数返回值仍受 JS number 精度限制；生成器一次处理单个 Go 包，不生成 TS wrapper（ambient `.d.ts` 直接 import）。详见 [`docs/typed-bindings.md`](./docs/typed-bindings.md)。
