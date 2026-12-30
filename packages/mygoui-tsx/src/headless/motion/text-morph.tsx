import { For, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";
import { resolveStyleSpec } from "../../shared/style";

export type TextMorphMode = "tokens" | "crossfade";

export interface HeadlessTextMorphProps {
  /** Text value to display and morph between values. */
  value?: Reactive<string>;
  /** Alias for `value`. */
  text?: Reactive<string>;
  mode?: TextMorphMode;
  size?: number;
  weight?: number;
  stagger?: number;
  duration?: number;
  reducedMotion?: Reactive<boolean>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  tokenStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface MorphToken {
  key: string;
  text: string;
  index: number;
}

function tokenize(text: string, mode: TextMorphMode): MorphToken[] {
  if (text === "") return [{ key: "empty", text: "", index: 0 }];
  if (mode === "crossfade") return [{ key: text, text, index: 0 }];
  const words = text.match(/\S+/g) || [];
  return words.map((word, index) => ({
    key: text + "#" + index + "#" + word,
    text: word,
    index,
  }));
}

/**
 * Declarative text morph between values. Changes remount keyed word tokens
 * whose enter/exit/animate styles crossfade, translate and scale with a
 * per-token stagger (native MyGo interpolation, no JS frame loop). Shared
 * glyph-level morphing needs a native content-transition primitive (G24), so
 * this implementation approximates it with token crossfade/progress timing.
 */
export function HeadlessTextMorph(props: HeadlessTextMorphProps = {}): unknown {
  const mode: TextMorphMode = props.mode === "crossfade" ? "crossfade" : "tokens";
  const value = () => {
    if (props.value !== undefined) return strOf(props.value);
    if (props.text !== undefined) return strOf(props.text);
    return "";
  };
  const reduce = () => Boolean(readReactive(props.reducedMotion, false));
  const stagger = () => {
    const n = Number(props.stagger ?? 40);
    return Number.isFinite(n) && n >= 0 ? n : 40;
  };
  const duration = () => {
    const n = Number(props.duration ?? 240);
    return Number.isFinite(n) && n >= 0 ? n : 240;
  };
  const tokens = () => tokenize(value(), mode);
  const label = () => strOf(props.label) || value();
  return (
    <Row
      role="group"
      label={label}
      style={(): StyleSpec => ({
        direction: "horizontal",
        wrap: true,
        align: "center",
        w: "fit",
        minW: 0,
        gap: 0,
        ...resolveStyleSpec(props.style),
      })}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={tokens} key={(token: MorphToken) => token.key}>
        {(token: MorphToken) => (
          <Text
            style={(): StyleSpec => {
              const off = reduce();
              const base = resolveStyleSpec(props.tokenStyle);
              return {
                fontSize: props.size === undefined ? 20 : props.size,
                fontWeight: props.weight === undefined ? 600 : props.weight,
                noWrap: true,
                ...base,
                ...(mode === "tokens" ? { pr: 5 } : {}),
                enter: mode === "crossfade" ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 },
                exit: mode === "crossfade" ? { opacity: 0 } : { opacity: 0, y: -6 },
                animate: {
                  duration: off ? 0 : duration(),
                  delay: off ? 0 : token.index * stagger(),
                  easing: "easeOut",
                  opacity: true,
                  pose: true,
                  exitDuration: off ? 0 : Math.min(duration(), 180),
                  exitDelay: off ? 0 : token.index * stagger() * 0.5,
                },
              };
            }}
          >
            {token.text}
          </Text>
        )}
      </For>
    </Row>
  );
}
