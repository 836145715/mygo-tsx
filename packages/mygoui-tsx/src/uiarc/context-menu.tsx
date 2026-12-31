import { Box, Column, Row, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessContextMenuProps, MenuItemStyle } from "../headless/overlays/index";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { ArcMenuOverlay, type ArcMenuEntry } from "./menu-panel";
import { arcButtonFace } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcContextMenuProps extends Omit<HeadlessContextMenuProps, "items" | "onSelect"> {
  items: Reactive<ArcMenuEntry[]>;
  onSelect?: (value: string, item: ArcMenuEntry) => void;
}

function asItems(raw: unknown): ArcMenuEntry[] {
  return Array.isArray(raw) ? (raw as ArcMenuEntry[]) : [];
}

function resolveMenuItem(style: MenuItemStyle | undefined, item: ArcMenuEntry): StyleSpec | undefined {
  if (style === undefined) return undefined;
  if (typeof style === "function") {
    const out = (style as any).length >= 1 ? (style as any)(item) : (style as () => StyleSpec)();
    return typeof out === "function" ? out() : out;
  }
  return style;
}

/** UIArc drawn context menu: arbitrary focusable target + measured Overlay menu. */
export function UIArcContextMenu(props: UIArcContextMenuProps): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const targetRef = createRef<NodeHandle>();
  const isOpen = () => ctrl.read();
  const items = (): ArcMenuEntry[] => asItems(readReactive<ArcMenuEntry[]>(props.items, []));
  const label = (): string => {
    if (props.label !== undefined) return strOf(props.label);
    return strOf(props.targetLabel);
  };
  const targetStyle = mergeStyle(
    (): StyleSpec => {
      const face = arcButtonFace(t(), "secondary");
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: "fit",
        minH: 44,
        px: 16,
        py: 0,
        gap: 6,
        radius: 18,
        borderWidth: 1,
        fontSize: TypeScale.sm,
        fontWeight: TypeScale.labelWeight,
        cursor: "pointer",
        ...face,
        borderColor: t().borderStrong,
        fg: t().textSecondary,
        hover: { bg: t().surfaceMuted, fg: t().foreground },
        animate: reduce()
          ? { duration: -1, colors: true, pose: true }
          : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
      };
    },
    props.targetStyle
  );
  const trigger = (
    <Box
      ref={(handle: NodeHandle | null) => {
        targetRef.current = handle;
      }}
      label={props.targetLabel}
      role="button"
      focusable
      accessExpanded={isOpen}
      disabled={props.disabled}
      style={targetStyle}
      onKeyDown={(event: EventPayload) => {
        const key = String(event.key || "").toLowerCase();
        if (key === "escape" && isOpen()) {
          event.preventDefault?.();
          ctrl.sync(false);
          return true;
        }
        if (key === "enter" || key === "space") {
          event.preventDefault?.();
          ctrl.sync(!isOpen());
          return true;
        }
        return false;
      }}
      onClick={() => {
        if (!boolOf(props.disabled)) ctrl.sync(true);
      }}
      onPointer={(e: EventPayload) => {
        if (boolOf(props.disabled)) return;
        if (Number(e.button) === 1 && e.kind === "press") ctrl.sync(true);
      }}
    >
      <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill", justify: "center" }}>
        <Text style={{ noWrap: true, fontSize: TypeScale.sm }}>{() => strOf(props.targetLabel)}</Text>
      </Row>
    </Box>
  );
  const pick = (item: ArcMenuEntry) => {
    if (item.disabled) return;
    const value = item.value === undefined ? item.label : item.value;
    if (props.onSelect) props.onSelect(value, item);
    ctrl.sync(false);
    targetRef.current?.focus({ preventScroll: true });
  };
  const itemStyle = (item: ArcMenuEntry): StyleSpec => {
    const custom = resolveMenuItem(props.itemStyle, item);
    return custom || {};
  };
  return (
    <Column
      style={mergeStyle((): StyleSpec => ({ w: "fit", minW: 0, gap: 0, align: "start" }), props.style)}
      hidden={props.hidden}
      disabled={props.disabled}
      key={props.key}
    >
      {trigger}
      <ArcMenuOverlay
        t={t()}
        reduce={reduce()}
        open={isOpen}
        setOpen={(next) => ctrl.sync(next)}
        anchor={targetRef}
        label={label}
        items={items}
        onPick={pick}
        placement="bottom"
        align="start"
        offset={4}
        panelStyle={props.menuStyle}
        itemStyle={itemStyle}
        separatorStyle={props.separatorStyle}
        disabled={props.disabled}
        minWidth={180}
      />
    </Column>
  );
}

/** Reference DrawnContextMenu alias. */
export const UIArcDrawnContextMenu = UIArcContextMenu;
export type UIArcDrawnContextMenuProps = UIArcContextMenuProps;
