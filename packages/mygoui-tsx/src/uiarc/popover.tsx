import { Box, Column, Overlay, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessPopoverProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { triggerDescriptor, withTriggerProps } from "../shared/trigger";
import { TypeScale } from "../theme";
import { UIArcButton } from "./button";
import { arcPopupBodyExit, arcPopoverFace, arcPopupMotion } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcPopoverProps extends HeadlessPopoverProps {
  title?: Reactive<string>;
  bodyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  /** Arbitrary trigger element; defaults to a secondary button. */
  trigger?: unknown;
}

/** UIArc popover: reference r18 p16 SurfaceRaised popup over a generic trigger. */
export function UIArcPopover(props: UIArcPopoverProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const triggerRef = createRef<NodeHandle>();
  const wrapperRef = createRef<NodeHandle>();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const anchorLabel = (): string => {
    if (props.anchor !== undefined) return strOf(props.anchor);
    if (props.label !== undefined) return strOf(props.label);
    return "Open popover";
  };
  const panelLabel = (): string => {
    if (props.label !== undefined) return strOf(props.label);
    return anchorLabel();
  };
  const panelStyle = mergeStyle(
    (): StyleSpec => arcPopoverFace(t()),
    props.style
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      ...(props.anchorStyle && typeof props.anchorStyle !== "function"
        ? props.anchorStyle
        : {}),
    }),
    props.anchorStyle
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    props.titleStyle
  );
  const bodyStyle = mergeStyle(
    (): StyleSpec => {
      // Reference popup content is laid out directly by the panel, so the
      // panel's own gap (style override or the 8 DIP default) separates rows.
      const gap = panelStyle().gap;
      return {
        w: "fill",
        minW: 0,
        gap: typeof gap === "number" ? gap : 8,
        ...arcPopupBodyExit(),
      };
    },
    props.bodyStyle
  );
  const customTrigger = props.trigger !== undefined;
  const triggerDesc = triggerDescriptor(props.trigger);
  const useTriggerAnchor =
    !customTrigger ||
    triggerDesc?.kind === "host" ||
    triggerDesc?.component === UIArcButton;
  const captureTrigger = (handle: NodeHandle | null) => {
    triggerRef.current = handle;
  };
  const trigger = customTrigger
    ? withTriggerProps(props.trigger, {
        ref: captureTrigger,
        ...(useTriggerAnchor ? {} : { accessExpanded: () => ctrl.read() }),
      })
    : (
      <UIArcButton
        ref={captureTrigger}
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
          wrapperRef.current = handle;
        }}
        role="none"
        style={{ w: "fit", h: "fit", shrink: 0, position: "relative" }}
        onClick={
          customTrigger && triggerDesc?.props?.onClick === undefined
            ? () => ctrl.sync(!ctrl.read())
            : undefined
        }
      >
        {trigger}
      </Box>
      <Overlay
        open={ctrl.read}
        onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
        triggerMode="manual"
        anchor={useTriggerAnchor ? triggerRef : wrapperRef}
        placement={props.placement || "bottom"}
        align={props.align || "start"}
        offset={props.offset === undefined ? 6 : props.offset}
        label={props.title !== undefined ? panelLabel : undefined}
        role={props.role}
        disabled={props.disabled}
        motion={arcPopupMotion(reduce())}
        style={panelStyle}
      >
        <Column style={bodyStyle}>
          <Show when={() => props.title !== undefined}>
            <Text style={titleStyle}>{() => (props.title === undefined ? "" : strOf(props.title))}</Text>
          </Show>
          {props.children}
        </Column>
      </Overlay>
    </Column>
  );
}
