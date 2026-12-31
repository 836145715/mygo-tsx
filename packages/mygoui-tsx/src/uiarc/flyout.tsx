import { Box, Column, Overlay, Row, ScrollView, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessPopoverProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcButton } from "./button";
import { ArcModalCloseButton } from "./overlay-parts";
import { arcOverlaySurface, arcPopupMotion } from "./overlay-styles";
import { uiarcTheme } from "./styles";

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
  footer?: unknown;
  trigger?: unknown;
  children?: unknown;
}

/**
 * UIArc flyout: in-window Overlay surface matching the reference FlyoutSurface
 * geometry (r18, SurfaceRaised, scroll body p16 gap12, title 16/500, desc 14).
 * Native OS-level flyout windows remain a platform gap.
 */
export function UIArcFlyout(props: UIArcFlyoutProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const triggerRef = createRef<NodeHandle>();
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
      arcOverlaySurface(t(), {
        p: 0,
        gap: 0,
        minW: 260,
        maxW: 360,
        radius: 18,
        overflow: "clip",
      }),
    props.style
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({ h: 36, minH: 36, px: 12, radius: 18 }),
    props.anchorStyle
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.base,
      fontWeight: TypeScale.headingWeight,
      grow: 1,
      minW: 0,
      noWrap: false,
    }),
    props.titleStyle
  );
  const descriptionStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      lineHeight: 1.4,
      noWrap: false,
    }),
    props.descriptionStyle
  );
  const bodyStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, p: 16, gap: 12 }),
    props.bodyStyle
  );
  const showClose = props.showClose !== false;
  const trigger =
    props.trigger !== undefined ? (
      props.trigger
    ) : (
      <UIArcButton
        label={anchorLabel}
        text={anchorLabel}
        variant="secondary"
        size="small"
        style={triggerStyle}
        onClick={() => ctrl.sync(!ctrl.read())}
      />
    );
  return (
    <Column style={{ w: "fit", minW: 0, gap: 0, align: "start" }} hidden={props.hidden} key={props.key}>
      <Box
        ref={(handle: NodeHandle | null) => {
          triggerRef.current = handle;
        }}
        style={{ w: "fit", h: "fit", shrink: 0 }}
        onClick={props.trigger !== undefined ? () => ctrl.sync(!ctrl.read()) : undefined}
      >
        {trigger}
      </Box>
      <Overlay
        open={ctrl.read}
        onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
        triggerMode="manual"
        anchor={triggerRef}
        placement={props.placement || "right"}
        align={props.align || "start"}
        offset={props.offset === undefined ? 6 : props.offset}
        label={panelLabel}
        role="dialog"
        disabled={props.disabled}
        motion={arcPopupMotion(reduce())}
        style={panelStyle}
      >
      <ScrollView fadeEdges style={{ w: "fill", minW: 0, maxH: 460 }}>
      <Column style={bodyStyle}>
        {props.title !== undefined || props.description !== undefined || showClose ? (
          <Row
            style={{
              direction: "horizontal",
              align: "start",
              justify: "spaceBetween",
              gap: 8,
              w: "fill",
              minW: 0,
            }}
          >
            <Column style={{ grow: 1, minW: 0, gap: 4 }}>
              {props.title !== undefined ? (
                <Text role="heading" style={titleStyle}>
                  {() => strOf(props.title)}
                </Text>
              ) : null}
              {props.description !== undefined ? (
                <Text style={descriptionStyle}>{() => strOf(props.description)}</Text>
              ) : null}
            </Column>
            {showClose ? (
              <ArcModalCloseButton
                t={t()}
                reduce={reduce()}
                label={closeLabel()}
                style={props.closeStyle}
                onClick={() => ctrl.sync(false)}
              />
            ) : null}
          </Row>
        ) : null}
        {props.children}
        {props.footer !== undefined ? (
          <Row style={{ direction: "horizontal", align: "center", justify: "end", gap: 8, w: "fill" }}>
            {props.footer}
          </Row>
        ) : null}
        </Column>
      </ScrollView>
      </Overlay>
    </Column>
  );
}
