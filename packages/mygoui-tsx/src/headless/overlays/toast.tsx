import { Show, Toast } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { strOf } from "../../shared/reactive";

export interface HeadlessToastProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  title?: Reactive<string>;
  description?: Reactive<string>;
  type?: "info" | "success" | "warning" | "error" | string;
  timeout?: number;
  id?: string;
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Toast lifecycle over MyGo's native toast layer: while open it adds a toast
 * with title/description/type/timeout; closing (timeout or unmount) removes
 * the native toast and reports close back into open state. The card look is
 * the native MyGo toast themed by the active palette (UIArc card styling is
 * a documented limitation).
 */
export function HeadlessToast(props: HeadlessToastProps = {}): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  return (
    <Show when={ctrl.read}>
      <Toast
        title={props.title === undefined ? "" : strOf(props.title)}
        description={props.description === undefined ? "" : strOf(props.description)}
        type={props.type === undefined ? "info" : props.type}
        timeout={props.timeout}
        id={props.id}
        onClose={() => ctrl.sync(false)}
        style={props.style}
        hidden={props.hidden}
        key={props.key}
      />
    </Show>
  );
}
