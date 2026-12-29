import { Column, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, type ValueControlModel } from "../hooks";
import { strOf } from "../../shared/reactive";
import { HeadlessInput } from "./input";

export interface HeadlessFieldProps {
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
  onChange?: (value: string) => void;
  /** Override the default editor; receives the controlled input model. */
  control?: (model: ValueControlModel<string>) => unknown;
  children?: unknown;
}

/**
 * Connects a visible label, optional description, one editor and inline
 * validation feedback in a named group. Native editors get the field label;
 * MyGo has no LabelledBy binding yet (G15), so association is name-based.
 */
export function HeadlessField(props: HeadlessFieldProps = {}): unknown {
  const ctrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue,
    onChange: props.onChange,
  });
  const errorText = (): string => {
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
  const control = () => {
    if (typeof props.control === "function") return props.control(ctrl);
    if (props.children !== undefined) return props.children;
    return (
      <HeadlessInput
        label={props.label}
        placeholder={props.placeholder}
        value={ctrl.read}
        disabled={props.disabled}
        style={props.controlStyle}
        onChange={(v) => ctrl.sync(v)}
      />
    );
  };
  return (
    <Column
      label={props.label}
      role="group"
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      {props.label !== undefined ? (
        <Text style={props.labelStyle}>{() => strOf(props.label)}</Text>
      ) : null}
      {props.description !== undefined ? (
        <Text style={props.descriptionStyle}>{() => strOf(props.description)}</Text>
      ) : null}
      {control()}
      <Show when={invalid}>
        <Text role="alert" style={props.errorStyle}>
          {() => errorText()}
        </Text>
      </Show>
    </Column>
  );
}
