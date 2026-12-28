import { HeadlessInput, type HeadlessInputProps } from "../headless/inputs/index";
import { boolOf, mergeStyle, tokensOf } from "../headless/utils";
import { uiarcInputFace } from "./styles";
import type { StyleSpec } from "@mygo-tsx/core";

export interface UIArcInputProps extends HeadlessInputProps {}

/** UIArc single-line / multiline input face built on HeadlessInput. */
export function UIArcInput(props: UIArcInputProps = {}): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => {
      const base = uiarcInputFace(t(), reduce());
      if (props.multiline !== undefined && boolOf(props.multiline)) {
        return {
          ...base,
          h: "fit",
          minH: 84,
          py: 8,
          lineHeight: 1.45,
          noWrap: false,
        };
      }
      return base;
    },
    props.style
  );
  return <HeadlessInput {...props} style={style} />;
}
