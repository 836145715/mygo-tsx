import { CheckboxBase } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useBoolControl } from "../hooks";
import type { HeadlessControlState } from "../types";
import { isDisabled, boolOf } from "../../shared/reactive";
import { renderChildren } from "../../shared/render";

export interface HeadlessCheckboxProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  checked?: Reactive<boolean>;
  /** Alias for checked (mygoui headless uses checked; core accepts value). */
  value?: Reactive<boolean>;
  defaultChecked?: boolean;
  mixed?: Reactive<boolean>;
  onChange?: (checked: boolean) => void;
  children?: unknown;
}

/** Checkbox base: RoleCheckBox, Space/Enter/click toggling, checked style state. */
export function HeadlessCheckbox(props: HeadlessCheckboxProps = {}): unknown {
  const { read, sync } = useBoolControl({
    checked: props.checked,
    value: props.value,
    defaultChecked: props.defaultChecked,
    onChange: props.onChange,
  });
  const state: HeadlessControlState = {
    checked: read,
    mixed: () => boolOf(props.mixed),
    disabled: () => isDisabled(props),
  };
  return (
    <CheckboxBase
      {...ariaProps(props as Record<string, unknown>)}
      style={props.style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      group
      checked={read}
      mixed={props.mixed}
      onChange={(e: EventPayload<boolean>) => sync(Boolean(e.value))}
    >
      {renderChildren(props.children, state)}
    </CheckboxBase>
  );
}
