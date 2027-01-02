import { Box, ButtonBase, Column, Overlay, Row, Show, Text, createRef, effect } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessAlertDialogProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { UIArcButton } from "./button";
import {
  arcButtonFace,
  arcDestructiveFace,
  arcModalFace,
  arcModalMotionStyle,
  arcScrimColor,
  arcScrimMotionStyle,
  useOverlayCompact,
} from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcAlertDialogProps extends HeadlessAlertDialogProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
  /** Visual/accessibility order of action buttons; default keeps Cancel left of Confirm. */
  buttonOrder?: "cancel-confirm" | "confirm-cancel";
}

/** UIArc alert dialog: reference w420 r24 p22 decision modal with token destructive ink. */
export function UIArcAlertDialog(props: UIArcAlertDialogProps): unknown {
  const { t, reduce } = uiarcTheme();
  const compact = useOverlayCompact();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerRef = createRef<NodeHandle>();
  const cancelRef = createRef<NodeHandle>();
  const confirmRef = createRef<NodeHandle>();
  let wasOpen = false;
  effect(() => {
    const open = ctrl.read();
    if (open && !wasOpen) {
      wasOpen = true;
      Promise.resolve().then(() => {
        const target = props.destructive ? cancelRef.current : confirmRef.current;
        // Match the reference AutoFocus: focus the default action without
        // the keyboard focus-visible ring until the user tabs.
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
  const panelStyle = mergeStyle(
    (): StyleSpec =>
      arcModalFace(t(), {
        w: 420,
        radius: 24,
        ...arcModalMotionStyle(reduce(), {
          duration: 200,
          enter: { scale: 0.97, y: 8, opacity: 0 },
          exit: { scale: 0.98, y: 4, opacity: 0 },
        }),
        p: compact() ? 14 : 22,
        gap: 10,
        overflow: "scroll",
      }),
    props.style
  );
  const backdropStyle = mergeStyle(
    (): StyleSpec => ({
      align: "center",
      justify: "center",
      p: compact() ? 8 : 16,
      bg: arcScrimColor(t()),
      ...arcScrimMotionStyle(reduce()),
    }),
    props.backdropStyle
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.lg,
      fontWeight: TypeScale.headingWeight,
      noWrap: false,
    }),
    props.titleStyle
  );
  const messageStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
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
      wrap: true,
      pt: 10,
    }),
    props.actionsStyle
  );
  const buttonBase = (): StyleSpec => ({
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
      ? { duration: -1, colors: true, pose: true, shadow: true }
      : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true, shadow: true },
  });
  const cancelStyle = mergeStyle(
    (): StyleSpec => ({
      ...buttonBase(),
      ...arcButtonFace(t(), "secondary"),
      pressed: { ...arcButtonFace(t(), "secondary").pressed, scale: reduce() ? 1 : 0.97 },
    }),
    props.cancelStyle
  );
  const confirmStyle = mergeStyle(
    (): StyleSpec => ({
      ...buttonBase(),
      ...(props.destructive ? arcDestructiveFace(t()) : arcButtonFace(t(), "primary")),
      pressed: {
        ...(props.destructive ? arcDestructiveFace(t()).pressed : arcButtonFace(t(), "primary").pressed),
        scale: reduce() ? 1 : 0.97,
      },
    }),
    props.confirmStyle
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({ minH: 36, px: 12, radius: 18 }),
    props.triggerStyle
  );
  const trigger =
    props.triggerLabel !== undefined ? (
      <UIArcButton
        label={props.triggerLabel}
        text={() => strOf(props.triggerLabel)}
        variant={props.destructive ? "danger" : "secondary"}
        size="small"
        style={triggerStyle}
        onClick={() => ctrl.sync(true)}
      />
    ) : undefined;
  return (
    <Column style={{ w: "fit", minW: 0, gap: 0, align: "start" }} hidden={props.hidden} key={props.key}>
      {trigger !== undefined ? (
        <Box
          ref={(handle: NodeHandle | null) => {
            triggerRef.current = handle;
          }}
          style={{ w: "fit", h: "fit", shrink: 0 }}
        >
          {trigger}
        </Box>
      ) : null}
      <Overlay
        open={ctrl.read}
        onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
        triggerMode="manual"
        anchor={trigger !== undefined ? triggerRef : undefined}
        modal
        role="alertdialog"
        label={() => strOf(props.title)}
        description={() => (props.message === undefined ? "" : strOf(props.message))}
        dismissOnOutside={false}
        backdropStyle={backdropStyle}
        style={panelStyle}
      >
      <Text role="heading" style={titleStyle}>
        {() => strOf(props.title)}
      </Text>
      <Show when={() => props.message === undefined || strOf(props.message) !== ""}>
        <Text style={messageStyle}>{() => (props.message === undefined ? "" : strOf(props.message))}</Text>
      </Show>
      <Row style={actionsStyle}>
        {props.buttonOrder === "confirm-cancel" ? (
          <>
            <ButtonBase
              ref={(handle: NodeHandle | null) => {
                confirmRef.current = handle;
              }}
              label={confirmLabel}
              role="button"
              style={confirmStyle}
              onClick={() => {
                if (props.onConfirm) props.onConfirm();
                ctrl.sync(false);
              }}
            >
              <Text style={{ noWrap: true, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight }}>
                {confirmLabel}
              </Text>
            </ButtonBase>
            <ButtonBase
              ref={(handle: NodeHandle | null) => {
                cancelRef.current = handle;
              }}
              label={cancelLabel}
              role="button"
              style={cancelStyle}
              onClick={() => {
                if (props.onCancel) props.onCancel();
                ctrl.sync(false);
              }}
            >
              <Text style={{ noWrap: true, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight }}>
                {cancelLabel}
              </Text>
            </ButtonBase>
          </>
        ) : (
          <>
            <ButtonBase
              ref={(handle: NodeHandle | null) => {
                cancelRef.current = handle;
              }}
              label={cancelLabel}
              role="button"
              style={cancelStyle}
              onClick={() => {
                if (props.onCancel) props.onCancel();
                ctrl.sync(false);
              }}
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
              role="button"
              style={confirmStyle}
              onClick={() => {
                if (props.onConfirm) props.onConfirm();
                ctrl.sync(false);
              }}
            >
              <Text style={{ noWrap: true, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight }}>
                {confirmLabel}
              </Text>
            </ButtonBase>
          </>
        )}
        </Row>
      </Overlay>
    </Column>
  );
}
