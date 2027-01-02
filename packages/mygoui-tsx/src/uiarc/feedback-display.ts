// Local helpers shared by the UIArc Feedback and Display components. Kept in
// a dedicated module so the feedback/display families can match the mygoui
// reference constants without touching the foundation style helpers.

import type { StyleSpec } from "@mygo-tsx/core";
import { alpha, mixOklab, NeutralScale, type BadgeTone, type Tokens } from "../theme";
import { isBrightInk } from "../theme/color";
import type { FeedbackTone } from "./feedback-parts";

// Lucide-compatible 24x24 stroke icons used by feedback/display defaults.
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

// Bodies mirror the generated Lucide icon table (mygoicons v0.5.0), including
// the inner attribute group so SVG parsing and stroke geometry match exactly.
export const FEEDBACK_DISPLAY_ICONS = {
  Info: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4m0-4h.01"/></g>'
  ),
  CircleCheck: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="m16 9l-5.5 5.5L8 12"/></g>'
  ),
  TriangleAlert: svg(
    '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m21.73 18l-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3M12 9v4m0 4h.01"/>'
  ),
  CircleAlert: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/></g>'
  ),
  Inbox: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11"/></g>'
  ),
  ArrowUpRight: svg(
    '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h10v10M7 17L17 7"/>'
  ),
  LoaderCircle: svg(
    '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 1 1-6.219-8.56"/>'
  ),
  X: svg(
    '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 6L6 18M6 6l12 12"/>'
  ),
} as const;

export type FeedbackDisplayIconName = keyof typeof FEEDBACK_DISPLAY_ICONS;

export function feedbackDisplayIcon(name: FeedbackDisplayIconName): string {
  return FEEDBACK_DISPLAY_ICONS[name];
}

/** Notice/result tone ink; matches mygoui noticeToneColor. */
export function noticeToneColor(t: Tokens, tone: FeedbackTone): string {
  switch (tone) {
    case "success":
      return t.success;
    case "warning":
      return t.warning;
    case "danger":
      return t.danger;
    case "accent":
      return t.accent;
    case "neutral":
      return t.textSecondary;
    default:
      return t.info;
  }
}

/** Default notice icon (Lucide Info / CircleCheck / TriangleAlert / CircleAlert). */
export function noticeIconSvg(tone: FeedbackTone): string {
  switch (tone) {
    case "success":
      return FEEDBACK_DISPLAY_ICONS.CircleCheck;
    case "warning":
      return FEEDBACK_DISPLAY_ICONS.TriangleAlert;
    case "danger":
      return FEEDBACK_DISPLAY_ICONS.CircleAlert;
    default:
      return FEEDBACK_DISPLAY_ICONS.Info;
  }
}

/** Semantic/categorical badge tone ink; matches mygoui toneColor. */
export function badgeToneColor(t: Tokens, tone: BadgeTone): string {
  switch (tone) {
    case "info":
      return t.info;
    case "success":
    case "green":
      return t.tones.green;
    case "warning":
    case "amber":
      return t.tones.amber;
    case "danger":
    case "rose":
      return t.tones.rose;
    case "teal":
      return t.tones.teal;
    case "sky":
      return t.tones.sky;
    case "orchid":
      return t.tones.orchid;
    case "violet":
      return t.tones.violet;
    default:
      return t.textSecondary;
  }
}

export interface BadgeToneColors {
  bg: string;
  fg: string;
  mark: string;
  border: string;
}

/** Soft Oklab badge/tag tone colors; matches mygoui badgeColors. */
export function badgeColors(t: Tokens, tone: BadgeTone, outline: boolean): BadgeToneColors {
  const base = badgeToneColor(t, tone);
  let tint = 0.1;
  let inkMix = 0.84;
  if (t.dark) {
    tint = 0.12;
    inkMix = 0.94;
  } else if (tone === "warning" || tone === "amber") {
    // Amber is bright in daylight, so deepen its ink further toward Foreground.
    inkMix = 0.72;
  }
  const bg = mixOklab(t.surface, base, tint);
  const fg = mixOklab(t.foreground, base, inkMix);
  const mark = mixOklab(t.foreground, base, 0.88);
  let border = "#00000000";
  if (outline) {
    border = mixOklab(t.border, base, t.dark ? 0.22 : 0.14);
  }
  return { bg, fg, mark, border };
}

/** Bright-ink contrast color for solid tone fills (BadgeAnchor count pill). */
export function toneInk(fill: string): string {
  return isBrightInk(fill) ? NeutralScale[11] : NeutralScale[0];
}

/** Oklab-mixed surface colors used by Callout/Result tone containers. */
export function toneSurface(t: Tokens, tone: FeedbackTone, amount: number): string {
  return mixOklab(t.surface, noticeToneColor(t, tone), amount);
}

/** Inverted banner ink alpha helper. */
export function invertedInk(t: Tokens, amount = 1): string {
  return amount === 1 ? t.background : alpha(t.background, amount);
}

export type UIArcAvatarSize = "sm" | "md" | "lg" | "xl" | "small" | "medium" | "large";

export interface AvatarMetrics {
  dim: number;
  fontSize: number;
  dotSize: number;
  dotInset: number;
  ringWidth: number;
}

/** Avatar presets: SM 28 / MD 36 / LG 48 / XL 88 (mygoui avatarMetrics). */
export function avatarMetrics(size?: UIArcAvatarSize): AvatarMetrics {
  switch (size) {
    case "sm":
    case "small":
      return { dim: 28, fontSize: 10, dotSize: 8, dotInset: 0, ringWidth: 1.5 };
    case "lg":
    case "large":
      return { dim: 48, fontSize: 14, dotSize: 12, dotInset: 0, ringWidth: 2 };
    case "xl":
      return { dim: 88, fontSize: 22, dotSize: 14, dotInset: 6, ringWidth: 2 };
    default:
      return { dim: 36, fontSize: 12, dotSize: 10, dotInset: 0, ringWidth: 2 };
  }
}

/** Shared notice row face (Alert/Callout): choiceRow gap12 p14/16 wrap radius18 border1. */
export function noticeBaseStyle(): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    gap: 12,
    px: 16,
    py: 14,
    wrap: true,
    radius: 18,
    borderWidth: 1,
    shrink: 0,
  };
}

/** Dismiss icon button face (28px pill, shellIconColors). */
export function noticeDismissStyle(t: Tokens, reduce: boolean, inverted = false): StyleSpec {
  const base: StyleSpec = {
    w: 28,
    h: 28,
    minW: 28,
    minH: 28,
    px: 0,
    py: 0,
    radius: 9999,
    borderWidth: 0,
    mt: -4,
    mr: -4,
    mb: -4,
    ml: 0,
    bg: "#00000000",
    fg: t.textMuted,
    cursor: "pointer",
    hover: { bg: t.surfaceMuted, fg: t.foreground },
    pressed: { bg: t.surfaceMuted, fg: t.foreground, scale: reduce ? 1 : 0.95 },
    animate: { spring: "snappy", colors: true, pose: true },
  };
  if (!inverted) return base;
  return {
    ...base,
    fg: alpha(t.background, 0.72),
    hover: { bg: alpha(t.background, 0.14), fg: t.background },
    pressed: { bg: alpha(t.background, 0.2), fg: t.background, scale: reduce ? 1 : 0.95 },
  };
}
