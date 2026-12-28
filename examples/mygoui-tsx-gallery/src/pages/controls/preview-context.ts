import { Palette, type Appearance } from "mygoui-tsx";

export function previewContext(app: Appearance) {
  const t = () => Palette(app.dark.get(), app.accent.get());
  const reduce = () => app.reduceMotion.get();
  const bodyStyle = () => ({
    fg: t().textSecondary,
    fontSize: 14,
    lineHeight: 1.5,
    noWrap: false,
  });
  const stateStyle = () => ({
    fg: t().textMuted,
    fontSize: 12,
    fontWeight: 400,
    noWrap: true,
  });
  return { t, reduce, bodyStyle, stateStyle };
}
