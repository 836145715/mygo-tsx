import { Input } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useStringControl } from "../hooks";

export interface HeadlessInputProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  value?: Reactive<string>;
  defaultValue?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  password?: Reactive<boolean>;
  multiline?: Reactive<boolean>;
  search?: Reactive<boolean>;
  maxLength?: Reactive<number>;
  readOnly?: Reactive<boolean>;
  rows?: Reactive<number>;
  /** Auto-growing multiline cap (native TextArea.Lines(rows|3, maxRows)). */
  maxRows?: Reactive<number>;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  onKeyDown?: (event: EventPayload) => void;
  onFocusChange?: (event: EventPayload) => void;
}

/**
 * Single-line text editor behavior: controlled ({value}) or uncontrolled
 * ({defaultValue}) string model over MyGo's native TextInput. Native input
 * owns caret movement, selection, submit and textbox accessibility.
 */
export function HeadlessInput(props: HeadlessInputProps = {}): unknown {
  const ctrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue,
    onChange: props.onChange,
  });
  return (
    <Input
      {...ariaProps(props as Record<string, unknown>)}
      label={props.label}
      placeholder={props.placeholder}
      value={ctrl.read}
      password={props.password}
      multiline={props.multiline}
      search={props.search}
      maxLength={props.maxLength}
      readOnly={props.readOnly}
      rows={props.rows}
      maxRows={props.maxRows}
      disabled={props.disabled}
      hidden={props.hidden}
      style={props.style}
      onKeyDown={props.onKeyDown}
      onFocusChange={props.onFocusChange}
      onChange={(e: EventPayload) => ctrl.sync(e.value === undefined ? "" : String(e.value))}
      onSubmit={(e: EventPayload) => {
        if (props.onSubmit) props.onSubmit(String(e.value === undefined ? ctrl.read() : e.value));
      }}
    />
  );
}
