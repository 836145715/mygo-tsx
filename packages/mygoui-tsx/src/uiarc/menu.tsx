import { ButtonBase, Column, Row, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessMenuProps } from "../headless/overlays/index";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { ArcChevron } from "./overlay-parts";
import { ArcMenuOverlay, arcTriggerButtonStyle, type ArcMenuEntry } from "./menu-panel";

export type { ArcMenuEntry as UIArcMenuEntry } from "./menu-panel";
import { uiarcTheme } from "./styles";

export interface UIArcMenuProps extends Omit<HeadlessMenuProps, "items" | "onSelect"> {
  items: Reactive<ArcMenuEntry[]>;
  onSelect?: (value: string, item: ArcMenuEntry) => void;
}

function asItems(raw: unknown): ArcMenuEntry[] {
  return Array.isArray(raw) ? (raw as ArcMenuEntry[]) : [];
}

/** UIArc menu: Secondary Small trigger + drawn Overlay menu panel. */
export function UIArcMenu(props: UIArcMenuProps): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerRef = createRef<NodeHandle>();
  const anchor = (): string => {
    if (props.anchor !== undefined) return String(props.anchor);
    return strOf(props.label || "Menu");
  };
  const items = (): ArcMenuEntry[] => asItems(readReactive<ArcMenuEntry[]>(props.items, []));
  const isOpen = () => ctrl.read();
  // Reference Menu trigger: Secondary Medium button (44px, px16) whose popup
  // opens as the pointer goes down; the release click is taken by the popup.
  let pointerPressed = false;
  const triggerStyle = mergeStyle(
    (): StyleSpec => arcTriggerButtonStyle(t(), reduce(), "secondary", false, { gap: 8, minH: 44, px: 16 }),
    props.style
  );
  const trigger = (
    <ButtonBase
      ref={(handle: NodeHandle | null) => {
        triggerRef.current = handle;
      }}
      label={anchor}
      role="menubutton"
      accessExpanded={isOpen}
      disabled={props.disabled}
      style={triggerStyle}
      onKeyDown={(event: EventPayload) => {
        const key = String(event.key || "").toLowerCase();
        if ((key === "down" || key === "up") && !isOpen()) {
          event.preventDefault?.();
          ctrl.sync(true);
          return true;
        }
        return false;
      }}
      onPointer={(event: EventPayload) => {
        if (boolOf(props.disabled)) return;
        if (event.kind === "press" && Number(event.button) === 0) {
          pointerPressed = true;
          ctrl.sync(!isOpen());
        }
      }}
      onClick={() => {
        if (pointerPressed) {
          pointerPressed = false;
          return;
        }
        ctrl.sync(!isOpen());
      }}
    >
      <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", justify: "center" }}>
        <Text style={{ noWrap: true, maxLines: 1 }}>{anchor}</Text>
        <ArcChevron open={isOpen} reduce={reduce()} />
      </Row>
    </ButtonBase>
  );
  const pick = (item: ArcMenuEntry) => {
    if (item.disabled) return;
    const value = item.value === undefined ? item.label : item.value;
    if (props.onSelect) props.onSelect(value, item);
    ctrl.sync(false);
    triggerRef.current?.focus({ preventScroll: true });
  };
  return (
    <Column style={{ w: "fit", minW: 0, gap: 0, align: "start" }} hidden={props.hidden} key={props.key}>
      {trigger}
      <ArcMenuOverlay
        t={t()}
        reduce={reduce()}
        open={isOpen}
        setOpen={(next) => ctrl.sync(next)}
        anchor={triggerRef}
        label={anchor}
        items={items}
        onPick={pick}
        placement={props.placement || "bottom"}
        align={props.align || "start"}
        offset={props.offset === undefined ? 4 : props.offset}
        disabled={props.disabled}
        minWidth={160}
      />
    </Column>
  );
}
