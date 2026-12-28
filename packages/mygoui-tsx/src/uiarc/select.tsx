import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessSelect,
  type HeadlessSelectProps,
  type SelectTriggerState,
} from "../headless/pickers/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { UIArcIcon, UIARC_ICONS } from "./icons";
import { uiarcMotion, uiarcPanelFace, uiarcRowFace } from "./styles";
import { Row, Text } from "@mygo-tsx/core";

export interface UIArcSelectProps extends HeadlessSelectProps {}

/** UIArc select: input-like trigger, rotating chevron and floating listbox. */
export function UIArcSelect(props: UIArcSelectProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 280, gap: 0, position: "relative" }),
    props.style
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      w: "fill",
      minW: 0,
      h: 38,
      minH: 38,
      px: 11,
      gap: 8,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      fontSize: TypeScale.sm,
      cursor: "pointer",
      hover: { borderColor: t().borderStrong },
      disabled: { opacity: 0.5, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.triggerStyle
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
    (): StyleSpec => ({
      ...uiarcRowFace(t(), reduce()),
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
    }),
    props.optionStyle
  );
  const renderTrigger = (state: SelectTriggerState) => (
    <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }}>
      <Text
        style={() => ({
          fg: state.value() ? t().foreground : t().textMuted,
          fontSize: TypeScale.sm,
          noWrap: true,
          grow: 1,
          minW: 0,
        })}
      >
        {() => state.value() || state.placeholder()}
      </Text>
      <UIArcIcon
        name="ChevronDown"
        size={15}
        tone="muted"
        style={() => ({
          rotate: state.open() ? 180 : 0,
          animate: { duration: reduce() ? 0 : 140, easing: "easeOut", pose: true },
        })}
      />
    </Row>
  );
  return (
    <HeadlessSelect
      {...props}
      style={style}
      triggerStyle={triggerStyle}
      listStyle={listStyle}
      optionStyle={optionStyle}
      renderTrigger={props.renderTrigger || renderTrigger}
    />
  );
}
