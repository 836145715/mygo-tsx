import { Box, ScrollView, effect, signal } from "@mygo-tsx/core";
import type { ScrollEdges, ScrollFadeSpec, StyleSpec } from "@mygo-tsx/core";
import type { HeadlessScrollAreaProps } from "../headless/display/index";
import { mergeStyle } from "../shared/style";
import { alpha } from "../theme";
import { uiarcTheme } from "./styles";

export type ScrollAreaEdges = {
  top: boolean;
  bottom: boolean;
  left: boolean;
  right: boolean;
};

export interface UIArcScrollAreaProps extends HeadlessScrollAreaProps {
  orientation?: "vertical" | "horizontal" | "both";
  /** Fade scrollable edges (default depth 28 DIP). */
  fadeEdges?: boolean;
  /** Positive depth enables edge fading on its own. */
  fadeSize?: number;
  /** Opaque background color behind the faded content (defaults to Surface). */
  fadeColor?: string;
  followEnd?: boolean;
  hideScrollbars?: boolean;
  /** Native ScrollState handle (pass-through; unsupported by JS bridge today). */
  state?: unknown;
  /** Edge overflow observer backed by native ScrollView edges metrics. */
  onEdgeChange?: (edges: ScrollAreaEdges) => void;
}

const EMPTY_EDGES: ScrollEdges = {
  top: false,
  bottom: false,
  left: false,
  right: false,
  atStart: true,
  atEnd: true,
};

/** UIArc scroll area: native ScrollView with overlay scrollbars and reachable edge fades. */
export function UIArcScrollArea(props: UIArcScrollAreaProps = {}): unknown {
  const { t } = uiarcTheme();
  const orientation = props.orientation || "vertical";
  const edges = signal<ScrollEdges>({ ...EMPTY_EDGES });
  let lastEdges: ScrollAreaEdges | null = null;
  const vertical = () => orientation !== "horizontal";
  const horizontal = () => orientation !== "vertical";
  const fadeDepth = (): number => {
    const raw = Number(props.fadeSize);
    if (Number.isFinite(raw) && raw > 0) return raw;
    return props.fadeEdges ? 28 : 0;
  };
  const fadeSpec = (): ScrollFadeSpec => {
    const depth = fadeDepth();
    if (depth <= 0) return false;
    return {
      size: depth,
      mode: "reachable",
      edges: orientation === "horizontal" ? "horizontal" : orientation === "both" ? "all" : "vertical",
    };
  };
  effect(() => {
    const e = edges.get();
    const mapped: ScrollAreaEdges = {
      top: vertical() && e.top,
      bottom: vertical() && e.bottom,
      left: horizontal() && e.left,
      right: horizontal() && e.right,
    };
    if (
      lastEdges &&
      lastEdges.top === mapped.top &&
      lastEdges.bottom === mapped.bottom &&
      lastEdges.left === mapped.left &&
      lastEdges.right === mapped.right
    ) {
      return;
    }
    lastEdges = mapped;
    if (props.onEdgeChange) props.onEdgeChange(mapped);
  });
  const scrollbar =
    props.scrollbar ||
    ((): any => {
      const tk = t();
      return {
        trackWidth: 11,
        thumbWidth: 5,
        radius: 999,
        minLength: 28,
        thumb: alpha(tk.foreground, 0.28),
        hover: alpha(tk.foreground, 0.48),
        active: alpha(tk.foreground, 0.62),
      };
    });
  const wrapperStyle = mergeStyle(
    (): StyleSpec => ({
      position: "relative",
      w: "fill",
      minW: 0,
      h: "fill",
      minH: 0,
      gap: 0,
      direction: "vertical",
      overflow: "clip",
    }),
    props.style
  );
  const viewportStyle = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    h: "fill",
    minH: 0,
    overflow:
      orientation === "horizontal" ? "scrollX" : orientation === "both" ? "scrollBoth" : "scroll",
  });
  const scrollbarInsets = (): any => {
    const depth = fadeDepth();
    if (depth <= 0 || props.hideScrollbars) return undefined;
    const inset = Math.min(10, depth / 2);
    if (orientation === "horizontal") return { left: inset, right: inset };
    if (orientation === "both") return { top: inset, right: inset, bottom: inset, left: inset };
    return { top: inset, bottom: inset };
  };
  return (
    <Box style={wrapperStyle} hidden={props.hidden} key={props.key}>
      <ScrollView
        label={props.label}
        keepScrollbars={
          props.hideScrollbars
            ? false
            : props.keepScrollbars === undefined
              ? false
              : props.keepScrollbars
        }
        scrollbar={scrollbar}
        scrollbarInsets={scrollbarInsets()}
        fadeEdges={fadeSpec}
        followEnd={props.followEnd === undefined ? false : props.followEnd}
        edges={edges}
        style={viewportStyle}
      >
        {props.children}
      </ScrollView>
    </Box>
  );
}
