import { Column, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { FieldContext } from "../../shared/field-context";
import { useStringControl, type ValueControlModel } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { HeadlessInput } from "./input";

export interface HeadlessFieldProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  description?: Reactive<string>;
  error?: Reactive<string>;
  /** Synchronous validator; a non-empty return message shows as the error. */
  validate?: (value: string) => string;
  value?: Reactive<string>;
  defaultValue?: string;
  placeholder?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  controlStyle?: StyleSpec | (() => StyleSpec);
  errorStyle?: StyleSpec | (() => StyleSpec);
  /** Optional touched gate; when supplied, errors only show after touch. */
  touched?: Reactive<boolean>;
  /** Called when the default editor loses focus (touch). */
  onTouch?: () => void;
  onChange?: (value: string) => void;
  /** Override the default editor; receives the controlled input model. */
  control?: (model: ValueControlModel<string>) => unknown;
  children?: unknown;
}

/**
 * Connects a visible label, optional description, one editor and inline
 * validation feedback in a named group. Native editors get the field label
 * and generic ARIA props; touched gating is opt-in through `touched`.
 */
export function HeadlessField(props: HeadlessFieldProps = {}): unknown {
  const ctrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue,
    onChange: props.onChange,
  });
  const touched = (): boolean => {
    if (props.touched === undefined) return true;
    return Boolean(readReactive(props.touched, false));
  };
  const errorText = (): string => {
    if (!touched()) return "";
    if (props.error !== undefined) {
      const e = strOf(props.error);
      if (e !== "") return e;
    }
    if (props.validate) {
      try {
        return String(props.validate(ctrl.read()) || "");
      } catch (_) {
        return "";
      }
    }
    return "";
  };
  const invalid = () => errorText() !== "";
  const touch = () => {
    if (props.onTouch) props.onTouch();
  };
  const ctx = {
    invalid,
    touch,
    error: errorText,
    label: () => strOf(props.label),
    description: () => strOf(props.description),
  };
  const control = () => {
    if (typeof props.control === "function") return props.control(ctrl);
    if (props.children !== undefined) return props.children;
    return (
      <HeadlessInput
        {...ariaProps(props as Record<string, unknown>)}
        label={props.label}
        placeholder={props.placeholder}
        value={ctrl.read}
        disabled={props.disabled}
        invalid={invalid}
        error={errorText}
        style={props.controlStyle}
        onChange={(v) => ctrl.sync(v)}
        onFocusChange={(e: EventPayload) => {
          if (e.value === false) touch();
        }}
      />
    );
  };
  return (
    <FieldContext.Provider value={ctx}>
      <Column label={props.label} role="group" style={props.style} hidden={props.hidden}>
        {props.label !== undefined ? (
          <Text style={props.labelStyle}>{() => strOf(props.label)}</Text>
        ) : null}
        <Column style={{ direction: "vertical", gap: 6, minW: 0 }}>
          {control()}
          {props.description !== undefined ? (
            <Text style={props.descriptionStyle}>{() => strOf(props.description)}</Text>
          ) : null}
          <Show when={invalid}>
            <Text style={props.errorStyle}>{() => errorText()}</Text>
          </Show>
        </Column>
      </Column>
    </FieldContext.Provider>
  );
}
