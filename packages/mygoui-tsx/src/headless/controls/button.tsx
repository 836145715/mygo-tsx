import { ButtonBase } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { controlMotion, mergeStyle } from "../../shared/style";

export interface HeadlessButtonProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
  onClick?: (event: EventPayload) => void;
}

/** Unstyled activation target with a persistent label and Enter/Space/click support. */
export function HeadlessButton(props: HeadlessButtonProps = {}): unknown {
  const style = mergeStyle(
    () => ({
      w: "fit",
      h: "fit",
      shrink: 0,
      animate: controlMotion(),
    }),
    props.style
  );
  return (
    <ButtonBase
      style={style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      onClick={props.onClick}
      key={props.key}
    >
      {props.children}
    </ButtonBase>
  );
}
