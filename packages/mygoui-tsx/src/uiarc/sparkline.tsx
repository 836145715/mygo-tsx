// UIArc sparkline: compact monotone trend curve with optional gradient area
// fill, semantic tones, end ring dot and interactive pointer/keyboard scrub.
// Mirrors uiarc.Sparkline (chart.Line/Area + chart.Select + TooltipWith) using
// native Draw paint and a window-level tooltip layer.

import { Draw, Show, afterNextFrame, createRef, onCleanup, signal } from "@mygo-tsx/core";
import type { DrawLayer, EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { alpha } from "../theme";
import { ChartSimpleTooltip, type ChartPointer, type ChartRect } from "./chart-tooltip";
import { createChartHoverTipState } from "./chart-interaction";
import {
  chartAreaCommands,
  chartLineCommands,
  chartNumber,
  chartToneColor,
  formatChartNumber,
  nearestIndex,
  resolveChartColor,
  samplePositions,
  type ChartPoint,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcSparklineProps {
  values?: Reactive<number[]>;
  width?: Reactive<number>;
  height?: Reactive<number>;
  tone?: import("./chart-utils").ChartTone;
  color?: Reactive<string>;
  area?: Reactive<boolean>;
  interactive?: boolean;
  labels?: string[];
  formatValue?: (value: number) => string;
  showDot?: Reactive<boolean>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function readSparkValues(props: UIArcSparklineProps): number[] {
  const raw = readReactive(props.values, [] as number[]);
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    const n = raw[i] === undefined || raw[i] === null ? NaN : Number(raw[i]);
    out.push(Number.isFinite(n) ? n : NaN);
  }
  return out;
}

/** Mini trend sparkline with monotone curve, gradient area and optional scrub. */
export function UIArcSparkline(props: UIArcSparklineProps = {}): unknown {
  const { t } = uiarcTheme();
  const width = () => Math.max(16, Math.round(chartNumber(props.width, 150)));
  const height = () => Math.max(12, Math.round(chartNumber(props.height, 44)));
  const values = () => readSparkValues(props);
  const hoverIdx = signal(-1);
  const keysMoved = signal(false);
  const tipState = createChartHoverTipState();
  const areaRef = createRef<NodeHandle>();
  const tipAnchor = signal<ChartRect | null>(null);
  const tipPointer = signal<ChartPointer | null>(null);
  let cancelAnchor: (() => void) | null = null;

  const interactive = () => props.interactive === true;
  const selectActive = () => interactive() && values().length > 0;

  const captureAnchor = () => {
    try {
      const b = areaRef.current?.bounds();
      if (b && b.width > 0 && b.height > 0) {
        tipAnchor.set({ x: b.x, y: b.y, width: b.width, height: b.height });
        return true;
      }
    } catch (_) {
      // bounds are unavailable in headless unit tests
    }
    if (!cancelAnchor) {
      cancelAnchor = afterNextFrame(() => {
        cancelAnchor = null;
        captureAnchor();
      });
    }
    return false;
  };
  onCleanup(() => {
    if (cancelAnchor) {
      cancelAnchor();
      cancelAnchor = null;
    }
  });

  const strokeColor = () => {
    const tk = t();
    const custom = strOf(props.color);
    if (custom !== "") return resolveChartColor(tk, custom);
    const tone = props.tone;
    if (tone === undefined || tone === "neutral") return resolveChartColor(tk, tk.tones.sky);
    return resolveChartColor(tk, chartToneColor(tk, tone), tk.tones.sky);
  };
  const formatValue = (v: number) =>
    props.formatValue ? props.formatValue(v) : formatChartNumber(v, "");

  const scale = () => {
    const list = values();
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (const v of list) {
      if (Number.isFinite(v)) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    const explicitMin = props.min === undefined ? undefined : chartNumber(props.min, NaN);
    const explicitMax = props.max === undefined ? undefined : chartNumber(props.max, NaN);
    if (explicitMin !== undefined && Number.isFinite(explicitMin)) lo = explicitMin;
    if (explicitMax !== undefined && Number.isFinite(explicitMax)) hi = explicitMax;
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo > hi) return { lo: 0, hi: 1 };
    if (lo === hi) return { lo, hi };
    if (!Number.isFinite(hi - lo)) return { lo: 0, hi: 1 };
    return { lo, hi };
  };
  const scaleAt = (v: number): number => {
    const { lo, hi } = scale();
    if (hi === lo) return 0.5;
    return (v - lo) / (hi - lo);
  };
  const inset = 0.12;
  const yScreen = (v: number): number => 1 - (inset + scaleAt(v) * (1 - 2 * inset));

  const layers = (): DrawLayer[] => {
    const tk = t();
    const w = width();
    const h = height();
    const list = values();
    const n = list.length;
    if (n === 0) return [];
    const color = strokeColor();
    const xs = samplePositions(n);
    const points: ChartPoint[] = [];
    for (let i = 0; i < n; i++) {
      const v = list[i];
      if (!Number.isFinite(v)) continue;
      const y = yScreen(v);
      if (!Number.isFinite(y)) continue;
      points.push([xs[i], y]);
    }
    if (points.length === 0) return [];
    const out: DrawLayer[] = [];
    const areaOn = props.area === undefined ? false : Boolean(readReactive(props.area, false));
    const showDot = props.showDot === undefined ? true : Boolean(readReactive(props.showDot, true));
    if (points.length > 1) {
      if (areaOn) {
        out.push({
          shape: "path",
          commands: chartAreaCommands(points, "monotone"),
          fill: {
            type: "linear",
            from: alpha(color, 0.2),
            to: alpha(color, 0),
            angle: 180,
          },
        });
      }
      out.push({
        shape: "path",
        commands: chartLineCommands(points, "monotone"),
        stroke: color,
        strokeWidth: 2,
        lineCap: "round",
        lineJoin: "round",
      });
    }
    const hi = hoverIdx.get();
    let endX = points[points.length - 1][0];
    let endY = points[points.length - 1][1];
    if (hi >= 0 && hi < n && Number.isFinite(list[hi])) {
      endX = xs[hi];
      endY = yScreen(list[hi]);
      if (Number.isFinite(endX) && Number.isFinite(endY)) {
        const wDip = w;
        out.push({
          shape: "rect",
          x: endX - 0.5 / wDip,
          y: 0,
          w: 1 / wDip,
          h: 1,
          fill: tk.borderStrong,
        });
      }
    }
    if (showDot && Number.isFinite(endY)) {
      const minDim = Math.min(w, h);
      out.push({
        shape: "circle",
        cx: endX,
        cy: endY,
        r: 4.5 / minDim,
        fill: tk.surface,
      });
      out.push({
        shape: "circle",
        cx: endX,
        cy: endY,
        r: 2.8 / minDim,
        fill: color,
      });
    }
    return out;
  };

  const labelText = () => strOf(props.label) || "Trend";
  const describe = (i: number): string => {
    const list = values();
    if (i < 0 || i >= list.length) return "";
    const v = list[i];
    return Number.isFinite(v) ? formatValue(v) : "—";
  };
  const hoverText = () => {
    const i = hoverIdx.get();
    const list = values();
    if (i < 0 || i >= list.length) return "";
    const v = list[i];
    const val = Number.isFinite(v) ? formatValue(v) : "—";
    const labels = Array.isArray(props.labels) ? props.labels : [];
    if (i < labels.length && labels[i] !== "") return labels[i] + ": " + val;
    return val;
  };
  const setHover = (next: number) => {
    if (next !== hoverIdx.get()) hoverIdx.set(next);
  };
  const handlePointerMove = (event: EventPayload) => {
    if (!selectActive()) return;
    const x = Number(event.x);
    const wx = Number(event.windowX);
    const wy = Number(event.windowY);
    tipState.onMove();
    if (Number.isFinite(wx) && Number.isFinite(wy)) {
      tipPointer.set({ x: wx, y: wy });
    } else {
      tipPointer.set(null);
    }
    captureAnchor();
    if (!Number.isFinite(x)) return;
    const n = values().length;
    if (n <= 0) return;
    keysMoved.set(false);
    setHover(nearestIndex(samplePositions(n), x / Math.max(1, width())));
  };
  const handlePointerEnter = () => {
    if (!selectActive()) return;
    tipState.onEnter();
    captureAnchor();
  };
  const handlePointerLeave = () => {
    if (!selectActive()) return;
    tipState.onLeave();
    tipPointer.set(null);
    if (!keysMoved.get()) setHover(-1);
  };
  const handlePointer = (event: EventPayload) => {
    if (!selectActive()) return;
    tipState.onPointer(event);
    captureAnchor();
  };
  const handleFocusChange = (event: EventPayload) => {
    if (!selectActive()) return;
    tipState.onFocusChange(event);
    if (Boolean(event.value)) captureAnchor();
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    if (!selectActive()) return false;
    const mods = Array.isArray(event.mods) ? (event.mods as unknown[]) : [];
    if (mods.length > 0) return false;
    const key = String(event.key || "");
    const n = values().length;
    if (n <= 0) return false;
    const cur = hoverIdx.get();
    const move = (idx: number) => {
      setHover(idx);
    };
    switch (key) {
      case "right":
        move(cur < 0 ? 0 : Math.min(n - 1, cur + 1));
        break;
      case "left":
        move(cur < 0 ? n - 1 : Math.max(0, cur - 1));
        break;
      case "home":
        move(0);
        break;
      case "end":
        move(n - 1);
        break;
      case "escape":
        if (cur < 0) return false;
        keysMoved.set(true);
        captureAnchor();
        setHover(-1);
        return true;
      default:
        return false;
    }
    keysMoved.set(true);
    captureAnchor();
    return true;
  };

  const tooltipVisible = () => {
    if (!selectActive()) return false;
    if (tipState.tipDismissed.get()) return false;
    // Native TooltipBase reads the anchor description (hoverText) when pointer
    // hover begins; the sparkline starts with an empty description, so plain
    // pointer hover does not open the tip. Clicking focuses the plot and the
    // following tips update opens it; keyboard focus-visible opens it directly.
    return tipState.focusVisible.get() || (tipState.focused.get() && tipState.hovering.get());
  };

  const style = mergeStyle(
    (): StyleSpec => ({
      w: width(),
      h: height(),
      minW: width(),
      minH: height(),
      noShrink: true,
      animate: { colors: true },
    }),
    props.style
  );

  const label = () => {
    const i = hoverIdx.get();
    if (i >= 0 && selectActive()) {
      const d = describe(i);
      if (d !== "") return d;
    }
    return labelText();
  };
  const description = () => {
    if (!selectActive()) return "";
    return hoverText();
  };

  return (
    <>
      <Draw
        ref={(node: NodeHandle | null) => {
          areaRef.current = node;
          if (node) {
            try {
              node.bounds();
            } catch (_) {
              // headless tests have no native bounds
            }
          }
        }}
        role={selectActive() ? undefined : "image"}
        label={label}
        description={description}
        focusable={selectActive()}
        onPointerMove={selectActive() ? handlePointerMove : undefined}
        onPointerEnter={selectActive() ? handlePointerEnter : undefined}
        onPointerLeave={selectActive() ? handlePointerLeave : undefined}
        onPointer={selectActive() ? handlePointer : undefined}
        onFocusChange={selectActive() ? handleFocusChange : undefined}
        onKeyDown={selectActive() ? onKeyDown : undefined}
        style={style}
        layers={layers}
        hidden={props.hidden}
        key={props.key}
      />
      <Show when={selectActive}>
        <ChartSimpleTooltip
          visible={tooltipVisible}
          anchor={() => tipAnchor.get()}
          pointer={() => (tipState.hovering.get() ? tipPointer.get() : null)}
          followX
          followY={false}
          text={hoverText}
        />
      </Show>
    </>
  );
}
