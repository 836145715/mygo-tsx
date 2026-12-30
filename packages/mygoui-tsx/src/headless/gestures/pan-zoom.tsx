import { ButtonBase, Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../../shared/reactive";
import {
  clampValue,
  consumeGestureKey,
  isPrimaryPointer,
  pointerKind,
  pointerPoint,
} from "./utils";

export interface PanZoomView {
  zoom: number;
  x: number;
  y: number;
}

export interface HeadlessPanZoomProps {
  label?: Reactive<string>;
  viewportLabel?: Reactive<string>;
  zoomInLabel?: Reactive<string>;
  zoomOutLabel?: Reactive<string>;
  resetLabel?: Reactive<string>;
  viewportWidth?: number;
  viewportHeight?: number;
  contentWidth?: number;
  contentHeight?: number;
  minZoom?: number;
  maxZoom?: number;
  zoomStep?: number;
  panStep?: number;
  zoom?: Reactive<number>;
  defaultZoom?: number;
  panX?: Reactive<number>;
  defaultPanX?: number;
  panY?: Reactive<number>;
  defaultPanY?: number;
  showControls?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onViewChange?: (view: PanZoomView) => void;
  style?: StyleSpec | (() => StyleSpec);
  viewportStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  controlsStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  stateStyle?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}

function finiteNumber(raw: unknown, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Bounded pan-and-zoom viewport. Pointer drags pan in window coordinates,
 * double click zooms in, buttons and keyboard shortcuts (Arrow keys to pan,
 * +/- to zoom, Home/0 to reset) provide non-drag fallbacks. Zoom and pan are
 * clamped so the scaled content never leaves more than half a viewport of
 * overhang; zoom/pan can be controlled or uncontrolled.
 */
export function HeadlessPanZoom(props: HeadlessPanZoomProps = {}): unknown {
  const controlledZoom = props.zoom !== undefined;
  const controlledX = props.panX !== undefined;
  const controlledY = props.panY !== undefined;
  const internalZoom = signal(finiteNumber(props.defaultZoom, 1));
  const internalX = signal(finiteNumber(props.defaultPanX, 0));
  const internalY = signal(finiteNumber(props.defaultPanY, 0));
  let dragStart: { x: number; y: number; panX: number; panY: number } | null = null;

  const disabled = () => Boolean(readReactive(props.disabled, false));
  const minZoom = () => Math.max(0.1, finiteNumber(props.minZoom, 0.5));
  const maxZoom = () => Math.max(minZoom(), finiteNumber(props.maxZoom, 3));
  const zoomStep = () => Math.max(0.01, finiteNumber(props.zoomStep, 0.25));
  const panStep = () => Math.max(1, finiteNumber(props.panStep, 24));
  const viewportWidth = () => Math.max(1, finiteNumber(props.viewportWidth, 360));
  const viewportHeight = () => Math.max(1, finiteNumber(props.viewportHeight, 240));
  const contentWidth = () => Math.max(1, finiteNumber(props.contentWidth, 320));
  const contentHeight = () => Math.max(1, finiteNumber(props.contentHeight, 240));
  const readZoom = () =>
    controlledZoom ? finiteNumber(readReactive(props.zoom, 1), 1) : internalZoom.get();
  const readX = () =>
    controlledX ? finiteNumber(readReactive(props.panX, 0), 0) : internalX.get();
  const readY = () =>
    controlledY ? finiteNumber(readReactive(props.panY, 0), 0) : internalY.get();
  const clampView = (zoom: number, x: number, y: number): PanZoomView => {
    const z = clampValue(zoom, minZoom(), maxZoom());
    const maxX = Math.max(0, (contentWidth() * z - viewportWidth()) / 2);
    const maxY = Math.max(0, (contentHeight() * z - viewportHeight()) / 2);
    return {
      zoom: z,
      x: clampValue(x, -maxX, maxX),
      y: clampValue(y, -maxY, maxY),
    };
  };
  const view = (): PanZoomView => clampView(readZoom(), readX(), readY());
  const writeView = (zoom: number, x: number, y: number) => {
    const next = clampView(zoom, x, y);
    const cur = view();
    if (controlledZoom) {
      if (next.zoom !== cur.zoom && isSignalLike<number>(props.zoom)) props.zoom.set(next.zoom);
    } else if (next.zoom !== cur.zoom) {
      internalZoom.set(next.zoom);
    }
    if (controlledX) {
      if (next.x !== cur.x && isSignalLike<number>(props.panX)) props.panX.set(next.x);
    } else if (next.x !== cur.x) {
      internalX.set(next.x);
    }
    if (controlledY) {
      if (next.y !== cur.y && isSignalLike<number>(props.panY)) props.panY.set(next.y);
    } else if (next.y !== cur.y) {
      internalY.set(next.y);
    }
    if (props.onViewChange && (next.zoom !== cur.zoom || next.x !== cur.x || next.y !== cur.y)) {
      props.onViewChange(next);
    }
  };
  const zoomBy = (delta: number) => {
    if (disabled()) return;
    const cur = view();
    writeView(cur.zoom + delta, cur.x, cur.y);
  };
  const panBy = (dx: number, dy: number) => {
    if (disabled()) return;
    const cur = view();
    writeView(cur.zoom, cur.x + dx, cur.y + dy);
  };
  const resetView = () => {
    if (disabled()) return;
    writeView(
      finiteNumber(props.defaultZoom, 1),
      finiteNumber(props.defaultPanX, 0),
      finiteNumber(props.defaultPanY, 0)
    );
  };
  const onPointer = (event: EventPayload) => {
    if (disabled()) return;
    const kind = pointerKind(event);
    if (kind === "press") {
      if (!isPrimaryPointer(event)) return;
      if (Number(event.clicks) >= 2) {
        zoomBy(zoomStep());
        return;
      }
      const point = pointerPoint(event);
      const cur = view();
      dragStart = { x: point.x, y: point.y, panX: cur.x, panY: cur.y };
      return;
    }
    if (kind === "move") {
      if (!dragStart) return;
      const point = pointerPoint(event);
      const cur = view();
      writeView(
        cur.zoom,
        dragStart.panX + (point.x - dragStart.x),
        dragStart.panY + (point.y - dragStart.y)
      );
      return;
    }
    if (kind === "release" || kind === "cancel") {
      dragStart = null;
    }
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String(event.key || "").toLowerCase();
    if (key === "left") {
      panBy(-panStep(), 0);
      return consumeGestureKey(event);
    }
    if (key === "right") {
      panBy(panStep(), 0);
      return consumeGestureKey(event);
    }
    if (key === "up") {
      panBy(0, -panStep());
      return consumeGestureKey(event);
    }
    if (key === "down") {
      panBy(0, panStep());
      return consumeGestureKey(event);
    }
    if (key === "equal" || key === "plus" || key === "+" || key === "=" || key === "i") {
      zoomBy(zoomStep());
      return consumeGestureKey(event);
    }
    if (key === "minus" || key === "-" || key === "o") {
      zoomBy(-zoomStep());
      return consumeGestureKey(event);
    }
    if (key === "home" || key === "0" || key === "r") {
      resetView();
      return consumeGestureKey(event);
    }
    return false;
  };
  const label = () => strOf(props.label || "Pan and zoom");
  const viewportLabel = () => strOf(props.viewportLabel || label());
  const zoomInLabel = () => strOf(props.zoomInLabel || "Zoom in");
  const zoomOutLabel = () => strOf(props.zoomOutLabel || "Zoom out");
  const resetLabel = () => strOf(props.resetLabel || "Reset view");
  const zoomPercent = () => Math.round(view().zoom * 100);
  return (
    <Column
      role="group"
      label={label}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Row
        role="group"
        label={viewportLabel}
        focusable={!disabled()}
        onPointer={onPointer}
        onKeyDown={onKeyDown}
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: viewportWidth(),
          h: viewportHeight(),
          minW: 0,
          minH: 0,
          overflow: "clip",
          ...(typeof props.viewportStyle === "function"
            ? props.viewportStyle()
            : props.viewportStyle || {}),
        })}
      >
        <Column
          style={(): StyleSpec => {
            const v = view();
            return {
              w: contentWidth(),
              h: contentHeight(),
              minW: 0,
              minH: 0,
              shrink: 0,
              x: v.x,
              y: v.y,
              scale: v.zoom,
              ...(typeof props.contentStyle === "function"
                ? props.contentStyle()
                : props.contentStyle || {}),
            };
          }}
        >
          {props.children !== undefined ? (
            props.children
          ) : (
            <Text style={{ noWrap: true }}>{() => `Content ${contentWidth()}x${contentHeight()}`}</Text>
          )}
        </Column>
      </Row>
      <Show when={() => props.showControls !== false}>
        <Row
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            gap: 6,
            wrap: true,
            ...(typeof props.controlsStyle === "function"
              ? props.controlsStyle()
              : props.controlsStyle || {}),
          })}
        >
          <ButtonBase
            label={zoomOutLabel}
            disabled={() => disabled() || view().zoom <= minZoom()}
            style={props.buttonStyle}
            onClick={() => zoomBy(-zoomStep())}
          >
            <Text style={{ noWrap: true }}>-</Text>
          </ButtonBase>
          <ButtonBase
            label={zoomInLabel}
            disabled={() => disabled() || view().zoom >= maxZoom()}
            style={props.buttonStyle}
            onClick={() => zoomBy(zoomStep())}
          >
            <Text style={{ noWrap: true }}>+</Text>
          </ButtonBase>
          <ButtonBase
            label={resetLabel}
            disabled={() => disabled()}
            style={props.buttonStyle}
            onClick={resetView}
          >
            <Text style={{ noWrap: true }}>Reset</Text>
          </ButtonBase>
          <Text style={props.stateStyle}>
            {() => {
              const v = view();
              return zoomPercent() + "% @ " + Math.round(v.x) + "," + Math.round(v.y);
            }}
          </Text>
        </Row>
      </Show>
    </Column>
  );
}
