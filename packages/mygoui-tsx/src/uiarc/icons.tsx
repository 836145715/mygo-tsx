// Inline UIArc icon set and wrapper. Paths are small Lucide-compatible
// 24x24 stroke icons (Lucide is ISC licensed; see NOTICE.md); no external icon
// font, image file or network request is used.

import { Icon } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { currentAppearance, themedTokens } from "../appearance";
import { IconSizes, type IconSizeTokens, type Tokens } from "../theme";
import type { ComponentBaseProps } from "../types";

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const UIARC_ICONS = {
  Save: svg(
    '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>'
  ),
  Check: svg('<path d="M20 6 9 17l-5-5"/>'),
  Minus: svg('<path d="M5 12h14"/>'),
  RotateCcw: svg(
    '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'
  ),
  Search: svg('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
  SlidersHorizontal: svg(
    '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>'
  ),
  Sun: svg(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'
  ),
  Moon: svg('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'),
  ChevronRight: svg('<path d="m9 18 6-6-6-6"/>'),
  ChevronDown: svg('<path d="m6 9 6 6 6-6"/>'),
  X: svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  PanelLeftClose: svg(
    '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/>'
  ),
  PanelLeftOpen: svg(
    '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/>'
  ),
  Eye: svg(
    '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>'
  ),
  Code: svg(
    '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>'
  ),
  EyeOff: svg(
    '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>'
  ),
  Plus: svg('<path d="M5 12h14"/><path d="M12 5v14"/>'),
  ChevronLeft: svg('<path d="m15 18-6-6 6-6"/>'),
  ChevronUp: svg('<path d="m18 15-6-6-6 6"/>'),
  Lock: svg('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
  Info: svg('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'),
  CheckCircle: svg('<path d="M21.801 10A10 10 0 1 1 17 3.335"/><path d="m9 11 3 3L22 4"/>'),
  AlertTriangle: svg(
    '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>'
  ),
  Bold: svg(
    '<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>'
  ),
  Italic: svg(
    '<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>'
  ),
  Underline: svg(
    '<path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" x2="20" y1="20" y2="20"/>'
  ),
  List: svg(
    '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>'
  ),
  LayoutGrid: svg(
    '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>'
  ),
  Kanban: svg(
    '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>'
  ),
  Star: svg(
    '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>'
  ),
  Copy: svg(
    '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>'
  ),
  Link: svg(
    '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'
  ),
  Upload: svg(
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>'
  ),
  Scan: svg(
    '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>'
  ),
  Smartphone: svg('<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>'),
  Maximize2: svg(
    '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>'
  ),
  ArrowLeft: svg('<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>'),
  ArrowRight: svg('<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'),
  TrendingUp: svg('<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>'),
  TrendingDown: svg('<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>'),
  GitCompareArrows: svg(
    '<circle cx="5" cy="6" r="3"/><path d="M12 6h5a2 2 0 0 1 2 2v7"/><path d="m15 9-3-3 3-3"/><circle cx="19" cy="18" r="3"/><path d="M12 18H7a2 2 0 0 1-2-2V9"/><path d="m9 15 3 3-3 3"/>'
  ),
  GripVertical: svg(
    '<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>'
  ),
  ArrowUp: svg('<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>'),
  ArrowDown: svg('<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>'),
  ChevronsUpDown: svg('<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>'),
  ChevronsDownUp: svg('<path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/>'),
  LoaderCircle: svg('<path d="M21 12a9 9 0 1 1-6.219-8.56"/>'),
  RotateCw: svg(
    '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>'
  ),
  Folder: svg(
    '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>'
  ),
  Brand: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 24"><rect x="2.2" y="7.8" width="4.2" height="12.4" rx="2.1" transform="rotate(-10 4.3 14)" fill="#5FA8D3"/><rect x="7.1" y="4.2" width="4.2" height="15.4" rx="2.1" transform="rotate(-4 9.2 11.9)" fill="#EE7B8B"/><rect x="11.9" y="2.4" width="4.2" height="17.2" rx="2.1" transform="rotate(2 14 11)" fill="#D4A64A"/><rect x="16.7" y="4.6" width="4.2" height="15.4" rx="2.1" transform="rotate(6 18.8 12.1)" fill="#52B256"/><rect x="21.5" y="7.6" width="4.2" height="11.4" rx="2.1" transform="rotate(11 23.6 13.3)" fill="#8A86C0"/></svg>`,
} as const;

export type UIArcIconName = keyof typeof UIARC_ICONS;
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

export interface UIArcIconProps extends ComponentBaseProps {
  name?: UIArcIconName;
  /** Explicit SVG markup or reactive getter (takes precedence over name). */
  svg?: Reactive<string>;
  size?: UIArcIconSize;
  tone?: UIArcIconTone;
  accessHidden?: Reactive<boolean>;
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
    props.svg !== undefined ? props.svg : UIARC_ICONS[props.name || "Check"];
  return (
    <Icon
      svg={markup}
      style={style}
      label={props.label}
      hidden={props.hidden}
      accessHidden={props.label === undefined ? true : props.accessHidden}
      key={props.key}
    />
  );
}
