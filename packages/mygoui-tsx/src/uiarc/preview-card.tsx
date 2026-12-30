import { Box, Column, Overlay, createRef, onCleanup } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessPreviewCardProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { UIArcButton } from "./button";
import { arcPopoverFace, arcPopupMotion } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcPreviewCardProps extends HeadlessPreviewCardProps {
  /** Hover-open delay in ms (reference HoverCard preview delay). */
  delay?: number;
  /** Hover-close delay in ms. */
  closeDelay?: number;
  trigger?: unknown;
}

/** UIArc hover card / preview card: delayed hover popup + click/focus toggle. */
export function UIArcPreviewCard(props: UIArcPreviewCardProps): unknown {
  const { t, reduce } = uiarcTheme();
  const triggerRef = createRef<NodeHandle>();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  let openTimer: TimerHandle = null;
  let closeTimer: TimerHandle = null;
  const clearTimers = () => {
    cancelTimer(openTimer);
    cancelTimer(closeTimer);
    openTimer = null;
    closeTimer = null;
  };
  onCleanup(clearTimers);
  const cancelOpen = () => {
    cancelTimer(openTimer);
    openTimer = null;
  };
  const cancelClose = () => {
    cancelTimer(closeTimer);
    closeTimer = null;
  };
  const scheduleOpen = () => {
    cancelClose();
    cancelOpen();
    openTimer = scheduleTimer(() => {
      openTimer = null;
      ctrl.sync(true);
    }, props.delay === undefined ? 300 : props.delay);
  };
  const scheduleClose = () => {
    cancelOpen();
    cancelClose();
    closeTimer = scheduleTimer(() => {
      closeTimer = null;
      ctrl.sync(false);
    }, props.closeDelay === undefined ? 150 : props.closeDelay);
  };
  const toggle = () => {
    clearTimers();
    ctrl.sync(!ctrl.read());
  };
  const panelStyle = mergeStyle(
    (): StyleSpec => arcPopoverFace(t(), { minW: 220, maxW: 300 }),
    props.panelStyle
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({ h: 36, minH: 36, px: 12, radius: 18 }),
    props.triggerStyle
  );
  const state = { open: () => ctrl.read(), toggle };
  const trigger =
    props.trigger !== undefined ? (
      props.trigger
    ) : props.renderTrigger ? (
      props.renderTrigger(state)
    ) : (
      <UIArcButton
        label={props.triggerLabel}
        text={() => strOf(props.triggerLabel)}
        variant="secondary"
        size="small"
        style={triggerStyle}
        disabled={props.disabled}
        onClick={toggle}
      />
    );
  return (
    <Column style={{ w: "fit", minW: 0, gap: 0, align: "start" }} hidden={props.hidden} key={props.key}>
      <Box
        ref={(handle: NodeHandle | null) => {
          triggerRef.current = handle;
        }}
        style={{ w: "fit", h: "fit", shrink: 0 }}
        onPointerEnter={scheduleOpen}
        onPointerLeave={scheduleClose}
        onClick={props.trigger !== undefined || props.renderTrigger ? toggle : undefined}
      >
        {trigger}
      </Box>
      <Overlay
        open={ctrl.read}
        onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
        triggerMode="manual"
        anchor={triggerRef}
        placement={props.placement === "top" ? "top" : "bottom"}
        align="start"
        offset={6}
        label={() => strOf(props.label !== undefined ? props.label : props.triggerLabel)}
        role="group"
        disabled={props.disabled}
        motion={arcPopupMotion(reduce())}
        style={panelStyle}
      >
        <Column style={{ w: "fill", minW: 0, gap: 8 }}>{props.children}</Column>
      </Overlay>
    </Column>
  );
}

/** Reference HoverCard alias for the preview card component. */
export const UIArcHoverCard = UIArcPreviewCard;
export type UIArcHoverCardProps = UIArcPreviewCardProps;
