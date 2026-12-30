import { Box, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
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

/** Row with an 8px semantic dot and optional label (pulse/breathe static). */
export function UIArcStatusDot(props: UIArcStatusDotProps = {}): unknown {
  const { t } = uiarcTheme();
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
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      minW: 0,
      shrink: 0,
    }),
    props.style
  );
  const dotStyle = mergeStyle(
    (): StyleSpec => ({
      w: size,
      h: size,
      minW: size,
      minH: size,
      radius: 9999,
      bg: badgeToneColor(t(), tone),
      shrink: 0,
      animate: { colors: true },
    }),
    props.dotStyle
  );
  return (
    <Row style={style} hidden={props.hidden} key={props.key}>
      <Box
        role="status"
        label={label() === "" ? "Status" : undefined}
        accessHidden={label() !== "" ? true : undefined}
        style={dotStyle}
      />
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
