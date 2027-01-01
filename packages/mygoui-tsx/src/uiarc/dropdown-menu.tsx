import { ButtonBase, Column, Row, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type {
  ContextActionItem,
  ContextActionsTargetState,
  HeadlessContextActionsProps,
} from "../headless/commands/index";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { ArcChevron } from "./overlay-parts";
import { ArcMenuOverlay, arcTriggerButtonStyle, type ArcMenuEntry } from "./menu-panel";
import { arcMenuSpringMotion } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcDropdownMenuProps extends Omit<HeadlessContextActionsProps, "targetLabel"> {
  label?: Reactive<string>;
  targetLabel?: Reactive<string>;
}

function asActions(raw: unknown): ContextActionItem[] {
  return Array.isArray(raw) ? (raw as ContextActionItem[]) : [];
}

/** UIArc dropdown menu: Secondary Small trigger + measured Overlay menu panel. */
export function UIArcDropdownMenu(props: UIArcDropdownMenuProps): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerRef = createRef<NodeHandle>();
  const triggerLabel = (): string => {
    if (props.label !== undefined) return strOf(props.label);
    if (props.targetLabel !== undefined) return strOf(props.targetLabel);
    return "Actions";
  };
  const items = (): ArcMenuEntry[] => asActions(readReactive<ContextActionItem[]>(props.items, []));
  const isOpen = () => ctrl.read();
  const state: ContextActionsTargetState = {
    open: isOpen,
    toggle: () => ctrl.sync(!isOpen()),
    openNow: () => ctrl.sync(true),
  };
  // Reference DropdownMenu trigger: Secondary Medium button (44px, px16)
  // opening on pointer press; release click is consumed by the popup.
  let pointerPressed = false;
  const targetStyle = mergeStyle(
    (): StyleSpec => arcTriggerButtonStyle(t(), reduce(), "secondary", false, { gap: 8, minH: 44, px: 16 }),
    props.targetStyle
  );
  const trigger = (
    <ButtonBase
      ref={(handle: NodeHandle | null) => {
        triggerRef.current = handle;
      }}
      label={triggerLabel}
      role="menubutton"
      accessExpanded={isOpen}
      disabled={props.disabled}
      style={targetStyle}
      onKeyDown={(event: EventPayload) => {
        const key = String(event.key || "").toLowerCase();
        if ((key === "down" || key === "up") && !isOpen() && !boolOf(props.disabled)) {
          event.preventDefault?.();
          ctrl.sync(true);
          return true;
        }
        return false;
      }}
      onClick={() => {
        if (boolOf(props.disabled)) return;
        if (pointerPressed) {
          pointerPressed = false;
          return;
        }
        if (props.openOn === "context") return;
        ctrl.sync(!isOpen());
      }}
      onPointer={(e: EventPayload) => {
        if (boolOf(props.disabled)) return;
        if (props.openOn === "click") return;
        if (Number(e.button) === 1 && e.kind === "press") {
          ctrl.sync(true);
          return;
        }
        if (Number(e.button) === 0 && e.kind === "press" && props.openOn !== "context") {
          pointerPressed = true;
          ctrl.sync(!isOpen());
        }
      }}
    >
      {props.renderTarget ? (
        props.renderTarget(state)
      ) : (
        <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", justify: "center" }}>
          <Text style={{ noWrap: true, fontSize: TypeScale.sm }}>{triggerLabel}</Text>
          <ArcChevron open={isOpen} reduce={reduce()} />
        </Row>
      )}
    </ButtonBase>
  );
  const pick = (item: ArcMenuEntry) => {
    if (item.disabled) return;
    const value = item.value === undefined ? item.label : item.value;
    if (props.onSelect) props.onSelect(value, item as ContextActionItem);
    ctrl.sync(false);
    triggerRef.current?.focus({ preventScroll: true });
  };
  return (
    <Column
      style={mergeStyle((): StyleSpec => ({ w: "fit", minW: 0, gap: 0, align: "start" }), props.style)}
      hidden={props.hidden}
      key={props.key}
    >
      {trigger}
      <ArcMenuOverlay
        t={t()}
        reduce={reduce()}
        open={isOpen}
        setOpen={(next) => ctrl.sync(next)}
        anchor={triggerRef}
        label={triggerLabel}
        items={items}
        onPick={pick}
        placement="bottom"
        align="start"
        offset={4}
        panelStyle={props.menuStyle}
        itemStyle={props.itemStyle}
        separatorStyle={props.separatorStyle}
        shortcutStyle={props.shortcutStyle}
        descriptionStyle={props.descriptionStyle}
        motion={arcMenuSpringMotion(reduce())}
        disabled={props.disabled}
        minWidth={160}
      />
    </Column>
  );
}
