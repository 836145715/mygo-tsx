import { Box, Column, Overlay, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { DrawerSide, HeadlessDrawerProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { UIArcButton } from "./button";
import { ArcModalContent } from "./modal-shell";
import { arcModalFace, arcModalMotion, arcScrimColor } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcDrawerProps extends HeadlessDrawerProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc drawer: reference edge panel (360 / maxH420 r22) with structured modal anatomy. */
export function UIArcDrawer(props: UIArcDrawerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const triggerRef = createRef<NodeHandle>();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const side: DrawerSide = props.side || "right";
  const showClose = props.showClose === undefined ? true : props.showClose;
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close" : s;
  };
  const panelStyle = mergeStyle(
    (): StyleSpec =>
      arcModalFace(t(), {
        p: 0,
        gap: 0,
        w: side === "bottom" ? "fill" : 360,
        maxW: "fill",
        h: side === "bottom" ? "fit" : "fill",
        minH: 0,
        maxH: side === "bottom" ? 420 : "fill",
        radius: 22,
        overflow: "clip",
      }),
    props.style
  );
  const backdropStyle = mergeStyle(
    (): StyleSpec => ({
      align: side === "bottom" ? "stretch" : side === "right" ? "end" : "start",
      justify: side === "bottom" ? "end" : "center",
      p: side === "bottom" ? 0 : 16,
      bg: arcScrimColor(t()),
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
  const motion =
    side === "bottom"
      ? arcModalMotion(reduce(), { scale: 1, y: 40, exitScale: 1, exitY: 40 })
      : arcModalMotion(reduce(), {
          scale: 1,
          y: 0,
          x: side === "left" ? -40 : 40,
          exitScale: 1,
          exitY: 0,
          exitX: side === "left" ? -40 : 40,
        });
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
        backdropStyle={backdropStyle}
        motion={motion}
        style={panelStyle}
      >
        <ArcModalContent
          t={t()}
          reduce={reduce()}
          title={props.title}
          description={props.description}
          children={props.children}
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
