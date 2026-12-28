import { ButtonBase, Column, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { strOf } from "../utils";

export interface HeadlessPreviewCardProps {
  triggerLabel: Reactive<string>;
  label?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top";
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  renderTrigger?: (state: { open: () => boolean; toggle: () => void }) => unknown;
}

/**
 * Rich preview panel opened from an explicit trigger (Enter/Space or click).
 * The trigger exposes aria-expanded; the panel is a named group. Hover-open
 * preview cards need pointer-enter events which MyGo does not expose to TSX
 * yet, so activation is explicit.
 */
export function HeadlessPreviewCard(props: HeadlessPreviewCardProps): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const label = (): string => {
    if (props.label !== undefined) return strOf(props.label);
    return strOf(props.triggerLabel);
  };
  const placement = props.placement === "top" ? "top" : "bottom";
  const rootStyle = (): StyleSpec => {
    const raw = typeof props.style === "function" ? props.style() : props.style || {};
    return { position: "relative", w: "fit", zIndex: 20, ...(raw as any) };
  };
  const panelStyle = (): StyleSpec => {
    const raw = typeof props.panelStyle === "function" ? props.panelStyle() : props.panelStyle || {};
    const base: StyleSpec = {
      position: "absolute",
      left: 0,
      zIndex: 20,
      p: 12,
      radius: 12,
      gap: 6,
      minW: 180,
    };
    if (placement === "top") base.bottom = 36;
    else base.top = 36;
    return { ...base, ...(raw as any) };
  };
  const triggerState = { open: () => ctrl.read(), toggle: () => ctrl.sync(!ctrl.read()) };
  return (
    <Column style={rootStyle} hidden={props.hidden} key={props.key}>
      {props.renderTrigger ? (
        props.renderTrigger(triggerState)
      ) : (
        <ButtonBase
          label={() => strOf(props.triggerLabel)}
          role="button"
          accessExpanded={ctrl.read}
          disabled={props.disabled}
          style={props.triggerStyle}
          onClick={() => ctrl.sync(!ctrl.read())}
        >
          <Text style={{ noWrap: true }}>{() => strOf(props.triggerLabel)}</Text>
        </ButtonBase>
      )}
      <Show when={ctrl.read}>
        <Column role="group" label={() => strOf(props.label !== undefined ? props.label : props.triggerLabel)} style={panelStyle}>
          {props.children}
        </Column>
      </Show>
    </Column>
  );
}
