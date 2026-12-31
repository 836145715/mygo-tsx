import { Box, Column, Overlay, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { BottomSheetSide, HeadlessBottomSheetProps } from "../headless/panels/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { UIArcButton } from "./button";
import { ArcModalContent } from "./modal-shell";
import { arcModalFace, arcModalMotion, arcScrimColor } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcSheetProps extends HeadlessBottomSheetProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc sheet: reference maxW576 top-rounded modal surface with grabber and structured anatomy. */
export function UIArcSheet(props: UIArcSheetProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const triggerRef = createRef<NodeHandle>();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const side: BottomSheetSide = props.side || "bottom";
  const showClose = props.showClose === undefined ? true : props.showClose;
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close" : s;
  };
  const panelStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      // Uniform r24 is applied because the style schema has no per-corner
      // radius; the reference bottom sheet uses top-only r24 with no bottom
      // border, which is expressed via per-side border widths below.
      const borders =
        side === "bottom"
          ? { borderTopWidth: 1, borderRightWidth: 1, borderBottomWidth: 0, borderLeftWidth: 1 }
          : side === "left"
            ? { borderTopWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, borderLeftWidth: 0 }
            : side === "right"
              ? { borderTopWidth: 1, borderRightWidth: 0, borderBottomWidth: 1, borderLeftWidth: 1 }
              : { borderTopWidth: 0, borderRightWidth: 1, borderBottomWidth: 1, borderLeftWidth: 1 };
      return arcModalFace(tk, {
        borderWidth: 0,
        borderColor: tk.border,
        ...borders,
        p: 0,
        gap: 0,
        w: side === "bottom" ? "fill" : 360,
        maxW: side === "bottom" ? 576 : "fill",
        h: side === "bottom" ? "fit" : "fill",
        minH: 0,
        maxH: "fill",
        radius: side === "bottom" ? 24 : 22,
        overflow: "clip",
      });
    },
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
      ? arcModalMotion(reduce(), { scale: 1, y: 32, exitScale: 1, exitY: 24 })
      : arcModalMotion(reduce(), {
          scale: 1,
          y: 0,
          x: side === "left" ? -360 : 360,
          exitScale: 1,
          exitY: 0,
          exitX: side === "left" ? -360 : 360,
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
          return "Sheet";
        }}
        disabled={props.disabled}
        backdropStyle={backdropStyle}
        motion={motion}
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
