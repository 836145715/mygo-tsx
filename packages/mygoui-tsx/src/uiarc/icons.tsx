// Inline UIArc icon set and wrapper. The full Lucide collection (24x24 stroke
// icons, Lucide ISC + Feather MIT; see NOTICE.md) lives in the generated
// ./icons.generated module; icons.tsx wraps bodies into standalone SVG markup
// and adds the single custom Brand glyph. No external icon font, image file or
// network request is used.

import { Icon } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { currentAppearance, themedTokens } from "../appearance";
import { IconSizes, type IconSizeTokens, type Tokens } from "../theme";
import type { ComponentBaseProps } from "../types";
import {
  LUCIDE_ICON_ALIASES,
  LUCIDE_ICON_BODIES,
  LUCIDE_ICON_SIZES,
  type LucideIconName,
} from "./icons.generated";

const svg = (body: string, size = 24) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const BRAND_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 24"><rect x="2.2" y="7.8" width="4.2" height="12.4" rx="2.1" transform="rotate(-10 4.3 14)" fill="#5FA8D3"/><rect x="7.1" y="4.2" width="4.2" height="15.4" rx="2.1" transform="rotate(-4 9.2 11.9)" fill="#EE7B8B"/><rect x="11.9" y="2.4" width="4.2" height="17.2" rx="2.1" transform="rotate(2 14 11)" fill="#D4A64A"/><rect x="16.7" y="4.6" width="4.2" height="15.4" rx="2.1" transform="rotate(6 18.8 12.1)" fill="#52B256"/><rect x="21.5" y="7.6" width="4.2" height="11.4" rx="2.1" transform="rotate(11 23.6 13.3)" fill="#8A86C0"/></svg>`;

export type UIArcIconName = LucideIconName | "Brand";
export type UIArcIconSize = keyof IconSizeTokens | number;
export type UIArcIconTone =
  | "inherit"
  | "foreground"
  | "secondary"
  | "muted"
  | "accent"
  | "accentForeground"
  | "danger"
  | "success"
  | "warning"
  | "inverse";

// Lucide bodies are stored once; aliases reuse the canonical SVG string so the
// bundle carries no duplicate path data for legacy icon names.
const lucideIcons = {} as Record<LucideIconName, string>;
for (const name in LUCIDE_ICON_BODIES) {
  const key = name as keyof typeof LUCIDE_ICON_BODIES;
  const size = LUCIDE_ICON_SIZES[key as keyof typeof LUCIDE_ICON_SIZES] ?? 24;
  lucideIcons[key] = svg(LUCIDE_ICON_BODIES[key], size);
}
for (const name in LUCIDE_ICON_ALIASES) {
  const key = name as keyof typeof LUCIDE_ICON_ALIASES;
  lucideIcons[key] = lucideIcons[LUCIDE_ICON_ALIASES[key]];
}

export const UIARC_ICONS: Record<UIArcIconName, string> = {
  ...lucideIcons,
  Brand: BRAND_ICON,
};

export interface UIArcIconProps extends ComponentBaseProps {
  name?: UIArcIconName;
  /** Explicit SVG markup or reactive getter (takes precedence over name). */
  svg?: Reactive<string>;
  size?: UIArcIconSize;
  tone?: UIArcIconTone;
  accessHidden?: Reactive<boolean>;
  contentTransition?: boolean | Record<string, unknown>;
}

function sizeOf(size: UIArcIconSize | undefined): number {
  if (typeof size === "number") return size;
  if (size && size in IconSizes) return IconSizes[size as keyof IconSizeTokens];
  return IconSizes.md;
}

function toneColor(t: Tokens, tone: UIArcIconTone): string | undefined {
  switch (tone) {
    case "foreground":
      return t.foreground;
    case "secondary":
      return t.textSecondary;
    case "muted":
      return t.textMuted;
    case "accent":
      return t.accent;
    case "accentForeground":
      return t.accentForeground;
    case "danger":
      return t.danger;
    case "success":
      return t.success;
    case "warning":
      return t.warning;
    case "inverse":
      return t.background;
    default:
      return undefined;
  }
}

/** Inline SVG icon (no icon font / network). Decorative unless `label` is set. */
export function UIArcIcon(props: UIArcIconProps = {}): unknown {
  const app = currentAppearance();
  const size = sizeOf(props.size);
  const baseStyle = (): StyleSpec => {
    const t = themedTokens(app);
    const fg = toneColor(t, props.tone || "inherit");
    const visual: StyleSpec = { w: size, h: size, shrink: 0 };
    return fg ? { ...visual, fg } : visual;
  };
  const override = props.style;
  const style = () => {
    const b = baseStyle();
    const o = typeof override === "function" ? override() : override;
    return o ? { ...b, ...o } : b;
  };
  const markup =
    props.svg !== undefined
      ? props.svg
      : UIARC_ICONS[props.name || "Check"] || UIARC_ICONS.Check;
  return (
    <Icon
      svg={markup}
      style={style}
      label={props.label}
      hidden={props.hidden}
      accessHidden={props.label === undefined ? true : props.accessHidden}
      contentTransition={props.contentTransition}
      key={props.key}
    />
  );
}
