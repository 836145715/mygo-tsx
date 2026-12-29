import { ButtonBase, Dialog, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { strOf } from "../../shared/reactive";

export interface HeadlessDialogProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  title?: Reactive<string>;
  description?: Reactive<string>;
  label?: Reactive<string>;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  /** Custom action row rendered after the body. */
  actions?: unknown;
}

/**
 * Modal dialog built on MyGo's native Dialog layer: while open, focus stays
 * inside the panel, backdrop press / Escape dismiss it, assistive technology
 * sees only the dialog and focus returns to the opener on close.
 */
export function HeadlessDialog(props: HeadlessDialogProps = {}): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const label = () => {
    if (props.label !== undefined) return strOf(props.label);
    if (props.title !== undefined) return strOf(props.title);
    return "Dialog";
  };
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close" : s;
  };
  return (
    <Dialog
      open={ctrl.read}
      role="dialog"
      label={label}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
      onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
    >
      {props.title !== undefined ? (
        <Text style={props.titleStyle}>{() => strOf(props.title)}</Text>
      ) : null}
      {props.description !== undefined ? (
        <Text style={props.descriptionStyle}>{() => strOf(props.description)}</Text>
      ) : null}
      {props.children}
      {props.actions}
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
    </Dialog>
  );
}
