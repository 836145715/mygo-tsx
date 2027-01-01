import { Box, Column, Row, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { HeadlessContextMenuProps, MenuItemStyle } from "../headless/overlays/index";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { ArcMenuOverlay, type ArcMenuEntry } from "./menu-panel";
import { arcMenuFadeMotion } from "./overlay-styles";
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
  const pointerAnchorRef = createRef<NodeHandle>();
  const pointerPos = signal({ x: 0, y: 0 });
  const isOpen = () => ctrl.read();
  const items = (): ArcMenuEntry[] => asItems(readReactive<ArcMenuEntry[]>(props.items, []));
  const label = (): string => {
    // Reference drawn context menus expose no accessible name unless the
    // caller provides one (targetLabel names the trigger button, not the menu).
    if (props.label !== undefined) return strOf(props.label);
    return "";
  };
  const targetStyle = mergeStyle(
    (): StyleSpec => {
      const face = arcButtonFace(t(), "secondary");
      const red = reduce();
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: "fit",
        h: "fit",
        minH: 44,
        px: 16,
        py: 0,
        gap: 8,
        shrink: 0,
        radius: 18,
        borderWidth: 1,
        fontSize: TypeScale.sm,
        fontWeight: TypeScale.labelWeight,
        cursor: "pointer",
        ...face,
        pressed: { ...(face.pressed || {}), scale: red ? 1 : 0.97 },
        animate: red
          ? { duration: -1, colors: true, pose: true, shadow: true }
          : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true, shadow: true },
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
      disabled={props.disabled}
      style={targetStyle}
      onKeyDown={(event: EventPayload) => {
        const key = String(event.key || "").toLowerCase();
        if (key === "escape" && isOpen()) {
          event.preventDefault?.();
          ctrl.sync(false);
          return true;
        }
        return false;
      }}
      onPointer={(e: EventPayload) => {
        if (boolOf(props.disabled)) return;
        if (Number(e.button) === 1 && e.kind === "press") {
          pointerPos.set({ x: Number(e.x) || 0, y: Number(e.y) || 0 });
          ctrl.sync(true);
        }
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
  };
  const itemStyle = (item: ArcMenuEntry): StyleSpec => {
    const custom = resolveMenuItem(props.itemStyle, item);
    return custom || {};
  };
  return (
    <Column
      style={mergeStyle(
        (): StyleSpec => ({ position: "relative", w: "fit", minW: 0, gap: 0, align: "start" }),
        props.style
      )}
      hidden={props.hidden}
      disabled={props.disabled}
      key={props.key}
    >
      {trigger}
      <Box
        ref={(handle: NodeHandle | null) => {
          pointerAnchorRef.current = handle;
        }}
        style={() => ({
          position: "absolute",
          left: pointerPos.get().x,
          top: pointerPos.get().y,
          w: 0,
          h: 0,
          minW: 0,
          minH: 0,
        })}
      />
      <ArcMenuOverlay
        t={t()}
        reduce={reduce()}
        open={isOpen}
        setOpen={(next) => ctrl.sync(next)}
        anchor={pointerAnchorRef}
        label={label}
        items={items}
        onPick={pick}
        placement="bottom"
        align="start"
        offset={0}
        panelStyle={props.menuStyle}
        itemStyle={itemStyle}
        separatorStyle={props.separatorStyle}
        motion={arcMenuFadeMotion(reduce())}
        disabled={props.disabled}
        minWidth={160}
      />
    </Column>
  );
}

/** Reference DrawnContextMenu alias. */
export const UIArcDrawnContextMenu = UIArcContextMenu;
export type UIArcDrawnContextMenuProps = UIArcContextMenuProps;
