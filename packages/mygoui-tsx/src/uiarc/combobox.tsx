import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessCombobox,
  type HeadlessComboboxProps,
} from "../headless/pickers/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { uiarcInputFace, uiarcPanelFace, uiarcRowFace } from "./styles";

export interface UIArcComboboxProps extends HeadlessComboboxProps {}

/** UIArc combobox: editable input over a filtered listbox panel. */
export function UIArcCombobox(props: UIArcComboboxProps): unknown {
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
  const emptyStyle = mergeStyle(
    () => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      px: 10,
      py: 8,
      noWrap: true,
    }),
    props.emptyStyle
  );
  return (
    <HeadlessCombobox
      {...props}
      style={style}
      inputStyle={inputStyle}
      listStyle={listStyle}
      optionStyle={optionStyle}
      emptyStyle={emptyStyle}
    />
  );
}
