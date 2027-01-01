// Internal UIArc color picker panel (reference calendar.go): SV gradient area,
// circular-thumb Hue/Opacity sliders, neutral HEX shell and 2x6 circular
// swatches. Shared by UIArcColorPicker and UIArcColorWell; not re-exported.

import {
  Column,
  Draw,
  For,
  Input,
  Row,
  Text,
  createRef,
  effect,
  onCleanup,
  signal,
} from "@mygo-tsx/core";
import type { DrawLayer, EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../headless/hooks";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import {
  hsvToHex,
  normalizeColor,
  normalizeHex,
  parseHex,
  withAlpha,
} from "../shared/color-utils";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { alpha, oklch, TypeScale, type Tokens } from "../theme";
import { UIArcColorSwatchButton } from "./color-picker-swatch";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcColorSwatch {
  name: string;
  color: string;
}

/** Reference 12-color swatch grid (2 rows of 6). */
export const UIARC_COLOR_SWATCHES: readonly UIArcColorSwatch[] = [
  { name: "Red", color: "#ef4444" },
  { name: "Orange", color: "#f97316" },
  { name: "Amber", color: "#eab308" },
  { name: "Green", color: "#22c55e" },
  { name: "Teal", color: "#14b8a6" },
  { name: "Blue", color: "#3b82f6" },
  { name: "Indigo", color: "#6366f1" },
  { name: "Violet", color: "#7747ff" },
  { name: "Rose", color: "#ec4899" },
  { name: "Brown", color: "#92400e" },
  { name: "Slate", color: "#71717a" },
  { name: "Black", color: "#18181b" },
];

export interface UIArcColorPickerPanelProps {
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  showAlpha?: Reactive<boolean>;
  swatches?: Reactive<string[]>;
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  /** Framed standalone panel (284/p14/r26) vs unframed popup content (264). */
  framed?: boolean;
  /** Fade out immediately as a popup child so only the layer surface exits. */
  exitFade?: boolean;
}

function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

function rimColor(t: Tokens): string {
  return alpha(t.foreground, 0.15);
}

function checkerColors(t: Tokens): { a: string; b: string } {
  return t.dark
    ? { a: oklch(0.3, 0, 0), b: oklch(0.42, 0, 0) }
    : { a: "#ffffff", b: "#d8d8dc" };
}

function opaqueColor(hex: string): string {
  return hex.slice(0, 7);
}

function useNodeWidth(fallback: number): {
  ref: (node: any) => void;
  width: () => number;
  prime: () => void;
} {
  let handle: any = null;
  const width = signal(fallback);
  const prime = () => {
    if (!handle) return;
    try {
      const b = handle.bounds();
      if (b && b.width > 0) width.set(b.width);
    } catch (_) {
      // bounds are optional in headless tests
    }
  };
  let timer: TimerHandle = null;
  const ref = (node: any) => {
    handle = node;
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
  return { ref, width: () => width.get(), prime };
}

/** Checkerboard + live color chip with a Foreground alpha rim. */
export function UIArcColorChip(props: { color: () => string; size: number }): unknown {
  const { t } = uiarcTheme();
  const size = props.size;
  return (
    <Draw
      style={() => ({ w: size, h: size, minW: size, minH: size, radius: 9999, shrink: 0 })}
      layers={(): DrawLayer[] => {
        const tk = t();
        const c = checkerColors(tk);
        const color = props.color();
        const r = size / 2;
        return [
          {
            shape: "rect",
            x: 0,
            y: 0,
            w: 1,
            h: 1,
            radius: r,
            fill: { type: "checker", cell: 5, colorA: c.a, colorB: c.b },
          },
          {
            shape: "rect",
            x: 0,
            y: 0,
            w: 1,
            h: 1,
            radius: r,
            fill: color,
          },
          {
            shape: "rect",
            x: 0,
            y: 0,
            w: 1,
            h: 1,
            radius: r,
            fill: null,
            stroke: rimColor(tk),
            strokeWidth: 1,
          },
        ];
      }}
    />
  );
}

function CircularThumbLayers(
  cx: number,
  cy: number,
  radiusPx: number,
  minDim: number,
  fill: string
): DrawLayer[] {
  const px = Math.max(minDim, 1);
  const r = radiusPx / px;
  // Reference paintCircularThumb: shadow + fill disc, white border inside the
  // disc edge (width 2.5), then the 1px rim on the 0.5px-expanded circle.
  return [
    {
      shape: "circle",
      cx,
      cy,
      r,
      fill,
      shadow: { x: 0, y: 2, blur: 6, spread: 0, color: "#00000047" },
    },
    {
      shape: "circle",
      cx,
      cy,
      r: r - 1.25 / px,
      fill: null,
      stroke: "#ffffff",
      strokeWidth: 2.5,
    },
    {
      shape: "circle",
      cx,
      cy,
      r,
      fill: null,
      stroke: "#00000024",
      strokeWidth: 1,
    },
  ];
}

export function UIArcColorPickerPanel(props: UIArcColorPickerPanelProps): unknown {
  const { t, reduce } = uiarcTheme();
  const framed = props.framed !== false;
  const showAlpha = (): boolean => (props.showAlpha === undefined ? true : boolOf(props.showAlpha));
  const valueCtrl = useValueControl<string>({
    value: props.value,
    defaultValue: props.defaultValue !== undefined ? props.defaultValue : "#7747ff",
    onChange: props.onChange,
    normalize: (raw) => {
      const hex = normalizeColor(raw, "#7747ff");
      return showAlpha() ? hex : withAlpha(hex, 1);
    },
  });
  const color = () => parseHex(valueCtrl.read()) || parseHex("#7747ff")!;
  const hue = signal(color().h);
  let lastChosenHex: string | null = null;
  effect(() => {
    const raw = valueCtrl.read();
    const chosen = lastChosenHex;
    lastChosenHex = null;
    if (chosen !== null && raw.toLowerCase() === chosen.toLowerCase()) return;
    const c = parseHex(raw) || parseHex("#7747ff")!;
    hue.set(c.h);
  });
  const hsv = (): { h: number; s: number; v: number; a: number } => {
    const c = color();
    return { h: hue.get(), s: c.s, v: c.v, a: c.a };
  };
  const displayHex = (): string => {
    const c = color();
    const hex = c.hex;
    return showAlpha() ? hex : withAlpha(hex, 1);
  };
  const hexDraft = signal<string | null>(null);
  const choose = (next: { h: number; s: number; v: number; a: number }): void => {
    if (boolOf(props.disabled)) return;
    const s = clamp01(next.s);
    const v = clamp01(next.v);
    const a = clamp01(next.a);
    const h = ((next.h % 360) + 360) % 360;
    hue.set(h);
    const hex = hsvToHex(h, s, v, showAlpha() ? a : 1);
    const nextValue = showAlpha() ? hex : withAlpha(hex, 1);
    lastChosenHex = nextValue;
    valueCtrl.sync(nextValue);
    hexDraft.set(null);
  };
  const setHex = (raw: string): void => {
    if (boolOf(props.disabled)) return;
    const normalized = normalizeHex(raw);
    if (!normalized) {
      hexDraft.set(raw);
      return;
    }
    hexDraft.set(raw);
    valueCtrl.sync(showAlpha() ? normalized : withAlpha(normalized, 1));
  };

  const fallbackWidth = framed ? 256 : 264;
  const sv = useNodeWidth(fallbackWidth);
  const hueW = useNodeWidth(fallbackWidth);
  const opW = useNodeWidth(fallbackWidth);
  const hexInputRef = createRef<NodeHandle>();

  const svWidth = () => sv.width() || fallbackWidth;
  const svHeight = 156;

  const areaLayers = (): DrawLayer[] => {
    const tk = t();
    const x = hsv();
    const pureHue = hsvToHex(x.h, 1, 1, 1);
    const thumb = x.s;
    const thumbY = 1 - x.v;
    const thumbColor = hsvToHex(x.h, x.s, x.v, 1);
    const minDim = Math.min(svWidth(), svHeight);
    const layers: DrawLayer[] = [
      {
        shape: "rect",
        x: 0,
        y: 0,
        w: 1,
        h: 1,
        radius: 16,
        fill: { type: "linear", from: "#ffffff", to: pureHue, angle: 90 },
      },
      {
        shape: "rect",
        x: 0,
        y: 0,
        w: 1,
        h: 1,
        radius: 16,
        fill: { type: "linear", from: "#00000000", to: "#000000", angle: 180 },
      },
      {
        shape: "rect",
        x: 0,
        y: 0,
        w: 1,
        h: 1,
        radius: 16,
        fill: null,
        stroke: rimColor(tk),
        strokeWidth: 1,
      },
    ];
    const r = 9 / Math.max(minDim, 1);
    layers.push({
      shape: "circle",
      cx: thumb,
      cy: thumbY,
      r: r + 0.5 / Math.max(minDim, 1),
      fill: null,
      stroke: "#00000024",
      strokeWidth: 1,
    });
    layers.push({
      shape: "circle",
      cx: thumb,
      cy: thumbY,
      r,
      fill: thumbColor,
      stroke: "#ffffff",
      strokeWidth: 2.5,
      shadow: { x: 0, y: 2, blur: 6, spread: 0, color: "#00000047" },
    });
    return layers;
  };

  const pointerFraction = (event: EventPayload, width: number, thumbDiam: number): number => {
    const x = Number((event as any).x);
    if (!Number.isFinite(x)) return 0;
    const usable = Math.max(width - thumbDiam, 1);
    return clamp01((x - thumbDiam / 2) / usable);
  };

  const areaPointer = (event: EventPayload): void => {
    const kind = String((event as any).kind || "");
    if (kind === "release" || kind === "cancel") return;
    if ((event as any).button !== undefined && (event as any).button !== 0) return;
    sv.prime();
    const w = svWidth();
    const px = Number((event as any).x);
    const py = Number((event as any).y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;
    const x = hsv();
    choose({ h: x.h, s: clamp01(px / Math.max(w, 1)), v: clamp01(1 - py / svHeight), a: x.a });
  };
  const areaKey = (event: EventPayload): boolean => {
    if (boolOf(props.disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    const x = hsv();
    if (key === "right") choose({ ...x, s: x.s + 0.01 });
    else if (key === "left") choose({ ...x, s: x.s - 0.01 });
    else if (key === "up") choose({ ...x, v: x.v + 0.01 });
    else if (key === "down") choose({ ...x, v: x.v - 0.01 });
    else if (key === "home") choose({ ...x, s: 0 });
    else if (key === "end") choose({ ...x, s: 1 });
    else return false;
    return true;
  };

  const hueLayers = (): DrawLayer[] => {
    const tk = t();
    const w = hueW.width() || fallbackWidth;
    const minDim = Math.min(w, 20);
    const x = hsv();
    const frac = clamp01(x.h / 360);
    const cx = (10 + (w - 20) * frac) / Math.max(w, 1);
    const stops = [
      { at: 0, color: "#ff0000" },
      { at: 1 / 6, color: "#ffff00" },
      { at: 2 / 6, color: "#00ff00" },
      { at: 3 / 6, color: "#00ffff" },
      { at: 4 / 6, color: "#0000ff" },
      { at: 5 / 6, color: "#ff00ff" },
      { at: 1, color: "#ff0000" },
    ];
    return [
      {
        shape: "rect",
        x: 0,
        y: 3 / 20,
        w: 1,
        h: 14 / 20,
        radius: 7,
        fill: { type: "linear", angle: 90, stops },
      },
      {
        shape: "rect",
        x: 0,
        y: 3 / 20,
        w: 1,
        h: 14 / 20,
        radius: 7,
        fill: null,
        stroke: rimColor(tk),
        strokeWidth: 1,
      },
      ...CircularThumbLayers(cx, 0.5, 10, minDim, "#ffffff"),
    ];
  };
  const huePointer = (event: EventPayload): void => {
    const kind = String((event as any).kind || "");
    if (kind === "release" || kind === "cancel") return;
    if ((event as any).button !== undefined && (event as any).button !== 0) return;
    hueW.prime();
    const frac = pointerFraction(event, hueW.width() || fallbackWidth, 20);
    const x = hsv();
    choose({ ...x, h: frac * 360 });
  };
  const hueKey = (event: EventPayload): boolean => {
    if (boolOf(props.disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    const x = hsv();
    const step = 360 / 100;
    if (key === "right" || key === "up") choose({ ...x, h: x.h + step });
    else if (key === "left" || key === "down") choose({ ...x, h: x.h - step });
    else if (key === "home") choose({ ...x, h: 0 });
    else if (key === "end") choose({ ...x, h: 360 });
    else if (key === "pageup") choose({ ...x, h: x.h + step * 10 });
    else if (key === "pagedown") choose({ ...x, h: x.h - step * 10 });
    else return false;
    return true;
  };

  const opacityLayers = (): DrawLayer[] => {
    const tk = t();
    const w = opW.width() || fallbackWidth;
    const minDim = Math.min(w, 20);
    const x = hsv();
    const frac = clamp01(x.a);
    const cx = (10 + (w - 20) * frac) / Math.max(w, 1);
    const c = checkerColors(tk);
    const opaque = hsvToHex(x.h, x.s, x.v, 1);
    return [
      {
        shape: "rect",
        x: 0,
        y: 3 / 20,
        w: 1,
        h: 14 / 20,
        radius: 7,
        fill: { type: "checker", cell: 5, colorA: c.a, colorB: c.b },
      },
      {
        shape: "rect",
        x: 0,
        y: 3 / 20,
        w: 1,
        h: 14 / 20,
        radius: 7,
        fill: { type: "linear", from: withAlpha(opaque, 0), to: opaque, angle: 90 },
      },
      {
        shape: "rect",
        x: 0,
        y: 3 / 20,
        w: 1,
        h: 14 / 20,
        radius: 7,
        fill: null,
        stroke: rimColor(tk),
        strokeWidth: 1,
      },
      ...CircularThumbLayers(cx, 0.5, 10, minDim, "#ffffff"),
    ];
  };
  const opacityPointer = (event: EventPayload): void => {
    const kind = String((event as any).kind || "");
    if (kind === "release" || kind === "cancel") return;
    if ((event as any).button !== undefined && (event as any).button !== 0) return;
    opW.prime();
    const frac = pointerFraction(event, opW.width() || fallbackWidth, 20);
    const x = hsv();
    choose({ ...x, a: frac });
  };
  const opacityKey = (event: EventPayload): boolean => {
    if (boolOf(props.disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    const x = hsv();
    if (key === "right" || key === "up") choose({ ...x, a: x.a + 0.01 });
    else if (key === "left" || key === "down") choose({ ...x, a: x.a - 0.01 });
    else if (key === "home") choose({ ...x, a: 0 });
    else if (key === "end") choose({ ...x, a: 1 });
    else if (key === "pageup") choose({ ...x, a: x.a + 0.1 });
    else if (key === "pagedown") choose({ ...x, a: x.a - 0.1 });
    else return false;
    return true;
  };

  const swatchList = (): UIArcColorSwatch[] => {
    const raw = props.swatches !== undefined ? readReactive<string[]>(props.swatches, []) : [];
    const custom = Array.isArray(raw) ? raw : [];
    if (custom.length === 0) return UIARC_COLOR_SWATCHES.slice();
    const byColor = new Map<string, string>();
    for (const sw of UIARC_COLOR_SWATCHES) byColor.set(sw.color.toLowerCase(), sw.name);
    const out: UIArcColorSwatch[] = [];
    for (const item of custom) {
      const normalized = normalizeHex(item);
      if (!normalized) continue;
      const opaque = opaqueColor(normalized).toLowerCase();
      out.push({ name: byColor.get(opaque) || normalized, color: normalized });
    }
    return out.length > 0 ? out : UIARC_COLOR_SWATCHES.slice();
  };
  const swatchRows = (): UIArcColorSwatch[][] => {
    const list = swatchList();
    const rows: UIArcColorSwatch[][] = [];
    for (let i = 0; i < list.length; i += 6) rows.push(list.slice(i, i + 6));
    return rows;
  };

  const panelStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      if (framed) {
        return {
          w: 284,
          p: 14,
          gap: 12,
          radius: 26,
          borderWidth: 1,
          borderColor: tk.border,
          bg: tk.surface,
          fg: tk.foreground,
          shadow: tk.shadows.resting,
          shrink: 0,
          alignSelf: "start",
          ...(props.exitFade
            ? {
                exit: { opacity: 0 },
                animate: {
                  duration: 1,
                  easing: "linear",
                  exitDuration: 1,
                  exitEasing: "linear",
                } as StyleSpec["animate"],
              }
            : {}),
        };
      }
      return {
        w: 264,
        gap: 12,
        shrink: 0,
        alignSelf: "start",
        ...(props.exitFade
          ? {
              exit: { opacity: 0 },
              animate: {
                duration: 1,
                easing: "linear",
                exitDuration: 1,
                exitEasing: "linear",
              } as StyleSpec["animate"],
            }
          : {}),
      };
    },
    props.style
  );

  const inputMotion = (): StyleSpec["animate"] =>
    reduce()
      ? { duration: -1, colors: true }
      : { duration: 160, easing: [0.22, 1, 0.36, 1], colors: true };
  const choiceMotion = () =>
    reduce()
      ? { duration: -1, colors: true, pose: true, shadow: true }
      : { spring: uiarcSpring("snappy"), colors: true, pose: true, shadow: true };

  const areaStyle = (): StyleSpec => ({
    h: 156,
    minH: 156,
    w: "fill",
    radius: 16,
    shrink: 0,
    cursor: "crosshair",
  });
  const sliderStyle = (): StyleSpec => ({
    h: 20,
    minH: 20,
    minW: 80,
    w: "fill",
    shrink: 0,
    cursor: "pointer",
  });
  const hexShellStyle = (): StyleSpec => {
    const tk = t();
    return {
      direction: "horizontal",
      align: "center",
      h: 38,
      minH: 38,
      pl: 6,
      pr: 10,
      gap: 8,
      radius: 14,
      borderWidth: 1,
      borderColor: tk.border,
      bg: tk.surfaceMuted,
      fg: tk.foreground,
      cursor: "text",
      hover: { borderColor: tk.borderStrong },
      focusWithin: { borderColor: tk.foreground },
      animate: inputMotion(),
    };
  };
  const hexInputStyle = (): StyleSpec => {
    const tk = t();
    return {
      grow: 1,
      minW: 0,
      h: "fill",
      minH: 28,
      px: 0,
      py: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: tk.foreground,
      placeholderColor: tk.textMuted,
      fontSize: TypeScale.xs,
      fontFeatures: "tnum",
      cursor: "text",
    };
  };
  const swatchStyle = (sw: UIArcColorSwatch): StyleSpec => {
    const tk = t();
    const selected = () => displayHex().slice(0, 7).toLowerCase() === opaqueColor(sw.color).toLowerCase();
    return {
      w: 28,
      h: 28,
      minW: 28,
      minH: 28,
      px: 0,
      py: 0,
      radius: 9999,
      borderWidth: 2,
      borderColor: selected() ? tk.foreground : "#00000000",
      bg: selected() ? tk.surface : "#00000000",
      direction: "horizontal",
      align: "center",
      justify: "center",
      cursor: "pointer",
      hover: { borderColor: selected() ? tk.foreground : tk.borderStrong },
      pressed: { scale: reduce() ? 1 : 0.92 },
      animate: choiceMotion(),
    };
  };

  return (
    <Column
      role="group"
      label={() => (props.label !== undefined ? strOf(props.label) : "Color picker")}
      style={panelStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Draw
        ref={sv.ref}
        role="slider"
        label="Saturation"
        focusable
        range={() => ({
          min: 0,
          max: 100,
          now: Math.round(hsv().s * 100),
        })}
        step={1}
        style={areaStyle}
        layers={areaLayers}
        onPointer={areaPointer}
        onPointerEnter={sv.prime}
        onKeyDown={areaKey}
      />
      <Draw
        ref={hueW.ref}
        role="slider"
        label="Hue"
        focusable
        range={() => ({ min: 0, max: 360, now: hsv().h })}
        step={3.6}
        style={sliderStyle}
        layers={hueLayers}
        onPointer={huePointer}
        onPointerEnter={hueW.prime}
        onKeyDown={hueKey}
      />
      {showAlpha() ? (
        <Draw
          ref={opW.ref}
          role="slider"
          label="Opacity"
          focusable
          range={() => ({ min: 0, max: 1, now: hsv().a })}
          step={0.01}
          style={sliderStyle}
          layers={opacityLayers}
          onPointer={opacityPointer}
          onPointerEnter={opW.prime}
          onKeyDown={opacityKey}
        />
      ) : null}
      <Row
        role="group"
        style={hexShellStyle}
        onClick={() => {
          if (boolOf(props.disabled)) return;
          hexInputRef.current?.focus();
        }}
      >
        {UIArcColorChip({ color: displayHex, size: 24 })}
        <Text
          style={(): StyleSpec => ({
            fontSize: 11,
            fontWeight: 500,
            shrink: 0,
            noWrap: true,
            fg: t().textMuted,
          })}
        >
          HEX
        </Text>
        <Input
          ref={hexInputRef}
          label="Hex"
          value={() => (hexDraft.get() === null ? displayHex() : String(hexDraft.get()))}
          style={hexInputStyle}
          onChange={(event: EventPayload) => {
            const raw = event.value === undefined || event.value === null ? "" : String(event.value);
            setHex(raw);
          }}
          onFocusChange={(event: EventPayload) => {
            if (!event.value) hexDraft.set(null);
          }}
          onKeyDown={(event: EventPayload) => {
            if (String(event.key || "").toLowerCase() === "escape") {
              hexDraft.set(null);
              return false;
            }
            return false;
          }}
        />
      </Row>
      <For each={swatchRows} key={(row: UIArcColorSwatch[]) => row.map((s) => s.name).join(",")}>
        {(row: UIArcColorSwatch[]) => (
          <Row
            style={{
              direction: "horizontal",
              justify: "spaceBetween",
              gap: 6,
              w: "fill",
              minW: 0,
            }}
          >
            {row.map((sw) => (
              <UIArcColorSwatchButton
                key={sw.name}
                name={sw.name}
                color={sw.color}
                selected={() => displayHex().slice(0, 7).toLowerCase() === opaqueColor(sw.color).toLowerCase()}
                style={() => swatchStyle(sw)}
                onSelect={() => {
                  if (boolOf(props.disabled)) return;
                  hue.set(parseHex(sw.color)?.h ?? hue.get());
                  valueCtrl.sync(withAlpha(sw.color, 1));
                  hexDraft.set(null);
                }}
              />
            ))}
          </Row>
        )}
      </For>
    </Column>
  );
}
