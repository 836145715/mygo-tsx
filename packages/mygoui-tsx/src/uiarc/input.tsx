import { HeadlessInput, type HeadlessInputProps } from "../headless/inputs/index";
import { boolOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { uiarcInputFace, uiarcTheme } from "./styles";
import type { StyleSpec } from "@mygo-tsx/core";

export interface UIArcInputProps extends HeadlessInputProps {}

/** UIArc single-line / multiline input face built on HeadlessInput. */
export function UIArcInput(props: UIArcInputProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const multiline = (): boolean => props.multiline !== undefined && boolOf(props.multiline);
  const style = mergeStyle(
    (): StyleSpec =>
      uiarcInputFace(
        t(),
        reduce(),
        multiline() ? { h: "fit", minH: 84, py: 8, lineHeight: 1.45, noWrap: false } : undefined
      ),
    props.style
  );
  return <HeadlessInput {...props} style={style} />;
}
