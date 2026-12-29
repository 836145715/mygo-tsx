import { ButtonBase, Column, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { strOf } from "../../shared/reactive";

export interface HeadlessTooltipProps {
  text: Reactive<string>;
  label?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top";
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  renderTrigger?: (state: { open: () => boolean; show: () => void; hide: () => void }) => unknown;
}

/**
 * Short hint attached to a named control. The panel has role=tooltip and is
 * shown while the trigger has focus or was activated; leaving focus hides it.
 * The trigger label is the accessible name and the hint adds description
 * text. Hover-only timing needs pointer-enter events (not exposed yet), so
 * focus and activation are the reliable triggers.
 */
export function HeadlessTooltip(props: HeadlessTooltipProps): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerLabel = () => strOf(props.label || "Show hint");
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
      zIndex: 30,
      px: 10,
      py: 6,
      radius: 8,
      maxW: 260,
    };
    if (placement === "top") base.bottom = 34;
    else base.top = 34;
    return { ...base, ...(raw as any) };
  };
  const show = () => ctrl.sync(true);
  const hide = () => ctrl.sync(false);
  return (
    <Column style={rootStyle} hidden={props.hidden} key={props.key}>
      {props.renderTrigger ? (
        props.renderTrigger({ open: () => ctrl.read(), show, hide })
      ) : (
        <ButtonBase
          label={triggerLabel}
          role="button"
          disabled={props.disabled}
          style={props.triggerStyle}
          onFocusChange={(e: EventPayload) => {
            if (e.value) ctrl.sync(true);
            else ctrl.sync(false);
          }}
          onClick={show}
        >
          <Text style={{ noWrap: true }}>{triggerLabel}</Text>
        </ButtonBase>
      )}
      <Show when={ctrl.read}>
        <Column role="tooltip" label={() => strOf(props.text)} style={panelStyle}>
          <Text style={props.textStyle}>{() => strOf(props.text)}</Text>
        </Column>
      </Show>
    </Column>
  );
}
