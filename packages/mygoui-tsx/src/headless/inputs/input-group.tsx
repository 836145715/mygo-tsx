import { ButtonBase, Input, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessInputGroupProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  addonStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  value?: Reactive<string>;
  defaultValue?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  search?: Reactive<boolean>;
  clearable?: boolean;
  clearLabel?: Reactive<string>;
  prefix?: unknown;
  suffix?: unknown;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  onClear?: () => void;
  onKeyDown?: (event: EventPayload) => void;
  onFocusChange?: (event: EventPayload) => void;
}

/**
 * Text editor composed with leading/trailing addons and an optional clear
 * action. Controlled/uncontrolled string state is shared with HeadlessInput;
 * the clear button appears only while a clearable field has content.
 */
export function HeadlessInputGroup(props: HeadlessInputGroupProps = {}): unknown {
  const ctrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue,
    onChange: props.onChange,
  });
  const clearLabel = () => strOf(props.clearLabel || "Clear");
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const showClear = (): boolean => Boolean(props.clearable) && !disabled() && ctrl.read() !== "";
  const clear = () => {
    if (disabled()) return;
    ctrl.sync("");
    if (props.onClear) props.onClear();
  };
  return (
    <Row
      role="group"
      label={props.label}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      {props.prefix !== undefined ? props.prefix : null}
      <Input
        label={props.label}
        placeholder={props.placeholder}
        value={ctrl.read}
        search={props.search}
        disabled={props.disabled}
        style={props.inputStyle}
        onChange={(e: EventPayload) => ctrl.sync(e.value === undefined ? "" : String(e.value))}
        onSubmit={(e: EventPayload) => {
          if (props.onSubmit) props.onSubmit(String(e.value === undefined ? ctrl.read() : e.value));
        }}
        onKeyDown={props.onKeyDown}
        onFocusChange={props.onFocusChange}
      />
      {props.suffix !== undefined ? props.suffix : null}
      {props.clearable ? (
        <ButtonBase
          label={clearLabel}
          style={props.actionStyle}
          accessHidden={() => !showClear()}
          onClick={clear}
        >
          <Text style={{ noWrap: true }}>×</Text>
        </ButtonBase>
      ) : null}
    </Row>
  );
}
