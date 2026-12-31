import { ButtonBase, Column, DialogBase, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { strOf } from "../../shared/reactive";

export type DrawerSide = "right" | "left" | "bottom" | "top";

export interface HeadlessDrawerProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  side?: DrawerSide;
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
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Edge-anchored dismissible drawer built on MyGo DialogBase. `backdropStyle`
 * places the panel on the requested edge (right/left/bottom); the native
 * modal layer keeps focus inside, dismisses on Escape or backdrop press and
 * returns focus on close. Swipe gestures are not wired yet (G31).
 */
export function HeadlessDrawer(props: HeadlessDrawerProps = {}): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const side: DrawerSide = props.side || "right";
  const panelStyle = (): StyleSpec => {
    const raw = typeof props.style === "function" ? props.style() : props.style || {};
    const base: StyleSpec = {
      position: "relative",
      p: 16,
      gap: 10,
      align: side === "bottom" ? "stretch" : "start",
    };
    if (side === "right" || side === "left") {
      base.w = 360;
      base.maxW = "fill";
      base.h = "fill";
      base.minH = 0;
      base.alignSelf = side === "right" ? "end" : "start";
    } else {
      base.w = "fill";
      base.h = "fit";
      base.maxH = 420;
      base.alignSelf = "stretch";
    }
    return { ...base, ...raw };
  };
  const backdropStyle = (): StyleSpec => {
    const raw =
      typeof props.backdropStyle === "function"
        ? props.backdropStyle()
        : props.backdropStyle || {};
    return {
      position: "relative",
      align: side === "right" ? "end" : side === "left" ? "start" : "stretch",
      justify: side === "bottom" ? "end" : side === "top" ? "start" : "center",
      p: side === "bottom" || side === "top" ? 0 : 16,
      bg: "#00000040",
      ...(raw as any),
    };
  };
  const label = () => {
    if (props.label !== undefined) return strOf(props.label);
    if (props.title !== undefined) return strOf(props.title);
    return "Drawer";
  };
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close drawer" : s;
  };
  return (
    <DialogBase
      open={ctrl.read}
      role="dialog"
      label={label}
      style={panelStyle}
      backdropStyle={backdropStyle}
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
