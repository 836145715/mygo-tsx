import { CheckboxBase, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import type { HeadlessCheckState, HeadlessTriStateControlState } from "../types";
import { isDisabled, isSignalLike, readReactive } from "../../shared/reactive";
import { renderTriStateChildren } from "../../shared/render";

export interface HeadlessTriStateCheckboxProps {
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
  const internal = signal<HeadlessCheckState>(props.defaultValue || "off");
  const controlled = props.state !== undefined;
  const source = props.state;
  const tick = signal(0);
  const readState = (): HeadlessCheckState => {
    tick.get();
    if (controlled) {
      const v = readReactive<HeadlessCheckState>(source as any, "off");
      return v === "on" || v === "mixed" ? v : "off";
    }
    return internal.get();
  };
  const read = (): boolean => readState() === "on";
  const mixed = (): boolean => readState() === "mixed";
  const write = (next: HeadlessCheckState): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<HeadlessCheckState>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const state: HeadlessTriStateControlState = {
    checked: read,
    mixed,
    disabled: () => isDisabled(props),
    state: readState,
  };
  return (
    <CheckboxBase
      style={props.style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      checked={read}
      mixed={mixed}
      onChange={(e: EventPayload<boolean>) => {
        // MyGo CheckboxStateBase activates mixed -> on and on -> off; the
        // boolean checked binding mirrors that cycle.
        write(Boolean(e.value) ? "on" : "off");
        tick.update((n) => n + 1);
      }}
      key={props.key}
    >
      {renderTriStateChildren(props.children, state)}
    </CheckboxBase>
  );
}
