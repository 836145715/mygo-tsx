# 样式与主题

适用于：用原生语义 props + Token 写布局/交互态/动画，以及在 `@mygo-tsx/core` 或可选参考组件库 `mygoui-tsx` 中接入主题。

完整组件/样式契约见 [AI_COMPONENT_SPEC.md](../AI_COMPONENT_SPEC.md)，参考组件库说明见 [packages/mygoui-tsx/README.md](../../packages/mygoui-tsx/README.md)；动画/图形示例见 [`examples/visuals`](../../examples/visuals/main.go)。

## 1. 语义 props + Token

样式直接写在 `style` 中：逻辑像素数字 + 语义 Token（或 `#rrggbb`/`#rrggbbaa` hex），不使用 Tailwind、CSS class、`className` 或 CSS 字符串。

```tsx
import { signal, Column, Row, Text, Button, Show } from "@mygo-tsx/core";

export default function App() {
  const pinned = signal(false);
  const disabled = signal(false);
  const open = signal(false);

  return (
    <Column style={{ p: 16, gap: 12, bg: "background", h: "fill" }}>
      <Row style={{ gap: 8, align: "center" }}>
        <Button
          disabled={disabled}
          style={{
            bg: "accent", fg: "accentText", p: 8, radius: 6,
            hover: { bg: "accentHover" },
            pressed: { bg: "accentPressed" },
            focused: { borderWidth: 2, borderColor: "focus" },
            disabled: { opacity: 0.5 },
          }}
          onClick={() => pinned.set(!pinned.peek())}
        >
          Toggle pin
        </Button>
        <Button style={{ bg: "surface", fg: "fg", p: 8, radius: 6 }} onClick={() => open.set(!open.peek())}>
          Toggle details
        </Button>
      </Row>
      <Text style={{ fg: "fg", fontSize: 16 }}>{() => (pinned.get() ? "pinned" : "not pinned")}</Text>
      <Show when={() => open.get()}>
        <Text style={{ fg: "muted", bg: "surface", p: 8, radius: 6 }}>details visible</Text>
      </Show>
    </Column>
  );
}
```

- 颜色 Token 如 `background`/`bg`、`surface`、`surfaceHover`、`border`、`fg`/`text`、`muted`、`accent`、`accentHover`、`accentText`、`danger`、`focus` 等，详见 [`packages/core/index.d.ts`](../../packages/core/index.d.ts) 的 `StyleSpec`。
- 常用字段：`w/h/minW/minH/maxW/maxH`（数字或 `"fill" | "fit" | "auto" | "minContent" | "maxContent"`）、`gap`、`p/px/py/pt/pr/pb/pl`、`radius`、`borderWidth`/`borderColor`、`opacity`、`fontSize`/`fontWeight`/`lineHeight`/`letterSpacing`/`fontFamily`、`shadow`、`overflow`、`align`/`justify`/`alignSelf`/`position`/`top/right/bottom/left`/`zIndex` 等。
- 动态样式可写 getter（如 `style={{ h: () => open.get() ? 80 : 40 }}` 或整块 `style={() => ({ ... })}`）；返回 `undefined` 的字段恢复默认。

## 2. 动画与共享元素（声明式）

不要写 `requestAnimationFrame` 或逐帧 JS 循环；只声明目标状态，MyGo 原生层插值：

```tsx
const panelStyle = {
  bg: "surface",
  p: 12,
  radius: 8,
  enter: { opacity: 0, y: 8 },
  exit: { opacity: 0, y: -8 },
  animate: { duration: 180, easing: "easeOut" }, // 或 spring: "snappy"
};
```

- `enter` / `exit` / `animate` 可写在 `style` 或组件顶层；`animate` 支持 `duration` + `easing`，或 `spring` 预设（`smooth`/`snappy`/`bouncy`）或物理参数对象。
- `matchId` 用于 `Show` 分支切换时共享元素过渡（配合 `position`/`size`/`fly` 等）；`prefers-reduced-motion` 语义由 `nonMotion` 等字段配合 MyGo 运动偏好处理。
- 更多字段与限值见 [AI_COMPONENT_SPEC.md](../AI_COMPONENT_SPEC.md) 第 3 节。

## 3. ThemeProvider / Appearance

核心包提供 `ThemeProvider`（`theme: "light" | "dark" | "inherit"`、`accent`、`spacing`、`palette`）。可选参考库 `mygoui-tsx` 在其上提供 `createAppearance` signals + `ThemeProvider`，并把完整调色板同步给原生控件：

```tsx
import { signal, Column, Row, Text } from "@mygo-tsx/core";
import {
  createAppearance,
  ThemeProvider,
  UIArcButton,
  Badge,
  HeadlessCheckbox,
} from "mygoui-tsx";

export default function App() {
  const app = createAppearance({ dark: false, accent: "Violet" });
  const checked = signal(false);

  return (
    <ThemeProvider appearance={app}>
      <Column style={{ p: 20, gap: 12, bg: "background", h: "fill" }}>
        <Row style={{ gap: 8, align: "center" }}>
          <UIArcButton variant="primary" onClick={() => app.dark.set(!app.dark.get())}>
            Toggle theme
          </UIArcButton>
          <Badge tone="success" dot>Ready</Badge>
        </Row>
        <HeadlessCheckbox
          label="Pin note"
          checked={checked}
          onChange={(v) => checked.set(v)}
          style={{
            p: 8, radius: 8, bg: "surface", borderWidth: 1, borderColor: "border",
            hover: { bg: "surfaceHover" },
            checked: { bg: "accent", fg: "accentText" },
          }}
        />
        <Text style={{ fg: "muted" }}>{() => (checked.get() ? "pinned" : "unpinned")}</Text>
      </Column>
    </ThemeProvider>
  );
}
```

- `app` 的 signal：`dark`、`accent`（`Neutral`/`Violet`/`Blue`/`Green`/`Amber`/`Orange`/`Coral`/`Rose`）、`reduceMotion`、`spacing`；`ThemeProvider` 在挂载/渲染时激活 Appearance 并把 palette/spacing 映射到原生 `ui.Theme`。
- 不想用参考组件时，可用 `Palette(dark, accent)` / `themedTokens(app)` 取 Token 色值（hex8）并放入样式 getter；`Headless*` 层只保留行为/无障碍语义，外观交给 `style` 或 `UIArc*` 样式层。
- `mygoui-tsx` 是可选参考组件库（独立版本，随仓库 CLI 打包 `@mygo-tsx/core` 与 `mygoui-tsx`），不是 Runtime Core 依赖。

## 4. 限制与注意

- 没有 DOM/CSS 引擎：不支持 CSS 字符串、`className`、CSS 选择器/变量、Tailwind 或原子类；`Grid` 的 `columns/rows` 字符串是原生 track 语法，不是 CSS。
- 样式只映射到 MyGo 支持的语义属性；不支持的样式字段/非法 Token 在 DevMode 返回带组件路径的 `RenderError`，Release 尽量忽略/降级（见 [errors-diagnostics.md](./errors-diagnostics.md)）。
- 动画仅声明式目标/过渡意图；没有 JS 逐帧 rAF、关键帧编排或自由拖拽物理；图形/Shader 边界与上限见 [AI_COMPONENT_SPEC.md](../AI_COMPONENT_SPEC.md) 与 [security.md](../security.md) 第 5 节。
- 参考库进度与已知缺口（如嵌套 ThemeScope/Context 等）见 [`packages/mygoui-tsx/README.md`](../../packages/mygoui-tsx/README.md) 与 [`examples/mygoui-tsx-gallery`](../../examples/mygoui-tsx-gallery/README.md)，不阻塞核心主线。
