import { Box, ButtonBase, Column, Overlay, Row, Text, createRef, effect } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessPopoverProps } from "../headless/overlays/index";
import { boolOf, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { triggerDescriptor, withTriggerProps } from "../shared/trigger";
import { MotionTokens, TypeScale } from "../theme";
import { UIArcButton } from "./button";
import { UIArcIcon } from "./icons";
import {
  arcButtonFace,
  arcDestructiveFace,
  arcPopconfirmFace,
  arcPopupBodyExit,
  arcPopupMotion,
} from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcPopconfirmProps
  extends Omit<HeadlessPopoverProps, "anchor" | "children"> {
  triggerLabel: Reactive<string>;
  title?: Reactive<string>;
  message?: Reactive<string>;
  confirmLabel?: Reactive<string>;
  cancelLabel?: Reactive<string>;
  destructive?: boolean;
  loading?: Reactive<boolean>;
  onConfirm?: () => void;
  onCancel?: () => void;
  trigger?: unknown;
  bodyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  messageStyle?: StyleSpec | (() => StyleSpec);
  actionsStyle?: StyleSpec | (() => StyleSpec);
  cancelStyle?: StyleSpec | (() => StyleSpec);
  confirmStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc popconfirm: w280 p14 r18 bubble with semantic icon, loading guard and autofocus. */
export function UIArcPopconfirm(props: UIArcPopconfirmProps): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerRef = createRef<NodeHandle>();
  const wrapperRef = createRef<NodeHandle>();
  const confirmRef = createRef<NodeHandle>();
  const cancelRef = createRef<NodeHandle>();
  let wasOpen = false;
  const isLoading = () => boolOf(props.loading);
  effect(() => {
    const open = ctrl.read();
    if (open && !wasOpen) {
      wasOpen = true;
      Promise.resolve().then(() => {
        const target = props.destructive ? cancelRef.current : confirmRef.current;
        target?.focus({ preventScroll: true });
      });
    } else if (!open) {
      wasOpen = false;
    }
  });

  const cancelLabel = () => {
    const s = strOf(props.cancelLabel || "");
    return s === "" ? "Cancel" : s;
  };
  const confirmLabel = () => {
    const s = strOf(props.confirmLabel || "");
    return s === "" ? "Confirm" : s;
  };
  const close = () => ctrl.sync(false);
  const cancel = () => {
    if (isLoading()) return;
    if (props.onCancel) props.onCancel();
    close();
  };
  const confirm = () => {
    if (isLoading()) return;
    if (props.onConfirm) props.onConfirm();
    close();
  };

  const panelStyle = mergeStyle(
    (): StyleSpec => arcPopconfirmFace(t()),
    props.style
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: false,
    }),
    props.titleStyle
  );
  const messageStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.bodyWeight,
      noWrap: false,
    }),
    props.messageStyle
  );
  const actionsStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "end",
      gap: 8,
      w: "fill",
      ...arcPopupBodyExit(),
    }),
    props.actionsStyle
  );
  const cancelStyle = mergeStyle(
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
      animate: reduce()
        ? { duration: -1, colors: true, pose: true }
        : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
      ...arcButtonFace(t(), "secondary"),
      pressed: { ...arcButtonFace(t(), "secondary").pressed, scale: reduce() ? 1 : 0.97 },
    }),
    props.cancelStyle
  );
  const confirmStyle = mergeStyle(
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
      animate: reduce()
        ? { duration: -1, colors: true, pose: true }
        : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
      ...(props.destructive ? arcDestructiveFace(t()) : arcButtonFace(t(), "primary")),
      pressed: {
        ...(props.destructive ? arcDestructiveFace(t()).pressed : arcButtonFace(t(), "primary").pressed),
        scale: reduce() ? 1 : 0.97,
      },
    }),
    props.confirmStyle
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
      animate: reduce()
        ? { duration: -1, colors: true, pose: true }
        : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
      ...(props.destructive ? arcButtonFace(t(), "danger") : arcButtonFace(t(), "secondary")),
    }),
    props.anchorStyle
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
        label={props.triggerLabel}
        text={() => strOf(props.triggerLabel)}
        variant={props.destructive ? "danger" : "secondary"}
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
        onChange={(e: EventPayload) => {
          const next = Boolean(e.value);
          if (!next && isLoading()) return;
          ctrl.sync(next);
        }}
        triggerMode="manual"
        anchor={useTriggerAnchor ? triggerRef : wrapperRef}
        placement={props.placement || "bottom"}
        align={props.align || "start"}
        offset={props.offset === undefined ? 6 : props.offset}
        disabled={props.disabled}
        motion={arcPopupMotion(reduce())}
        style={panelStyle}
      >
        <Row
          style={(): StyleSpec => ({
            direction: "horizontal",
            w: "fill",
            align: "start",
            gap: 10,
            ...arcPopupBodyExit(),
          })}
        >
          <UIArcIcon
            name={props.destructive ? "TriangleAlert" : "CircleHelp"}
            size={17}
            tone={props.destructive ? "danger" : "secondary"}
            accessHidden
            style={() => ({ mt: 1, shrink: 0, fg: props.destructive ? t().danger : t().textSecondary })}
          />
          <Column style={mergeStyle((): StyleSpec => ({ grow: 1, minW: 0, gap: 2 }), props.bodyStyle)}>
            {props.title !== undefined ? (
              <Text role="heading" style={titleStyle}>
                {() => strOf(props.title)}
              </Text>
            ) : null}
            {props.message !== undefined ? (
              <Text style={messageStyle}>{() => strOf(props.message)}</Text>
            ) : null}
          </Column>
        </Row>
        <Row style={actionsStyle}>
          <ButtonBase
            ref={(handle: NodeHandle | null) => {
              cancelRef.current = handle;
            }}
            label={cancelLabel}
            style={cancelStyle}
            disabled={isLoading}
            onClick={cancel}
          >
            <Text style={{ noWrap: true, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight }}>
              {cancelLabel}
            </Text>
          </ButtonBase>
          <ButtonBase
            ref={(handle: NodeHandle | null) => {
              confirmRef.current = handle;
            }}
            label={confirmLabel}
            style={confirmStyle}
            disabled={isLoading}
            onClick={confirm}
          >
            <Text style={{ noWrap: true, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight }}>
              {confirmLabel}
            </Text>
          </ButtonBase>
        </Row>
      </Overlay>
    </Column>
  );
}
