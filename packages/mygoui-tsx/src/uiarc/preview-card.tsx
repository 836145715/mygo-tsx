import { Column } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessPreviewCard,
  type HeadlessPreviewCardProps,
} from "../headless/overlays/index";
import { mergeStyle, strOf, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { UIArcButton } from "./button";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcPanelFace } from "./styles";

export interface UIArcPreviewCardProps extends HeadlessPreviewCardProps {}

/** UIArc preview card: compact trigger that expands an anchored detail card. */
export function UIArcPreviewCard(props: UIArcPreviewCardProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcPanelFace(t(), reduce()),
      p: 14,
      gap: 6,
      minW: 220,
      maxW: 300,
      radius: 14,
      shadow: t().shadows.floating,
      borderWidth: 1,
      borderColor: t().border,
    }),
    props.panelStyle
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      h: 36,
      minH: 36,
      px: 13,
      radius: 10,
      fontSize: TypeScale.sm,
    }),
    props.triggerStyle
  );
  const renderTrigger = (state: { open: () => boolean; toggle: () => void }) => (
    <UIArcButton
      label={props.triggerLabel}
      text={() => strOf(props.triggerLabel)}
      variant="secondary"
      style={triggerStyle}
      trailing={
        <UIArcIcon
          name="ChevronDown"
          size={14}
          tone="muted"
          style={() => ({
            rotate: state.open() ? 180 : 0,
            animate: { duration: reduce() ? 0 : 140, easing: "easeOut", pose: true },
          })}
        />
      }
      onClick={state.toggle}
    />
  );
  return (
    <HeadlessPreviewCard
      {...props}
      style={mergeStyle((): StyleSpec => ({ position: "relative", w: "fit" }), props.style)}
      panelStyle={panelStyle}
      renderTrigger={props.renderTrigger || renderTrigger}
    >
      <Column style={{ w: "fill", minW: 0, gap: 6 }}>{props.children}</Column>
    </HeadlessPreviewCard>
  );
}
