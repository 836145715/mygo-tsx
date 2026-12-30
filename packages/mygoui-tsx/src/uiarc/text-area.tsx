import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessInput, type HeadlessInputProps } from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { uiarcInputFace, uiarcTheme } from "./styles";

export interface UIArcTextAreaProps extends HeadlessInputProps {}

/** UIArc text area: multiline native editor with comfortable line height. */
export function UIArcTextArea(props: UIArcTextAreaProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec =>
      uiarcInputFace(t(), reduce(), {
        h: "fit",
        minH: 88,
        py: 8,
        lineHeight: 1.45,
        noWrap: false,
      }),
    props.style
  );
  return (
    <HeadlessInput
      {...props}
      multiline={props.multiline === undefined ? true : props.multiline}
      rows={props.rows === undefined ? 3 : props.rows}
      style={style}
    />
  );
}
