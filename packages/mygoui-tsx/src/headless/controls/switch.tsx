import { SwitchBase } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useBoolControl } from "../hooks";
import type { HeadlessControlState } from "../types";
import { isDisabled } from "../../shared/reactive";
import { renderChildren } from "../../shared/render";

export interface HeadlessSwitchProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  checked?: Reactive<boolean>;
  value?: Reactive<boolean>;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  children?: unknown;
}

/** Switch base: RoleSwitch, checked style state, Space/Enter/click toggling. */
export function HeadlessSwitch(props: HeadlessSwitchProps = {}): unknown {
  const { read, sync } = useBoolControl({
    checked: props.checked,
    value: props.value,
    defaultChecked: props.defaultChecked,
    onChange: props.onChange,
  });
  const state: HeadlessControlState = {
    checked: read,
    mixed: () => false,
    disabled: () => isDisabled(props),
  };
  return (
    <SwitchBase
      style={props.style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      group
      checked={read}
      onChange={(e: EventPayload<boolean>) => sync(Boolean(e.value))}
      key={props.key}
    >
      {renderChildren(props.children, state)}
    </SwitchBase>
  );
}
