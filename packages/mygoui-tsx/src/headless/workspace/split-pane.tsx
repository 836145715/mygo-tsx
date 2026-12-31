import { Box, Column, Row, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { consumeKey } from "../commands/keyboard";

export interface HeadlessSplitPaneProps {
  orientation?: "horizontal" | "vertical";
  size?: Reactive<number>;
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  step?: number;
  first?: unknown;
  second?: unknown;
  label?: Reactive<string>;
  separatorLabel?: Reactive<string>;
  onSizeChange?: (size: number) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  firstStyle?: StyleSpec | (() => StyleSpec);
  secondStyle?: StyleSpec | (() => StyleSpec);
  handleStyle?: StyleSpec | (() => StyleSpec);
  /** Optional decorative divider line and centered pill grip rendered as children of the separator handle. */
  renderDivider?: (state: { hovered: () => boolean; dragging: () => boolean }) => unknown;
  renderGrip?: (state: { hovered: () => boolean; dragging: () => boolean }) => unknown;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const DEFAULT_MIN = 120;
const DEFAULT_MAX = 640;

function pointOf(event: EventPayload): [number, number] {
  const wx = Number(event.windowX);
  const wy = Number(event.windowY);
  if (Number.isFinite(wx) && Number.isFinite(wy)) return [wx, wy];
  return [Number(event.x) || 0, Number(event.y) || 0];
}

/**
 * Two-pane split layout with a draggable divider. Resizing uses G25 pointer
 * events on the divider (press/move/release deltas in window coordinates)
 * and remains fully usable from the keyboard: arrow keys step the size,
 * Home/End jump to min/max. Size can be controlled via a Signal/getter or
 * left uncontrolled with `defaultSize`.
 */
export function HeadlessSplitPane(props: HeadlessSplitPaneProps = {}): unknown {
  const orientation = props.orientation || "horizontal";
  const minSize = props.minSize ?? DEFAULT_MIN;
  const maxSize = props.maxSize ?? DEFAULT_MAX;
  const step = props.step ?? 16;
  const clamp = (value: number): number => {
    const n = Number.isFinite(value) ? value : minSize;
    return Math.max(minSize, Math.min(maxSize, n));
  };
  const internal = signal(clamp(props.defaultSize ?? 240));
  const readSize = (): number => {
    const raw = props.size !== undefined ? Number(readReactive(props.size, internal.get())) : internal.get();
    return clamp(raw);
  };
  const writeSize = (next: number) => {
    const value = clamp(next);
    if (Boolean(readReactive(props.disabled, false))) return;
    if (props.size === undefined) {
      internal.set(value);
    } else if (isSignalLike<number>(props.size)) {
      props.size.set(value);
    }
    if (props.onSizeChange) props.onSizeChange(value);
  };

  const dragging = signal(false);
  const hovered = signal(false);
  let startX = 0;
  let startY = 0;
  let startSize = 0;

  const onPointer = (event: EventPayload) => {
    if (Boolean(readReactive(props.disabled, false))) return;
    const kind = String(event.kind || "");
    if (kind === "press") {
      if (event.button !== undefined && Number(event.button) !== 0) return;
      const [px, py] = pointOf(event);
      dragging.set(true);
      startX = px;
      startY = py;
      startSize = readSize();
      if (props.onDragStart) props.onDragStart();
      return;
    }
    if (kind === "move") {
      if (!dragging.get()) return;
      const [px, py] = pointOf(event);
      const delta = orientation === "horizontal" ? px - startX : py - startY;
      writeSize(startSize + delta);
      return;
    }
    if (kind === "release" || kind === "cancel") {
      if (dragging.get() && props.onDragEnd) props.onDragEnd();
      dragging.set(false);
    }
  };

  const onKeyDown = (event: EventPayload): boolean | void => {
    if (Boolean(readReactive(props.disabled, false))) return false;
    const key = String(event.key || "").toLowerCase();
    const dec = orientation === "horizontal" ? "left" : "up";
    const inc = orientation === "horizontal" ? "right" : "down";
    if (key === dec) {
      consumeKey(event);
      writeSize(readSize() - step);
      return true;
    }
    if (key === inc) {
      consumeKey(event);
      writeSize(readSize() + step);
      return true;
    }
    if (key === "home") {
      consumeKey(event);
      writeSize(minSize);
      return true;
    }
    if (key === "end") {
      consumeKey(event);
      writeSize(maxSize);
      return true;
    }
    return false;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: orientation === "horizontal" ? "horizontal" : "vertical",
      w: "fill",
      minW: 0,
      minH: 0,
      align: "stretch",
    }),
    props.style
  );
  const firstStyle = mergeStyle(
    (): StyleSpec =>
      orientation === "horizontal"
        ? { w: readSize(), minW: 0, shrink: 0, align: "start" }
        : { h: readSize(), minH: 0, shrink: 0, w: "fill", align: "start" },
    props.firstStyle
  );
  const secondStyle = mergeStyle(
    (): StyleSpec =>
      orientation === "horizontal"
        ? { grow: 1, w: "fill", minW: 0 }
        : { grow: 1, h: "fill", minH: 0, w: "fill" },
    props.secondStyle
  );
  const handleStyle = mergeStyle(
    (): StyleSpec => ({
      w: orientation === "horizontal" ? 6 : "fill",
      minW: orientation === "horizontal" ? 6 : 0,
      h: orientation === "horizontal" ? "fill" : 6,
      minH: orientation === "horizontal" ? 0 : 6,
      shrink: 0,
      radius: 3,
      cursor: orientation === "horizontal" ? "ew-resize" : "ns-resize",
      align: "center",
      justify: "center",
    }),
    props.handleStyle
  );

  const separatorLabel = () =>
    props.separatorLabel !== undefined
      ? String(readReactive(props.separatorLabel, ""))
      : "Resize panes";
  const gripState = { hovered: () => hovered.get(), dragging: () => dragging.get() };
  const handle = (
    <Box
      role="separator"
      label={separatorLabel}
      orientation={orientation}
      focusable
      style={handleStyle}
      onPointer={onPointer}
      onPointerEnter={() => hovered.set(true)}
      onPointerLeave={() => hovered.set(false)}
      onKeyDown={onKeyDown}
    >
      {props.renderDivider ? props.renderDivider(gripState) : null}
      {props.renderGrip ? (
        props.renderGrip(gripState)
      ) : (
        <Box style={{ w: orientation === "horizontal" ? 2 : 18, h: orientation === "horizontal" ? 18 : 2, radius: 1 }} />
      )}
    </Box>
  );
  const firstPane = (
    <Column style={firstStyle} label={props.label}>
      {props.first}
    </Column>
  );
  const secondPane = <Column style={secondStyle}>{props.second}</Column>;

  if (orientation === "horizontal") {
    return (
      <Row
        label={props.label}
        style={rootStyle}
        disabled={props.disabled}
        hidden={props.hidden}
        key={props.key}
      >
        {firstPane}
        {handle}
        {secondPane}
      </Row>
    );
  }
  return (
    <Column
      label={props.label}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      {firstPane}
      {handle}
      {secondPane}
    </Column>
  );
}
