import { ButtonBase, Input, Row, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useStringControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessInputGroupProps extends AriaProps {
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
  clearContent?: unknown;
  prefix?: unknown | ((value: () => string) => unknown);
  suffix?: unknown | ((value: () => string) => unknown);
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
  const renderAddon = (value: unknown) => {
    if (typeof value === "function" && (value as any).length >= 1) {
      return (value as (read: () => string) => unknown)(ctrl.read);
    }
    return value;
  };
  return (
    <Row
      {...ariaProps(props as Record<string, unknown>)}
      role="group"
      group={props.group === undefined ? true : props.group}
      label={props.label}
      style={props.style}
      hidden={props.hidden}
    >
      {props.prefix !== undefined ? renderAddon(props.prefix) : null}
      <Input
        {...ariaProps(props as Record<string, unknown>)}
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
      {props.suffix !== undefined ? renderAddon(props.suffix) : null}
      {props.clearable ? (
        <Show when={showClear}>
          <ButtonBase
            label={clearLabel}
            disabled={props.disabled}
            style={props.actionStyle}
            onClick={clear}
          >
            {props.clearContent !== undefined ? (
              props.clearContent
            ) : (
              <Text style={{ noWrap: true }}>×</Text>
            )}
          </ButtonBase>
        </Show>
      ) : null}
    </Row>
  );
}
