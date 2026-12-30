import { Draw, For, Row, Show, Text, effect, onCleanup, signal } from "@mygo-tsx/core";
import type { DrawLayer, Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { alpha, type BadgeTone } from "../theme";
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
const BREATHE_MS = 800;

/** Row with semantic status dot drawn via Draw; pulse ring (2s easeOut) and breathe (.58..1, 1600ms) respect ReduceMotion. */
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
  const cycle = signal(0);
  let cycleId = 0;
  const phase = signal(0);
  const low = signal(false);
  let loopTimer: TimerHandle = null;
  let stepTimer: TimerHandle = null;
  let breatheTimer: TimerHandle = null;
  const stopPulse = () => {
    if (loopTimer !== null) {
      cancelTimer(loopTimer);
      loopTimer = null;
    }
    if (stepTimer !== null) {
      cancelTimer(stepTimer);
      stepTimer = null;
    }
  };
  const stopBreathe = () => {
    if (breatheTimer !== null) {
      cancelTimer(breatheTimer);
      breatheTimer = null;
    }
    low.set(false);
  };
  const runPulse = () => {
    if (!pulseOn()) {
      stopPulse();
      return;
    }
    cycleId += 1;
    cycle.set(cycleId);
    phase.set(0);
    stepTimer = scheduleTimer(() => {
      stepTimer = null;
      phase.set(1);
    }, 16);
    loopTimer = scheduleTimer(() => {
      loopTimer = null;
      runPulse();
    }, PULSE_MS);
  };
  const tickBreathe = () => {
    if (!breatheOn()) {
      breatheTimer = null;
      low.set(false);
      return;
    }
    low.set(!low.get());
    breatheTimer = scheduleTimer(tickBreathe, BREATHE_MS);
  };
  effect(() => {
    if (pulseOn()) {
      if (loopTimer === null) runPulse();
    } else {
      stopPulse();
    }
    if (breatheOn()) {
      if (breatheTimer === null) breatheTimer = scheduleTimer(tickBreathe, BREATHE_MS);
    } else {
      stopBreathe();
    }
  });
  onCleanup(() => {
    stopPulse();
    stopBreathe();
  });

  const dotStyle = mergeStyle(
    (): StyleSpec => ({
      w: size,
      h: size,
      minW: size,
      minH: size,
      shrink: 0,
    }),
    props.dotStyle
  );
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

  const layersFor = (withPulse: boolean): DrawLayer[] => {
    const tk = t();
    const baseInk = badgeToneColor(tk, tone);
    const out: DrawLayer[] = [];
    if (withPulse) {
      const grow = phase.get();
      const ringSide = 1 + grow * 1.35;
      out.push({
        shape: "circle",
        cx: 0.5,
        cy: 0.5,
        r: ringSide / 2,
        fill: alpha(baseInk, 0.38 * (1 - grow)),
      });
    }
    const breathe = breatheOn() ? (low.get() ? 0.58 : 1) : 1;
    out.push({
      shape: "circle",
      cx: 0.5,
      cy: 0.5,
      r: 0.5,
      fill: alpha(baseInk, breathe),
    });
    return out;
  };

  const dotNode = (keyId: number) => (
    <Draw
      key={keyId}
      role="image"
      label={label() === "" ? "Status" : undefined}
      accessHidden={label() !== "" ? true : undefined}
      style={dotStyle}
      layers={() => layersFor(pulseOn())}
      motion={(() => {
        if (pulseOn()) return { duration: PULSE_MS, easing: "easeOut", colors: true };
        if (breatheOn()) return { duration: BREATHE_MS, easing: "easeInOut", colors: true };
        return reduce() ? undefined : { duration: 160, easing: [0.22, 1, 0.36, 1], colors: true };
      }) as any}
    />
  );

  return (
    <Row style={rowStyle} hidden={props.hidden} key={props.key}>
      <Show when={pulseOn} fallback={dotNode(0)}>
        <For each={() => [{ id: cycle.get() }]} key={(item: { id: number }) => item.id}>
          {(item: { id: number }) => dotNode(item.id)}
        </For>
      </Show>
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
