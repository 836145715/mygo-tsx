import { Column, For, Row, Text } from "@mygo-tsx/core";
import type { LiveOpacitySpec, LivePoseSpec, Reactive, StyleSpec } from "@mygo-tsx/core";
import { propText, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcTextRevealProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  mode?: "word" | "line";
  replay?: Reactive<number>;
  size?: number;
  weight?: number;
  stagger?: number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * Staggered word/line reveal matching mygoui uiarc.TextReveal: chunks rise on
 * Spring.Smooth via paint-time livePose while fading on the standard enter
 * curve via liveOpacity, each with a per-chunk delay. Replay restarts the
 * native Animated values in place through `restart`; reduced motion settles
 * to the target without frames.
 */
export function UIArcTextReveal(props: UIArcTextRevealProps = {}): unknown {
  const { t } = uiarcTheme();
  const text = propText(props, "Reveal your content");
  const lineMode = props.mode === "line";
  const offsetY = 8;
  const parts = () => {
    const value = text();
    if (lineMode) return value === "" ? [] : value.split("\n");
    return value.split(/\s+/).filter((w) => w.length > 0);
  };
  const size = props.size === undefined ? TypeScale.lg : props.size;
  const weight = props.weight === undefined ? TypeScale.headingWeight : props.weight;
  const stagger =
    props.stagger === undefined ? (lineMode ? MotionTokens.stagger.line : MotionTokens.stagger.word) : props.stagger;
  const groupLabel = () => (props.label !== undefined ? strOf(props.label) : text());
  const replayTick = () => (props.replay === undefined ? 0 : Number(readReactive(props.replay, 1) ?? 0));
  const labels = () => parts().map((word, idx) => ({ key: idx + ":" + word, word, idx }));

  const rootStyle = mergeStyle(
    (): StyleSpec =>
      lineMode
        ? { direction: "vertical", gap: 4, minW: 0 }
        : { direction: "horizontal", wrap: true, gapX: 5, gapY: 2, minW: 0 },
    props.style
  );
  const chunkStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: size,
      fontWeight: weight,
      noWrap: !lineMode ? true : undefined,
    }),
    props.textStyle
  );

  if (parts().length === 0) {
    return (
      <Text style={(): StyleSpec => ({ fontSize: TypeScale.lg, ...resolveTextStyle(props.style) })} hidden={props.hidden} key={props.key}>
        {""}
      </Text>
    );
  }

  const items = (
    <For each={labels} key={(item: { key: string; word: string; idx: number }) => item.key}>
      {(item: { key: string; word: string; idx: number }) => (
        <Text
          style={(): StyleSpec => chunkStyle()}
          liveOpacity={(): LiveOpacitySpec => ({
            from: 0,
            to: 1,
            duration: MotionTokens.duration.standard,
            easing: MotionTokens.ease.enter,
            delay: item.idx * stagger,
            restart: replayTick(),
          })}
          livePose={(): LivePoseSpec => ({
            from: { y: offsetY },
            to: { y: 0 },
            spring: uiarcSpring("smooth"),
            delay: item.idx * stagger,
            restart: replayTick(),
          })}
        >
          {item.word}
        </Text>
      )}
    </For>
  );
  if (lineMode) {
    // Reference TextReveal builds its word Row before reassigning to the line
    // Column, leaving an empty labelled group at the leading edge; keep the
    // same structure so ARIA/bounds match the reference page.
    return (
      <>
        <Row
          role="group"
          label={groupLabel}
          style={{ direction: "horizontal", wrap: true, gapX: 5, gapY: 2, minW: 0 }}
        />
        <Column role="group" label={groupLabel} style={rootStyle} hidden={props.hidden} key={props.key}>
          {items}
        </Column>
      </>
    );
  }
  return (
    <Row role="group" label={groupLabel} style={rootStyle} hidden={props.hidden} key={props.key}>
      {items}
    </Row>
  );
}

function resolveTextStyle(style?: StyleSpec | (() => StyleSpec)): StyleSpec {
  return typeof style === "function" ? (style as () => StyleSpec)() : style || {};
}
