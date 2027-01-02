import { Box, Column, Overlay, Row, ScrollView, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessPopoverProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcButton } from "./button";
import { ArcModalCloseButton } from "./overlay-parts";
import { arcOverlaySurface, arcPopupMotion } from "./overlay-styles";
import { UIArcScrollArea } from "./scroll-area";
import { uiarcTheme } from "./styles";

export interface UIArcFlyoutSurfaceProps {
  title?: Reactive<string>;
  label?: Reactive<string>;
  description?: Reactive<string>;
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  onClose?: () => void;
  bodyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  footer?: unknown;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * Reference FlyoutSurface: elevated SurfaceRaised card (r18, Border, no OS
 * chrome/shadow) with a fading scroll body, 16/500 heading, 14 secondary
 * description, p16 gap12 content column and an end-aligned footer row.
 */
export function UIArcFlyoutSurface(props: UIArcFlyoutSurfaceProps = {}): unknown {
  const { t } = uiarcTheme();
  const surfaceTitle = () =>
    props.title !== undefined ? strOf(props.title) : props.label !== undefined ? strOf(props.label) : "";
  const surfaceLabel = () => {
    if (props.label !== undefined && strOf(props.label) !== "") return strOf(props.label);
    if (props.title !== undefined) return strOf(props.title);
    return "";
  };
  const surfaceDescription = () =>
    props.description !== undefined ? strOf(props.description) : "";
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close" : s;
  };
  const panelStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        w: "fill",
        h: "fill",
        minW: 0,
        minH: 0,
        gap: 0,
        radius: 18,
        borderWidth: 1,
        overflow: "clip",
        bg: tk.surfaceRaised,
        borderColor: tk.border,
        fg: tk.foreground,
      };
    },
    props.style
  );
  const bodyStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      p: 16,
      gap: 12,
      direction: "vertical",
      align: "start",
    }),
    props.bodyStyle
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.base,
      fontWeight: TypeScale.headingWeight,
      noWrap: false,
    }),
    props.titleStyle
  );
  const descriptionStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      noWrap: false,
    }),
    props.descriptionStyle
  );
  const scrollStyle = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    minH: 0,
    grow: 1,
    h: "fill",
  });
  const showTitle = () => surfaceTitle() !== "";
  const showDescription = () => surfaceDescription() !== "";
  const hasHeader = () => showTitle() || showDescription();
  const hasFooter = () => props.footer !== undefined || props.showClose === true;
  return (
    <Column
      label={surfaceLabel() === "" ? undefined : () => surfaceLabel()}
      description={showDescription() ? () => surfaceDescription() : undefined}
      style={panelStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <UIArcScrollArea
        orientation="vertical"
        fadeEdges
        fadeColor={t().surfaceRaised}
        style={scrollStyle}
      >
        <Column style={bodyStyle}>
          <Show when={hasHeader}>
            <Column style={{ gap: 4, minW: 0, w: "fill", direction: "vertical" }}>
              <Show when={showTitle}>
                <Text role="heading" style={titleStyle}>
                  {() => surfaceTitle()}
                </Text>
              </Show>
              <Show when={showDescription}>
                <Text style={descriptionStyle}>{() => surfaceDescription()}</Text>
              </Show>
            </Column>
          </Show>
          <Column style={{ w: "fill", minW: 0, gap: 0, direction: "vertical" }}>
            {props.children}
          </Column>
          <Show when={hasFooter}>
            <Row
              style={{
                direction: "horizontal",
                align: "center",
                justify: "end",
                gap: 8,
                w: "fill",
                minW: 0,
                shrink: 0,
              }}
            >
              {props.footer}
              {props.showClose === true ? (
                <UIArcButton
                  label={closeLabel}
                  text={closeLabel}
                  variant="secondary"
                  size="small"
                  style={props.closeStyle}
                  onClick={() => {
                    if (props.onClose) props.onClose();
                  }}
                />
              ) : null}
            </Row>
          </Show>
        </Column>
      </UIArcScrollArea>
    </Column>
  );
}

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
