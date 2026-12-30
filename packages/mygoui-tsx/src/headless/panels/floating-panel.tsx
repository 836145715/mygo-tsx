import { Box, ButtonBase, Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { isSignalLike, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { consumeKey } from "../commands/keyboard";

export interface HeadlessFloatingPanelProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  title?: Reactive<string>;
  x?: Reactive<number>;
  y?: Reactive<number>;
  defaultX?: number;
  defaultY?: number;
  draggable?: boolean;
  keyboardStep?: number;
  triggerLabel?: Reactive<string>;
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  onOpenChange?: (open: boolean) => void;
  onPositionChange?: (x: number, y: number) => void;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  handleStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}
function asNumber(raw: unknown, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Draggable floating panel positioned with the existing absolute left/top
 * position styles. Dragging uses G25 pointer events on the header handle
 * (press/move/release deltas in window coordinates); the handle also consumes
 * Arrow keys (12px or `keyboardStep`) and Home to reset, so the panel remains
 * movable without a pointer. Position can be uncontrolled or controlled via
 * `x`/`y` signals/getters plus `onPositionChange`.
 */
export function HeadlessFloatingPanel(props: HeadlessFloatingPanelProps = {}): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen === undefined ? true : props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const internalX = signal(props.defaultX ?? 0);
  const internalY = signal(props.defaultY ?? 0);
  const controlledX = props.x !== undefined;
  const controlledY = props.y !== undefined;
  const readX = (): number =>
    controlledX ? asNumber(readReactive(props.x, 0), 0) : internalX.get();
  const readY = (): number =>
    controlledY ? asNumber(readReactive(props.y, 0), 0) : internalY.get();
  const writePosition = (nx: number, ny: number) => {
    if (!controlledX) internalX.set(nx);
    else if (isSignalLike<number>(props.x)) props.x.set(nx);
    if (!controlledY) internalY.set(ny);
    else if (isSignalLike<number>(props.y)) props.y.set(ny);
    if (props.onPositionChange) props.onPositionChange(nx, ny);
  };
  const step = props.keyboardStep ?? 12;
  const draggable = props.draggable !== false;
  let dragging = false;
  let startPointerX = 0;
  let startPointerY = 0;
  let startX = 0;
  let startY = 0;
  const pointOf = (event: EventPayload): [number, number] => {
    const wx = Number(event.windowX);
    const wy = Number(event.windowY);
    if (Number.isFinite(wx) && Number.isFinite(wy)) return [wx, wy];
    return [Number(event.x) || 0, Number(event.y) || 0];
  };
  const onHandlePointer = (event: EventPayload) => {
    if (!draggable) return;
    const kind = String(event.kind || "");
    if (kind === "press") {
      if (event.button !== undefined && Number(event.button) !== 0) return;
      const [px, py] = pointOf(event);
      dragging = true;
      startPointerX = px;
      startPointerY = py;
      startX = readX();
      startY = readY();
      return;
    }
    if (kind === "move") {
      if (!dragging) return;
      const [px, py] = pointOf(event);
      writePosition(startX + (px - startPointerX), startY + (py - startPointerY));
      return;
    }
    if (kind === "release" || kind === "cancel") dragging = false;
  };
  const onHandleKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "");
    if (key === "left" || key === "right" || key === "up" || key === "down") {
      consumeKey(event);
      let nx = readX();
      let ny = readY();
      if (key === "left") nx -= step;
      else if (key === "right") nx += step;
      else if (key === "up") ny -= step;
      else ny += step;
      writePosition(nx, ny);
      return true;
    }
    if (key === "home") {
      consumeKey(event);
      writePosition(props.defaultX ?? 0, props.defaultY ?? 0);
      return true;
    }
    return false;
  };
  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      position: "relative",
      w: "fill",
      minW: 0,
      minH: 180,
      gap: 8,
      align: "start",
    }),
    props.style
  );
  const panelStyle = (): StyleSpec => {
    const raw =
      typeof props.panelStyle === "function" ? props.panelStyle() : props.panelStyle || {};
    return {
      position: "absolute",
      left: readX(),
      top: readY(),
      zIndex: 20,
      p: 12,
      gap: 8,
      minW: 240,
      radius: 12,
      ...(raw as any),
    };
  };
  const title = () => {
    if (props.title !== undefined) return strOf(props.title);
    if (props.label !== undefined) return strOf(props.label);
    return "Floating panel";
  };
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close panel" : s;
  };
  const panel = (
    <Show when={ctrl.read}>
      <Column
        role="dialog"
        label={title}
        style={panelStyle}
      >
        <Row
          style={mergeStyle(
            (): StyleSpec => ({
              direction: "horizontal",
              align: "center",
              gap: 8,
              w: "fill",
              minW: 0,
              cursor: draggable ? "grab" : "default",
            }),
            props.handleStyle
          )}
        >
          <Box
            label={() => "Move " + title()}
            role="button"
            focusable
            style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0, w: "fill" }}
            onPointer={onHandlePointer}
            onKeyDown={onHandleKeyDown}
          >
            <Text style={props.titleStyle}>{title}</Text>
          </Box>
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
        </Row>
        <Column style={{ w: "fill", minW: 0, gap: 8 }}>{props.children}</Column>
      </Column>
    </Show>
  );
  return (
    <Column style={rootStyle} hidden={props.hidden} disabled={props.disabled} key={props.key}>
      {props.triggerLabel !== undefined ? (
        <ButtonBase
          label={props.triggerLabel}
          role="button"
          disabled={props.disabled}
          style={props.triggerStyle}
          onClick={() => ctrl.sync(!ctrl.read())}
        >
          <Text style={{ noWrap: true }}>{() => strOf(props.triggerLabel)}</Text>
        </ButtonBase>
      ) : null}
      {panel}
    </Column>
  );
}
