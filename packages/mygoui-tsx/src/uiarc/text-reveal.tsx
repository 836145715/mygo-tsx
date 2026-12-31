import { Column, For, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { propText, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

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
 * Staggered word reveal using native enter/animate transitions driven by a
 * declarative per-word delay (no JS frame loop; reduced motion collapses delays).
 */
export function UIArcTextReveal(props: UIArcTextRevealProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const text = propText(props, "Reveal your content");
  const lineMode = props.mode === "line";
  const words = () =>
    lineMode
      ? text().split("\n").filter((line) => line.length > 0)
      : text().split(/\s+/).filter((w) => w.length > 0);
  const replayTick = () => (props.replay === undefined ? 0 : Number(readReactive(props.replay, 1) ?? 0));
  const labels = () =>
    words().map((word, idx) => ({ key: replayTick() + ":" + idx + ":" + word, word, idx }));
  const size = props.size === undefined ? TypeScale.xl : props.size;
  const stagger = props.stagger === undefined ? (lineMode ? MotionTokens.stagger.line : MotionTokens.stagger.word) : props.stagger;
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      direction: lineMode ? "vertical" : "horizontal",
      wrap: !lineMode,
      align: lineMode ? "start" : "center",
      gap: 0,
    }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: size,
      fontWeight: props.weight || 600,
      letterSpacing: lineMode ? 0 : -0.4,
      lineHeight: 1.3,
      noWrap: !lineMode,
      pr: lineMode ? 0 : 6,
      enter: { opacity: 0, y: 8 },
      animate: {
        duration: reduce() ? -1 : MotionTokens.duration.standard,
        delay: reduce() ? -1 : 0,
        easing: MotionTokens.ease.enter,
        opacity: true,
        pose: true,
      },
    }),
    props.textStyle
  );
  return (
    <Column label={props.label} style={style} hidden={props.hidden} key={props.key}>
      <For each={labels} key={(item: { key: string; word: string; idx: number }) => item.key}>
        {(item: { key: string; word: string; idx: number }) => (
          <Text
            style={(): StyleSpec => ({
              ...itemStyle(),
              animate: {
                duration: reduce() ? -1 : MotionTokens.duration.standard,
                delay: reduce() ? -1 : item.idx * stagger,
                easing: MotionTokens.ease.enter,
                opacity: true,
                pose: true,
              },
            })}
          >
            {item.word}
          </Text>
        )}
      </For>
    </Column>
  );
}
