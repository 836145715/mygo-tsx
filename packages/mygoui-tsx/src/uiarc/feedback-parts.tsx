// Internal shared tone/surface helpers for UIArc feedback, display and content
// components. Not re-exported from the public barrel.

import type { StyleSpec } from "@mygo-tsx/core";
import { mixOklab, type Tokens } from "../theme";
import type { UIArcIconName } from "./icons";

export type FeedbackTone = "neutral" | "info" | "success" | "warning" | "danger" | "accent";

export interface ToneColors {
  bg: string;
  fg: string;
  border: string;
  mark: string;
}

function toneBase(t: Tokens, tone: FeedbackTone): string {
  switch (tone) {
    case "info":
      return t.info;
    case "success":
      return t.success;
    case "warning":
      return t.warning;
    case "danger":
      return t.danger;
    case "accent":
      return t.accent;
    default:
      return t.textMuted;
  }
}

/** Oklab-tinted background/ink/border/mark colors for a semantic tone. */
export function toneColors(t: Tokens, tone: FeedbackTone = "neutral"): ToneColors {
  if (tone === "neutral") {
    return {
      bg: t.surfaceMuted,
      fg: t.foreground,
      border: t.border,
      mark: t.textSecondary,
    };
  }
  if (tone === "accent") {
    return {
      bg: t.accentSubtle,
      fg: mixOklab(t.foreground, t.accent, t.dark ? 0.22 : 0.16),
      border: t.accentBorder,
      mark: t.accent,
    };
  }
  const base = toneBase(t, tone);
  const tint = t.dark ? 0.2 : 0.12;
  return {
    bg: mixOklab(t.surface, base, tint),
    fg: mixOklab(t.foreground, base, 0.78),
    border: mixOklab(t.border, base, 0.4),
    mark: t.dark ? base : mixOklab(t.foreground, base, 0.68),
  };
}

export function toneIconName(tone: FeedbackTone = "neutral"): UIArcIconName {
  switch (tone) {
    case "success":
      return "CircleCheck";
    case "warning":
      return "TriangleAlert";
    case "danger":
      return "CircleAlert";
    default:
      return "Info";
  }
}

/** Shared elevated card surface geometry. */
export function cardSurfaceStyle(t: Tokens, variant: "surface" | "raised" | "outline" | "muted" = "surface"): StyleSpec {
  const base: StyleSpec = {
    w: "fill",
    minW: 0,
    radius: 16,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    overflow: "clip",
  };
  if (variant === "raised") {
    return { ...base, bg: t.surfaceRaised, shadow: t.shadows.raised };
  }
  if (variant === "outline") {
    return { ...base, bg: "#00000000", borderColor: t.borderStrong };
  }
  if (variant === "muted") {
    return { ...base, bg: t.surfaceMuted, borderColor: t.borderSubtle };
  }
  return base;
}

export function monoLineStyle(t: Tokens, overrides?: StyleSpec): StyleSpec {
  return {
    fg: t.textSecondary,
    fontSize: 12.5,
    fontFamily: "monospace",
    lineHeight: 1.55,
    noWrap: false,
    ...(overrides || {}),
  };
}
