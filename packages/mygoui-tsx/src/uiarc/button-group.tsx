import { Column, Row } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { mergeStyle } from "../shared/style";
import type { ComponentBaseProps } from "../types";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcButtonGroupProps extends ComponentBaseProps {
  orientation?: "horizontal" | "vertical";
  wrap?: boolean;
  gap?: number;
  children?: unknown;
}

/** UIArc button group: named row/column grouping related action buttons. */
export function UIArcButtonGroup(props: UIArcButtonGroupProps = {}): unknown {
  const { reduce } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const gap = props.gap === undefined ? 8 : props.gap;
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: orientation === "vertical" ? "vertical" : "horizontal",
      align: orientation === "vertical" ? "start" : "center",
      gap,
      w: "fit",
      alignSelf: "start",
      wrap: props.wrap === undefined ? orientation === "horizontal" : props.wrap,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const common = {
    role: "group",
    label: props.label,
    disabled: props.disabled,
    hidden: props.hidden,
    key: props.key,
    style,
  };
  if (orientation === "vertical") {
    return <Column {...common}>{props.children}</Column>;
  }
  return <Row {...common}>{props.children}</Row>;
}
