import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessInlineEdit,
  type HeadlessInlineEditProps,
} from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcInputFace, uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcInlineEditProps extends HeadlessInlineEditProps {}

/** UIArc inline edit: clickable value that swaps into an input and actions. */
export function UIArcInlineEdit(props: UIArcInlineEditProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 340 }),
    props.style
  );
  const displayButtonStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      w: "fill",
      minH: 32,
      px: 8,
      py: 6,
      radius: 8,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, borderColor: t().borderStrong },
      disabled: { opacity: 0.5, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.displayButtonStyle
  );
  const displayStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      noWrap: true,
    }),
    props.displayStyle
  );
  const inputStyle = mergeStyle(
    () => uiarcInputFace(t(), reduce(), { h: 34, minH: 34 }),
    props.inputStyle
  );
  const actionStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: 34,
      minH: 34,
      px: 12,
      radius: 9,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 500,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, borderColor: t().borderStrong },
      pressed: { bg: t().surfacePressed },
      disabled: { opacity: 0.5, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.actionStyle
  );
  return (
    <HeadlessInlineEdit
      {...props}
      style={style}
      displayButtonStyle={displayButtonStyle}
      displayStyle={displayStyle}
      inputStyle={inputStyle}
      actionStyle={actionStyle}
    />
  );
}
