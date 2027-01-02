import { Box, Draw, Row, Show, Text } from "@mygo-tsx/core";
import type { DrawLayer, Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import type { BadgeTone } from "../theme";
import { badgeToneColor } from "./feedback-display";
import { uiarcTheme } from "./styles";

export interface UIArcStatusDotProps {
  tone?: BadgeTone;
  /** Dot diameter (default 8) or legacy small/medium/large preset. */
  size?: number | "small" | "medium" | "large";
  /** Live ripple ring; rests statically when ReduceMotion is enabled. */
  pulse?: boolean;
  /** Opacity breathing; rests statically when ReduceMotion is enabled. */
  breathe?: boolean;
  /** Legacy prop retained for compatibility; the halo wrapper was removed. */
  halo?: boolean;
  /** Visible row label; omitted means the dot exposes role=image "Status". */
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  dotStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const PULSE_MS = 2000;
const BREATHE_MS = 1600;
// Reference StatusDot breathes with alpha .79 + .21*cos(2*pi*phase) over a
// linear 1600ms loop; sampled stops keep the native keyframe track close.
const BREATHE_FRAMES = [
  { at: 0, value: 1 },
  { at: 0.125, value: 0.9384924 },
  { at: 0.25, value: 0.79 },
  { at: 0.375, value: 0.6415076 },
  { at: 0.5, value: 0.58 },
  { at: 0.625, value: 0.6415076 },
  { at: 0.75, value: 0.79 },
  { at: 0.875, value: 0.9384924 },
  { at: 1, value: 1 },
];

/** Row with semantic status dot drawn via Draw; pulse ring (2s easeOut) and breathe (.58..1, 1600ms) run as native keyframe loops and rest under ReduceMotion. */
export function UIArcStatusDot(props: UIArcStatusDotProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const tone: BadgeTone = props.tone || "neutral";
  const size =
    typeof props.size === "number"
      ? props.size
      : props.size === "small"
        ? 6
        : props.size === "large"
          ? 10
          : 8;
  const label = () => strOf(props.label);
  const pulseOn = () => props.pulse === true && !reduce();
  const breatheOn = () => props.breathe === true && !props.pulse && !reduce();

  const rowStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      minW: 0,
      shrink: 0,
    }),
    props.style
  );
  const wrapperStyle = (): StyleSpec => ({
    position: "relative",
    w: size,
    h: size,
    minW: size,
    minH: size,
    shrink: 0,
  });
  const ringStyle = (): StyleSpec => ({
    position: "absolute",
    left: 0,
    top: 0,
    w: size,
    h: size,
    radius: 9999,
    bg: badgeToneColor(t(), tone),
    shrink: 0,
    keyframes: {
      duration: PULSE_MS,
      repeat: "forever",
      easing: "easeOut",
      opacity: [0.38, 0],
      scale: [1, 2.35],
    },
  });
  const dotStyle = mergeStyle(
    (): StyleSpec => {
      const style: StyleSpec = {
        w: size,
        h: size,
        minW: size,
        minH: size,
        shrink: 0,
      };
      if (breatheOn()) {
        style.keyframes = {
          duration: BREATHE_MS,
          repeat: "forever",
          opacity: BREATHE_FRAMES,
        };
      }
      return style;
    },
    props.dotStyle
  );
  const layers = (): DrawLayer[] => {
    const ink = badgeToneColor(t(), tone);
    return [
      {
        shape: "circle",
        cx: 0.5,
        cy: 0.5,
        r: 0.5,
        fill: ink,
      },
    ];
  };

  return (
    <Row style={rowStyle} hidden={props.hidden} key={props.key}>
      <Box style={wrapperStyle}>
        <Show when={pulseOn}>
          <Box accessHidden style={ringStyle} />
        </Show>
        <Draw
          role="image"
          label={label() === "" ? "Status" : undefined}
          accessHidden={label() !== "" ? true : undefined}
          style={dotStyle}
          layers={layers}
        />
      </Box>
      <Show when={() => label() !== ""}>
        <Text
          style={(): StyleSpec => ({
            fg: t().foreground,
            fontSize: 14,
            minW: 0,
            noWrap: false,
          })}
        >
          {() => label()}
        </Text>
      </Show>
    </Row>
  );
}
