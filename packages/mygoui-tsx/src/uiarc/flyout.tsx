import { ButtonBase, Column, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import { HeadlessPopover, type HeadlessPopoverProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcAnchorFace, uiarcMotion, uiarcPanelFace, uiarcTheme } from "./styles";

export interface UIArcFlyoutProps extends Omit<HeadlessPopoverProps, "children"> {
  triggerLabel?: Reactive<string>;
  title?: Reactive<string>;
  description?: Reactive<string>;
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  bodyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}

/** UIArc flyout: anchored side panel with rich content and a close action. */
export function UIArcFlyout(props: UIArcFlyoutProps): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const anchorLabel = (): string => {
    if (props.anchor !== undefined) return strOf(props.anchor);
    if (props.triggerLabel !== undefined) return strOf(props.triggerLabel);
    return "Open flyout";
  };
  const panelLabel = (): string => {
    if (props.title !== undefined) return strOf(props.title);
    if (props.label !== undefined) return strOf(props.label);
    return anchorLabel();
  };
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close" : s;
  };
  const panelStyle = mergeStyle(
    (): StyleSpec =>
      uiarcPanelFace(t(), reduce(), {
        p: 16,
        gap: 10,
        minW: 260,
        maxW: 360,
        radius: 14,
        shadow: t().shadows.floating,
        borderWidth: 1,
        borderColor: t().border,
      }),
    props.style
  );
  const anchorStyle = mergeStyle(
    (): StyleSpec => uiarcAnchorFace(t(), reduce()),
    props.anchorStyle
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: TypeScale.base,
      fontWeight: 600,
      grow: 1,
      noWrap: false,
    }),
    props.titleStyle
  );
  const descriptionStyle = mergeStyle(
    () => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      lineHeight: 1.5,
      noWrap: false,
    }),
    props.descriptionStyle
  );
  const closeStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: 28,
      minH: 28,
      px: 9,
      radius: 8,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      fontSize: 12,
      fontWeight: 500,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      animate: uiarcMotion(reduce()),
    }),
    props.closeStyle
  );
  const bodyStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 8 }),
    props.bodyStyle
  );
  const showClose = props.showClose !== false;
  return (
    <HeadlessPopover
      {...props}
      anchor={anchorLabel}
      label={panelLabel}
      role="dialog"
      open={ctrl.read}
      defaultOpen={undefined}
      onOpenChange={(open: boolean) => ctrl.sync(open)}
      placement={props.placement || "right"}
      style={panelStyle}
      anchorStyle={anchorStyle}
    >
      <Column style={bodyStyle}>
        {props.title !== undefined || showClose ? (
          <Row
            style={() => ({
              direction: "horizontal",
              align: "center",
              justify: props.title !== undefined ? "start" : "end",
              gap: 8,
              w: "fill",
              minW: 0,
            })}
          >
            {props.title !== undefined ? (
              <Text style={titleStyle}>{() => strOf(props.title)}</Text>
            ) : null}
            {showClose ? (
              <ButtonBase
                label={closeLabel}
                role="button"
                style={closeStyle}
                onClick={() => ctrl.sync(false)}
              >
                <Text style={{ noWrap: true }}>{closeLabel}</Text>
              </ButtonBase>
            ) : null}
          </Row>
        ) : null}
        {props.description !== undefined ? (
          <Text style={descriptionStyle}>{() => strOf(props.description)}</Text>
        ) : null}
        {props.children}
      </Column>
    </HeadlessPopover>
  );
}
