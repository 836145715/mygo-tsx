import { Box, Column, Overlay, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessDialogProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { UIArcButton } from "./button";
import { ArcModalContent } from "./modal-shell";
import { arcModalFace, arcModalMotion, arcScrimColor } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcDialogProps extends HeadlessDialogProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc dialog: reference w440 r24 modal anatomy over the generic Overlay modal layer. */
export function UIArcDialog(props: UIArcDialogProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const triggerRef = createRef<NodeHandle>();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const structured =
    props.title !== undefined || props.description !== undefined || props.actions !== undefined;
  const showClose = props.showClose === undefined ? true : props.showClose;
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close" : s;
  };
  const panelStyle = mergeStyle(
    (): StyleSpec =>
      arcModalFace(t(), {
        w: 440,
        radius: 24,
        p: structured ? 0 : 20,
        gap: structured ? 0 : 12,
        overflow: structured ? "clip" : "scroll",
      }),
    props.style
  );
  const backdropStyle = mergeStyle(
    (): StyleSpec => ({
      align: "center",
      justify: "center",
      p: 16,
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
          return "Dialog";
        }}
        disabled={props.disabled}
        backdropStyle={backdropStyle}
        motion={arcModalMotion(reduce(), { scale: 0.96, y: 8, exitScale: 0.98, exitY: 4 })}
        style={panelStyle}
      >
        <ArcModalContent
          t={t()}
          reduce={reduce()}
          title={props.title}
          description={props.description}
          children={props.children}
          actions={props.actions}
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
