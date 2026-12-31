import { Box, ButtonBase, Portal, Text, signal, windowSize } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { isSignalLike, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { consumeKey } from "../commands/keyboard";

export interface FloatingPanelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FloatingPanelSize {
  width?: number;
  height?: number;
}

export interface HeadlessFloatingPanelProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Preferred window-relative bounds; constrained to the window while drawn. */
  bounds?: Reactive<FloatingPanelRect>;
  defaultBounds?: Partial<FloatingPanelRect>;
  onBoundsChange?: (bounds: FloatingPanelRect) => void;
  /** Minimum size when space permits. */
  minimum?: FloatingPanelSize;
  label?: Reactive<string>;
  title?: Reactive<string>;
  triggerLabel?: Reactive<string>;
  triggerContent?: unknown;
  closeLabel?: Reactive<string>;
  showClose?: boolean;
  showTrigger?: boolean;
  triggerStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  moveStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  resizeStyle?: StyleSpec | (() => StyleSpec);
  resizeContent?: unknown;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}

function finite(raw: unknown, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeRect(raw: unknown, fallback: FloatingPanelRect): FloatingPanelRect {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<FloatingPanelRect>;
  return {
    x: finite(r.x, fallback.x),
    y: finite(r.y, fallback.y),
    width: finite(r.width, fallback.width),
    height: finite(r.height, fallback.height),
  };
}

function pointerPoint(event: EventPayload): [number, number] {
  const wx = Number(event.windowX);
  const wy = Number(event.windowY);
  if (Number.isFinite(wx) && Number.isFinite(wy)) return [wx, wy];
  return [Number(event.x) || 0, Number(event.y) || 0];
}

/**
 * Non-modal floating tool panel rendered in a window-level portal: a trigger
 * toggles visibility, the panel's move and resize handles support pointer
 * drags plus arrow keys and Escape cancels an active drag, and bounds stay
 * constrained inside the window at the minimum size. The app owns the
 * preferred bounds, so shrinking the window does not discard them.
 */
export function HeadlessFloatingPanel(props: HeadlessFloatingPanelProps = {}): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen === undefined ? false : props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const vp = windowSize();
  const fallbackBounds: FloatingPanelRect = normalizeRect(props.defaultBounds, {
    x: 0,
    y: 0,
    width: 264,
    height: 184,
  });
  const internalBounds = signal<FloatingPanelRect>(fallbackBounds);
  const minW = (): number => Math.max(0, finite(props.minimum?.width, 0));
  const minH = (): number => Math.max(0, finite(props.minimum?.height, 0));
  const readBounds = (): FloatingPanelRect =>
    props.bounds !== undefined
      ? normalizeRect(readReactive(props.bounds, internalBounds.get()), fallbackBounds)
      : internalBounds.get();
  const setBoundsRaw = (value: FloatingPanelRect): void => {
    if (props.bounds === undefined) {
      internalBounds.set(value);
    } else if (isSignalLike<FloatingPanelRect>(props.bounds)) {
      props.bounds.set(value);
    }
    if (props.onBoundsChange) props.onBoundsChange(value);
  };
  const writeBounds = (next: FloatingPanelRect): void => {
    setBoundsRaw(constrain(next));
  };
  const constrain = (raw: FloatingPanelRect): FloatingPanelRect => {
    const size = vp.get();
    const right = Math.max(0, finite(size.width, 0));
    const bottom = Math.max(0, finite(size.height, 0));
    const w = Math.max(0, Math.min(right, Math.max(minW(), raw.width)));
    const h = Math.max(0, Math.min(bottom, Math.max(minH(), raw.height)));
    const x = Math.max(0, Math.min(raw.x, right - w));
    const y = Math.max(0, Math.min(raw.y, bottom - h));
    return { x, y, width: w, height: h };
  };
  const title = (): string => {
    if (props.title !== undefined) return strOf(props.title);
    if (props.label !== undefined) return strOf(props.label);
    return "Floating panel";
  };
  const closeLabel = (): string => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close panel" : s;
  };

  let dragging = false;
  let resizeMode = false;
  let preferred: FloatingPanelRect = fallbackBounds;
  let startRect: FloatingPanelRect = fallbackBounds;
  let originX = 0;
  let originY = 0;

  const applyDrag = (r: FloatingPanelRect, dx: number, dy: number, resize: boolean): FloatingPanelRect => {
    const next = { ...r };
    if (resize) {
      const size = vp.get();
      const maxW = Math.max(0, finite(size.width, 0) - r.x);
      const maxH = Math.max(0, finite(size.height, 0) - r.y);
      next.width = Math.min(maxW, r.width + dx);
      next.height = Math.min(maxH, r.height + dy);
    } else {
      next.x += dx;
      next.y += dy;
    }
    return constrain(next);
  };

  const beginDrag = (resize: boolean, event: EventPayload): void => {
    if (event.button !== undefined && Number(event.button) !== 0) return;
    preferred = readBounds();
    startRect = constrain(preferred);
    originX = pointerPoint(event)[0];
    originY = pointerPoint(event)[1];
    dragging = true;
    resizeMode = resize;
  };
  const moveDrag = (event: EventPayload): void => {
    if (!dragging) return;
    const [px, py] = pointerPoint(event);
    writeBounds(applyDrag(startRect, px - originX, py - originY, resizeMode));
  };
  const cancelDragState = (): void => {
    dragging = false;
    setBoundsRaw(preferred);
  };
  const endDrag = (): void => {
    dragging = false;
  };
  const makePointerHandler = (resize: boolean) => (event: EventPayload): void => {
    if (Boolean(readReactive(props.disabled, false))) return;
    const kind = String(event.kind || "");
    if (kind === "press") {
      beginDrag(resize, event);
      return;
    }
    if (kind === "move") {
      if (dragging && resizeMode === resize) moveDrag(event);
      return;
    }
    if (kind === "cancel") {
      if (dragging) cancelDragState();
      return;
    }
    if (kind === "release") endDrag();
  };
  const makeKeyHandler = (resize: boolean) => (event: EventPayload): boolean | void => {
    const mods = event.mods;
    if ((Array.isArray(mods) && mods.length > 0) || (typeof mods === "number" && mods !== 0)) return false;
    const key = String(event.key || "").toLowerCase();
    if (key === "escape") {
      if (!dragging) return false;
      consumeKey(event);
      cancelDragState();
      return true;
    }
    const step = 8;
    let dx = 0;
    let dy = 0;
    if (key === "left") dx = -step;
    else if (key === "right") dx = step;
    else if (key === "up") dy = -step;
    else if (key === "down") dy = step;
    else return false;
    consumeKey(event);
    writeBounds(applyDrag(constrain(readBounds()), dx, dy, resize));
    return true;
  };
  const onMovePointer = makePointerHandler(false);
  const onMoveKey = makeKeyHandler(false);
  const onResizePointer = makePointerHandler(true);
  const onResizeKey = makeKeyHandler(true);

  const panelStyle = (): StyleSpec => {
    const b = constrain(readBounds());
    const raw =
      typeof props.panelStyle === "function" ? props.panelStyle() : props.panelStyle || {};
    return {
      position: "absolute",
      overflow: "clip",
      direction: "vertical",
      align: "stretch",
      left: b.x,
      top: b.y,
      w: b.width,
      h: b.height,
      ...(raw as any),
    };
  };
  const triggerStyle = mergeStyle((): StyleSpec => ({}), props.triggerStyle);
  const moveStyle = mergeStyle((): StyleSpec => ({}), props.moveStyle);
  const resizeStyle = mergeStyle(
    (): StyleSpec => ({
      position: "absolute",
      right: 6,
      bottom: 6,
    }),
    props.resizeStyle
  );
  const label = () => title();
  const portal = (
    <Portal
      open={ctrl.read}
      modal={false}
      role="dialog"
      label={label}
      dismissOnEscape
      dismissOnOutside={false}
      style={panelStyle}
      disabled={props.disabled}
      hidden={props.hidden}
    >
      <Box
        focusable
        label="Move panel"
        style={moveStyle}
        onPointer={onMovePointer}
        onKeyDown={onMoveKey}
      >
        <Text role="heading" style={props.titleStyle}>{title}</Text>
      </Box>
      {props.children}
      {props.showClose ? (
        <ButtonBase
          label={closeLabel}
          role="button"
          style={props.closeStyle}
          onClick={() => ctrl.sync(false)}
        >
          <Text style={{ noWrap: true }}>{closeLabel}</Text>
        </ButtonBase>
      ) : null}
      <Box
        focusable
        label="Resize panel"
        style={resizeStyle}
        onPointer={onResizePointer}
        onKeyDown={onResizeKey}
      >
        {props.resizeContent !== undefined ? (
          props.resizeContent
        ) : (
          <Text style={{ noWrap: true }}>↘</Text>
        )}
      </Box>
    </Portal>
  );
  const showTrigger = props.showTrigger !== false && props.triggerLabel !== undefined;
  return (
    <>
      {showTrigger ? (
        <ButtonBase
          label={props.triggerLabel}
          role="button"
          accessExpanded={ctrl.read}
          disabled={props.disabled}
          style={triggerStyle}
          onClick={() => {
            if (Boolean(readReactive(props.disabled, false))) return;
            ctrl.sync(!ctrl.read());
          }}
        >
          {props.triggerContent !== undefined ? (
            props.triggerContent
          ) : (
            <Text style={{ noWrap: true }}>{() => strOf(props.triggerLabel)}</Text>
          )}
        </ButtonBase>
      ) : null}
      {portal}
    </>
  );
}
