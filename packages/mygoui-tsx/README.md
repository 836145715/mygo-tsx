# mygoui-tsx

mygoui（UIArc）风格的基础 TSX 组件与主题底座，用 [mygo-tsx](../../README.md) 的 TSX 运行时重写，用于验证 mygo-tsx 的样式、主题、交互态与动画能力。

> 非官方项目。受 [Cyenoch/mygoui](https://github.com/Cyenoch/mygoui)（MIT）启发并移植其 UIArc 设计 Token / 组件视觉规格；设计 Token 数值参考自 mygoui，其 `NOTICE.md` 同时注明 Arc design & motion tokens 来自 Elia Kuratli（MIT）。详见 [`NOTICE.md`](./NOTICE.md) 与 [`LICENSE`](./LICENSE)。本包不复制 mygoui 的 Go 实现，也不把 mygoui 作为运行时依赖。

## 内容（最小垂直切片）

- **主题底座**（`src/theme.ts`）：`Palette(isDark, accent)` 对齐 mygoui 的中性色 Oklch 12 级色阶、8 个 accent 色阶、明暗语义 Token（Surface/Border/Text/Accent/Tones/Shadow）、`Radii` / `ControlHeights` / `TypeScale` / `MotionTokens`；TS 侧实现 Oklch、Oklab 混色、alpha 混色等颜色函数并输出 `#rrggbb` / `#rrggbbaa`。
- **Appearance / ThemeProvider**（`src/index.tsx`）：`createAppearance({ dark, accent, reduceMotion, spacing })` 返回响应式 signals；`ThemeProvider` 绑定到 mygo-tsx 原生 `ThemeProvider`，并通过新增的 `palette` prop 让原生控件（焦点环、输入、弹层等）与 mygoui 调色板保持一致。
- **5 个基础组件**（对齐 mygoui `uiarc` 导出的对应实现）：
  - `Badge`（`BadgeWith`：tone / size / outline / pill / dot，Oklab 混色 + 颜色过渡）
  - `Separator`（`Separator`：BorderSubtle 1px，省略 orientation 时按父容器方向自适应）
  - `Kbd`（`KbdText`：平面按键徽标；`subtle` 对应 `KbdSubtle`）
  - `Spinner`（`SpinnerWith`：14/18/24 DIP；使用 mygo-tsx 核心新增的原生 `Spinner` 无限旋转）
  - `Button`（`Button`：primary / secondary / ghost / danger，small / medium / large，disabled / loading，hover / pressed / focusVisible 原生状态、按压 scale 与 spring 过渡）

- **Headless 控件（Controls 组 9 个示例 + 辅助）**（`src/headless.tsx`）：
  - 导出 `HeadlessButton`、`HeadlessCheckbox`、`HeadlessTriStateCheckbox`、`HeadlessCheckboxGroup`、`HeadlessSwitch`、`HeadlessToggle`、`HeadlessToggleGroup`、`HeadlessRadioGroup`、`HeadlessSlider`、`HeadlessToolbar`，以及聚合对象 `Headless`。
  - 基于 mygo-tsx 新增的无样式核心原语（`ButtonBase`/`CheckboxBase`/`SwitchBase`/`ToggleBase`/`RadioGroup`/`RadioBase`/`Slider`）对齐 mygoui `headless` 的状态、键盘交互（Enter/Space/方向键/Home/End/Page Up·Down）、roving focus、受控/非受控（Signal / `value`+`onChange` / `defaultValue`）、禁用态、`role`/`aria-checked=mixed`/label 语义，以及 `hover/pressed/focused/focusVisible/checked/disabled` 声明式状态样式与过渡动画（无 JS 逐帧驱动）。
  - 详情/差异/未对齐项见 [`docs/notes/mygoui-tsx-controls-parity.md`](../../docs/notes/mygoui-tsx-controls-parity.md)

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

`@mygo-tsx/cli build` 已能解析 `mygoui-tsx` 裸导入并打包其 TSX 源码；根 `tsconfig.json` 的 `paths` 将类型映射到 `packages/mygoui-tsx/index.d.ts`。完整示例见 [`examples/mygoui-tsx-gallery`](../../examples/mygoui-tsx-gallery/README.md)。

## Headless 控件示例

```tsx
import { signal, Text } from "@mygo-tsx/core";
import { HeadlessToggle, HeadlessToggleGroup, HeadlessSlider, Palette } from "mygoui-tsx";

const view = signal("List");
const pinned = signal(false);
const volume = signal(65);
const t = Palette(false, "Violet");

<HeadlessToggle label="Pin note" checked={pinned}
  style={{ px: 12, py: 7, radius: 8, bg: t.surfaceHover,
    checked: { bg: t.accentSubtle } }}>
  <Text>Pin note</Text>
</HeadlessToggle>

<HeadlessToggleGroup label="Project view" mode="single"
  items={["List", "Grid", "Board"].map(v => ({ value: v, label: v }))}
  value={view} />

<HeadlessSlider label="Volume" value={volume} min={0} max={100} step={1}
  format={(v) => Math.round(v) + "%"} />
```

Controls 9 个示例（Button、Checkbox、Checkbox Group、Switch、Toggle、Toggle Group、Radio Group、Slider、Toolbar）均已实现；其余 12 组在 Gallery 中为导航占位，待后续切片逐组扩充。

## 已验证的 mygo-tsx 运行时缺口

移植过程中新增的运行时能力（阴影、字重、`alignSelf` / `w:"fit"` 等长度关键字、`overflow`、`noWrap`、`focusVisible`/`checked` 状态、`italic`、原生无限旋转 `Spinner`、`ThemeProvider.palette` 覆盖、Headless 无样式原语、`role`/`checked`/`mixed`/`accessHidden` 等 a11y props、`onKeyDown`/`onPointer`/`onFocusChange` 事件、受控 change 回写）与仍延后的项记录在 [`docs/notes/mygoui-tsx-gaps.md`](../../docs/notes/mygoui-tsx-gaps.md)；Controls 逐示例差异见 [`docs/notes/mygoui-tsx-controls-parity.md`](../../docs/notes/mygoui-tsx-controls-parity.md)。
