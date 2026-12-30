import { Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessMultiSelect,
  type HeadlessMultiSelectProps,
  type MultiSelectOptionRenderState,
  type MultiSelectTriggerState,
} from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcPanelFace, uiarcRowFace, uiarcTheme } from "./styles";

export interface UIArcMultiSelectProps extends HeadlessMultiSelectProps {}

/** UIArc multi-select: input-like trigger and checkable listbox options. */
export function UIArcMultiSelect(props: UIArcMultiSelectProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 300, gap: 4 }),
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
    (): StyleSpec =>
      uiarcPanelFace(t(), reduce(), {
        p: 4,
        gap: 2,
        radius: 12,
        shadow: t().shadows.raised,
      }),
    props.listStyle
  );
  const optionStyle = mergeStyle(
    (): StyleSpec =>
      uiarcRowFace(t(), reduce(), {
        direction: "horizontal",
        align: "center",
        gap: 8,
      }),
    props.optionStyle
  );
  const renderTrigger =
    props.renderTrigger ||
    ((state: MultiSelectTriggerState) => (
      <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }}>
        <Text
          style={() => ({
            fg: state.summary() ? t().foreground : t().textMuted,
            fontSize: TypeScale.sm,
            noWrap: true,
            grow: 1,
            minW: 0,
          })}
        >
          {() => state.summary() || state.placeholder()}
        </Text>
        <UIArcIcon
          name="ChevronDown"
          size={15}
          tone="muted"
          style={() => ({
            rotate: state.open() ? 180 : 0,
            animate: { duration: reduce() ? -1 : 140, easing: "easeOut", pose: true },
          })}
        />
      </Row>
    ));
  const renderOption =
    props.renderOption ||
    ((option: string, state: MultiSelectOptionRenderState) => (
      <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill" }}>
        <Row
          style={() => ({
            w: 16,
            h: 16,
            radius: 4,
            align: "center",
            justify: "center",
            shrink: 0,
            borderWidth: 1,
            borderColor: state.selected() ? t().accent : t().textMuted,
            bg: state.selected() ? t().accent : "#00000000",
            animate: uiarcMotion(reduce()),
          })}
        >
          {state.selected() ? <UIArcIcon name="Check" size={11} tone="accentForeground" /> : null}
        </Row>
        <Text style={{ fg: t().foreground, fontSize: TypeScale.sm, noWrap: true }}>
          {option}
        </Text>
      </Row>
    ));
  return (
    <HeadlessMultiSelect
      {...props}
      style={style}
      triggerStyle={triggerStyle}
      listStyle={listStyle}
      optionStyle={optionStyle}
      renderTrigger={renderTrigger}
      renderOption={renderOption}
    />
  );
}
