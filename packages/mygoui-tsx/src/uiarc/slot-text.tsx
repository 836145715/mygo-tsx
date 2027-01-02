import { Box, For, Presence, Row, Text, effect, signal } from "@mygo-tsx/core";
import type { AnimationSpec, Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import { propText, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcSlotTextProps {
  /** Leading slot (icon, avatar, badge…). */
  before?: unknown;
  /** Trailing slot (hint, action, kbd…). */
  after?: unknown;
  text?: string | number | (() => string | number);
  children?: unknown;
  hint?: Reactive<string>;
  direction?: "up" | "down";
  offsetY?: number;
  size?: "small" | "medium" | "large";
  tone?: "primary" | "secondary" | "muted";
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface SlotItem {
  id: number;
  value: string;
  open: Signal<boolean>;
  /** The initial value is shown at rest without an entrance animation. */
  entering: boolean;
}

const PRESENCE_MOTION: AnimationSpec = {
  duration: MotionTokens.duration.fast,
  easing: MotionTokens.ease.exit,
  nonMotion: true,
};

/**
 * Clipped vertical slot roller matching mygoui uiarc.SlotText: the current
 * label enters on Spring.Snappy while fading on the fast enter curve; the
 * outgoing label rolls out on the same spring while fading on the fast exit
 * curve, capped by the stacked "fit" width spring. The Presence host keeps
 * the outgoing text mounted and readable to text collection until its native
 * opacity settles; reduced motion replaces labels immediately.
 */
export function UIArcSlotText(props: UIArcSlotTextProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const text = propText(props, "");
  const hint = () => strOf(props.hint);
  const dir = props.direction === "down" ? -1 : 1;
  const offsetY = props.offsetY !== undefined && props.offsetY > 0 ? props.offsetY : 18;
  const size = props.size === "small" ? 13 : props.size === "large" ? TypeScale.base : TypeScale.sm;
  const fg = () =>
    props.tone === "muted" ? t().textMuted : props.tone === "secondary" ? t().textSecondary : t().foreground;

  const items = signal<SlotItem[]>([]);
  let nextId = 1;
  let initialized = false;
  let last = "";
  effect(() => {
    const next = text();
    if (!initialized) {
      initialized = true;
      last = next;
      items.set([{ id: nextId++, value: next, open: signal(true), entering: false }]);
      return;
    }
    if (next === last) return;
    last = next;
    const prev = items.peek();
    for (const item of prev) item.open.set(false);
    const fresh: SlotItem = { id: nextId++, value: next, open: signal(true), entering: true };
    if (reduce()) {
      items.set([fresh]);
      return;
    }
    // Reference keeps the current and the previous value alive (a new change
    // replaces the older outgoing snapshot); older settled rows are dropped.
    const keep = prev.length > 0 ? prev.slice(-1) : [];
    items.set(keep.concat([fresh]));
  });

  const textBaseStyle = (): StyleSpec => ({
    fg: fg(),
    fontSize: size,
    fontWeight: TypeScale.labelWeight,
    fontFeatures: "tnum",
    noWrap: true,
  });
  const resolvedTextStyle = (): StyleSpec => mergeStyle(textBaseStyle, props.textStyle)();
  const stackStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "stacked",
      align: "start",
      justify: "start",
      w: "fit",
      overflow: "clip",
      shrink: 0,
      animate: { spring: uiarcSpring("snappy"), width: true },
    }),
    props.style
  );

  const roller = (
    <Box
      role={props.label !== undefined ? "group" : undefined}
      label={props.label}
      style={stackStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={() => items.get()} key={(item: SlotItem) => item.id}>
        {(item: SlotItem) => (
          <Box
            style={(): StyleSpec => {
              const red = reduce();
              return {
                w: "fit",
                h: "fit",
                shrink: 0,
                y: item.open.get() ? 0 : -dir * offsetY,
                enter: item.entering && !red ? { y: dir * offsetY } : undefined,
                animate: red
                  ? { duration: -1, pose: true }
                  : { spring: uiarcSpring("snappy"), pose: true },
              };
            }}
          >
            <Presence
              open={() => item.open.get()}
              motion={PRESENCE_MOTION}
              accessHidden={() => !item.open.get()}
              style={{ w: "fit", h: "fit", gap: 0 }}
            >
              <Text
                style={(): StyleSpec => {
                  const red = reduce();
                  if (item.entering && !red) {
                    return {
                      ...resolvedTextStyle(),
                      // Native keyframe fade avoids Enter suppression under
                      // the freshly mounted Presence wrapper.
                      keyframes: {
                        duration: MotionTokens.duration.fast,
                        easing: MotionTokens.ease.enter,
                        nonMotion: true,
                        opacity: [0, 1],
                      },
                    };
                  }
                  return resolvedTextStyle();
                }}
              >
                {item.value}
              </Text>
            </Presence>
          </Box>
        )}
      </For>
    </Box>
  );

  const hasExtras = props.before !== undefined || props.after !== undefined || hint() !== "";
  if (!hasExtras) {
    return roller;
  }
  return (
    <Row
      label={props.label || (() => text())}
      style={mergeStyle(
        (): StyleSpec => ({
          w: "fill",
          minW: 0,
          direction: "horizontal",
          align: "center",
          gap: 8,
        }),
        props.style
      )}
      hidden={props.hidden}
      key={props.key}
    >
      {props.before !== undefined ? props.before : null}
      {roller}
      {hint() !== "" ? (
        <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.xs, noWrap: true, shrink: 0 })}>
          {() => hint()}
        </Text>
      ) : null}
      {props.after !== undefined ? props.after : null}
    </Row>
  );
}
