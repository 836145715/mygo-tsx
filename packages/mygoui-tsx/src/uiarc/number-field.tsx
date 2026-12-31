import { Box, ButtonBase, Row } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessNumberField,
  type HeadlessNumberFieldProps,
} from "../headless/inputs/index";
import { useNumberControl } from "../headless/hooks";
import { useFieldContext } from "../shared/field-context";
import { boolOf, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { UIArcIcon } from "./icons";
import { uiarcInputMotion, uiarcPoseMotion, uiarcReduce } from "./controls-helpers";
import {
  numberAffixStyle,
  numberEditorStyle,
  numberExplicitInvalidHint,
  numberShellStyle,
  numberStepButtonStyle,
} from "./numeric-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcNumberFieldProps extends HeadlessNumberFieldProps {
  prefix?: string;
  suffix?: string;
}

/** UIArc bounded number input: 180x44 r18 shell with 34px r13 steppers. */
export function UIArcNumberField(props: UIArcNumberFieldProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const field = useFieldContext();
  const invalid = (): boolean => {
    if (props.invalid !== undefined) return boolOf(props.invalid);
    return field.invalid();
  };
  // Reference buildNumberShell reddens the shell only from an enclosing Field's
  // invalid state; an explicit Invalid on the shell redirects to the editor.
  const style = mergeStyle(
    (): StyleSpec => {
      const base = numberShellStyle(t(), reduce(), field.invalid());
      if (props.invalid !== undefined && invalid() && !field.invalid()) {
        return { ...base, ...numberExplicitInvalidHint(t()) };
      }
      return base;
    },
    props.style
  );
  const buttonStyle = mergeStyle(
    (): StyleSpec =>
      numberStepButtonStyle(t(), reduce()),
    props.buttonStyle
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => numberEditorStyle(t()),
    props.inputStyle
  );
  const prefixStyle = mergeStyle(
    (): StyleSpec => numberAffixStyle(t()),
    props.prefixStyle
  );
  const suffixStyle = mergeStyle(
    (): StyleSpec => numberAffixStyle(t()),
    props.suffixStyle
  );
  return (
    <HeadlessNumberField
      {...props}
      invalid={invalid}
      style={style}
      buttonStyle={buttonStyle}
      inputStyle={inputStyle}
      prefixStyle={prefixStyle}
      suffixStyle={suffixStyle}
      decrementContent={<UIArcIcon name="Minus" size={14} accessHidden />}
      incrementContent={<UIArcIcon name="Plus" size={14} accessHidden />}
    />
  );
}

/** Reference NumberInput name alias. */
export const UIArcNumberInput = UIArcNumberField;
export type UIArcNumberInputProps = UIArcNumberFieldProps;

export interface UIArcStepperProps {
  style?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  value?: Reactive<number>;
  defaultValue?: number;
  min?: Reactive<number>;
  max?: Reactive<number>;
  step?: Reactive<number>;
  precision?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: number) => void;
}

function clampStepper(n: number, lo: number, hi: number): number {
  if (Number.isFinite(lo) && n < lo) return lo;
  if (Number.isFinite(hi) && n > hi) return hi;
  return n;
}

function roundStepper(n: number, digits: number): number {
  if (!Number.isFinite(n)) return 0;
  const p = Math.pow(10, Math.max(0, digits));
  return Math.round(n * p) / p;
}

/** UIArc compact numeric stepper: 36px shell, 34px cells and 1px Center divider. */
export function UIArcStepper(props: UIArcStepperProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useNumberControl({
    value: props.value,
    defaultValue: props.defaultValue ?? 0,
    onChange: props.onChange,
  });
  const min = (): number => Number(readReactive(props.min, -Infinity));
  const max = (): number => Number(readReactive(props.max, Infinity));
  const step = (): number => {
    const s = Number(readReactive(props.step, 1));
    return s > 0 ? s : 1;
  };
  const decimals = (): number => {
    if (props.precision !== undefined) return Math.max(0, Math.min(8, props.precision));
    const m = String(step()).match(/\.(\d+)/);
    return m ? m[1].length : 0;
  };
  const disabled = (): boolean => boolOf(props.disabled);
  const bump = (dir: 1 | -1) => {
    if (disabled()) return;
    const next = clampStepper(
      roundStepper(ctrl.read() + dir * step(), decimals()),
      min(),
      max()
    );
    ctrl.sync(next);
  };
  const atMin = (): boolean => {
    const lo = min();
    return Number.isFinite(lo) && ctrl.read() <= lo;
  };
  const atMax = (): boolean => {
    const hi = max();
    return Number.isFinite(hi) && ctrl.read() >= hi;
  };
  const onKeyDown = (event: EventPayload): boolean => {
    if (disabled() || ((event as any).mods?.length ?? 0) > 0) return false;
    switch (String(event.key || "").toLowerCase()) {
      case "right": case "up": bump(1); return true;
      case "left": case "down": bump(-1); return true;
      case "home":
        if (!Number.isFinite(min())) return false;
        ctrl.sync(clampStepper(min(), min(), max()));
        return true;
      case "end":
        if (!Number.isFinite(max())) return false;
        ctrl.sync(clampStepper(max(), min(), max()));
        return true;
      default:
        return false;
    }
  };
  const shellStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const red = uiarcReduce(reduce);
      const dis = disabled();
      return {
        direction: "horizontal",
        align: "center",
        shrink: 0,
        h: 36,
        minH: 36,
        radius: 12,
        borderWidth: 1,
        overflow: "clip",
        borderColor: tk.borderStrong,
        bg: tk.surface,
        fg: tk.foreground,
        hover: { borderColor: tk.foreground },
        focused: { borderColor: tk.foreground },
        disabled: { opacity: 0.5 },
        animate: uiarcInputMotion(red),
        ...(dis ? { opacity: 0.5 } : {}),
      };
    },
    props.style
  );
  const cellStyle = mergeStyle(
    (): StyleSpec => ({
      ...numberStepButtonStyle(t(), reduce()),
      w: 34,
      minW: 34,
      h: "fill",
      minH: 34,
      radius: 0,
      animate: uiarcPoseMotion(uiarcReduce(reduce), true),
    }),
    props.buttonStyle
  );
  return (
    <Row
      role="stepper"
      label={props.label}
      focusable
      range={(): { min: number; max: number; now: number } => ({
        min: Number.isFinite(min()) ? min() : -Number.MAX_SAFE_INTEGER,
        max: Number.isFinite(max()) ? max() : Number.MAX_SAFE_INTEGER,
        now: ctrl.read(),
      })}
      step={step}
      valueText={() => String(roundStepper(ctrl.read(), decimals()))}
      onKeyDown={onKeyDown}
      style={shellStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <ButtonBase
        label="Decrease"
        disabled={() => disabled() || atMin()}
        style={cellStyle}
        onClick={() => bump(-1)}
      >
        <UIArcIcon name="Minus" size={14} accessHidden />
      </ButtonBase>
      <Box style={() => ({ w: 1, minW: 1, h: "fill", shrink: 0, bg: t().borderSubtle })} />
      <ButtonBase
        label="Increase"
        disabled={() => disabled() || atMax()}
        style={cellStyle}
        onClick={() => bump(1)}
      >
        <UIArcIcon name="Plus" size={14} accessHidden />
      </ButtonBase>
    </Row>
  );
}
