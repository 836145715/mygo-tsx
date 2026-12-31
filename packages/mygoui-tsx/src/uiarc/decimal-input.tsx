import { Box, ButtonBase, Input, Row, Show, Text, effect, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useFieldContext } from "../shared/field-context";
import { readReactive, strOf } from "../shared/reactive";
import { useValueControl } from "../headless/hooks";
import { boolOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { UIArcIcon } from "./icons";
import {
  numberAffixStyle,
  numberEditorStyle,
  numberShellStyle,
  numberStepButtonStyle,
} from "./numeric-helpers";
import { uiarcTheme } from "./styles";

type Fault = "fine" | "invalid" | "tooExact" | "below" | "above";

export interface UIArcDecimalInputProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  prefixStyle?: StyleSpec | (() => StyleSpec);
  suffixStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  /** Numeric or exact decimal string value. */
  value?: Reactive<any>;
  defaultValue?: number | string;
  min?: Reactive<number | string>;
  max?: Reactive<number | string>;
  step?: Reactive<number | string>;
  precision?: number;
  decimals?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  format?: (value: number) => string;
  prefix?: Reactive<string> | string;
  suffix?: Reactive<string> | string;
  error?: Reactive<string>;
  invalid?: Reactive<boolean>;
  onChange?: (value: any) => void;
}

/** Exact decimal parse using BigInt, mirroring reference numeric.go parseDecimal. */
function parseDecimal(raw: string, scale: number): { value: bigint; fault: Fault } {
  let s = String(raw ?? "").trim();
  if (s === "") return { value: 0n, fault: "invalid" };
  let neg = false;
  if (s.startsWith("-") || s.startsWith("+")) {
    neg = s[0] === "-";
    s = s.slice(1);
  }
  const dot = s.indexOf(".");
  let whole = dot >= 0 ? s.slice(0, dot) : s;
  let frac = dot >= 0 ? s.slice(dot + 1) : "";
  if (whole === "" && frac === "") return { value: 0n, fault: "invalid" };
  if (whole.includes(",")) {
    const groups = whole.split(",");
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      if (g === "" || g.length > 3 || (i > 0 && g.length !== 3)) {
        return { value: 0n, fault: "invalid" };
      }
    }
    whole = whole.replace(/,/g, "");
  }
  const digits = whole + frac;
  if (!/^[0-9]*$/.test(digits) || digits === "") return { value: 0n, fault: "invalid" };
  if (frac.length > scale) {
    if (frac.slice(scale).replace(/0/g, "") !== "") {
      return { value: 0n, fault: "tooExact" };
    }
    frac = frac.slice(0, scale);
  }
  const digitsText = (whole || "0") + frac + "0".repeat(Math.max(0, scale - frac.length));
  let value: bigint;
  try {
    value = BigInt(digitsText);
  } catch (_) {
    return { value: 0n, fault: "invalid" };
  }
  return { value: neg ? -value : value, fault: "fine" };
}

function formatDecimal(value: bigint, scale: number): string {
  const neg = value < 0n;
  const abs = neg ? -value : value;
  let s = abs.toString();
  if (scale === 0) return (neg ? "-" : "") + s;
  if (s.length <= scale) s = "0".repeat(scale - s.length + 1) + s;
  return (neg ? "-" : "") + s.slice(0, s.length - scale) + "." + s.slice(s.length - scale);
}

function bigFromNumber(value: number, scale: number): bigint {
  if (!Number.isFinite(value)) return 0n;
  const p = Math.pow(10, scale);
  const rounded = Math.round(value * p);
  if (!Number.isFinite(rounded)) return 0n;
  try {
    return BigInt(rounded);
  } catch (_) {
    return 0n;
  }
}

function decimalScale(step: any, decimals: number | undefined): number {
  if (decimals !== undefined && Number.isFinite(decimals)) {
    return Math.max(0, Math.min(12, Math.floor(decimals)));
  }
  if (typeof step === "string" && step.includes(".")) {
    const frac = step.trim().split(".")[1] || "";
    return Math.min(12, frac.length);
  }
  if (typeof step === "number" && Number.isFinite(step) && step > 0) {
    const frac = String(step).split(".")[1];
    return frac ? frac.length : 0;
  }
  return 2;
}

function isStringReactive(v: any): boolean {
  if (typeof v === "string") return true;
  if (!v || typeof v !== "object") return false;
  try {
    if (typeof v.peek === "function") return typeof v.peek() === "string";
    if (typeof v.get === "function") return typeof v.get() === "string";
  } catch (_) {
    return false;
  }
  return false;
}

/** UIArc DecimalInput: exact decimal strings, BigInt stepping, precision validation. */
export function UIArcDecimalInput(props: UIArcDecimalInputProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const field = useFieldContext();
  const stringMode =
    isStringReactive(props.value) ||
    typeof props.defaultValue === "string" ||
    typeof props.min === "string" ||
    typeof props.max === "string" ||
    typeof props.step === "string";
  const rawStep = readReactive<any>(props.step, stringMode ? "0.01" : 0.01);
  const scale = decimalScale(rawStep, props.decimals ?? props.precision);
  const unitParsed = parseDecimal(String(rawStep), scale);
  const unit =
    unitParsed.fault === "fine" && unitParsed.value > 0n
      ? unitParsed.value
      : BigInt(Math.pow(10, scale));
  const minRaw = readReactive<any>(props.min, undefined);
  const maxRaw = readReactive<any>(props.max, undefined);
  const minBound = minRaw === undefined || minRaw === "" ? null : parseDecimal(String(minRaw), scale);
  const maxBound = maxRaw === undefined || maxRaw === "" ? null : parseDecimal(String(maxRaw), scale);
  const minVal = minBound && minBound.fault === "fine" ? minBound.value : null;
  const maxVal = maxBound && maxBound.fault === "fine" ? maxBound.value : null;

  const normalize = (raw: any): any => {
    if (raw === undefined || raw === null) {
      return stringMode ? formatDecimal(0n, scale) : 0;
    }
    if (stringMode) {
      return typeof raw === "string" ? raw : formatDecimal(bigFromNumber(Number(raw) || 0, scale), scale);
    }
    return typeof raw === "number" ? raw : Number(raw) || 0;
  };
  const ctrl = useValueControl<any>({
    value: props.value,
    defaultValue: normalize(props.defaultValue),
    onChange: props.onChange as any,
    normalize,
  });

  const displayValue = (raw: any): string => {
    if (stringMode) {
      const s = String(raw ?? "");
      const parsed = parseDecimal(s, scale);
      return parsed.fault === "fine" && s.trim() !== "" ? formatDecimal(parsed.value, scale) : s;
    }
    const num = Number(raw) || 0;
    if (props.format) return props.format(num);
    return formatDecimal(bigFromNumber(num, scale), scale);
  };
  const initialRaw = ctrl.read();
  const draft = signal(displayValue(initialRaw));
  const fault = signal<Fault>("fine");
  let shown = normalize(initialRaw);

  const message = (f: Fault): string => {
    if (f === "tooExact") {
      return scale === 0 ? "Enter a whole number" : "Enter at most " + scale + " decimal places";
    }
    if (f === "below") return "Enter at least " + formatDecimal(minVal as bigint, scale);
    if (f === "above") return "Enter at most " + formatDecimal(maxVal as bigint, scale);
    if (f === "invalid") return "Enter a valid number";
    return "";
  };
  const inRange = (v: bigint): Fault => {
    if (minVal !== null && v < minVal) return "below";
    if (maxVal !== null && v > maxVal) return "above";
    return "fine";
  };
  const writeScaled = (scaled: bigint) => {
    const formatted = formatDecimal(scaled, scale);
    const next = stringMode ? formatted : Number(formatted);
    ctrl.sync(next);
    return next;
  };
  const stepBy = (sign: 1 | -1) => {
    const cur = parseDecimal(String(ctrl.read()), scale);
    let scaled = cur.fault === "fine" ? cur.value : 0n;
    scaled += sign > 0 ? unit : -unit;
    if (minVal !== null && scaled < minVal) scaled = minVal;
    if (maxVal !== null && scaled > maxVal) scaled = maxVal;
    const formatted = formatDecimal(scaled, scale);
    shown = stringMode ? formatted : Number(formatted);
    writeScaled(scaled);
    draft.set(formatted);
    fault.set("fine");
  };
  const atBound = (sign: 1 | -1): boolean => {
    const cur = parseDecimal(displayValue(ctrl.read()), scale);
    if (cur.fault !== "fine") return false;
    if (sign < 0 && minVal !== null && cur.value <= minVal) return true;
    if (sign > 0 && maxVal !== null && cur.value >= maxVal) return true;
    return false;
  };
  effect(() => {
    const raw = normalize(ctrl.read());
    if (raw !== shown) {
      shown = raw;
      draft.set(displayValue(raw));
    }
  });
  const disabled = (): boolean => boolOf(props.disabled);
  const localFault = (): boolean => fault.get() !== "fine";
  const invalid = (): boolean => {
    if (props.invalid !== undefined) return boolOf(props.invalid);
    if (localFault()) return true;
    if (props.error !== undefined && strOf(props.error) !== "") return true;
    return field.invalid();
  };
  const onInputChange = (raw: string) => {
    draft.set(raw);
    if (raw.trim() === "") {
      fault.set("fine");
      return;
    }
    const parsed = parseDecimal(raw, scale);
    let f: Fault = parsed.fault;
    if (f === "fine") f = inRange(parsed.value);
    if (f === "fine") {
      const cur = parseDecimal(String(ctrl.read()), scale);
      if (cur.fault !== "fine" || cur.value !== parsed.value) {
        const formatted = formatDecimal(parsed.value, scale);
        shown = stringMode ? formatted : Number(formatted);
        writeScaled(parsed.value);
      }
    }
    fault.set(f);
  };
  const onKey = (e: EventPayload) => {
    const mods = e.mods;
    if (Array.isArray(mods) && mods.length > 0) return;
    const key = String(e.key || "").toLowerCase();
    if (key === "arrowup") {
      stepBy(1);
      if (e.preventDefault) e.preventDefault();
    } else if (key === "arrowdown") {
      stepBy(-1);
      if (e.preventDefault) e.preventDefault();
    }
  };
  const style = mergeStyle(
    (): StyleSpec => numberShellStyle(t(), reduce(), invalid()),
    props.style
  );
  const buttonStyle = mergeStyle(
    (): StyleSpec => numberStepButtonStyle(t(), reduce()),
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
  const prefixText = (): string => strOf(props.prefix as any);
  const suffixText = (): string => strOf(props.suffix as any);
  const errorText = (): string => {
    if (fault.get() !== "fine") return message(fault.get());
    if (props.error !== undefined) return strOf(props.error);
    return "";
  };
  return (
    <Box style={{ direction: "vertical", gap: 4, minW: 0 }}>
      <Row
        role="group"
        label={props.label}
        invalid={invalid}
        style={style}
        onKeyDown={onKey}
        hidden={props.hidden}
        key={props.key}
      >
        <ButtonBase
          label="Decrease"
          disabled={() => disabled() || atBound(-1)}
          style={buttonStyle}
          onClick={() => {
            if (!disabled()) stepBy(-1);
          }}
        >
          <UIArcIcon name="Minus" size={14} accessHidden />
        </ButtonBase>
        <Box
          style={{
            direction: "horizontal",
            align: "center",
            justify: "center",
            grow: 1,
            minW: 0,
            h: "fill",
            gap: 2,
            overflow: "clip",
          }}
        >
          {prefixText() !== "" ? (
            <Text style={prefixStyle}>{prefixText}</Text>
          ) : null}
          <Input
            label={props.label}
            value={() => draft.get()}
            disabled={props.disabled}
            invalid={invalid}
            error={errorText}
            step={Number(formatDecimal(unit, scale))}
            style={inputStyle}
            onKeyDown={onKey}
            onChange={(e: EventPayload) =>
              onInputChange(e.value === undefined ? "" : String(e.value))
            }
            onFocusChange={(e: EventPayload) => {
              if (e.value === false) {
                if (fault.peek() === "fine") draft.set(displayValue(ctrl.read()));
                field.touch();
              }
            }}
          />
          {suffixText() !== "" ? (
            <Text style={suffixStyle}>{suffixText()}</Text>
          ) : null}
        </Box>
        <ButtonBase
          label="Increase"
          disabled={() => disabled() || atBound(1)}
          style={buttonStyle}
          onClick={() => {
            if (!disabled()) stepBy(1);
          }}
        >
          <UIArcIcon name="Plus" size={14} accessHidden />
        </ButtonBase>
      </Row>
      <Show when={() => errorText() !== ""}>
        <Text
          role="alert"
          style={() => ({
            fg: t().danger,
            fontSize: 12,
            lineHeight: 1.4,
            noWrap: false,
            px: 12,
          })}
        >
          {errorText}
        </Text>
      </Show>
    </Box>
  );
}
