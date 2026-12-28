# Changelog

All notable changes to mygo-tsx are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
semantic versioning; the bridge protocol remains v1 across this phase.

## [Unreleased]

### Added

- **Gallery section tabs + responsive layout**
  - `examples/mygoui-tsx-gallery` top bar now mirrors mygoui v0.6.0 `internal/gallery/chrome.go`: 5 section tabs (`Headless`, `UIArc` for source Components, `Blocks`, `Screens`, `Icons`) with `role=tab`/`accessSelected`, stacked second-row tabs below 1000px, and per-section sidebar datasets: Headless 13 groups / 86 examples, UIArc 12 groups / 121 components (8 easy pages wired to real Controls previews + `Foundations`, rest TODO), Blocks 5 groups / 22, Screens 7 groups / 12, Icons placeholder. Switching tabs swaps sidebar data/counts/filter placeholder/highlight while preserving each section's selected page.
  - Responsive shell driven by native `windowSize()` (`ui.Context.Size()` + `ui.Watch` → `__dispatchEvent`, no JS polling/frame loop): phone `<640`, compact drawer + overlay `<780`, icon topbar actions `<=900`, stacked tabs `<1000`, wide sidebar `>=1100`; responsive page spacing/titles/preview cards/stacked API table (<840)/keyboard table/code block; window `MinWidth:360, MinHeight:480` and fill root layout.
  - Runtime G28: `@mygo-tsx/core` `windowSize()` signal, bridge host `windowSize`/`subscribeWindowSize`, `Session.DispatchWindowSize`, adapter `bindWindowSize`/`WindowSize`, plus `position`/`top`/`right`/`bottom`/`left`/`zIndex` style properties (`adapter/mygo/style.go`, `packages/core/index.d.ts`).
  - Tests/docs: `TestGalleryTabNavigationDatasets`, `TestGalleryResponsiveLayout` (1280×800/900×700/640×480/360×640 + `Tester.Resize`), real-window opt-in smoke resize via `SetContentSize(640×480 / 1040×720)` + drawer navigation, `TestRuntimeWindowSizeAndPosition`, core/adapter tests; `docs/notes/mygoui-tsx-gallery-nav-responsive.md`, gap register G28, `CURRENT.md`/README updates.
- **mygoui-tsx vertical slice**
  - New workspace package `packages/mygoui-tsx` (MIT, unofficial): mygoui/UIArc-inspired light/dark Appearance, Oklch neutral scale, 8 accents, semantic tokens/tones/shadows/motion presets, `ThemeProvider` with native `palette` overrides, and 5 base components (`Badge`, `Separator`, `Kbd`, `Spinner`, `Button`).
  - New gallery `examples/mygoui-tsx-gallery` with real CLI build, headless `ui.NewTester` pixel/interaction/theme/cleanup tests, temp-dir PNG evidence, and opt-in real-window automation smoke.
  - `@mygo-tsx/core` / adapter style gaps filled with regression tests: `shadow` BoxShadow (single/layers), `fontWeight`, length keywords (`fill`/`fit`/`auto`/`minContent`/`maxContent`), `alignSelf`, `overflow`, `noWrap`, `focusVisible` state, native continuous-rotation `Spinner` (`ui.Spinner`), and `ThemeProvider.palette` semantic color/focus-ring overrides.
  - `@mygo-tsx/cli` resolves the `mygoui-tsx` workspace TSX package; `npm run test:mygoui`, `npm run build:gallery`; CI runs the new package unit tests.
  - Gap register: `docs/notes/mygoui-tsx-gaps.md`; validation: `docs/notes/mygoui-tsx-slice-validation.md`.
- **mygoui Headless 对照 Gallery + Controls 组**
  - `examples/mygoui-tsx-gallery` mirrors the 13 Headless groups / 86 examples of mygoui v0.6.0 navigation; Controls 9/9 implemented (Button, Checkbox, Checkbox Group, Switch, Toggle, Toggle Group, Radio Group, Slider, Toolbar) with Preview/Code, API reference, Keyboard interactions, Accessibility and Related sections; the other 12 groups are TODO placeholders; UIArc foundations page keeps the 5 base components.
  - `packages/mygoui-tsx` adds `HeadlessButton`, `HeadlessCheckbox`, `HeadlessTriStateCheckbox`, `HeadlessCheckboxGroup`, `HeadlessSwitch`, `HeadlessToggle`, `HeadlessToggleGroup`, `HeadlessRadioGroup`, `HeadlessSlider`, `HeadlessToolbar` and `Headless` namespace with TS/TSX props types.
  - Runtime additions with tests: headless host primitives `CheckboxBase`/`SwitchBase`/`ToggleBase`/`RadioGroup`/`RadioBase`/`Slider`; `checked` state and `italic` style; generic `role`/`checked`/`mixed`/`accessSelected`/`accessExpanded`/`accessHidden`/`orientation`/`focusGroup`/`focusable`/`group` props; `onKeyDown`/`onPointer`/`onFocusChange` event payloads; controlled change mirror invalidation; `Tokens.surfacePressed`.
  - Docs: `docs/notes/mygoui-tsx-controls-parity.md` per-example parity table/differences; `docs/notes/mygoui-tsx-gaps.md` G17–G25.
- **mygoui-tsx UIArc styled layer + Gallery shell/Controls visual alignment**
  - New `packages/mygoui-tsx/src/uiarc/` styled layer (`UIArcButton`, `UIArcCheckbox`, `UIArcTriStateCheckbox`, `UIArcCheckboxGroup`, `UIArcSwitch`, `UIArcToggle`, `UIArcToggleGroup`, `UIArcRadioGroup`, `UIArcSlider`, `UIArcToolbar`, `UIArcIcon`, `UIARC_ICONS` inline SVG icons, `UIArc` namespace + style helpers) consuming Headless controls + Appearance/Tokens; `Button` remains a backward-compatible `UIArcButton` alias; Headless CheckboxGroup/Slider no longer carry fixed themed skins.
  - Theme tokens: `Spacing`, `IconSizes`, `FocusRing` added and attached to `Palette`/`Tokens`; inline SVG icon attribution added to `NOTICE.md`.
  - Gallery shell aligned with mygoui v0.6.0 chrome: 52px top bar (brand SVG mark + `UIArc` badge, Headless/UIArc tabs, Search trigger, sidebar toggle, Sun/Moon theme icon + compact accent/motion buttons), 248px sidebar (real Input filter + count + `Clear filter` X button, collapsible groups/counts/active highlight/TODO/footer status), underline Preview/Code tabs, 22px preview card, line-number code block, mono-pill API reference table, Kbd keyboard table, bullet accessibility and Related badges; Controls 9/9 pages now render `UIArc*` components with reference visuals (Save/Check/RotateCcw inline SVG icons, segmented toggle/toolbar trays, ring/dot radio, 38×22 switch, 6px slider track, tri-state checkbox).
  - Runtime additions with tests (G26/G27): `lineHeight`, `letterSpacing`, `fontFeatures`, `fontFamily`, `maxLines`, `wrap`, `cursor`, `placeholderColor` style properties; native Slider track thickness 4→6px.
  - Docs: `docs/notes/mygoui-tsx-uiarc-controls-alignment.md` (scope/screenshot comparison/differences/runtime fixes/remaining); gap register G26/G27; `docs/notes/mygoui-tsx-controls-parity.md`, `CURRENT.md`, package/gallery READMEs updated. Gallery headless tests add shell fold/filter/sidebar-toggle/highlight/icon/UIArc code block assertions and temp-dir screenshot evidence; real-window opt-in smoke passes on Windows desktop.

### Changed

- **mygoui-tsx / Gallery 前端式多文件拆分**：`packages/mygoui-tsx/src` 拆为 `theme/`（color/tokens）、`appearance.ts`、`types.ts`/`utils.ts`、`components/<name>.tsx`、`headless/controls/<name>.tsx` + shared `hooks.ts`/`utils.ts`/`types.ts`、`uiarc/<name>.tsx` + `icons.tsx`/`styles.ts`/`index.ts`，`index.ts`/`exports.ts` 统一 barrel（`index.tsx`/`theme.ts` 保留兼容）；Gallery `src` 拆为 `ui.tsx`（仅挂载）、`App.tsx`、`catalog.ts`、`signals.ts`、`components/`（TopBar/Sidebar/ControlsPage/PreviewTabs/CodeBlock/ApiTable/KeyboardTable/SectionTitle）、`pages/controls/<id>.tsx`（每示例一文件）、`pages/FoundationsPage.tsx`、`pages/PlaceholderPage.tsx`；CLI/package 入口切到 `src/index.ts`，`tsconfig` include 增加 `src/**/*.ts`；行为保持不变。
- 新增精简交接入口 `docs/notes/CURRENT.md`（定位/版本/结构/本地验证命令/进度/开发约定/文档链接/延后缺口索引/worker 约定），README 添加入口链接并约定后续任务优先阅读该文件。

## [0.3.0] - 2026-12-28

Phase 3 — visual enhancements, developer experience and distribution.

### Added

- **Declarative animation (P3-1)**
  - `enter` / `exit` (mapped to MyGo `s.Enter` / `s.Exit`), `animate` with
    curve (`duration` ms + `easing`: `linear`, `easeIn`, `easeOut`, `easeInOut`,
    `bounce`, or `[x1,y1,x2,y2]`) or spring (`smooth` / `snappy` / `bouncy`
    presets or `SpringOptions`-style object), and `matchId` shared-element
    transitions (mapped to `ui.Transition.Match` with `position`, `size`, `fly`,
    `scaleContent`).
  - Accepted inside `style` and as top-level TSX props (merged into the style
    bundle). JS only declares target intents; interpolation runs in MyGo's
    native transition engine, never a JS `requestAnimationFrame` loop.
  - Repeated headless tests with `ui.NewTester` for `Animating`/`Advance`
    settling, enter/exit cleanup, spring style changes, reduced motion, and
    `matchId` mid-flight bounds; invalid configs return structured `RenderError`
    in DevMode.
- **Graphics escape hatches (P3-2)**
  - `Svg` component (`ui.ParseSVG` + `ui.Image`, `svg` / `content` / `src`,
    `fit`).
  - `Canvas` component with compact pixel drawing commands (`rect`/`fill`,
    `line`, `circle`, `stroke`, `fillPath`, `text`, nested `clip`), bounded
    command/depth/size/path/text limits, and an offscreen `ui.Canvas` cache
    redrawn only when commands or dimensions change; canvas resources are
    released on unmount/Close.
  - `ShaderBox` controlled shader surface with whitelisted presets (`shimmer`,
    `wave`, `meshGradient`, `blur`), validated uniforms (`speed`, `amplitude`,
    `frequency`, `blur`, `colorA/B/C`, `tint`, `highlight`), Go-injected `Time`
    and paced frames (`fps` capped at 60, reduced-motion aware); CPU fallback
    tint for the backdrop `blur` preset. Custom Kage source only compiles when
    the host explicitly sets `EngineOptions.TrustCustomShaders` (size-bounded).
  - Pixel/image and cache/cleanup tests; `Instance.Stats` now exposes
    `CanvasDraws` and `LiveCanvases`.
- **Signed archive distribution (P3-3)**
  - New `.mygopkg` ZIP format (`archive/` package) with `manifest.json`
    (`formatVersion`, `protocolVersion`, `minEngineVersion`, `moduleId`,
    `name`, `version`, `entry`, module/resource SHA-256 and sizes),
    `ui.js`, optional `resources/...`, and `signature.json`.
  - Ed25519 signing/verification with domain-separated manifest signatures;
    missing signature, tampered manifest/module/resource, unexpected entries,
    unsafe paths, and untrusted/empty public-key sets are rejected with a
    structured archive error (protocol code `archive`).
  - Go API: `Create`, `Package.Sign`, `Write`/`WriteFile`, `Read`/`ReadFile`,
    `Verify`, `Open`, `RunCLI`; `mygopkg` CLI (`pack`, `verify`, `keygen`, PEM
    or raw base64/hex keys; private keys are never stored in archives).
  - `mygotsx.ModuleSource` gains `Archive` + `TrustedKeys`, plus
    `FromArchiveBytes` / `FromPackageFile`; `Engine.Load` and `Instance.Reload`
    verify archives and validate manifest vs. module metadata before execution.
  - Security model documented in package docs and Phase 3 validation notes.
- **Developer experience (P3-4)**
  - Native error overlay now shows structured context (error category, node,
    component path, prop, compile location, timeout/memory details and a
    bounded JS stack excerpt) while keeping the existing title/message and
    accessible names.
  - `Instance.Diagnostics()` public snapshot (`ID`, `State`, `ErrCode`,
    `Error`, `Stats`).
  - `InstanceStats` gained `AppliedOps`, `Builds`, `Cleanups`, `Reloads`,
    `CanvasDraws`, `LiveCanvases`.
  - Complete TypeScript declarations (`.d.ts`) and updated
    `docs/AI_COMPONENT_SPEC.md` covering animation, graphics, limits and safety
    boundaries.
- **Example and validation (P3-5)**
  - New `examples/visuals` (animation + `Svg` + cached `Canvas` + `ShaderBox`
    presets) with headless `ui.NewTester` tests and an opt-in real-window
    automation smoke test (`MYGO_TSX_VISUALS_WINDOW=1`).
  - `docs/notes/phase3-validation.md`, updated `README.md`, `docs/03-roadmap.md`
    and dependency decision notes; re-evaluated P2-11 native `Show`/`For`
    specialization and kept it deferred.

### Changed

- `protocol.EngineVersion` and the CLI/compiler default `minEngineVersion` are
  now `0.3.0`; `@mygo-tsx/core` / `@mygo-tsx/cli` / root package version is
  `0.3.0`. Bridge protocol version is still `1`.
- `Instance.Stats()` returns the additional counter fields above (additive).
- Error card keeps `界面渲染错误` / error message text and `重新加载`, with extra
  detail lines shown below the message in muted 12px text.

### Kept / Not upgraded

- MyGo remains locked to `v1.0.0-beta.17` (latest available tag is still
  `v1.0.0-beta.17`; no newer beta/stable exists).
- moejs remains locked to `v0.1.1` (newer `v0.2.0-alpha.*` releases are alpha
  only and not adopted without a stable release).
- esbuild `0.28.2`, TypeScript `7.1.2` unchanged; core packages still do not
  import esbuild (`compiler/` remains an optional isolated subpackage).

### Migration notes (v0.1.0 → v0.3.0)

- Protocol v1 and existing source artifacts with `minEngineVersion` ≤ `0.3.0`
  (including earlier `0.1.0` fixtures) still load unchanged.
- Artifacts built by the updated CLI/compiler declare `minEngineVersion:
  "0.3.0"`, so they require engine v0.3.0+. Rebuild with `npm run build:examples`
  or `mygo-tsx build` if you used the new animation/graphics props on an older
  engine (older engines ignore/drop unknown style attributes).
- All new Go APIs are additive: `Instance.Diagnostics`, `ModuleSource.Archive` /
  `TrustedKeys`, `EngineOptions.TrustCustomShaders`, `archive` package and the
  `mygopkg` command. Existing `ModuleSource` usage keeps working.
- For signed distribution, host trust policy must be supplied explicitly
  (`TrustedKeys` / `mygopkg verify --key`); archives do not embed trusted keys
  and unsigned archives are rejected by `Verify` and `Engine.Load`.
- If you customize `InstanceStats` or parse error card text, note the extra
  muted detail text lines are additional children, not replacements for the
  existing summary/message.
