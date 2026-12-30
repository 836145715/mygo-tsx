import { Box, Row, Show, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { labelProp, propText } from "../shared/reactive";
import { mergeStyle, normalizeSize } from "../shared/style";
import { MotionTokens, Radii, TypeScale, type BadgeTone } from "../theme";
import type { ComponentBaseProps, LooseSize, Size } from "../types";
import { badgeColors } from "./feedback-display";
import { uiarcTheme } from "./styles";

export interface UIArcBadgeProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  tone?: BadgeTone;
  size?: LooseSize;
  outline?: boolean;
  pill?: boolean;
  dot?: boolean;
  leading?: unknown;
  trailing?: unknown;
  content?: unknown;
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

/** Soft Oklab-tinted badge with tone, outline, pill, dot and leading/trailing slots. */
export function UIArcBadge(props: UIArcBadgeProps = {}): unknown {
  const { t } = uiarcTheme();
  const text = propText(props, "");
  const tone: BadgeTone = props.tone || "neutral";
  const size = normalizeSize(props.size);
  const outline = Boolean(props.outline);
  const pill = Boolean(props.pill);
  const dot = Boolean(props.dot);
  const m = badgeMetrics(size, pill);
  const hasLeading = props.leading !== undefined;
  const padStart =
    dot && !hasLeading ? Math.max(m.padX - 1, 4) : hasLeading ? Math.max(m.padX - 2, 4) : m.padX;
  const style = mergeStyle(
    (): StyleSpec => {
      const c = badgeColors(t(), tone, outline);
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
        fontWeight: TypeScale.labelWeight,
        fontFeatures: "tnum",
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
    },
    props.style
  );
  const dotStyle = (): StyleSpec => {
    const c = badgeColors(t(), tone, outline);
    return {
      w: m.dotSize,
      h: m.dotSize,
      radius: Radii.pill,
      bg: c.mark,
      shrink: 0,
    };
  };
  const showDot = dot && !hasLeading;
  const rawContent = props.content !== undefined ? props.content : props.children;
  const textLikeContent =
    rawContent === undefined ||
    rawContent === null ||
    typeof rawContent === "boolean" ||
    typeof rawContent === "string" ||
    typeof rawContent === "number" ||
    typeof rawContent === "function" ||
    (typeof rawContent === "object" && typeof (rawContent as any).get === "function");
  const content = textLikeContent ? (
    <Text style={{ shrink: 0, noWrap: true }}>{() => text()}</Text>
  ) : (
    rawContent
  );
  return (
    <Row
      style={style}
      label={labelProp(props, text)}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={showDot}>
        <Box accessHidden style={dotStyle} />
      </Show>
      {props.leading}
      {content}
      {props.trailing}
    </Row>
  );
}
