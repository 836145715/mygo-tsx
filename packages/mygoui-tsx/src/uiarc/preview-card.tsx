import { Box, Column, Overlay, createRef, onCleanup } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessPreviewCardProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import {
  triggerHasProp,
  triggerPropsOf,
  withTriggerProps,
} from "../shared/trigger";
import { UIArcButton } from "./button";
import { arcPopupBodyExit, arcPopoverFace, arcPopupMotion } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcPreviewCardProps extends Omit<HeadlessPreviewCardProps, "triggerLabel"> {
  /** Built-in trigger caption; optional when a custom trigger is supplied. */
  triggerLabel?: Reactive<string>;
  /** Hover/focus-open delay in ms (reference PreviewCard default 600). */
  delay?: number;
  /** Hover/focus-close delay in ms (reference PreviewCard default 300). */
  closeDelay?: number;
  trigger?: unknown;
}

/** UIArc hover card / preview card: delayed hover/focus popup + click toggle. */
export function UIArcPreviewCard(props: UIArcPreviewCardProps = {}): unknown {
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
  const openDelay = () => (props.delay === undefined ? 600 : props.delay);
  const closeAfter = () => (props.closeDelay === undefined ? 300 : props.closeDelay);
  const scheduleOpen = () => {
    cancelClose();
    cancelOpen();
    const d = openDelay();
    if (d < 0) {
      ctrl.sync(true);
      return;
    }
    openTimer = scheduleTimer(() => {
      openTimer = null;
      ctrl.sync(true);
    }, d);
  };
  const scheduleClose = () => {
    cancelOpen();
    cancelClose();
    const d = closeAfter();
    if (d < 0) {
      ctrl.sync(false);
      return;
    }
    closeTimer = scheduleTimer(() => {
      closeTimer = null;
      ctrl.sync(false);
    }, d);
  };
  const toggle = () => {
    clearTimers();
    ctrl.sync(!ctrl.read());
  };
  const panelStyle = mergeStyle(
    (): StyleSpec => arcPopoverFace(t()),
    props.panelStyle
  );
  const bodyStyle = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    gap: 8,
    ...arcPopupBodyExit(),
  });
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({ h: 36, minH: 36, px: 12, radius: 18 }),
    props.triggerStyle
  );
  const customTrigger = props.trigger !== undefined;
  const state = { open: () => ctrl.read(), toggle };
  let trigger: unknown;
  if (customTrigger) {
    trigger = props.trigger;
  } else if (props.renderTrigger) {
    trigger = props.renderTrigger(state);
  } else {
    trigger = (
      <UIArcButton
        label={() => strOf(props.triggerLabel || "Show preview")}
        text={() => strOf(props.triggerLabel || "Show preview")}
        variant="secondary"
        size="small"
        style={triggerStyle}
        disabled={props.disabled}
        onClick={toggle}
      />
    );
  }
  const focusProps = triggerPropsOf(trigger);
  const prevFocus = focusProps?.onFocusChange;
  const prevClick = focusProps?.onClick;
  const overlayProps: Record<string, unknown> = {
    onFocusChange: (e: EventPayload) => {
      if (typeof prevFocus === "function") (prevFocus as any)(e);
      if (Boolean(e?.value)) scheduleOpen();
      else scheduleClose();
    },
  };
  if (typeof prevClick === "function") {
    // A click toggles the card explicitly; it must also cancel the focus-open
    // timer that pointer-driven focus would otherwise start during the click.
    overlayProps.onClick = (e: EventPayload) => {
      clearTimers();
      (prevClick as any)(e);
    };
  }
  const triggerWithOverlay = withTriggerProps(trigger, overlayProps);
  const handleTriggerClick = customTrigger || props.renderTrigger
    ? (triggerHasProp(trigger, "onClick") ? undefined : toggle)
    : undefined;
  return (
    <Column style={{ w: "fit", minW: 0, gap: 0, align: "start" }} hidden={props.hidden} key={props.key}>
      <Box
        ref={(handle: NodeHandle | null) => {
          triggerRef.current = handle;
        }}
        role="none"
        style={{ w: "fit", h: "fit", shrink: 0, position: "relative" }}
        onPointerEnter={scheduleOpen}
        onPointerLeave={scheduleClose}
        onClick={handleTriggerClick}
      >
        {triggerWithOverlay}
      </Box>
      <Overlay
        open={ctrl.read}
        onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
        triggerMode="manual"
        anchor={triggerRef}
        placement={props.placement === "top" ? "top" : "bottom"}
        align="center"
        offset={0}
        role="none"
        disabled={props.disabled}
        motion={arcPopupMotion(reduce())}
        style={panelStyle}
      >
        <Column
          accessHidden
          style={bodyStyle}
          onPointerEnter={() => {
            cancelOpen();
            cancelClose();
          }}
          onPointerLeave={scheduleClose}
        >
          {props.children}
        </Column>
      </Overlay>
    </Column>
  );
}

/** Reference HoverCard alias for the preview card component. */
export const UIArcHoverCard = UIArcPreviewCard;
export type UIArcHoverCardProps = UIArcPreviewCardProps;
