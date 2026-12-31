import { CheckboxBase } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useValueControl } from "../hooks";
import type { HeadlessCheckState, HeadlessTriStateControlState } from "../types";
import { isDisabled } from "../../shared/reactive";
import { renderTriStateChildren } from "../../shared/render";

export interface HeadlessTriStateCheckboxProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  state?: Reactive<HeadlessCheckState>;
  defaultValue?: HeadlessCheckState;
  onChange?: (state: HeadlessCheckState) => void;
  children?: unknown;
}

/** Tri-state checkbox: off -> on -> off and mixed -> on, RoleCheckBox with aria-checked=mixed. */
export function HeadlessTriStateCheckbox(
  props: HeadlessTriStateCheckboxProps = {}
): unknown {
  const { read: readState, sync } = useValueControl<HeadlessCheckState>({
    value: props.state,
    defaultValue: props.defaultValue || "off",
    onChange: props.onChange,
    onChangePolicy: "delegate",
    normalize: (raw) => (raw === "on" || raw === "mixed" ? raw : "off"),
  });
  const read = (): boolean => readState() === "on";
  const mixed = (): boolean => readState() === "mixed";
  const state: HeadlessTriStateControlState = {
    checked: read,
    mixed,
    disabled: () => isDisabled(props),
    state: readState,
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
      mixed={mixed}
      onChange={(e: EventPayload<boolean>) => {
        // MyGo CheckboxStateBase activates mixed -> on and on -> off; the
        // boolean checked binding mirrors that cycle.
        sync(Boolean(e.value) ? "on" : "off");
      }}
    >
      {renderTriStateChildren(props.children, state)}
    </CheckboxBase>
  );
}
