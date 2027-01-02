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
  /** Mirror controlled state on the native click's frame-synchronous event. */
  syncOnClick?: boolean;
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
  // Opt-in: native clicks are delivered frame-synchronously, so mirror the
  // toggle into controlled JS state before the native async "change" arrives.
  // The queued expected value keeps the async change from firing onChange twice.
  // Default off preserves the existing async change timing for other fixtures.
  const pendingNativeChanges: boolean[] = [];
  const handleClick = () => {
    const next = !read();
    pendingNativeChanges.push(next);
    sync(next);
  };
  const handleNativeChange = (e: EventPayload<boolean>) => {
    const next = Boolean(e.value);
    if (props.syncOnClick === true && pendingNativeChanges.length > 0 && pendingNativeChanges[0] === next) {
      pendingNativeChanges.shift();
      return;
    }
    pendingNativeChanges.length = 0;
    sync(next);
  };
  return (
    <SwitchBase
      style={props.style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      group
      checked={read}
      onClick={props.syncOnClick === true ? handleClick : undefined}
      onChange={handleNativeChange}
      key={props.key}
    >
      {renderChildren(props.children, state)}
    </SwitchBase>
  );
}
