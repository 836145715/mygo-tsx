import { ButtonBase, Column, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessFormProps extends AriaProps {
  label: Reactive<string>;
  children?: unknown;
  submitLabel?: Reactive<string>;
  onSubmit?: () => void;
  status?: Reactive<string>;
  statusRole?: "status" | "alert";
  style?: StyleSpec | (() => StyleSpec);
  submitStyle?: StyleSpec | (() => StyleSpec);
  statusStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  /** Custom submit renderer (UIArc passes a styled button). */
  submit?: (submit: () => void, label: () => string) => unknown;
}

/**
 * Form region (role=form) owning submission intent and readable status.
 * Submission controls and live status render only when configured, matching
 * the reference UIArc.Form composition model.
 */
export function HeadlessForm(props: HeadlessFormProps): unknown {
  const hasSubmit =
    props.submit !== undefined ||
    props.submitLabel !== undefined ||
    props.onSubmit !== undefined;
  const label = () => strOf(props.submitLabel || "Submit");
  const submit = () => {
    if (props.disabled !== undefined && Boolean(readReactive(props.disabled))) {
      return;
    }
    if (props.onSubmit) props.onSubmit();
  };
  const defaultButton = () => (
    <ButtonBase
      role="button"
      label={label}
      disabled={props.disabled}
      style={props.submitStyle}
      onClick={submit}
    >
      <Text>{label}</Text>
    </ButtonBase>
  );
  return (
    <Column
      {...ariaProps(props)}
      role="form"
      label={props.label}
      style={props.style}
      hidden={props.hidden}
    >
      {props.children}
      {hasSubmit ? (props.submit ? props.submit(submit, label) : defaultButton()) : null}
      <Show when={() => props.status !== undefined && strOf(props.status) !== ""}>
        <Text role={props.statusRole || "status"} style={props.statusStyle}>
          {() => (props.status === undefined ? "" : strOf(props.status))}
        </Text>
      </Show>
    </Column>
  );
}
