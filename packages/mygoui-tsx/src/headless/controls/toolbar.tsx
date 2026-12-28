import { Column, Row } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { mergeStyle } from "../utils";

export interface HeadlessToolbarProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  orientation?: "horizontal" | "vertical";
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  /** Accepted for API parity; MyGo FocusGroup currently wraps by default. */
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
    animate: { colors: true },
  });
  const common = {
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

// Export a convenience namespace object for <Headless.Button> style use in
// plain TSX if desired (JSX member expressions call the functions directly).
