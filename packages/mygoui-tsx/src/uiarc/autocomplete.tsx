import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessAutocomplete,
  type HeadlessAutocompleteProps,
} from "../headless/pickers/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { uiarcInputFace, uiarcPanelFace, uiarcRowFace } from "./styles";

export interface UIArcAutocompleteProps extends HeadlessAutocompleteProps {}

/** UIArc autocomplete: free-text editor with filtered suggestion panel. */
export function UIArcAutocomplete(props: UIArcAutocompleteProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 300, gap: 4 }),
    props.style
  );
  const inputStyle = mergeStyle(
    () => uiarcInputFace(t(), reduce()),
    props.inputStyle
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcPanelFace(t(), reduce()),
      p: 4,
      gap: 2,
      radius: 12,
      shadow: t().shadows.raised,
    }),
    props.listStyle
  );
  const optionStyle = mergeStyle(
    () => uiarcRowFace(t(), reduce()),
    props.optionStyle
  );
  return (
    <HeadlessAutocomplete
      {...props}
      style={style}
      inputStyle={inputStyle}
      listStyle={listStyle}
      optionStyle={optionStyle}
    />
  );
}
