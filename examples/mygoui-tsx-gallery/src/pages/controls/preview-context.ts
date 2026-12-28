import { Palette, type Appearance } from "mygoui-tsx";

export function previewContext(app: Appearance) {
  const t = () => Palette(app.dark.get(), app.accent.get());
  const reduce = () => app.reduceMotion.get();
  const bodyStyle = () => ({ fg: t().textSecondary, fontSize: 13 });
  const stateStyle = () => ({ fg: t().textMuted, fontSize: 12 });
  const rowWrap = () => ({
    direction: "horizontal" as const,
    align: "center" as const,
    justify: "center" as const,
    gap: 12,
    w: "fill" as const,
    p: 16,
    minH: 160,
  });
  return { t, reduce, bodyStyle, stateStyle, rowWrap };
}
