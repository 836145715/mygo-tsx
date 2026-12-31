import { ButtonBase, Input, Row, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useStringControl, useValueControl } from "../hooks";
import { strOf } from "../../shared/reactive";

export interface HeadlessPasswordFieldProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  toggleStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  value?: Reactive<string>;
  defaultValue?: string;
  revealed?: Reactive<boolean>;
  defaultRevealed?: boolean;
  toggleLabel?: Reactive<string>;
  placeholder?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onRevealedChange?: (revealed: boolean) => void;
  /** Custom toggle content (UIArc supplies an eye icon). */
  toggle?: (revealed: () => boolean) => unknown;
}

/**
 * Masked credential field with a linked reveal toggle. The native TextInput
 * Password flag hides the value from rendering, copy/cut and assistive
 * technology; revealing flips it back without changing the text model. The
 * toggle is a pressed toggle button that keeps focus where it was.
 */
export function HeadlessPasswordField(props: HeadlessPasswordFieldProps = {}): unknown {
  const inputRef = createRef();
  const valueCtrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue,
    onChange: props.onChange,
  });
  const revealCtrl = useValueControl<boolean>({
    value: props.revealed,
    defaultValue: Boolean(props.defaultRevealed),
    onChange: props.onRevealedChange,
  });
  const revealed = () => Boolean(revealCtrl.read());
  const toggleLabel = () => {
    if (props.toggleLabel !== undefined) return strOf(props.toggleLabel);
    return "Show password";
  };
  return (
    <Row
      role="group"
      group
      style={props.style}
      hidden={props.hidden}
      key={props.key}
      onClick={() => inputRef.current?.focus()}
    >
      <Input
        {...ariaProps(props as Record<string, unknown>)}
        ref={inputRef}
        label={props.label}
        placeholder={props.placeholder}
        value={valueCtrl.read}
        password={() => !revealed()}
        disabled={props.disabled}
        style={props.inputStyle}
        onChange={(e: EventPayload) => valueCtrl.sync(e.value === undefined ? "" : String(e.value))}
        onFocusChange={props.onFocusChange}
      />
      <ButtonBase
        role="togglebutton"
        label={toggleLabel}
        keepFocus
        checked={revealed}
        style={props.toggleStyle}
        onClick={() => revealCtrl.sync(!revealed())}
      >
        {props.toggle ? (
          props.toggle(revealed)
        ) : (
          <Text style={{ noWrap: true }}>{() => (revealed() ? "Hide" : "Show")}</Text>
        )}
      </ButtonBase>
    </Row>
  );
}
