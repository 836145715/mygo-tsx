import { Column, Draw, Row, Text, createRef, onCleanup, signal } from "@mygo-tsx/core";
import type { DrawLayer, DrawShadow, EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import type { HeadlessSliderProps } from "../headless/index";
import { useValueControl } from "../headless/hooks";
import { boolOf, isSignalLike, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { TypeScale } from "../theme";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcSliderProps extends HeadlessSliderProps {}

const THUMB = 22;
const THUMB_HALF = THUMB / 2;
const TRACK_H = 6;
const TOUCH_H = 28;

function clampNumber(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return n < min ? min : n > max ? max : n;
}

function decimalsOf(step: number): number {
  if (!(step > 0)) return 0;
  const m = String(step).match(/\.(\d+)/);
  return m ? Math.min(8, m[1].length) : 0;
}

function snapTo(n: number, min: number, max: number, step: number): number {
  const clamped = clampNumber(n, min, max);
  if (!(step > 0)) return clamped;
  const decimals = decimalsOf(step);
  const steps = Math.round((clamped - min) / step);
  const snapped = min + steps * step;
  const p = Math.pow(10, decimals);
  return clampNumber(Math.round(snapped * p) / p, min, max);
}

/**
 * UIArc Slider: 28px control with 6px Control.Track/Fill track, 22px thumb
 * with 3-layer token shadow, hover/press lift, ticks for 2..21 steps and no
 * visible label/value rows unless explicitly requested.
 */
export function UIArcSlider(props: UIArcSliderProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const min = props.min === undefined ? 0 : Number(props.min);
  const max = props.max === undefined ? 100 : Number(props.max);
  const step = props.step === undefined ? 0 : Math.max(0, Number(props.step));
  const keyStep = step > 0 ? step : max > min ? (max - min) / 100 : 1;
  const orientation = props.orientation || "horizontal";
  const ctrl = useValueControl<number>({
    value: props.value,
    defaultValue: props.defaultValue !== undefined ? props.defaultValue : min,
    onChange: props.onChange,
    normalize: (raw) => {
      const n = Number(raw);
      return Number.isFinite(n) ? snapTo(n, min, max, step) : min;
    },
  });
  const read = () => snapTo(ctrl.read(), min, max, step);
  const fraction = (v: number): number => {
    if (!(max > min)) return 0;
    return clampNumber((v - min) / (max - min), 0, 1);
  };
  const hovered = signal(false);
  const pressed = signal(false);
  const width = signal(360);
  const handleRef = createRef();
  let timer: TimerHandle = null;
  const prime = () => {
    try {
      const b = handleRef.current?.bounds();
      if (b && b.width > 0) width.set(b.width);
    } catch (_) {
      // bounds unavailable before first layout
    }
  };
  const ref = (node: any) => {
    handleRef.current = node;
    if (!node) return;
    prime();
    if (timer === null) {
      timer = scheduleTimer(() => {
        timer = null;
        prime();
      }, 32);
    }
  };
  onCleanup(() => {
    cancelTimer(timer);
    timer = null;
  });

  const commit = (next: number): void => {
    if (boolOf(props.disabled)) return;
    ctrl.sync(snapTo(next, min, max, step));
  };
  const pointerValue = (event: EventPayload): number => {
    const b = handleRef.current?.bounds?.();
    const w = b && b.width > 22 ? b.width : width.get();
    if (b && b.width > 0) width.set(b.width);
    const x = Number((event as any).x);
    if (!Number.isFinite(x) || !(w > THUMB)) return read();
    const usable = Math.max(w - THUMB, 1);
    const f = clampNumber((x - THUMB_HALF) / usable, 0, 1);
    return min + f * (max - min);
  };
  const onPointer = (event: EventPayload): void => {
    if (boolOf(props.disabled)) return;
    const kind = String((event as any).kind || "");
    const button = (event as any).button;
    if (kind === "press") {
      if (button !== undefined && button !== 0) return;
      pressed.set(true);
      try {
        handleRef.current?.focus?.({ preventScroll: true });
      } catch (_) {
        // focus optional
      }
      commit(pointerValue(event));
      return;
    }
    if (kind === "move") {
      if (!pressed.get()) return;
      commit(pointerValue(event));
      return;
    }
    if (kind === "release" || kind === "cancel") {
      pressed.set(false);
    }
  };
  const onKeyDown = (event: EventPayload): boolean => {
    if (boolOf(props.disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    const current = read();
    if (key === "right" || key === "arrowright" || key === "up" || key === "arrowup") {
      commit(current + keyStep);
      return true;
    }
    if (key === "left" || key === "arrowleft" || key === "down" || key === "arrowdown") {
      commit(current - keyStep);
      return true;
    }
    if (key === "home") {
      commit(min);
      return true;
    }
    if (key === "end") {
      commit(max);
      return true;
    }
    if (key === "pageup") {
      commit(current + keyStep * 10);
      return true;
    }
    if (key === "pagedown") {
      commit(current - keyStep * 10);
      return true;
    }
    return false;
  };

  const lift = (): number => {
    if (reduce()) return 0;
    if (pressed.get()) return 1.35;
    if (hovered.get()) return 1;
    return 0;
  };

  const layers = (): DrawLayer[] => {
    const tk = t();
    const f = fraction(read());
    const lf = lift();
    const thumbRadius = THUMB_HALF + lf;
    const thumbCy = 0.5 - (0.5 * Math.min(lf, 1)) / TOUCH_H;
    const trackY = (TOUCH_H - TRACK_H) / 2 / TOUCH_H;
    const trackH = TRACK_H / TOUCH_H;
    const trackRadius = TRACK_H / 2;
    const out: DrawLayer[] = [
      {
        shape: "rect",
        x: 0,
        y: trackY,
        w: 1,
        h: trackH,
        radius: trackRadius,
        fill: tk.control.track,
      },
      {
        shape: "rect",
        x: 0,
        y: trackY,
        w: f,
        h: trackH,
        radius: trackRadius,
        fill: tk.control.fill,
      },
    ];
    if (step > 0 && max > min) {
      const count = Math.floor((max - min) / step + 1e-9) + 1;
      const w = width.get();
      if (count >= 2 && count <= 21 && w >= count * 10) {
        for (let i = 1; i < count - 1; i++) {
          const frac = i / (count - 1);
          const active = frac >= 0 && frac <= f;
          out.push({
            shape: "circle",
            cx: frac,
            cy: 0.5,
            r: 1.5 / TOUCH_H,
            fill: active ? tk.control.glyph : tk.foreground,
            opacity: active ? 0.6 : 0.28,
          });
        }
      }
    }
    const shadows: DrawShadow[] = tk.control.thumbShadow.map((sh: any) => ({
      x: Number(sh.x) || 0,
      y: (Number(sh.y) || 0) + 0.6 * lf,
      blur: (Number(sh.blur) || 0) + 1.5 * lf,
      spread: Number(sh.spread) || 0,
      color: sh.color,
    }));
    out.push({
      shape: "circle",
      cx: f,
      cy: thumbCy,
      r: thumbRadius / TOUCH_H,
      fill: tk.control.thumb,
      shadow: shadows,
    });
    return out;
  };

  const controlStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      h: TOUCH_H,
      minH: TOUCH_H,
      minW: 80,
      shrink: 0,
      cursor: "pointer",
      disabled: { opacity: 0.5, cursor: "default" },
    }),
    props.controlStyle
  );
  const control = (
    <Draw
      ref={ref}
      role="slider"
      label={props.label}
      focusable
      disabled={props.disabled}
      hidden={props.hidden && props.showLabel !== true && props.showValue !== true ? props.hidden : undefined}
      key={props.showLabel === true || props.showValue === true ? undefined : props.key}
      orientation="horizontal"
      range={() => ({ min, max, now: read() })}
      step={keyStep}
      valueText={() => {
        const v = read();
        try {
          return props.format ? props.format(v) : String(Math.round(v * 100) / 100);
        } catch (_) {
          return String(v);
        }
      }}
      style={controlStyle}
      inset={{ left: THUMB_HALF, right: THUMB_HALF }}
      layers={layers}
      motion={reduce() ? undefined : { spring: uiarcSpring("snappy") }}
      onPointer={onPointer}
      onPointerEnter={() => {
        hovered.set(true);
        prime();
      }}
      onPointerLeave={() => {
        hovered.set(false);
        pressed.set(false);
      }}
      onKeyDown={onKeyDown}
    />
  );

  const showRows = props.showLabel === true || props.showValue === true;
  if (!showRows) return control;

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      gap: 8,
      direction: orientation === "vertical" ? "horizontal" : "vertical",
    }),
    props.style
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.base,
      fontWeight: 500,
      noWrap: true,
      grow: 1,
    }),
    props.labelStyle
  );
  const valueStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.sm,
      noWrap: true,
    }),
    props.valueStyle
  );
  return (
    <Column style={rootStyle} hidden={props.hidden} key={props.key}>
      {control}
      <Row
        style={{
          direction: "horizontal",
          justify: "spaceBetween",
          align: "center",
          gap: 8,
          w: "fill",
        }}
      >
        <Text style={labelStyle}>{() => strOf(props.label)}</Text>
        <Text style={valueStyle}>
          {() => {
            const v = read();
            try {
              return props.format ? props.format(v) : String(Math.round(v * 100) / 100);
            } catch (_) {
              return String(v);
            }
          }}
        </Text>
      </Row>
    </Column>
  );
}

export interface UIArcRangeSliderProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  low?: Reactive<number>;
  high?: Reactive<number>;
  defaultLow?: number;
  defaultHigh?: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  format?: (value: number) => string;
  onLowChange?: (value: number) => void;
  onHighChange?: (value: number) => void;
  onChange?: (low: number, high: number) => void;
}

/** UIArc RangeSlider: dual-thumb 28px track with 6px fill and 22px shadow thumbs. */
export function UIArcRangeSlider(props: UIArcRangeSliderProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const min = props.min === undefined ? 0 : Number(props.min);
  const max = props.max === undefined ? 100 : Number(props.max);
  const step = props.step === undefined ? 0 : Math.max(0, Number(props.step));
  const keyStep = step > 0 ? step : max > min ? (max - min) / 100 : 1;
  const localLow = signal(snapTo(Number(props.defaultLow ?? min), min, max, step));
  const localHigh = signal(
    snapTo(Number(props.defaultHigh === undefined ? max : props.defaultHigh), min, max, step)
  );
  const low = (): number =>
    props.low !== undefined
      ? snapTo(Number(readReactive(props.low, min)), min, max, step)
      : localLow.get();
  const high = (): number =>
    props.high !== undefined
      ? snapTo(Number(readReactive(props.high, max)), min, max, step)
      : localHigh.get();
  const commit = (nextLow: number, nextHigh: number): void => {
    if (boolOf(props.disabled)) return;
    const lo = snapTo(Math.min(nextLow, max), min, max, step);
    const hi = snapTo(Math.max(nextHigh, min), min, max, step);
    const normLo = Math.min(lo, hi);
    const normHi = Math.max(lo, hi);
    localLow.set(normLo);
    localHigh.set(normHi);
    if (isSignalLike<number>(props.low)) (props.low as any).set(normLo);
    if (isSignalLike<number>(props.high)) (props.high as any).set(normHi);
    if (props.onLowChange) props.onLowChange(normLo);
    if (props.onHighChange) props.onHighChange(normHi);
    if (props.onChange) props.onChange(normLo, normHi);
  };
  const activeThumb = signal(-1);
  const hoverThumb = signal(-1);
  const width = signal(360);
  const handleRef = createRef();
  let timer: TimerHandle = null;
  const prime = () => {
    try {
      const b = handleRef.current?.bounds();
      if (b && b.width > 0) width.set(b.width);
    } catch (_) {
      // bounds unavailable before first layout
    }
  };
  const ref = (node: any) => {
    handleRef.current = node;
    if (!node) return;
    prime();
    if (timer === null) {
      timer = scheduleTimer(() => {
        timer = null;
        prime();
      }, 32);
    }
  };
  onCleanup(() => {
    cancelTimer(timer);
    timer = null;
  });
  const fractionOf = (v: number): number => {
    if (!(max > min)) return 0;
    return clampNumber((v - min) / (max - min), 0, 1);
  };
  const pointerFraction = (event: EventPayload): number | null => {
    const b = handleRef.current?.bounds?.();
    const w = b && b.width > 22 ? b.width : width.get();
    if (b && b.width > 0) width.set(b.width);
    const x = Number((event as any).x);
    if (!Number.isFinite(x) || !(w > THUMB)) return null;
    const usable = Math.max(w - THUMB, 1);
    return clampNumber((x - THUMB_HALF) / usable, 0, 1);
  };
  const nearestThumb = (f: number): number =>
    Math.abs(f - fractionOf(low())) <= Math.abs(f - fractionOf(high())) ? 0 : 1;
  const applyThumb = (idx: number, f: number): void => {
    const value = min + f * (max - min);
    if (idx === 0) commit(Math.min(value, high()), high());
    else commit(low(), Math.max(value, low()));
  };
  const onPointer = (event: EventPayload): void => {
    if (boolOf(props.disabled)) return;
    const kind = String((event as any).kind || "");
    const button = (event as any).button;
    if (kind === "press") {
      if (button !== undefined && button !== 0) return;
      const f = pointerFraction(event);
      if (f === null) return;
      const idx = nearestThumb(f);
      activeThumb.set(idx);
      hoverThumb.set(idx);
      try {
        handleRef.current?.focus?.({ preventScroll: true });
      } catch (_) {
        // focus optional
      }
      applyThumb(idx, f);
      return;
    }
    if (kind === "move") {
      const f = pointerFraction(event);
      if (f !== null && activeThumb.get() < 0) hoverThumb.set(nearestThumb(f));
      if (activeThumb.get() >= 0 && f !== null) applyThumb(activeThumb.get(), f);
      return;
    }
    if (kind === "release" || kind === "cancel") {
      activeThumb.set(-1);
    }
  };
  const onKeyDown = (event: EventPayload): boolean => {
    if (boolOf(props.disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    let idx = activeThumb.get();
    if (idx < 0) idx = 0;
    const cur = idx === 0 ? low() : high();
    let next = cur;
    if (key === "right" || key === "arrowright" || key === "up" || key === "arrowup") {
      next = cur + keyStep;
    } else if (key === "left" || key === "arrowleft" || key === "down" || key === "arrowdown") {
      next = cur - keyStep;
    } else if (key === "home") next = min;
    else if (key === "end") next = max;
    else if (key === "pageup") next = cur + keyStep * 10;
    else if (key === "pagedown") next = cur - keyStep * 10;
    else return false;
    if (idx === 0) commit(Math.min(next, high()), high());
    else commit(low(), Math.max(next, low()));
    return true;
  };
  const liftFor = (idx: number): number => {
    if (reduce()) return 0;
    if (activeThumb.get() === idx) return 1.35;
    if (hoverThumb.get() === idx) return 1;
    return 0;
  };
  const layers = (): DrawLayer[] => {
    const tk = t();
    const f0 = fractionOf(low());
    const f1 = fractionOf(high());
    const trackY = (TOUCH_H - TRACK_H) / 2 / TOUCH_H;
    const trackH = TRACK_H / TOUCH_H;
    const trackRadius = TRACK_H / 2;
    const out: DrawLayer[] = [
      {
        shape: "rect",
        x: 0,
        y: trackY,
        w: 1,
        h: trackH,
        radius: trackRadius,
        fill: tk.control.track,
      },
      {
        shape: "rect",
        x: Math.min(f0, f1),
        y: trackY,
        w: Math.max(f1, f0) - Math.min(f0, f1),
        h: trackH,
        radius: trackRadius,
        fill: tk.control.fill,
      },
    ];
    if (step > 0 && max > min) {
      const count = Math.floor((max - min) / step + 1e-9) + 1;
      const w = width.get();
      if (count >= 2 && count <= 21 && w >= count * 10) {
        for (let i = 1; i < count - 1; i++) {
          const frac = i / (count - 1);
          const active = frac >= f0 && frac <= f1;
          out.push({
            shape: "circle",
            cx: frac,
            cy: 0.5,
            r: 1.5 / TOUCH_H,
            fill: active ? tk.control.glyph : tk.foreground,
            opacity: active ? 0.6 : 0.28,
          });
        }
      }
    }
    const thumb = (frac: number, idx: number): void => {
      const lf = liftFor(idx);
      const thumbRadius = THUMB_HALF + lf;
      const thumbCy = 0.5 - (0.5 * Math.min(lf, 1)) / TOUCH_H;
      const shadows: DrawShadow[] = tk.control.thumbShadow.map((sh: any) => ({
        x: Number(sh.x) || 0,
        y: (Number(sh.y) || 0) + 0.6 * lf,
        blur: (Number(sh.blur) || 0) + 1.5 * lf,
        spread: Number(sh.spread) || 0,
        color: sh.color,
      }));
      out.push({
        shape: "circle",
        cx: frac,
        cy: thumbCy,
        r: thumbRadius / TOUCH_H,
        fill: tk.control.thumb,
        shadow: shadows,
      });
    };
    thumb(f0, 0);
    thumb(f1, 1);
    return out;
  };
  const fmt = (v: number): string => {
    try {
      return props.format ? props.format(v) : String(Math.round(v * 100) / 100);
    } catch (_) {
      return String(v);
    }
  };
  const controlStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      h: TOUCH_H,
      minH: TOUCH_H,
      minW: 100,
      shrink: 0,
      cursor: "pointer",
      disabled: { opacity: 0.5, cursor: "default" },
    }),
    props.style
  );
  return (
    <Draw
      ref={ref}
      role="slider"
      label={props.label}
      focusable
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      orientation="horizontal"
      range={() => ({ min, max, now: high() })}
      step={keyStep}
      valueText={() => fmt(low()) + " – " + fmt(high())}
      style={controlStyle}
      inset={{ left: THUMB_HALF, right: THUMB_HALF }}
      layers={layers}
      motion={reduce() ? undefined : { spring: uiarcSpring("snappy") }}
      onPointer={onPointer}
      onPointerMove={onPointer}
      onPointerLeave={() => {
        hoverThumb.set(-1);
        activeThumb.set(-1);
      }}
      onKeyDown={onKeyDown}
    />
  );
}
