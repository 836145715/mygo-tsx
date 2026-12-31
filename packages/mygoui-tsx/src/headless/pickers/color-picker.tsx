import {
  Box,
  ButtonBase,
  Column,
  For,
  Input,
  Row,
  Show,
  Slider as CoreSlider,
  Text,
  signal,
} from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { boolOf, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import {
  DEFAULT_COLOR_SWATCHES,
  hsvToHex,
  normalizeColor,
  normalizeHex,
  parseHex,
  rgbToHex,
  withAlpha,
} from "../../shared/color-utils";

export type ColorSwatchStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((swatch: string, selected: boolean) => StyleSpec | (() => StyleSpec));

export interface HeadlessColorPickerProps {
  /** Hex value "#rrggbb" or "#rrggbbaa". */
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
  previewStyle?: StyleSpec | (() => StyleSpec);
  sliderStyle?: StyleSpec | (() => StyleSpec);
  channelStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  swatchGridStyle?: StyleSpec | (() => StyleSpec);
  swatchStyle?: ColorSwatchStyle;
  /** Show the Hue/Saturation/Brightness sliders (default true). */
  showHsv?: boolean;
  /** Show the RGB channel inputs (default true). */
  showRgb?: boolean;
  onEscape?: () => void;
}

function resolveValueStyle(value?: StyleSpec | (() => StyleSpec)): StyleSpec {
  if (!value) return {};
  return typeof value === "function" ? (value as () => StyleSpec)() : value;
}

function resolveSwatchStyle(
  style: ColorSwatchStyle | undefined,
  swatch: string,
  selected: boolean
): StyleSpec {
  if (!style) return {};
  if (typeof style === "function") {
    let resolved: StyleSpec | (() => StyleSpec);
    if ((style as any).length >= 2) resolved = (style as any)(swatch, selected);
    else resolved = (style as () => StyleSpec)();
    return typeof resolved === "function" ? resolved() : resolved;
  }
  return style;
}

/**
 * Headless color picker: HSV sliders (hue, saturation, brightness), RGB and
 * hex inputs, alpha slider and a swatch grid. Controlled/uncontrolled hex
 * value; channel widgets update the same canonical color asynchronously through
 * the reactive model. No theme tokens or hardcoded chrome colors are used.
 */
export function HeadlessColorPicker(props: HeadlessColorPickerProps = {}): unknown {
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
  const displayHex = (): string => {
    const c = color();
    return showAlpha() ? c.hex : withAlpha(c.hex, 1);
  };
  const hexDraft = signal<string | null>(null);
  const setColor = (hex: string): void => {
    const next = normalizeColor(hex, "#7747ff");
    valueCtrl.sync(showAlpha() ? next : withAlpha(next, 1));
    hexDraft.set(null);
  };
  const updateHsv = (patch: { h?: number; s?: number; v?: number }): void => {
    const c = color();
    setColor(hsvToHex(patch.h === undefined ? c.h : patch.h, patch.s === undefined ? c.s : patch.s, patch.v === undefined ? c.v : patch.v, showAlpha() ? c.a : 1));
  };
  const swatches = (): string[] => {
    const raw = readReactive<string[]>(props.swatches, []);
    const list = Array.isArray(raw) && raw.length > 0 ? raw : DEFAULT_COLOR_SWATCHES.slice();
    const out: string[] = [];
    for (let i = 0; i < list.length; i++) {
      const normalized = normalizeHex(list[i]);
      if (normalized) out.push(normalized);
    }
    return out.length > 0 ? out : DEFAULT_COLOR_SWATCHES.slice();
  };

  const rootStyle = mergeStyle(
    () => ({ w: 260, gap: 8, align: "start" }),
    props.style
  );
  const rowStyle = mergeStyle(
    () => ({ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }),
    props.channelStyle
  );
  const previewBoxStyle = (): StyleSpec => {
    const base: StyleSpec = { w: 40, h: 40, minW: 40, minH: 40, shrink: 0 };
    const custom = resolveValueStyle(props.previewStyle);
    return { ...base, ...custom, bg: displayHex() };
  };
  const sliderControlStyle = mergeStyle(
    () => ({ grow: 1, minW: 0, h: 30, minH: 30 }),
    props.sliderStyle
  );
  const labelStyle = mergeStyle(
    () => ({ fontSize: 12, w: 64, shrink: 0, noWrap: true }),
    props.labelStyle
  );
  const valueStyle = mergeStyle(
    () => ({ fontSize: 12, w: 40, shrink: 0, noWrap: true }),
    props.valueStyle
  );
  const inputStyle = mergeStyle(
    () => ({ w: 58, h: 30, minH: 30, px: 8, py: 0, borderWidth: 1 }),
    props.inputStyle
  );
  const hexInputStyle = mergeStyle(
    () => ({ w: 110, h: 30, minH: 30, px: 8, py: 0, borderWidth: 1 }),
    props.inputStyle
  );
  const swatchGridStyle = mergeStyle(
    () => ({ direction: "horizontal", wrap: true, gap: 4, w: "fill", minW: 0 }),
    props.swatchGridStyle
  );
  const swatchStyleFor = (swatch: string) => (): StyleSpec => {
    const selected = displayHex().slice(0, 7) === swatch.slice(0, 7);
    const base: StyleSpec = {
      w: 24,
      h: 24,
      minW: 24,
      minH: 24,
      px: 0,
      py: 0,
      borderWidth: 1,
      cursor: "pointer",
      direction: "horizontal",
      align: "center",
      justify: "center",
    };
    const custom = resolveSwatchStyle(props.swatchStyle, swatch, selected);
    return { ...base, ...custom, bg: swatch };
  };

  const handleEscape = (event: EventPayload): boolean => {
    if (String(event.key || "").toLowerCase() === "escape") {
      if (props.onEscape) props.onEscape();
      return true;
    }
    return false;
  };

  const channelSlider = (
    label: string,
    max: number,
    value: () => number,
    onValue: (value: number) => void
  ) => (
    <Row style={rowStyle}>
      <Text style={labelStyle}>{label}</Text>
      <CoreSlider
        label={label}
        value={value}
        min={0}
        max={max}
        step={1}
        disabled={props.disabled}
        style={sliderControlStyle}
        onChange={(event: EventPayload<number>) => {
          if (boolOf(props.disabled)) return;
          const next = Number(event.value);
          if (Number.isFinite(next)) onValue(next);
        }}
      />
      <Text style={valueStyle}>{() => String(Math.round(value()))}</Text>
    </Row>
  );

  const rgbField = (label: "Red" | "Green" | "Blue", channel: "r" | "g" | "b") => {
    const draft = signal<string | null>(null);
    const current = (): number => Math.round(color()[channel]);
    return (
      <Input
        label={label}
        value={() => (draft.get() === null ? String(current()) : String(draft.get()))}
        disabled={props.disabled}
        style={inputStyle}
        onKeyDown={(event: EventPayload) => handleEscape(event)}
        onChange={(event: EventPayload) => {
          const raw = event.value === undefined || event.value === null ? "" : String(event.value);
          draft.set(raw);
          const parsed = Number(raw);
          if (raw.trim() === "" || !Number.isFinite(parsed)) return;
          const c = color();
          const r = channel === "r" ? Math.max(0, Math.min(255, parsed)) : c.r;
          const g = channel === "g" ? Math.max(0, Math.min(255, parsed)) : c.g;
          const b = channel === "b" ? Math.max(0, Math.min(255, parsed)) : c.b;
          setColor(rgbToHex(r, g, b, showAlpha() ? c.a : 1));
        }}
        onFocusChange={(event: EventPayload) => {
          if (!event.value) draft.set(null);
        }}
      />
    );
  };

  return (
    <Column
      role="group"
      label={() => (props.label !== undefined ? strOf(props.label) : "Color picker")}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onKeyDown={(event: EventPayload) => handleEscape(event)}
    >
      <Row style={rowStyle}>
        <Box style={previewBoxStyle} />
        <Input
          label="Hex"
          value={() => (hexDraft.get() === null ? displayHex() : String(hexDraft.get()))}
          disabled={props.disabled}
          style={hexInputStyle}
          onKeyDown={(event: EventPayload) => handleEscape(event)}
          onChange={(event: EventPayload) => {
            const raw = event.value === undefined || event.value === null ? "" : String(event.value);
            const normalized = normalizeHex(raw);
            if (normalized) {
              hexDraft.set(raw);
              valueCtrl.sync(showAlpha() ? normalized : withAlpha(normalized, 1));
            } else {
              hexDraft.set(raw);
            }
          }}
          onFocusChange={(event: EventPayload) => {
            if (!event.value) hexDraft.set(null);
          }}
        />
      </Row>
      <Show when={() => props.showHsv !== false}>
        {channelSlider("Hue", 360, () => color().h, (n) => updateHsv({ h: n }))}
        {channelSlider("Saturation", 100, () => color().s * 100, (n) => updateHsv({ s: n / 100 }))}
        {channelSlider("Brightness", 100, () => color().v * 100, (n) => updateHsv({ v: n / 100 }))}
      </Show>
      <Show when={() => showAlpha()}>
        {channelSlider("Alpha", 100, () => color().a * 100, (n) => {
          const c = color();
          setColor(withAlpha(c.hex, n / 100));
        })}
      </Show>
      <Show when={() => props.showRgb !== false}>
        <Row style={rowStyle}>
          {rgbField("Red", "r")}
          {rgbField("Green", "g")}
          {rgbField("Blue", "b")}
        </Row>
      </Show>
      <Row style={swatchGridStyle}>
        <For each={swatches} key={(swatch: string) => swatch}>
          {(swatch: string) => {
            const selected = (): boolean => displayHex().slice(0, 7) === swatch.slice(0, 7);
            return (
              <ButtonBase
                label={"Swatch " + swatch}
                role="button"
                accessSelected={selected}
                disabled={props.disabled}
                style={swatchStyleFor(swatch)}
                onClick={() => setColor(withAlpha(swatch, showAlpha() ? color().a : 1))}
              />
            );
          }}
        </For>
      </Row>
    </Column>
  );
}
