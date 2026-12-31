import { Column, OneTimeCodeInput, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useStringControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessOTPFieldProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  /** Style applied to the native OneTimeCodeInput box editor. */
  inputStyle?: StyleSpec | (() => StyleSpec);
  /** Backwards-compatible alias for inputStyle. */
  slotStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  errorStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  length?: Reactive<number>;
  /** Box groups, e.g. [3, 3]; takes precedence over length. */
  groups?: Reactive<number[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  /** Accept letters as well as digits (default numeric only). */
  alphanumeric?: boolean;
  /** Native validation mode; overrides alphanumeric when set. */
  validation?: "numeric" | "alpha" | "alphanumeric" | "none";
  /** Mask entered characters (reactive boolean or getter). */
  masked?: Reactive<boolean>;
  /** Restrict accepted ASCII characters; compiled to a native accept set. */
  filter?: (char: string) => boolean;
  error?: Reactive<string>;
  invalid?: Reactive<boolean>;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  onSubmit?: () => void;
}

function normalizeGroups(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (const item of raw) {
    const n = Math.floor(Number(item));
    if (!Number.isFinite(n) || n < 1) return [];
    out.push(n);
  }
  return out;
}

function filterAcceptSet(filter: (char: string) => boolean): string {
  let out = "";
  for (let code = 0x20; code <= 0x7e; code++) {
    const ch = String.fromCharCode(code);
    try {
      if (filter(ch)) out += ch;
    } catch (_) {
      // Ignore filter errors and treat the character as rejected.
    }
  }
  return out;
}

/**
 * One-time-code editor backed by the single native MyGo OneTimeCodeInput:
 * boxes are drawn, focused, edited and reported as one RoleTextField editor
 * with native keyboard/paste/IME distribution and autofill traits.
 */
export function HeadlessOTPField(props: HeadlessOTPFieldProps = {}): unknown {
  const ctrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue,
    onChange: props.onChange,
  });
  const length = (): number => {
    const n = Math.floor(Number(readReactive(props.length, 6)));
    return n > 0 && n <= 12 ? n : 6;
  };
  const groups = (): number[] => {
    if (props.groups === undefined) return [];
    return normalizeGroups(readReactive(props.groups, []));
  };
  const errorText = () => {
    if (props.error !== undefined) return strOf(props.error);
    return "";
  };
  const invalid = () => {
    if (props.invalid !== undefined) return Boolean(readReactive(props.invalid, false));
    return errorText() !== "";
  };
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const validationMode = (): "numeric" | "alpha" | "alphanumeric" | "none" => {
    if (props.validation !== undefined) return props.validation;
    if (props.alphanumeric) return "alphanumeric";
    return "numeric";
  };
  const forwarded = ariaProps(props as Record<string, unknown>);
  delete forwarded.error;
  return (
    <Column style={props.style} hidden={props.hidden}>
      <OneTimeCodeInput
        {...forwarded}
        label={props.label}
        value={() => ctrl.read() || ""}
        length={length}
        groups={props.groups !== undefined ? groups : undefined}
        validation={validationMode}
        accept={props.filter ? filterAcceptSet(props.filter) : undefined}
        masked={props.masked}
        disabled={disabled}
        invalid={invalid}
        style={props.inputStyle ?? props.slotStyle}
        onChange={(e: EventPayload) => {
          const code = e.value === undefined || e.value === null ? "" : String(e.value);
          ctrl.sync(code);
        }}
        onComplete={(e: EventPayload) => {
          const code = e.value === undefined || e.value === null ? "" : String(e.value);
          if (props.onComplete) props.onComplete(code);
        }}
        onSubmit={() => {
          if (props.onSubmit) props.onSubmit();
        }}
      />
      <Show when={() => errorText() !== ""}>
        <Text style={props.errorStyle}>{errorText}</Text>
      </Show>
    </Column>
  );
}
