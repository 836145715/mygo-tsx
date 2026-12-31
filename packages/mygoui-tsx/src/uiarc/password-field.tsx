import { Icon } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessPasswordField,
  type HeadlessPasswordFieldProps,
} from "../headless/inputs/index";
import { useFieldContext } from "../shared/field-context";
import { boolOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { Radii } from "../theme";
import { uiarcReduce } from "./controls-helpers";
import { UIARC_ICONS } from "./icons";
import {
  shellIconButtonFace,
  uiarcShellBoxFace,
  uiarcShellEditorStyle,
} from "./inputs-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcPasswordFieldProps extends HeadlessPasswordFieldProps {}

/** UIArc password field: 44/r18 shell with 30px r12 eye reveal toggle. */
export function UIArcPasswordField(props: UIArcPasswordFieldProps = {}): unknown {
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
        pr: 6,
        pl: 12,
        py: 0,
        gap: 6,
      }),
    props.style
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => uiarcShellEditorStyle(t(), { px: 0, py: 0 }),
    props.inputStyle
  );
  const toggleStyle = mergeStyle(
    (): StyleSpec => {
      const red = uiarcReduce(reduce);
      return shellIconButtonFace(t(), red, {
        w: 30,
        h: 30,
        minW: 30,
        minH: 30,
        radius: Radii.control - 6,
        pressed: {
          bg: t().surfaceMuted,
          fg: t().foreground,
          scale: red ? 1 : 0.94,
        },
        checked: { fg: t().foreground },
        animate: red
          ? { duration: -1, colors: true, pose: true, shadow: true }
          : {
              spring: { duration: 260, bounce: 0 },
              colors: true,
              pose: true,
              shadow: true,
            },
      });
    },
    props.toggleStyle
  );
  const toggle =
    props.toggle ||
    ((revealed: () => boolean) => (
      <Icon
        svg={() => (revealed() ? UIARC_ICONS.EyeOff : UIARC_ICONS.Eye)}
        accessHidden
        contentTransition={{ animation: { spring: { duration: 260, bounce: 0 } } }}
        style={{ w: 16, h: 16, shrink: 0 }}
      />
    ));
  return (
    <HeadlessPasswordField
      {...props}
      invalid={invalid}
      style={style}
      inputStyle={inputStyle}
      toggleStyle={toggleStyle}
      toggle={toggle}
      onFocusChange={(e) => {
        if (e.value === false) field.touch();
        if (props.onFocusChange) props.onFocusChange(e);
      }}
    />
  );
}
