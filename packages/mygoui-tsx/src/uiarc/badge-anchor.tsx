import { Box, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { propText, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import type { BadgeTone } from "../theme";
import { badgeToneColor, toneInk } from "./feedback-display";
import { uiarcTheme } from "./styles";

export type UIArcBadgePlacement = "top-right" | "top-left" | "bottom-right" | "bottom-left";

export interface UIArcBadgeAnchorProps {
  /** Anchor content (icon, avatar, button, etc.). */
  children?: unknown;
  /** Numeric/text badge content; counts above max render as max+. */
  count?: Reactive<string | number>;
  /** Badge text override when count is absent or should be replaced. */
  label?: Reactive<string>;
  dot?: boolean;
  tone?: BadgeTone;
  placement?: UIArcBadgePlacement;
  max?: number;
  hideZero?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  badgeStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Overlay a 10px dot or 18px count pill at a corner (-4 inset, 2px Surface border). */
export function UIArcBadgeAnchor(props: UIArcBadgeAnchorProps = {}): unknown {
  const { t } = uiarcTheme();
  const count = propText({ text: props.count }, "");
  const max = props.max === undefined || props.max <= 0 ? 99 : Math.round(props.max);
  const rawCount = (): string | undefined => {
    if (props.count === undefined) return undefined;
    const raw = count().trim();
    return raw === "" ? undefined : raw;
  };
  const labelText = () => strOf(props.label);
  const countNum = (): number => {
    const raw = rawCount();
    if (raw === undefined) return NaN;
    const n = Number(raw);
    return Number.isFinite(n) ? n : NaN;
  };
  const isDot = () => Boolean(props.dot) || (rawCount() === undefined && labelText() === "");
  const visible = () => {
    if (props.hideZero && rawCount() !== undefined) {
      const n = countNum();
      if (Number.isFinite(n) && n <= 0) return false;
    }
    return true;
  };
  const effectiveTone = (): BadgeTone => {
    const tone = props.tone || "neutral";
    if (tone === "neutral" && (Boolean(props.dot) || props.count !== undefined)) {
      return "danger";
    }
    return tone;
  };
  const badgeText = (): string => {
    if (labelText() !== "") return labelText();
    const raw = rawCount();
    if (raw === undefined) return "";
    const n = countNum();
    if (Number.isFinite(n) && n > max) return max + "+";
    return raw;
  };
  const placement = props.placement || "top-right";
  const posStyle = (): StyleSpec => {
    switch (placement) {
      case "top-left":
        return { top: -4, left: -4 };
      case "bottom-right":
        return { bottom: -4, right: -4 };
      case "bottom-left":
        return { bottom: -4, left: -4 };
      default:
        return { top: -4, right: -4 };
    }
  };
  const style = mergeStyle(
    (): StyleSpec => ({
      position: "relative",
      w: "fit",
      h: "fit",
      shrink: 0,
      overflow: "visible",
    }),
    props.style
  );
  const dotStyle = mergeStyle(
    (): StyleSpec => ({
      position: "absolute",
      ...posStyle(),
      w: 10,
      h: 10,
      radius: 9999,
      borderWidth: 2,
      borderColor: t().surface,
      bg: badgeToneColor(t(), effectiveTone()),
      shrink: 0,
    }),
    props.badgeStyle
  );
  const countStyle = mergeStyle(
    (): StyleSpec => {
      const fill = badgeToneColor(t(), effectiveTone());
      return {
        position: "absolute",
        ...posStyle(),
        direction: "horizontal",
        align: "center",
        justify: "center",
        minW: 18,
        h: 18,
        minH: 18,
        px: 5,
        py: 0,
        radius: 9999,
        borderWidth: 2,
        borderColor: t().surface,
        bg: fill,
        fg: toneInk(fill),
        fontSize: 10,
        fontWeight: 500,
        fontFeatures: "tnum",
        shrink: 0,
      };
    },
    props.badgeStyle
  );
  return (
    <Box style={style} hidden={props.hidden} key={props.key}>
      {props.children}
      <Show when={visible}>
        {isDot() ? (
          <Box accessHidden style={dotStyle} />
        ) : (
          <Row style={countStyle}>
            <Text style={{ noWrap: true }}>{() => badgeText()}</Text>
          </Row>
        )}
      </Show>
    </Box>
  );
}
