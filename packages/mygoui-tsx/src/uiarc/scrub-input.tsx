import { Draw, signal } from "@mygo-tsx/core";
import type { DrawLayer, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessScrubInput,
  type HeadlessScrubInputProps,
} from "../headless/inputs/index";
import { useFieldContext } from "../shared/field-context";
import { boolOf, isSignalLike, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { alpha, TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import {
  scrubEditorStyle,
  scrubHandleStyle,
  scrubShellStyle,
} from "./numeric-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcScrubInputProps extends HeadlessScrubInputProps {
  unit?: string;
}

/** UIArc scrub input: 200x36 r12 shell with draggable MoveHorizontal grip. */
export function UIArcScrubInput(props: UIArcScrubInputProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const field = useFieldContext();
  const scrubbing = signal(false);
  const localValue = signal<number>(Number(readReactive(props.value, props.defaultValue ?? 0)) || 0);
  const invalid = (): boolean => {
    if (props.invalid !== undefined) return boolOf(props.invalid);
    return field.invalid();
  };
  const valueNow = (): number => {
    if (props.value !== undefined) {
      const v = readReactive(props.value, 0) as number;
      return Number.isFinite(Number(v)) ? Number(v) : 0;
    }
    return localValue.get();
  };
  const minNow = (): number => {
    const v = Number(readReactive(props.min, -Infinity));
    return Number.isFinite(v) ? v : -Infinity;
  };
  const maxNow = (): number => {
    const v = Number(readReactive(props.max, Infinity));
    return Number.isFinite(v) ? v : Infinity;
  };
  const frac = (): number => {
    const lo = minNow();
    const hi = maxNow();
    const v = valueNow();
    if (!Number.isFinite(hi) || !Number.isFinite(lo) || hi <= lo) return 0;
    return Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  };
  const style = mergeStyle(
    (): StyleSpec =>
      scrubShellStyle(t(), reduce(), invalid(), scrubbing.get(), { position: "relative" }),
    props.style
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => scrubEditorStyle(t()),
    props.inputStyle
  );
  const gripStyle = mergeStyle(
    (): StyleSpec =>
      scrubHandleStyle(t(), reduce(), scrubbing.get()),
    props.gripStyle
  );
  const unitStyle = mergeStyle(
    (): StyleSpec => ({
      fontSize: TypeScale.xs,
      fg: t().textMuted,
      shrink: 0,
      noWrap: true,
    }),
    undefined
  );
  const overlay = (
    <Draw
      style={{ position: "absolute", top: 1, right: 1, bottom: 1, left: 1 }}
      clip={{ radius: 11 }}
      layers={(): DrawLayer[] => {
        const f = frac();
        if (f <= 0 || !Number.isFinite(f)) return [];
        return [
          {
            shape: "rect",
            x: 0,
            y: 0,
            w: f,
            h: 1,
            radius: 0,
            fill: alpha(t().foreground, scrubbing.get() ? 0.1 : 0.06),
          },
        ];
      }}
    />
  );
  return (
    <HeadlessScrubInput
      {...props}
      invalid={invalid}
      style={style}
      inputStyle={inputStyle}
      gripStyle={gripStyle}
      unitStyle={unitStyle}
      handle={<UIArcIcon name="MoveHorizontal" size={14} accessHidden />}
      unit={props.unit}
      overlay={overlay}
      onScrubbingChange={(on) => {
        scrubbing.set(on);
      }}
      onChange={(v) => {
        localValue.set(v);
        if (props.onChange) props.onChange(v);
        else if (isSignalLike<number>(props.value)) (props.value as any).set(v);
      }}
      onFocusChange={(e) => {
        if (e.value === false) field.touch();
        if (props.onFocusChange) props.onFocusChange(e);
      }}
    />
  );
}
