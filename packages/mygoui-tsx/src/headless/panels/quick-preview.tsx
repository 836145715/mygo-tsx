import { Box, ButtonBase, Column, Row, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { consumeKey } from "../commands/keyboard";

export interface HeadlessQuickPreviewProps {
  triggerLabel: Reactive<string>;
  label?: Reactive<string>;
  title?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "end";
  offset?: number;
  openOnHover?: boolean;
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  onOpenChange?: (open: boolean) => void;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}

/**
 * Anchored quick preview panel: trigger opens/closes the preview (activation
 * or pointer-enter when `openOnHover`), Escape consumes and closes through
 * G25 key events, and a transparent backdrop catches outside presses. The
 * panel is positioned with absolute/left/top/right/bottom placement styles.
 */
export function HeadlessQuickPreview(props: HeadlessQuickPreviewProps): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerRef = createRef<NodeHandle>();
  const placement = props.placement || "bottom";
  const close = () => ctrl.sync(false);
  const onKeyDown = (event: EventPayload): boolean | void => {
    if (String(event.key || "") === "escape" && ctrl.read()) {
      consumeKey(event);
      close();
      triggerRef.current?.focus({ preventScroll: true });
      return true;
    }
    return false;
  };
  const rootStyle = (): StyleSpec => {
    const raw = typeof props.style === "function" ? props.style() : props.style || {};
    return { position: "relative", w: "fit", zIndex: 30, ...(raw as any) };
  };
  const panelStyle = (): StyleSpec => {
    const raw =
      typeof props.panelStyle === "function" ? props.panelStyle() : props.panelStyle || {};
    const gap = props.offset ?? 8;
    const base: StyleSpec = {
      position: "absolute",
      zIndex: 20,
      p: 12,
      gap: 8,
      minW: 220,
      radius: 12,
    };
    if (placement === "bottom") base.top = 38 + gap;
    else if (placement === "top") base.bottom = 38 + gap;
    else if (placement === "right") {
      base.left = 38 + gap;
      base.top = 0;
    } else {
      base.right = 38 + gap;
      base.top = 0;
    }
    if (placement === "bottom" || placement === "top") {
      if (props.align === "end") base.right = 0;
      else base.left = 0;
    }
    return { ...base, ...(raw as any) };
  };
  const backdropStyle = (): StyleSpec => ({
    position: "absolute",
    top: -1200,
    left: -1200,
    w: 2400,
    h: 2400,
    zIndex: 19,
    bg: "#00000000",
  });
  const label = () => {
    if (props.title !== undefined) return strOf(props.title);
    if (props.label !== undefined) return strOf(props.label);
    return strOf(props.triggerLabel);
  };
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close preview" : s;
  };
  return (
    <Column style={rootStyle} hidden={props.hidden} key={props.key}>
      <Box
        ref={triggerRef}
        label={props.triggerLabel}
        role="button"
        focusable
        accessExpanded={ctrl.read}
        disabled={props.disabled}
        style={props.triggerStyle}
        onClick={() => {
          if (props.disabled !== undefined && Boolean(readReactive(props.disabled))) return;
          ctrl.sync(!ctrl.read());
        }}
        onPointerEnter={() => {
          if (props.disabled !== undefined && Boolean(readReactive(props.disabled))) return;
          if (props.openOnHover) ctrl.sync(true);
        }}
        onKeyDown={(event: EventPayload) => {
          if (String(event.key || "") === "escape" && ctrl.read()) {
            consumeKey(event);
            close();
            return true;
          }
          if (String(event.key || "") === "enter" || String(event.key || "") === "space") {
            consumeKey(event);
            ctrl.sync(!ctrl.read());
            return true;
          }
          return false;
        }}
      >
        <Text style={{ noWrap: true }}>{() => strOf(props.triggerLabel)}</Text>
      </Box>
      <Show when={ctrl.read}>
        <Box
          label="quick-preview-backdrop"
          accessHidden
          style={backdropStyle}
          onClick={close}
        />
        <Column
          role="dialog"
          label={label}
          focusable
          style={panelStyle}
          onKeyDown={onKeyDown}
        >
          <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }}>
            {props.title !== undefined ? (
              <Text style={props.titleStyle}>{() => strOf(props.title)}</Text>
            ) : null}
            {props.showClose ? (
              <ButtonBase
                label={closeLabel}
                role="button"
                style={props.closeStyle}
                onKeyDown={onKeyDown}
                onClick={close}
              >
                <Text style={{ noWrap: true }}>{closeLabel}</Text>
              </ButtonBase>
            ) : null}
          </Row>
          {props.children}
        </Column>
      </Show>
    </Column>
  );
}
