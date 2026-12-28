import { Column, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessPasswordField,
  type HeadlessPasswordFieldProps,
} from "../headless/inputs/index";
import { mergeStyle, strOf, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { UIArcIcon, UIARC_ICONS } from "./icons";
import { uiarcIconButton, uiarcMotion } from "./styles";

export interface UIArcPasswordFieldProps extends HeadlessPasswordFieldProps {}

/** UIArc password field: masked editor with a ghost eye reveal toggle. */
export function UIArcPasswordField(props: UIArcPasswordFieldProps = {}): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 0,
      direction: "horizontal",
      align: "center",
      h: 38,
      minH: 38,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      pr: 3,
      hover: { borderColor: t().borderStrong },
      animate: uiarcMotion(reduce()),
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
      px: 11,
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
  const toggleStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcIconButton(t(), reduce()),
    }),
    props.toggleStyle
  );
  const toggle =
    props.toggle ||
    ((revealed: () => boolean) => (
      <UIArcIcon
        svg={() => (revealed() ? UIARC_ICONS.EyeOff : UIARC_ICONS.Eye)}
        size={16}
        tone="muted"
      />
    ));
  const field = (
    <HeadlessPasswordField
      {...props}
      style={style}
      inputStyle={inputStyle}
      toggleStyle={toggleStyle}
      toggle={toggle}
    />
  );
  const label = () => strOf(props.label);
  return (
    <Column style={{ w: "fill", minW: 0, gap: 6 }}>
      {props.label !== undefined ? (
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: 13,
            fontWeight: TypeScale.labelWeight,
            noWrap: true,
          })}
        >
          {label}
        </Text>
      ) : null}
      {field}
    </Column>
  );
}
