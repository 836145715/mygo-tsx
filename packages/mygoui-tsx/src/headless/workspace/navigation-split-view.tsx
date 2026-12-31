import { Box, Column, Row, Show, createRef, effect, signal, windowSize } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { boolOf, isSignalLike, readReactive } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { consumeKey } from "../commands/keyboard";
import { HeadlessDrawer } from "../overlays/drawer";
import { clampPaneWidth, paneWidthRange, type HeadlessPaneOptions, type SplitLimits } from "./pane-options";

export interface HeadlessNavigationSplitViewProps {
  label?: Reactive<string>;
  pane?: HeadlessPaneOptions;
  /** Switch the sidebar into a drawer below this width; negative keeps the split. */
  compactWidth?: number;
  compactDrawer?: Reactive<boolean>;
  /** Override the measured container width for breakpoint decisions. */
  availableWidth?: () => number;
  fullWidthTitleBar?: boolean;
  titleBar?: (leadingInset: () => number) => unknown;
  sidebar?: unknown | (() => unknown);
  detail?: unknown | (() => unknown);
  drawerLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const NAVIGATION_DEFAULT_LIMITS: SplitLimits = {
  firstMin: 180,
  firstMax: 340,
  secondMin: 360,
};

function pointerX(event: EventPayload): number {
  const wx = Number(event.windowX);
  if (Number.isFinite(wx)) return wx;
  return Number(event.x) || 0;
}

function resolveSlot(slot: unknown): unknown {
  return typeof slot === "function" ? (slot as () => unknown)() : slot;
}

/**
 * Navigation split view keeps the detail subtree mounted while the sidebar
 * folds into a modal drawer below `compactWidth`. The leading pane is a
 * retained, resizable splitter with range/value semantics, keyboard and
 * pointer sizing and double-click reset.
 */
export function HeadlessNavigationSplitView(props: HeadlessNavigationSplitViewProps = {}): unknown {
  const pane: HeadlessPaneOptions = props.pane || {};
  const reset = Number.isFinite(Number(pane.reset)) && Number(pane.reset) > 0 ? Number(pane.reset) : 240;
  const internalWidth = signal(reset);
  const internalOpen = signal(false);
  const rootRef = createRef<NodeHandle>();
  const dividerRef = createRef<NodeHandle>();
  const vp = windowSize();
  const limits = pane.limits || NAVIGATION_DEFAULT_LIMITS;

  const requestedCompact = props.compactWidth === undefined || props.compactWidth === 0 ? 760 : props.compactWidth;
  const containerWidth = (): number => {
    if (props.availableWidth) {
      const w = Number(props.availableWidth());
      if (Number.isFinite(w)) return w;
    }
    const b = rootRef.current?.bounds();
    if (b && b.width > 0) return b.width;
    return vp.get().width || 0;
  };
  const compact = (): boolean =>
    requestedCompact >= 0 && containerWidth() < requestedCompact;

  const drawerOpen = (): boolean =>
    props.compactDrawer !== undefined ? boolOf(props.compactDrawer) : internalOpen.get();
  const setDrawerOpen = (next: boolean): void => {
    if (props.compactDrawer === undefined) {
      internalOpen.set(next);
    } else if (isSignalLike<boolean>(props.compactDrawer)) {
      props.compactDrawer.set(next);
    }
  };
  const paneCollapsed = (): boolean => pane.collapsed !== undefined && boolOf(pane.collapsed);
  const sidebarHidden = (): boolean => compact() || paneCollapsed();

  const rawWidth = (): number => {
    if (pane.width !== undefined) {
      const n = Number(readReactive(pane.width, reset));
      return Number.isFinite(n) ? n : reset;
    }
    return internalWidth.get();
  };
  const clamp = (raw: number): number => clampPaneWidth(raw, containerWidth(), limits, false);
  const width = (): number => clamp(rawWidth());
  const writeWidth = (next: number): void => {
    const clamped = clamp(next);
    if (pane.width === undefined) {
      internalWidth.set(clamped);
    } else if (isSignalLike<number>(pane.width)) {
      pane.width.set(clamped);
    }
  };
  const range = (): { min: number; max: number; now: number } =>
    paneWidthRange(containerWidth(), rawWidth(), limits, false);

  let dragging = false;
  let dragPointer = 0;
  let dragFrom = 0;
  const onDividerPointer = (event: EventPayload): void => {
    const kind = String(event.kind || "");
    if (event.button !== undefined && Number(event.button) !== 0 && (kind === "press" || kind === "move")) {
      return;
    }
    if (kind === "press") {
      if (Number(event.clicks) >= 2) {
        writeWidth(reset);
        return;
      }
      dividerRef.current?.focus();
      dragPointer = pointerX(event);
      dragFrom = width();
      dragging = true;
      return;
    }
    if (kind === "move") {
      if (!dragging) return;
      writeWidth(dragFrom + (pointerX(event) - dragPointer));
      return;
    }
    if (kind === "release" || kind === "cancel") dragging = false;
  };
  const onDividerKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "").toLowerCase();
    if (key === "left") {
      consumeKey(event);
      writeWidth(width() - 10);
      return true;
    }
    if (key === "right") {
      consumeKey(event);
      writeWidth(width() + 10);
      return true;
    }
    return false;
  };

  // Compact drawer toggles with the collapsed signal and dismisses on widening.
  let prevCollapsed = paneCollapsed();
  let prevCompact = compact();
  effect(() => {
    const nowCollapsed = paneCollapsed();
    const nowCompact = compact();
    if (nowCompact && pane.collapsed !== undefined && nowCollapsed !== prevCollapsed) {
      setDrawerOpen(!drawerOpen());
    }
    if (!nowCompact && prevCompact && drawerOpen()) {
      setDrawerOpen(false);
    }
    prevCollapsed = nowCollapsed;
    prevCompact = nowCompact;
  });

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "vertical",
      w: "fill",
      minW: 0,
      minH: 0,
      grow: 1,
      overflow: "clip",
    }),
    props.style
  );
  const dividerStyle = mergeStyle(
    (): StyleSpec => ({
      position: "absolute",
      top: 0,
      bottom: 0,
      w: 12,
      left: width() - 6,
      zIndex: 6,
      cursor: "ew-resize",
      direction: "horizontal",
      align: "center",
      justify: "center",
    }),
    undefined
  );
  const dividerLabel = pane.label || "Navigation divider";
  const sidebarLabel = props.drawerLabel !== undefined ? props.drawerLabel : "Navigation";
  const leadingInset = (): number => (compact() ? 0 : width());

  return (
    <Column ref={rootRef} style={rootStyle} disabled={props.disabled} hidden={props.hidden} key={props.key}>
      {props.fullWidthTitleBar && typeof props.titleBar === "function" ? props.titleBar(leadingInset) : null}
      <Row
        style={{
          direction: "horizontal",
          position: "relative",
          align: "stretch",
          grow: 1,
          w: "fill",
          minW: 0,
          minH: 0,
          overflow: "clip",
        }}
      >
        <Column
          hidden={sidebarHidden}
          accessHidden={sidebarHidden}
          style={() => ({
            w: width(),
            minW: 0,
            shrink: 0,
            h: "fill",
            overflow: "clip",
            position: "relative",
          })}
        >
          {resolveSlot(props.sidebar)}
        </Column>
        <Box
          ref={dividerRef}
          role="splitter"
          label={dividerLabel}
          orientation="horizontal"
          focusable
          hidden={sidebarHidden}
          accessHidden={sidebarHidden}
          range={range}
          valueText={() => String(Math.round(range().now))}
          step={10}
          style={dividerStyle}
          onPointer={onDividerPointer}
          onKeyDown={onDividerKeyDown}
        >
          <Box passThrough accessHidden style={{ w: 1, h: "fill", alignSelf: "center", bg: "border" }} />
        </Box>
        <Column style={{ grow: 1, w: "fill", minW: 0, minH: 0, h: "fill", overflow: "clip" }}>
          {!props.fullWidthTitleBar && typeof props.titleBar === "function" ? props.titleBar(leadingInset) : null}
          {resolveSlot(props.detail)}
        </Column>
      </Row>
      <Show when={compact}>
        <HeadlessDrawer
          open={drawerOpen}
          onOpenChange={(next: boolean) => setDrawerOpen(next)}
          side="left"
          label={sidebarLabel}
          style={() => ({
            p: 0,
            gap: 0,
            w: 280,
            maxW: "fill",
            h: "fill",
            minH: 0,
            radius: 0,
            bg: "surface",
            alignSelf: "start",
          })}
          backdropStyle={() => ({ p: 0, align: "start", justify: "start" })}
        >
          {resolveSlot(props.sidebar)}
        </HeadlessDrawer>
      </Show>
    </Column>
  );
}
