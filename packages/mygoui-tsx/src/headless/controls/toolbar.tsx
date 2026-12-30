import { Column, Row } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { mergeStyle } from "../../shared/style";

export interface HeadlessToolbarProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  orientation?: "horizontal" | "vertical";
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  noLoop?: boolean;
  children?: unknown;
}

/** Toolbar container: RoleToolbar, one Tab stop, arrow/Home/End roving focus. */
export function HeadlessToolbar(props: HeadlessToolbarProps = {}): unknown {
  const orientation = props.orientation || "horizontal";
  const baseStyle = (): StyleSpec => ({
    direction: orientation === "vertical" ? "vertical" : "horizontal",
    align: "center",
    gap: 4,
  });
  const common = {
    ...ariaProps(props as Record<string, unknown>),
    role: "toolbar",
    orientation,
    focusGroup: orientation,
    label: props.label,
    disabled: props.disabled,
    hidden: props.hidden,
    style: mergeStyle(baseStyle, props.style),
    key: props.key,
  };
  if (orientation === "vertical") {
    return <Column {...common}>{props.children}</Column>;
  }
  return <Row {...common}>{props.children}</Row>;
}
