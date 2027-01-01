import { Box, Column, Overlay, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { DrawerSide, HeadlessDrawerProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { UIArcButton } from "./button";
import { ArcModalContent } from "./modal-shell";
import {
  arcModalFace,
  arcModalMotionStyle,
  arcScrimColor,
  arcScrimMotionStyle,
  useOverlayCompact,
} from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcDrawerProps extends HeadlessDrawerProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc drawer: reference edge panel (360 / maxH420 r22) with structured modal anatomy. */
export function UIArcDrawer(props: UIArcDrawerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const compact = useOverlayCompact();
  const triggerRef = createRef<NodeHandle>();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const side: DrawerSide = props.side || "right";
  const structured =
    props.title !== undefined ||
    props.description !== undefined ||
    props.actions !== undefined;
  const showClose = props.showClose === undefined ? true : props.showClose;
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close" : s;
  };
  const horizontal = side === "left" || side === "right";
  const panelStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const c = compact();
      const borders =
        side === "right"
          ? { borderTopWidth: 1, borderRightWidth: 0, borderBottomWidth: 1, borderLeftWidth: 1 }
          : side === "left"
            ? { borderTopWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, borderLeftWidth: 0 }
            : side === "top"
              ? { borderTopWidth: 0, borderRightWidth: 0, borderBottomWidth: 1, borderLeftWidth: 0 }
              : { borderTopWidth: 1, borderRightWidth: 0, borderBottomWidth: 0, borderLeftWidth: 0 };
      // Reference drawerFace rounds only the inner edge (22).
      const radius: [number, number, number, number] =
        side === "right"
          ? [22, 0, 0, 22]
          : side === "left"
            ? [0, 22, 22, 0]
            : side === "top"
              ? [0, 0, 22, 22]
              : [22, 22, 0, 0];
      const slide: [number, number] =
        side === "right"
          ? [100, 0]
          : side === "left"
            ? [-100, 0]
            : side === "top"
              ? [0, -100]
              : [0, 100];
      return arcModalFace(tk, {
        borderWidth: 0,
        borderColor: tk.border,
        ...borders,
        ...arcModalMotionStyle(reduce(), {
          duration: 240,
          enter: { translatePercent: slide, opacity: 0 },
          exit: { translatePercent: slide, opacity: 0 },
        }),
        ...(structured
          ? { p: 0, gap: 0, overflow: "clip" }
          : c
            ? { pt: 12, pr: 12, pb: 16, pl: 12, gap: 12, overflow: "scroll" }
            : { p: 20, gap: 12, overflow: "scroll" }),
        w: horizontal ? 360 : "fill",
        maxW: "fill",
        h: horizontal ? "fill" : "fit",
        minH: 0,
        maxH: horizontal ? "fill" : 420,
        radius,
      });
    },
    props.style
  );
  const backdropStyle = mergeStyle(
    (): StyleSpec => ({
      align: horizontal ? (side === "right" ? "end" : "start") : "stretch",
      justify: side === "bottom" ? "end" : side === "top" ? "start" : "center",
      p: 0,
      bg: arcScrimColor(t()),
      ...arcScrimMotionStyle(reduce()),
    }),
    props.backdropStyle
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
        variant="secondary"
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
        role="dialog"
        label={() => {
          if (props.label !== undefined) return strOf(props.label);
          if (props.title !== undefined) return strOf(props.title);
          return "Drawer";
        }}
        description={
          props.description !== undefined ? () => strOf(props.description) : undefined
        }
        backdropStyle={backdropStyle}
        style={panelStyle}
      >
        <ArcModalContent
          t={t()}
          reduce={reduce()}
          title={props.title}
          description={props.description}
          children={props.children}
          actions={(props as any).actions}
          showClose={showClose}
          closeLabel={closeLabel}
          onClose={() => ctrl.sync(false)}
          titleStyle={props.titleStyle}
          descriptionStyle={props.descriptionStyle}
          closeStyle={props.closeStyle}
        />
      </Overlay>
    </Column>
  );
}
