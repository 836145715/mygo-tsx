import {
  Box,
  Column,
  Row,
  Show,
  animatedNumber,
  createRef,
  signal,
  windowSize,
} from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { clampPaneWidth, paneWidthRange, type SplitLimits } from "../headless/workspace/pane-options";
import { consumeKey } from "../headless/commands/keyboard";
import { boolOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcScaffoldProps {
  label?: Reactive<string>;
  titleBar?: unknown;
  toolbar?: unknown;
  sidebar?: unknown;
  inspector?: unknown;
  statusBar?: unknown;
  fullWidthTitleBar?: boolean;
  embedded?: boolean;
  sidebarWidth?: number;
  inspectorWidth?: number;
  sidebarOpen?: Reactive<boolean>;
  defaultSidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  inspectorOpen?: Reactive<boolean>;
  defaultInspectorOpen?: boolean;
  onInspectorOpenChange?: (open: boolean) => void;
  compactBelow?: number;
  style?: StyleSpec | (() => StyleSpec);
  titleBarStyle?: StyleSpec | (() => StyleSpec);
  toolbarStyle?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  workspaceStyle?: StyleSpec | (() => StyleSpec);
  sidebarStyle?: StyleSpec | (() => StyleSpec);
  mainStyle?: StyleSpec | (() => StyleSpec);
  inspectorStyle?: StyleSpec | (() => StyleSpec);
  statusBarStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}

const SCAFFOLD_LIMITS: SplitLimits = {
  firstMin: 180,
  firstMax: 340,
  secondMin: 360,
};

function pointerX(event: EventPayload): number {
  const wx = Number(event.windowX);
  if (Number.isFinite(wx)) return wx;
  return Number(event.x) || 0;
}

/**
 * UIArc scaffold: reference desktop shell composing an optional title bar,
 * retained collapsible/resizable navigation pane (an animated clip pane with
 * RoleTree sidebar, native divider slider and keyboard/pointer resizing),
 * main content, optional inspector and status strip.
 */
export function UIArcScaffold(props: UIArcScaffoldProps = {}): unknown {
  const { t } = uiarcTheme();
  const rootRef = createRef<NodeHandle>();
  const dividerRef = createRef<NodeHandle>();
  const vp = windowSize();
  const localSidebarOpen = signal(
    props.defaultSidebarOpen !== undefined ? props.defaultSidebarOpen : true
  );
  const localInspectorOpen = signal(
    props.defaultInspectorOpen !== undefined ? props.defaultInspectorOpen : true
  );
  const sidebarOpen = (): boolean =>
    props.sidebarOpen !== undefined ? boolOf(props.sidebarOpen) : localSidebarOpen.get();
  const sidebarCollapsed = (): boolean => !sidebarOpen();
  const inspectorOpen = (): boolean =>
    props.inspectorOpen !== undefined ? boolOf(props.inspectorOpen) : localInspectorOpen.get();
  const hasSidebar = (): boolean => props.sidebar !== undefined && props.sidebar !== null;
  const hasInspector = (): boolean => props.inspector !== undefined && props.inspector !== null;
  const hasToolbar = (): boolean => props.toolbar !== undefined && props.toolbar !== null;
  const hasStatusBar = (): boolean => props.statusBar !== undefined && props.statusBar !== null;
  const hasTitleBar = (): boolean => props.titleBar !== undefined && props.titleBar !== null;

  const widthSignal = signal(Number(props.sidebarWidth ?? 224));
  const readPaneWidth = (): number => {
    const n = Number(widthSignal.get());
    return Number.isFinite(n) ? n : 224;
  };
  const room = (): number => {
    const b = rootRef.current?.bounds();
    if (b && b.width > 0) return b.width;
    return vp.get().width || 0;
  };
  const clamp = (raw: number): number => clampPaneWidth(raw, room(), SCAFFOLD_LIMITS, false);
  const expandedWidth = (): number => clamp(readPaneWidth());
  const writePaneWidth = (next: number): void => {
    widthSignal.set(clamp(next));
  };
  const range = (): { min: number; max: number; now: number } =>
    paneWidthRange(room(), readPaneWidth(), SCAFFOLD_LIMITS, false);

  // Reference mountPane progress: target 0 collapsed / 1 open on Spring.Smooth.
  const progress = animatedNumber(
    () => (sidebarCollapsed() ? 0 : 1),
    { animation: { spring: uiarcSpring("smooth") }, initial: sidebarCollapsed() ? 0 : 1 }
  );
  const p = (): number => Math.min(1, Math.max(0, progress.get()));
  const currentWidth = (): number => Math.round(expandedWidth() * p());
  const settledClosed = (): boolean => sidebarCollapsed() && p() <= 0.005;

  let dragging = false;
  let dragPointer = 0;
  let dragFrom = 0;
  const onDividerPointer = (event: EventPayload): void => {
    if (!hasSidebar() || sidebarCollapsed()) return;
    const kind = String(event.kind || "");
    if (event.button !== undefined && Number(event.button) !== 0 && (kind === "press" || kind === "move")) {
      return;
    }
    if (kind === "press") {
      dividerRef.current?.focus();
      if (Number(event.clicks) >= 2) {
        writePaneWidth(240);
        return;
      }
      dragPointer = pointerX(event);
      dragFrom = expandedWidth();
      dragging = true;
      return;
    }
    if (kind === "move") {
      if (!dragging) return;
      writePaneWidth(dragFrom + (pointerX(event) - dragPointer));
      return;
    }
    if (kind === "release" || kind === "cancel") dragging = false;
  };
  const onDividerKeyDown = (event: EventPayload): boolean | void => {
    if (!hasSidebar() || sidebarCollapsed()) return false;
    const key = String(event.key || "").toLowerCase();
    if (key === "arrowleft" || key === "left") {
      consumeKey(event);
      writePaneWidth(expandedWidth() - 10);
      return true;
    }
    if (key === "arrowright" || key === "right") {
      consumeKey(event);
      writePaneWidth(expandedWidth() + 10);
      return true;
    }
    return false;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "vertical",
        w: "fill",
        h: "fill",
        minW: 0,
        minH: 0,
        gap: 0,
        radius: 0,
        borderWidth: 0,
        bg: tk.background,
        fg: tk.foreground,
        overflow: "clip",
      };
    },
    props.style
  );
  const titleBarStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 0,
      shrink: 0,
      borderWidth: 0,
    }),
    props.titleBarStyle
  );
  const toolbarStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      p: 0,
      gap: 0,
      shrink: 0,
      borderWidth: 0,
    }),
    props.toolbarStyle
  );
  const outerBodyStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "vertical",
      grow: 1,
      w: "fill",
      minW: 0,
      minH: 0,
      h: "fill",
      gap: 0,
      overflow: "clip",
    }),
    props.workspaceStyle || props.bodyStyle
  );
  const rowStyle = (): StyleSpec => ({
    direction: "horizontal",
    position: "relative",
    align: "stretch",
    grow: 1,
    w: "fill",
    minW: 0,
    minH: 0,
    overflow: "clip",
  });
  const detailInnerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "vertical",
      grow: 1,
      w: "fill",
      minW: 0,
      minH: 0,
      gap: 0,
      overflow: "clip",
      align: "stretch",
    }),
    props.mainStyle
  );
  const sidebarClipStyle = mergeStyle(
    (): StyleSpec => ({
      w: 0,
      minW: 0,
      shrink: 0,
      h: "fill",
      overflow: "clip",
      position: "relative",
    }),
    props.sidebarStyle
  );
  const inspectorStyle = mergeStyle(
    (): StyleSpec => ({
      w: Number(props.inspectorWidth ?? 260),
      minW: 0,
      shrink: 0,
      h: "fill",
      gap: 0,
      p: 0,
      bg: "#00000000",
      borderWidth: 0,
    }),
    props.inspectorStyle
  );
  const statusBarStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      p: 0,
      gap: 0,
      shrink: 0,
      borderWidth: 0,
    }),
    props.statusBarStyle
  );

  const renderBody = () => (
    <Column style={outerBodyStyle}>
      <Row style={rowStyle()}>
        <Show when={() => hasSidebar()}>
          <Column
            hidden={settledClosed}
            style={(): StyleSpec => ({
              ...sidebarClipStyle(),
              w: currentWidth(),
            })}
          >
            <Box
              ignoreInput={sidebarCollapsed}
              accessHidden={sidebarCollapsed}
              style={(): StyleSpec => ({
                position: "absolute",
                top: 0,
                insetEnd: 0,
                w: expandedWidth(),
                shrink: 0,
                opacity: Math.min(1, Math.max(0, p() * 1.15)),
              })}
            >
              {props.sidebar}
            </Box>
          </Column>
        </Show>
        <Show when={() => hasSidebar()}>
          <Box
            ref={dividerRef}
            role="splitter"
            label="Navigation divider"
            orientation="horizontal"
            focusable
            hidden={settledClosed}
            ignoreInput={sidebarCollapsed}
            accessHidden={sidebarCollapsed}
            range={range}
            valueText={() => String(Math.round(range().now))}
            step={10}
            style={(): StyleSpec => ({
              position: "absolute",
              top: 0,
              bottom: 0,
              w: 12,
              left: currentWidth() - 6,
              zIndex: 6,
              cursor: "ew-resize",
              direction: "horizontal",
              align: "center",
              justify: "center",
            })}
            onPointer={onDividerPointer}
            onKeyDown={onDividerKeyDown}
          >
            <Box
              passThrough
              accessHidden
              style={(): StyleSpec => ({
                position: "absolute",
                top: 0,
                left: 5.5,
                w: 1,
                h: "fill",
                bg: "border",
              })}
            />
            <Box
              accessHidden
              style={(): StyleSpec => ({
                w: 4,
                h: 32,
                radius: 9999,
                shrink: 0,
                bg: "#00000000",
                opacity: 0,
              })}
            />
          </Box>
        </Show>
        <Column style={detailInnerStyle}>
          <Show when={() => hasTitleBar() && !props.fullWidthTitleBar}>
            <Column style={titleBarStyle}>{props.titleBar}</Column>
          </Show>
          <Show
            when={() => {
              if (!hasInspector() || !inspectorOpen()) return false;
              return true;
            }}
            fallback={props.children}
          >
            <Row
              style={{
                direction: "horizontal",
                align: "stretch",
                grow: 1,
                w: "fill",
                minW: 0,
                minH: 0,
                gap: 0,
              }}
            >
              <Column style={detailInnerStyle}>{props.children}</Column>
              <Column style={inspectorStyle}>{props.inspector}</Column>
            </Row>
          </Show>
        </Column>
      </Row>
    </Column>
  );

  return (
    <Column
      ref={rootRef}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={() => hasTitleBar() && Boolean(props.fullWidthTitleBar)}>
        <Column style={titleBarStyle}>{props.titleBar}</Column>
      </Show>
      <Show when={() => hasToolbar()}>
        <Column style={toolbarStyle}>{props.toolbar}</Column>
      </Show>
      {renderBody()}
      <Show when={() => hasStatusBar()}>
        <Column style={statusBarStyle}>{props.statusBar}</Column>
      </Show>
    </Column>
  );
}
