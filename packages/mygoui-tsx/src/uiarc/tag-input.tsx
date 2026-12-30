import { ButtonBase, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessTagInput, type HeadlessTagInputProps } from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcIconButton, uiarcInputFace, uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcTagInputProps extends HeadlessTagInputProps {}

/** UIArc tag input: pill tags inside a bordered field with remove actions. */
export function UIArcTagInput(props: UIArcTagInputProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 360, gap: 6, align: "start" }),
    props.style
  );
  const fieldStyle = mergeStyle(
    (): StyleSpec =>
      uiarcInputFace(t(), reduce(), {
        direction: "horizontal",
        align: "center",
        h: "fit",
        minH: 38,
        py: 4,
        px: 8,
        gap: 6,
      }),
    props.fieldStyle
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 80,
      grow: 1,
      h: 30,
      minH: 30,
      px: 4,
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
  const tagsStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      wrap: true,
      w: "fill",
      minW: 0,
    }),
    props.tagsStyle
  );
  const tagStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 4,
      px: 8,
      py: 3,
      radius: 8,
      bg: t().accentSubtle,
      borderWidth: 1,
      borderColor: t().accentBorder,
      animate: uiarcMotion(reduce()),
    }),
    props.tagStyle
  );
  const tagTextStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.xs,
      fontWeight: 500,
      noWrap: true,
    }),
    props.tagTextStyle
  );
  const removeStyle = mergeStyle(
    () => uiarcIconButton(t(), reduce(), { w: 18, h: 18, minW: 18, minH: 18, radius: 5 }),
    props.removeStyle
  );
  const renderTag =
    props.renderTag ||
    ((tag: string, remove: () => void) => (
      <Row style={tagStyle}>
        <Text style={tagTextStyle}>{tag}</Text>
        <ButtonBase label={"Remove " + tag} style={removeStyle} onClick={remove}>
          <UIArcIcon name="X" size={10} tone="muted" />
        </ButtonBase>
      </Row>
    ));
  return (
    <HeadlessTagInput
      {...props}
      style={style}
      fieldStyle={fieldStyle}
      inputStyle={inputStyle}
      tagsStyle={tagsStyle}
      tagStyle={tagStyle}
      tagTextStyle={tagTextStyle}
      removeStyle={removeStyle}
      renderTag={renderTag}
    />
  );
}
