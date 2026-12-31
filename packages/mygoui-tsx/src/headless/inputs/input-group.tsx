import { ButtonBase, Input, Row, Show, Text, createRef } from "@mygo-tsx/core";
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
  readOnly?: Reactive<boolean>;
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
 * the clear button appears only while a clearable field has content and keeps
 * focus in the editor while clearing.
 */
export function HeadlessInputGroup(props: HeadlessInputGroupProps = {}): unknown {
  const ctrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue,
    onChange: props.onChange,
  });
  const inputRef = createRef();
  const clearLabel = () => strOf(props.clearLabel || "Clear");
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const readOnly = () => Boolean(readReactive(props.readOnly, false));
  const isSearch = () => props.search === undefined || Boolean(readReactive(props.search, false));
  const showClear = (): boolean => Boolean(props.clearable) && ctrl.read() !== "";
  const clear = () => {
    if (disabled() || readOnly()) return;
    inputRef.current?.focus();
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
      role="group"
      group={props.group === undefined ? true : props.group}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
      onClick={() => inputRef.current?.focus()}
    >
      {props.prefix !== undefined ? renderAddon(props.prefix) : null}
      <Input
        {...ariaProps(props as Record<string, unknown>)}
        ref={inputRef}
        label={props.label}
        placeholder={props.placeholder}
        value={ctrl.read}
        search={props.search}
        readOnly={props.readOnly}
        disabled={props.disabled}
        style={props.inputStyle}
        onChange={(e: EventPayload) => ctrl.sync(e.value === undefined ? "" : String(e.value))}
        onSubmit={(e: EventPayload) => {
          if (props.onSubmit) props.onSubmit(String(e.value === undefined ? ctrl.read() : e.value));
        }}
        onKeyDown={(e: EventPayload) => {
          const mods = Array.isArray(e.mods) ? (e.mods as unknown[]) : [];
          if (
            String(e.key || "").toLowerCase() === "escape" &&
            mods.length === 0 &&
            isSearch() &&
            !disabled() &&
            !readOnly() &&
            ctrl.read() !== ""
          ) {
            ctrl.sync("");
            if (e.preventDefault) e.preventDefault();
            else if (e.consume) e.consume();
            return true;
          }
          return props.onKeyDown ? props.onKeyDown(e) : undefined;
        }}
        onFocusChange={props.onFocusChange}
      />
      {props.suffix !== undefined ? renderAddon(props.suffix) : null}
      {props.clearable ? (
        <Show when={showClear}>
          <ButtonBase
            label={clearLabel}
            keepFocus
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
