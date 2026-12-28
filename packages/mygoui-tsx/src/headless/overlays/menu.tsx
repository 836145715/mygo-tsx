import { Menu } from "@mygo-tsx/core";
import type { EventPayload, MenuItemDef, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { strOf } from "../utils";

export interface HeadlessMenuProps {
  items: Reactive<MenuItemDef[]>;
  label?: Reactive<string>;
  anchor?: string;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onSelect?: (value: string, item: MenuItemDef) => void;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Command menu over MyGo's native popup menu button: the trigger is a
 * button, the popup has native keyboard navigation/Escape/outside dismissal,
 * separators, checked/disabled/danger items, and reports the selected value.
 */
export function HeadlessMenu(props: HeadlessMenuProps): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const anchor = props.anchor !== undefined ? props.anchor : strOf(props.label || "Menu");
  const items = (): MenuItemDef[] => {
    const raw = props.items;
    const v = typeof raw === "function" ? (raw as any)() : raw;
    return Array.isArray(v) ? (v as MenuItemDef[]) : [];
  };
  return (
    <Menu
      label={anchor}
      anchor={anchor}
      open={ctrl.read}
      items={() => items()}
      placement={props.placement}
      align={props.align}
      offset={props.offset}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
      onSelect={(e: EventPayload) => {
        const value = String(e.value === undefined ? e.label || "" : e.value);
        const item = items().find((it) => (it.value === undefined ? it.label : it.value) === value);
        if (props.onSelect) props.onSelect(value, item || { label: value, value });
        ctrl.sync(false);
      }}
    />
  );
}
