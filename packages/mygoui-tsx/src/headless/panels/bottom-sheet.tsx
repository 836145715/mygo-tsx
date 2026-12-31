import { ButtonBase, Column, DialogBase, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { strOf } from "../../shared/reactive";

export type BottomSheetSide = "bottom" | "right" | "left";

export interface HeadlessBottomSheetProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  side?: BottomSheetSide;
  label?: Reactive<string>;
  title?: Reactive<string>;
  description?: Reactive<string>;
  children?: unknown;
  /** Action row rendered in the structured footer. */
  actions?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Modal sheet panel built on DialogBase: the native modal layer supplies the
 * backdrop and panel roles, focus containment and Escape/backdrop dismissal.
 * The default edge is the bottom; left/right edges reuse the same primitive.
 */
export function HeadlessBottomSheet(props: HeadlessBottomSheetProps = {}): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const side: BottomSheetSide = props.side || "bottom";
  const panelStyle = (): StyleSpec => {
    const raw = typeof props.style === "function" ? props.style() : props.style || {};
    const base: StyleSpec = {
      position: "relative",
      p: 16,
      gap: 10,
      align: side === "bottom" ? "stretch" : "start",
    };
    if (side === "bottom") {
      base.w = "fill";
      base.maxW = "fill";
      base.h = "fit";
      base.maxH = "fill";
      base.alignSelf = "center";
    } else {
      base.w = 340;
      base.maxW = "fill";
      base.h = "fill";
      base.minH = 0;
      base.alignSelf = side === "right" ? "end" : "start";
    }
    return { ...base, ...(raw as any) };
  };
  const backdropStyle = (): StyleSpec => {
    const raw =
      typeof props.backdropStyle === "function" ? props.backdropStyle() : props.backdropStyle || {};
    return {
      position: "relative",
      align: "stretch",
      justify: side === "bottom" ? "end" : "center",
      p: 0,
      ...(raw as any),
    };
  };
  const label = () => {
    if (props.label !== undefined) return strOf(props.label);
    if (props.title !== undefined) return strOf(props.title);
    return "Bottom sheet";
  };
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close sheet" : s;
  };
  return (
    <DialogBase
      open={ctrl.read}
      role="dialog"
      label={label}
      style={panelStyle}
      backdropStyle={backdropStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
    >
      <Row style={{ w: "fill", direction: "horizontal", align: "center", gap: 8 }}>
        {props.title !== undefined ? (
          <Text style={props.titleStyle}>{() => strOf(props.title)}</Text>
        ) : null}
        {props.showClose ? (
          <ButtonBase
            label={closeLabel}
            role="button"
            style={props.closeStyle}
            onClick={() => ctrl.sync(false)}
          >
            <Text>{closeLabel}</Text>
          </ButtonBase>
        ) : null}
      </Row>
      {props.description !== undefined ? (
        <Text style={props.descriptionStyle}>{() => strOf(props.description)}</Text>
      ) : null}
      <Column style={{ w: "fill", minW: 0, gap: 8 }}>{props.children}</Column>
    </DialogBase>
  );
}
