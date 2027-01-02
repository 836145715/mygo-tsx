import { Box, Column, For, Row, Text, effect, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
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
 * Staggered word/line reveal matching mygoui uiarc.TextReveal: a labelled
 * group whose chunks rise on Spring.Smooth while fading in on the standard
 * enter curve with a per-chunk delay. Replay restarts the native tracks in
 * place without recreating nodes (no JS frame loop; reduced motion snaps).
 */
export function UIArcTextReveal(props: UIArcTextRevealProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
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

  // Replay restarts the reveal on the existing nodes: a style reset moves the
  // chunks to the enter pose with animation disabled (instant native jump);
  // a microtask releases the reset in the same event turn so the rest style
  // starts the native tracks from that pose without recreating nodes.
  const resetPhase = signal(false);
  let replaySeen: number | null = null;
  let pendingReset: (() => void) | null = null;
  const cancelReset = () => {
    if (pendingReset) {
      pendingReset();
      pendingReset = null;
    }
  };
  if (props.replay !== undefined) {
    effect(() => {
      const tick = Number(readReactive(props.replay, 1) ?? 0);
      if (replaySeen === null) {
        replaySeen = tick;
        return;
      }
      if (tick === replaySeen) return;
      replaySeen = tick;
      cancelReset();
      if (reduce()) {
        resetPhase.set(false);
        return;
      }
      resetPhase.set(true);
      // Release the jump in the same event turn (microtask, not a frame
      // timer) so both style updates commit in order before the next frame:
      // MyGo stops the old tracks at the enter pose, then starts the native
      // transitions from it.
      let cancelled = false;
      const release = () => {
        if (cancelled) return;
        pendingReset = null;
        resetPhase.set(false);
      };
      pendingReset = () => {
        cancelled = true;
      };
      queueMicrotask(release);
    });
  }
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
        <Box
          style={(): StyleSpec => {
            const red = reduce();
            const jump = red || resetPhase.get();
            return {
              w: lineMode ? "fill" : "fit",
              h: "fit",
              shrink: 0,
              opacity: jump ? 0 : 1,
              enter: red ? { opacity: 1 } : { opacity: 0 },
              animate: red
                ? { duration: -1, opacity: true }
                : jump
                  ? { duration: -1, opacity: true }
                  : {
                      duration: MotionTokens.duration.standard,
                      delay: item.idx * stagger,
                      easing: MotionTokens.ease.enter,
                      opacity: true,
                      nonMotion: true,
                    },
            };
          }}
        >
          <Box
            style={(): StyleSpec => {
              const red = reduce();
              const jump = red || resetPhase.get();
              return {
                w: lineMode ? "fill" : "fit",
                h: "fit",
                shrink: 0,
                y: jump ? offsetY : 0,
                enter: red ? { y: 0 } : { y: offsetY },
                animate: red
                  ? { duration: -1, pose: true }
                  : jump
                    ? { duration: -1, pose: true }
                    : {
                        spring: uiarcSpring("smooth"),
                        delay: item.idx * stagger,
                        pose: true,
                      },
              };
            }}
          >
            <Text style={(): StyleSpec => chunkStyle()}>{item.word}</Text>
          </Box>
        </Box>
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
