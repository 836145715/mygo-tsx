import { ToggleBase } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useBoolControl } from "../hooks";
import type { HeadlessControlState } from "../types";
import { isDisabled } from "../../shared/reactive";
import { renderChildren } from "../../shared/render";

export interface HeadlessToggleProps extends AriaProps {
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

/** Toggle base: RoleToggleButton, persistent checked state, checked style. */
export function HeadlessToggle(props: HeadlessToggleProps = {}): unknown {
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
    <ToggleBase
      {...ariaProps(props as Record<string, unknown>)}
      style={props.style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      checked={read}
      onChange={(e: EventPayload<boolean>) => sync(Boolean(e.value))}
    >
      {renderChildren(props.children, state)}
    </ToggleBase>
  );
}
