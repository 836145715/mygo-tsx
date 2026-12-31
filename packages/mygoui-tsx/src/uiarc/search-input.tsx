import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessInputGroup,
  type HeadlessInputGroupProps,
} from "../headless/inputs/index";
import { useFieldContext } from "../shared/field-context";
import { boolOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { uiarcReduce } from "./controls-helpers";
import { UIArcIcon } from "./icons";
import {
  shellIconButtonFace,
  uiarcShellBoxFace,
  uiarcShellEditorStyle,
} from "./inputs-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcSearchInputProps extends HeadlessInputGroupProps {}

/** UIArc search input: 44/r18 shell, 15px search glyph and 24px pill clear ("Clear"). */
export function UIArcSearchInput(props: UIArcSearchInputProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const field = useFieldContext();
  const invalid = (): boolean => {
    if (props.invalid !== undefined) return boolOf(props.invalid);
    return field.invalid();
  };
  const style = mergeStyle(
    (): StyleSpec =>
      uiarcShellBoxFace(t(), uiarcReduce(reduce), field.invalid(), {
        direction: "horizontal",
        align: "center",
        px: 12,
        py: 0,
        gap: 8,
      }),
    props.style
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => uiarcShellEditorStyle(t()),
    props.inputStyle
  );
  const addonStyle = mergeStyle(
    (): StyleSpec => ({ fg: t().textMuted, shrink: 0, noWrap: true }),
    props.addonStyle
  );
  const actionStyle = mergeStyle(
    (): StyleSpec =>
      shellIconButtonFace(t(), uiarcReduce(reduce), {
        w: 24,
        h: 24,
        minW: 24,
        minH: 24,
        radius: 9999,
        hitSlop: 4,
      }),
    props.actionStyle
  );
  const prefix =
    props.prefix !== undefined
      ? props.prefix
      : (read: () => string) => (
        <UIArcIcon
          name="Search"
          size={15}
          accessHidden
          style={() => ({
            fg: read() !== "" ? t().foreground : t().textMuted,
            groupFocusWithin: { fg: t().foreground },
          })}
        />
      );
  return (
    <HeadlessInputGroup
      {...props}
      search={props.search === undefined ? true : props.search}
      clearable={props.clearable === undefined ? true : props.clearable}
      clearLabel={props.clearLabel || "Clear"}
      clearContent={<UIArcIcon name="X" size={14} accessHidden />}
      invalid={invalid}
      style={style}
      inputStyle={inputStyle}
      addonStyle={addonStyle}
      actionStyle={actionStyle}
      prefix={prefix}
      onFocusChange={(e) => {
        if (e.value === false) field.touch();
        if (props.onFocusChange) props.onFocusChange(e);
      }}
    />
  );
}
