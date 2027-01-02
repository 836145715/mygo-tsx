// Window-level chart tooltip layers (Portal) matching MyGo TooltipBase's
// floating placement, tip face and content structure. Placement mirrors
// ui/layer.go: default SideTop AlignCenter Offset 6, layer margin 4 DIPs,
// flipping below when there is more room there, clamped to the window.

import { Box, Column, For, Portal, Row, Show, Text, measureText, windowSize } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { mixOklab, TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

export interface ChartRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ChartPointer {
  x: number;
  y: number;
}

export interface ChartTooltipPlacementOptions {
  anchor: ChartRect;
  pointer?: ChartPointer | null;
  followX?: boolean;
  followY?: boolean;
  width: number;
  height: number;
  windowWidth: number;
  windowHeight: number;
}

/** Place a tooltip panel as MyGo's anchored layer does (side top, centered). */
export function placeChartTooltip(opts: ChartTooltipPlacementOptions): { left: number; top: number } {
  const margin = 4;
  const gap = 6;
  const a: ChartRect = {
    x: opts.anchor.x,
    y: opts.anchor.y,
    width: opts.anchor.width,
    height: opts.anchor.height,
  };
  if (opts.pointer) {
    if (opts.followX) {
      a.x = Math.max(a.x, Math.min(opts.pointer.x, a.x + a.width));
      a.width = 0;
    }
    if (opts.followY) {
      a.y = Math.max(a.y, Math.min(opts.pointer.y, a.y + a.height));
      a.height = 0;
    }
  }
  const below = opts.windowHeight - margin - (a.y + a.height + gap);
  const above = a.y - gap - margin;
  let sideTop = true;
  if (opts.height > above && below > above) sideTop = false;
  const room = sideTop ? above : below;
  const h = Math.min(opts.height, Math.max(room, 0));
  const top = sideTop ? a.y - gap - h : a.y + a.height + gap;
  const wantedLeft = a.x + a.width / 2 - opts.width / 2;
  const left = Math.max(
    margin,
    Math.min(wantedLeft, opts.windowWidth - margin - opts.width)
  );
  return { left, top };
}

function measureLine(
  text: string,
  fontSize: number,
  fontWeight: number,
  tabular: boolean
): { width: number; height: number } {
  const style = {
    fontSize,
    fontWeight,
    noWrap: true,
    ...(tabular ? { fontFeatures: "tnum" } : {}),
  } as StyleSpec;
  try {
    const m = measureText(text, { style });
    if (m && Number.isFinite(m.width) && m.width > 0 && Number.isFinite(m.height) && m.height > 0) {
      return { width: m.width, height: m.height };
    }
  } catch (_) {
    // headless unit tests have no native text measurement
  }
  return {
    width: Math.max(0, String(text).length) * fontSize * 0.56,
    height: fontSize * 1.33,
  };
}

export interface ChartSeriesTooltipRow {
  key: string;
  label: string;
  color: string;
  value: string;
}

/** Panel dimensions of the chart series tooltip variant (reference override). */
export function seriesTooltipSize(
  title: string,
  rows: ChartSeriesTooltipRow[]
): { width: number; height: number } {
  const titleM = measureLine(title, 12, 500, false);
  let lineHeight = titleM.height;
  let contentWidth = Math.max(110, titleM.width);
  for (const row of rows) {
    const labelM = measureLine(row.label, 12, 400, false);
    const valueM = measureLine(row.value, 12, 500, true);
    lineHeight = Math.max(lineHeight, labelM.height, valueM.height);
    contentWidth = Math.max(contentWidth, 7 + 6 + labelM.width + 10 + valueM.width);
  }
  const contentHeight = lineHeight * (1 + rows.length) + 4 * rows.length;
  const width = Math.max(0, Math.min(280, contentWidth + 12 * 2 + 2));
  const height = contentHeight + 8 * 2 + 2;
  return { width, height };
}

/** Panel dimensions of the simple tooltip variant (reference tipFace). */
export function simpleTooltipSize(text: string): { width: number; height: number } {
  const m = measureLine(text, 12, 400, false);
  return { width: m.width + 12 * 2 + 2, height: m.height + 6 * 2 + 2 };
}

export interface ChartSeriesTooltipProps {
  visible: () => boolean;
  anchor: () => ChartRect | null;
  pointer: () => ChartPointer | null;
  followX?: boolean;
  followY?: boolean;
  /** Accessible tooltip name (reference TooltipWith text). */
  label: () => string;
  title: () => string;
  rows: () => ChartSeriesTooltipRow[];
}

/** Series tooltip with title + dot/label/value rows (line and bar charts). */
export function ChartSeriesTooltip(props: ChartSeriesTooltipProps): unknown {
  const { t } = uiarcTheme();
  const viewport = windowSize();
  const followX = props.followX !== false;
  const followY = Boolean(props.followY);
  const sizeFor = (): { width: number; height: number } => seriesTooltipSize(props.title(), props.rows());
  return (
    <Box
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        w: 0,
        h: 0,
        minW: 0,
        minH: 0,
      }}
    >
      <Portal
      open={props.visible}
      modal={false}
      dismissOnEscape={false}
      dismissOnOutside={false}
      role="tooltip"
      label={props.label}
      style={(): StyleSpec => {
        const a = props.anchor();
        const size = sizeFor();
        const win = viewport.get();
        const pos = a
          ? placeChartTooltip({
              anchor: a,
              pointer: props.pointer(),
              followX,
              followY,
              width: size.width,
              height: size.height,
              windowWidth: Number(win.width) || 0,
              windowHeight: Number(win.height) || 0,
            })
          : { left: 0, top: 0 };
        const tk = t();
        return {
          position: "absolute",
          left: pos.left,
          top: pos.top,
          direction: "vertical",
          align: "start",
          p: 8,
          px: 12,
          gap: 4,
          radius: 18,
          maxW: 280,
          borderWidth: 1,
          borderColor: tk.border,
          bg: tk.surfaceRaised,
          fg: tk.foreground,
          shadow: tk.shadows.floating,
          noShrink: true,
          fontSize: TypeScale.xs,
          fontWeight: TypeScale.bodyWeight,
        };
      }}
    >
      <Column style={{ gap: 4, minW: 110 }}>
        <Show
          when={() => props.title() !== ""}
          fallback={
            <Text
              style={(): StyleSpec => ({
                fontSize: TypeScale.xs,
                fg: t().textSecondary,
                singleLine: true,
              })}
            >
              {"← / → to inspect"}
            </Text>
          }
        >
          <Text
            style={(): StyleSpec => ({
              fontSize: TypeScale.xs,
              fontWeight: TypeScale.labelWeight,
              fg: t().foreground,
              singleLine: true,
            })}
          >
            {() => props.title()}
          </Text>
        </Show>
        <For each={() => props.rows()} key={(row: ChartSeriesTooltipRow) => row.key}>
          {(row: ChartSeriesTooltipRow) => (
            <Row
              style={{
                direction: "horizontal",
                align: "center",
                justify: "spaceBetween",
                w: "fill",
                minW: 0,
                gap: 10,
              }}
            >
              <Row style={{ direction: "horizontal", align: "center", gap: 6, minW: 0 }}>
                <Box
                  accessHidden
                  style={(): StyleSpec => ({
                    w: 7,
                    h: 7,
                    minW: 7,
                    minH: 7,
                    radius: 9999,
                    bg: row.color,
                    shrink: 0,
                  })}
                />
                <Text
                  style={(): StyleSpec => ({
                    fontSize: TypeScale.xs,
                    fg: t().textSecondary,
                    singleLine: true,
                  })}
                >
                  {row.label}
                </Text>
              </Row>
              <Text
                style={(): StyleSpec => ({
                  fontSize: TypeScale.xs,
                  fontWeight: TypeScale.labelWeight,
                  fontFeatures: "tnum",
                  fg: t().foreground,
                  singleLine: true,
                  shrink: 0,
                })}
              >
                {row.value}
              </Text>
            </Row>
          )}
        </For>
      </Column>
      </Portal>
    </Box>
  );
}

export interface ChartSimpleTooltipProps {
  visible: () => boolean;
  anchor: () => ChartRect | null;
  pointer: () => ChartPointer | null;
  followX?: boolean;
  followY?: boolean;
  text: () => string;
}

/** Simple single-text tooltip (sparkline and activity heatmap). */
export function ChartSimpleTooltip(props: ChartSimpleTooltipProps): unknown {
  const { t } = uiarcTheme();
  const viewport = windowSize();
  return (
    <Box
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        w: 0,
        h: 0,
        minW: 0,
        minH: 0,
      }}
    >
      <Portal
      open={props.visible}
      modal={false}
      dismissOnEscape={false}
      dismissOnOutside={false}
      role="tooltip"
      label={props.text}
      style={(): StyleSpec => {
        const text = props.text();
        const a = props.anchor();
        const size = simpleTooltipSize(text);
        const win = viewport.get();
        const pos = a
          ? placeChartTooltip({
              anchor: a,
              pointer: props.pointer(),
              followX: props.followX !== false,
              followY: Boolean(props.followY),
              width: size.width,
              height: size.height,
              windowWidth: Number(win.width) || 0,
              windowHeight: Number(win.height) || 0,
            })
          : { left: 0, top: 0 };
        const tk = t();
        return {
          position: "absolute",
          left: pos.left,
          top: pos.top,
          direction: "horizontal",
          align: "center",
          gap: 6,
          p: 6,
          px: 12,
          radius: 11,
          maxW: 320,
          borderWidth: 1,
          borderColor: mixOklab(tk.foreground, tk.background, 0.14),
          bg: tk.foreground,
          fg: tk.background,
          shadow: tk.shadows.raised,
          noShrink: true,
          fontSize: TypeScale.xs,
          fontWeight: TypeScale.bodyWeight,
        };
      }}
    >
      <Text
        style={(): StyleSpec => ({
          fontSize: TypeScale.xs,
          fontWeight: TypeScale.bodyWeight,
          fg: t().background,
          noWrap: true,
          maxLines: 1,
        })}
      >
        {() => props.text()}
      </Text>
      </Portal>
    </Box>
  );
}
