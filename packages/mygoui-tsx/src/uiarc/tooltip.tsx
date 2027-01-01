import { Box, ButtonBase, Column, Overlay, Row, Text, createRef, onCleanup, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessTooltipProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { triggerPropsOf, withTriggerProps } from "../shared/trigger";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { arcButtonFace, arcTooltipFace, arcTooltipMotion } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcTooltipProps extends HeadlessTooltipProps {
  /** Arbitrary anchor element; defaults to a secondary hint trigger. */
  trigger?: unknown;
  /** Hover-open delay in ms (default 600, matching reference Tooltip). */
  hoverDelay?: number;
  /** Hover-close delay in ms (default 0). */
  leaveDelay?: number;
  /** Optional action invoked when the built-in trigger is clicked. */
  onTriggerClick?: () => void;
  /** Follow the pointer over the anchor (reference TooltipOptions.FollowsPointer). */
  followsPointer?: boolean;
}

/** UIArc tooltip: inverse p6/12 r11 hint with hover/focus timing over an Overlay. */
export function UIArcTooltip(props: UIArcTooltipProps): unknown {
  const { t, reduce } = uiarcTheme();
  const triggerRef = createRef<NodeHandle>();
  const pointerAnchorRef = createRef<NodeHandle>();
  const pointerX = signal(0);
  const pointerY = signal(0);
  const pointerActive = signal(false);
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
  const show = () => {
    cancelTimer(openTimer);
    cancelTimer(closeTimer);
    openTimer = null;
    closeTimer = null;
    ctrl.sync(true);
  };
  const hide = () => {
    cancelTimer(openTimer);
    cancelTimer(closeTimer);
    openTimer = null;
    closeTimer = null;
    ctrl.sync(false);
  };
  const scheduleShow = () => {
    cancelTimer(closeTimer);
    closeTimer = null;
    cancelTimer(openTimer);
    openTimer = scheduleTimer(() => {
      openTimer = null;
      ctrl.sync(true);
    }, props.hoverDelay ?? 600);
  };
  const scheduleHide = () => {
    cancelTimer(openTimer);
    openTimer = null;
    cancelTimer(closeTimer);
    closeTimer = scheduleTimer(() => {
      closeTimer = null;
      ctrl.sync(false);
    }, props.leaveDelay ?? 0);
  };

  const panelStyle = mergeStyle((): StyleSpec => arcTooltipFace(t()), props.panelStyle);
  const textStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().background,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.bodyWeight,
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
      minH: 36,
      px: 12,
      py: 0,
      gap: 8,
      radius: 18,
      borderWidth: 1,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      ...arcButtonFace(t(), "secondary"),
    }),
    props.triggerStyle
  );
  const triggerLabel = () => strOf(props.label || "Show hint");
  const state = { open: () => ctrl.read(), show, hide };
  let rawTrigger: unknown;
  const builtInTrigger = props.trigger === undefined && !props.renderTrigger;
  if (props.trigger !== undefined) {
    rawTrigger = props.trigger;
  } else if (props.renderTrigger) {
    rawTrigger = props.renderTrigger(state);
  } else {
    rawTrigger = (
      <ButtonBase
        label={triggerLabel}
        role="button"
        disabled={props.disabled}
        style={triggerStyle}
        onFocusChange={(e: EventPayload) => {
          if (e.value) show();
          else hide();
        }}
        onClick={() => {
          if (props.onTriggerClick) props.onTriggerClick();
          // The built-in trigger's onClick toggles the caller's state (for
          // example a Save button updating its hint), so keep its hint shown.
          show();
        }}
      >
        <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
          <UIArcIcon name="Info" size={14} tone="muted" accessHidden />
          <Text style={{ noWrap: true }}>{triggerLabel}</Text>
        </Row>
      </ButtonBase>
    );
  }
  const prevFocus = triggerPropsOf(rawTrigger)?.onFocusChange;
  const prevClick = triggerPropsOf(rawTrigger)?.onClick;
  const overlayProps: Record<string, unknown> = {
    description: () => strOf(props.text),
    onFocusChange: (e: EventPayload) => {
      if (typeof prevFocus === "function") (prevFocus as any)(e);
      if (e?.value) show();
      else hide();
    },
    onClick: (e: EventPayload) => {
      if (typeof prevClick === "function") (prevClick as any)(e);
      if (!builtInTrigger) hide();
    },
  };
  const trigger = withTriggerProps(rawTrigger, overlayProps);
  const anchor = props.followsPointer ? pointerAnchorRef : triggerRef;
  const pointerAnchorStyle = (): StyleSpec => {
    if (pointerActive.get()) {
      return {
        position: "absolute",
        left: pointerX.get(),
        top: pointerY.get(),
        w: 0,
        h: 0,
        minW: 0,
        minH: 0,
      };
    }
    return {
      position: "absolute",
      left: 0,
      top: 0,
      w: "fill",
      h: "fill",
    };
  };
  return (
    <Column style={{ w: "fit", minW: 0, gap: 0, align: "start" }} hidden={props.hidden} key={props.key}>
      <Box
        ref={(handle: NodeHandle | null) => {
          triggerRef.current = handle;
        }}
        role="none"
        style={{ w: "fit", h: "fit", shrink: 0, position: "relative" }}
        onPointerEnter={scheduleShow}
        onPointerLeave={() => {
          if (props.followsPointer) pointerActive.set(false);
          scheduleHide();
        }}
        onPointerMove={(event: EventPayload) => {
          if (!props.followsPointer) return;
          const x = Number(event.x);
          const y = Number(event.y);
          if (!Number.isFinite(x) || !Number.isFinite(y)) return;
          pointerX.set(x);
          pointerY.set(y);
          pointerActive.set(true);
        }}
      >
        {props.followsPointer ? (
          <Box ref={pointerAnchorRef} style={pointerAnchorStyle} />
        ) : null}
        {trigger}
      </Box>
      <Overlay
        open={ctrl.read}
        onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
        triggerMode="manual"
        anchor={anchor}
        placement={props.placement === "bottom" ? "bottom" : "top"}
        align="center"
        offset={6}
        label={() => strOf(props.text)}
        role="tooltip"
        disabled={props.disabled}
        motion={arcTooltipMotion(reduce())}
        style={panelStyle}
      >
        <Text style={textStyle}>{() => strOf(props.text)}</Text>
      </Overlay>
    </Column>
  );
}
