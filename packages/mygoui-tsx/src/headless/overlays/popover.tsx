import { PopoverBase } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { strOf } from "../../shared/reactive";

export interface HeadlessPopoverProps {
  anchor?: Reactive<string>;
  label?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  /** Override the popup panel accessibility role (e.g. "dialog"). */
  role?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  children?: unknown;
}

/**
 * Anchored floating panel using MyGo PopoverBase: Escape and outside press
 * dismiss through the native layer; the trigger carries aria-expanded.
 * The anchor label is text; custom trigger visuals are limited to
 * `anchorStyle` (G31).
 */
export function HeadlessPopover(props: HeadlessPopoverProps = {}): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const anchor = (): string => {
    if (props.anchor !== undefined) {
      const a = props.anchor;
      if (typeof a === "function") return String(a() ?? "");
      if (a && typeof a === "object" && typeof (a as any).get === "function") {
        return String((a as any).get() ?? "");
      }
      return String(a ?? "");
    }
    return strOf(props.label || "Open");
  };
  const panelLabel = (): string => {
    if (props.label !== undefined) return strOf(props.label);
    return anchor();
  };
  return (
    <PopoverBase
      anchor={anchor}
      label={panelLabel}
      open={ctrl.read}
      placement={props.placement}
      align={props.align}
      offset={props.offset}
      style={props.style}
      anchorStyle={props.anchorStyle}
      role={props.role}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
    >
      {props.children}
    </PopoverBase>
  );
}
