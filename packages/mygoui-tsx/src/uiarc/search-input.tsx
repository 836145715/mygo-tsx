import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessInputGroup,
  type HeadlessInputGroupProps,
} from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcIconButton, uiarcInputFace, uiarcTheme } from "./styles";

export interface UIArcSearchInputProps extends HeadlessInputGroupProps {}

/** UIArc search input: search glyph, native search editor and clear action. */
export function UIArcSearchInput(props: UIArcSearchInputProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec =>
      uiarcInputFace(t(), reduce(), {
        direction: "horizontal",
        align: "center",
        gap: 8,
        px: 10,
      }),
    props.style
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      grow: 1,
      h: 34,
      minH: 34,
      px: 0,
      py: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      placeholderColor: t().textMuted,
      fontSize: TypeScale.sm,
      cursor: "text",
    }),
    props.inputStyle
  );
  const addonStyle = mergeStyle(
    (): StyleSpec => ({ fg: t().textMuted, shrink: 0, noWrap: true }),
    props.addonStyle
  );
  const actionStyle = mergeStyle(
    () =>
      uiarcIconButton(t(), reduce(), {
        w: 24,
        h: 24,
        minW: 24,
        minH: 24,
      }),
    props.actionStyle
  );
  return (
    <HeadlessInputGroup
      {...props}
      search={props.search === undefined ? true : props.search}
      clearable={props.clearable === undefined ? true : props.clearable}
      clearLabel={props.clearLabel || "Clear search"}
      style={style}
      inputStyle={inputStyle}
      addonStyle={addonStyle}
      actionStyle={actionStyle}
      prefix={
        props.prefix !== undefined ? (
          props.prefix
        ) : (
          <UIArcIcon name="Search" size={14} tone="muted" />
        )
      }
    />
  );
}
