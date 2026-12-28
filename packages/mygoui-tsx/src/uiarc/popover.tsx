import { Column, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { HeadlessPopover, type HeadlessPopoverProps } from "../headless/overlays/index";
import { mergeStyle, strOf, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { uiarcMotion, uiarcPanelFace } from "./styles";

export interface UIArcPopoverProps extends HeadlessPopoverProps {
  title?: Reactive<string>;
  bodyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc popover: anchored floating surface with a styled text trigger. */
export function UIArcPopover(props: UIArcPopoverProps = {}): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcPanelFace(t(), reduce()),
      p: 14,
      gap: 8,
      minW: 180,
      maxW: 320,
      radius: 14,
      shadow: t().shadows.raised,
    }),
    props.style
  );
  const anchorStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: 36,
      minH: 36,
      px: 12,
      gap: 6,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 500,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, borderColor: t().borderStrong },
      pressed: { bg: t().surfacePressed },
      animate: uiarcMotion(reduce()),
    }),
    props.anchorStyle
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 600,
      noWrap: true,
    }),
    props.titleStyle
  );
  const bodyStyle = mergeStyle(
    () => ({
      w: "fill",
      minW: 0,
      gap: 8,
    }),
    props.bodyStyle
  );
  return (
    <HeadlessPopover
      {...props}
      style={panelStyle}
      anchorStyle={anchorStyle}
      anchor={props.anchor !== undefined ? props.anchor : props.label !== undefined ? undefined : "Open popover"}
    >
      <Column style={bodyStyle}>
        <Show when={() => props.title !== undefined}>
          <Text style={titleStyle}>{() => (props.title === undefined ? "" : strOf(props.title))}</Text>
        </Show>
        {props.children}
      </Column>
    </HeadlessPopover>
  );
}
