import { ButtonBase, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, StyleSpec } from "@mygo-tsx/core";
import { HeadlessTooltip, type HeadlessTooltipProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcPanelFace, uiarcTheme } from "./styles";

export interface UIArcTooltipProps extends HeadlessTooltipProps {}

/** UIArc tooltip: compact dark-on-surface hint anchored to a subtle trigger. */
export function UIArcTooltip(props: UIArcTooltipProps): unknown {
  const { t, reduce } = uiarcTheme();
  const panelStyle = mergeStyle(
    (): StyleSpec =>
      uiarcPanelFace(t(), reduce(), {
        p: 8,
        px: 10,
        gap: 0,
        radius: 9,
        maxW: 260,
        shadow: t().shadows.raised,
      }),
    props.panelStyle
  );
  const textStyle = mergeStyle(
    () => ({
      fg: t().textSecondary,
      fontSize: 12.5,
      lineHeight: 1.4,
      noWrap: false,
    }),
    props.textStyle
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: 34,
      minH: 34,
      px: 10,
      gap: 6,
      radius: 9,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      fontWeight: 500,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, fg: t().foreground },
      animate: uiarcMotion(reduce()),
    }),
    props.triggerStyle
  );
  const triggerLabel = () => strOf(props.label || "Show hint");
  const renderTrigger = (state: { open: () => boolean; show: () => void; hide: () => void }) => (
    <ButtonBase
      label={triggerLabel}
      role="button"
      disabled={props.disabled}
      style={triggerStyle}
      onFocusChange={(e: EventPayload) => {
        if (e.value) state.show();
        else state.hide();
      }}
      onClick={state.show}
    >
      <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
        <UIArcIcon name="Info" size={14} tone="muted" />
        <Text style={{ noWrap: true }}>{triggerLabel}</Text>
      </Row>
    </ButtonBase>
  );
  return (
    <HeadlessTooltip
      {...props}
      style={mergeStyle((): StyleSpec => ({ position: "relative", w: "fit" }), props.style)}
      panelStyle={panelStyle}
      textStyle={textStyle}
      renderTrigger={props.renderTrigger || renderTrigger}
    />
  );
}
