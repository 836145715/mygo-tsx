import { Box, Column, Overlay, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { BottomSheetSide, HeadlessBottomSheetProps } from "../headless/panels/index";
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

export interface UIArcSheetProps extends HeadlessBottomSheetProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc sheet: reference maxW576 top-rounded modal surface with grabber and structured anatomy. */
export function UIArcSheet(props: UIArcSheetProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const compact = useOverlayCompact();
  const triggerRef = createRef<NodeHandle>();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const side: BottomSheetSide = props.side || "bottom";
  const structured =
    props.title !== undefined ||
    props.description !== undefined ||
    (props as any).actions !== undefined;
  const showClose = props.showClose === undefined ? true : props.showClose;
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close" : s;
  };
  const panelStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const c = compact();
      const borders =
        side === "bottom"
          ? { borderTopWidth: 1, borderRightWidth: 1, borderBottomWidth: 0, borderLeftWidth: 1 }
          : side === "left"
            ? { borderTopWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, borderLeftWidth: 0 }
            : side === "right"
              ? { borderTopWidth: 1, borderRightWidth: 0, borderBottomWidth: 1, borderLeftWidth: 1 }
              : { borderTopWidth: 0, borderRightWidth: 1, borderBottomWidth: 1, borderLeftWidth: 1 };
      // Bottom sheet uses top-only r24 corners; other dock sides keep an inner
      // edge radius (reference sheetFace is bottom-docked).
      const radius: [number, number, number, number] | number =
        side === "bottom" ? [24, 24, 0, 0] : 22;
      const slide: [number, number] =
        side === "bottom" ? [0, 100] : side === "left" ? [-100, 0] : [100, 0];
      const exitPose =
        side === "bottom"
          ? { y: 24, opacity: 0 }
          : { translatePercent: slide, opacity: 0 };
      return arcModalFace(tk, {
        borderWidth: 0,
        borderColor: tk.border,
        ...borders,
        ...arcModalMotionStyle(reduce(), {
          duration: 240,
          enter: { translatePercent: slide, opacity: 0 },
          exit: exitPose,
        }),
        ...(structured
          ? { p: 0, gap: 0, overflow: "clip" }
          : side === "bottom"
            ? c
              ? { pt: 12, pr: 12, pb: 16, pl: 12, gap: 12, overflow: "scroll" }
              : { pt: 0, pr: 20, pb: 20, pl: 20, gap: 12, overflow: "scroll" }
            : c
              ? { pt: 12, pr: 12, pb: 16, pl: 12, gap: 12, overflow: "scroll" }
              : { p: 20, gap: 12, overflow: "scroll" }),
        w: side === "bottom" ? "fill" : 360,
        maxW: side === "bottom" ? 576 : "fill",
        h: side === "bottom" ? "fit" : "fill",
        minH: 0,
        maxH: "fill",
        radius,
      });
    },
    props.style
  );
  const backdropStyle = mergeStyle(
    (): StyleSpec => ({
      align: side === "bottom" ? "center" : side === "right" ? "end" : "start",
      justify: side === "bottom" ? "end" : "center",
      p: side === "bottom" ? 0 : 16,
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
          return "Sheet";
        }}
        description={
          props.description !== undefined ? () => strOf(props.description) : undefined
        }
        disabled={props.disabled}
        backdropStyle={backdropStyle}
        style={panelStyle}
      >
        <ArcModalContent
          t={t()}
          reduce={reduce()}
          isSheet={side === "bottom"}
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
