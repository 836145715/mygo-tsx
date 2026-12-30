import { Box, Row, Text } from "@mygo-tsx/core";
import { currentAppearance, tokenStyle, themedTokens } from "../appearance";
import { MotionTokens, Radii, TypeScale, mixOklab, type BadgeTone, type Tokens } from "../theme";
import type { ComponentBaseProps, LooseSize, Size } from "../types";
import { labelProp, propText, type TextSource } from "../shared/reactive";
import { mergeStyle, normalizeSize } from "../shared/style";
import type { StyleSpec } from "@mygo-tsx/core";

export interface BadgeProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: TextSource;
  tone?: BadgeTone;
  size?: LooseSize;
  outline?: boolean;
  pill?: boolean;
  dot?: boolean;
}

function toneColor(t: Tokens, tone: BadgeTone): string {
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

function badgeColors(
  t: Tokens,
  tone: BadgeTone,
  outline: boolean
): { bg: string; fg: string; mark: string; border: string } {
  const base = toneColor(t, tone);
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
    const borderMix = t.dark ? 0.22 : 0.14;
    border = mixOklab(t.border, base, borderMix);
  }
  return { bg, fg, mark, border };
}

interface BadgeMetrics {
  height: number;
  radius: number;
  padX: number;
  gap: number;
  fontSize: number;
  dotSize: number;
}

function badgeMetrics(size: Size, pill: boolean): BadgeMetrics {
  let m: BadgeMetrics = {
    height: 24,
    radius: Radii.badge,
    padX: 10,
    gap: 5,
    fontSize: TypeScale.xs,
    dotSize: 6,
  };
  if (size === "small") {
    m = { height: 20, radius: 5, padX: 8, gap: 4, fontSize: 11, dotSize: 5 };
  } else if (size === "large") {
    m = {
      height: 28,
      radius: 7,
      padX: 12,
      gap: 6,
      fontSize: TypeScale.sm,
      dotSize: 7,
    };
  }
  if (pill) m.radius = Radii.pill;
  return m;
}

/** Soft Oklab-tinted badge, matching mygoui BadgeWith. */
export function Badge(props: BadgeProps = {}): unknown {
  const app = currentAppearance();
  const text = propText(props, "");
  const tone = props.tone || "neutral";
  const size = normalizeSize(props.size);
  const outline = Boolean(props.outline);
  const pill = Boolean(props.pill);
  const dot = Boolean(props.dot);
  const m = badgeMetrics(size, pill);
  const padStart = dot ? Math.max(m.padX - 1, 4) : m.padX;
  const baseStyle = (): StyleSpec => {
    const t = themedTokens(app);
    const c = badgeColors(t, tone, outline);
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: "fit",
      shrink: 0,
      minH: m.height,
      pl: padStart,
      pr: m.padX,
      gap: m.gap,
      radius: m.radius,
      borderWidth: 1,
      fontSize: m.fontSize,
      fontWeight: 500,
      overflow: "clip",
      bg: c.bg,
      fg: c.fg,
      borderColor: c.border,
      animate: {
        duration: MotionTokens.duration.standard,
        easing: MotionTokens.ease.standard,
        colors: true,
      },
    };
  };
  const style = mergeStyle(baseStyle, props.style);
  const dotStyle = tokenStyle((t) => {
    const c = badgeColors(t, tone, outline);
    return { w: m.dotSize, h: m.dotSize, radius: Radii.pill, bg: c.mark, shrink: 0 };
  });
  return (
    <Row
      style={style}
      label={labelProp(props, text)}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      {dot ? <Box style={dotStyle} /> : null}
      <Text style={{ shrink: 0, noWrap: true }}>{() => text()}</Text>
    </Row>
  );
}
