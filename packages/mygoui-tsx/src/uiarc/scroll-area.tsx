import { Box, ScrollView, Svg } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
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
  /** Edge overflow observer (declared for API parity; native bridge gap). */
  onEdgeChange?: (edges: ScrollAreaEdges) => void;
}

let scrollFadeId = 0;

/** UIArc scroll area: unpadded viewport with overlay scrollbars and edge fades. */
export function UIArcScrollArea(props: UIArcScrollAreaProps = {}): unknown {
  const { t } = uiarcTheme();
  const uid = ++scrollFadeId;
  const orientation = props.orientation || "vertical";
  const fadeDepth = (): number => {
    const raw = Number(props.fadeSize);
    if (Number.isFinite(raw) && raw > 0) return raw;
    return props.fadeEdges ? 28 : 0;
  };
  const vertical = () => orientation !== "horizontal";
  const horizontal = () => orientation !== "vertical";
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
  const fadeColor = () => {
    const tk = t();
    return props.fadeColor ? props.fadeColor : tk.surface;
  };
  const horizontalFadeSvg = (side: "top" | "bottom"): string => {
    const color = fadeColor();
    const d = fadeDepth();
    const gid = `scroll-fade-${uid}-${side}`;
    const y1 = side === "top" ? "0" : "1";
    const y2 = side === "top" ? "1" : "0";
    const stops =
      side === "top"
        ? `<stop offset="0" stop-color="${color}" stop-opacity="1"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>`
        : `<stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset="1" stop-color="${color}" stop-opacity="1"/>`;
    void y1;
    void y2;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="${d}" viewBox="0 0 10 ${d}" preserveAspectRatio="none"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient></defs><rect x="0" y="0" width="10" height="${d}" fill="url(#${gid})"/></svg>`;
  };
  const verticalFadeSvg = (side: "left" | "right"): string => {
    const color = fadeColor();
    const d = fadeDepth();
    const gid = `scroll-fade-${uid}-${side}`;
    const stops =
      side === "left"
        ? `<stop offset="0" stop-color="${color}" stop-opacity="1"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>`
        : `<stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset="1" stop-color="${color}" stop-opacity="1"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${d}" height="10" viewBox="0 0 ${d} 10" preserveAspectRatio="none"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0">${stops}</linearGradient></defs><rect x="0" y="0" width="${d}" height="10" fill="url(#${gid})"/></svg>`;
  };
  return (
    <Box style={wrapperStyle} hidden={props.hidden} key={props.key}>
      <ScrollView
        label={props.label}
        keepScrollbars={
          props.hideScrollbars ? false : props.keepScrollbars === undefined ? true : props.keepScrollbars
        }
        scrollbar={scrollbar}
        style={viewportStyle}
      >
        {props.children}
      </ScrollView>
      {fadeDepth() > 0 && vertical() ? (
        <Svg
          label="scroll-fade-top"
          fit="fill"
          svg={() => horizontalFadeSvg("top")}
          style={(): StyleSpec => ({
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            w: "fill",
            h: fadeDepth(),
            shrink: 0,
            zIndex: 2,
          })}
        />
      ) : null}
      {fadeDepth() > 0 && vertical() ? (
        <Svg
          label="scroll-fade-bottom"
          fit="fill"
          svg={() => horizontalFadeSvg("bottom")}
          style={(): StyleSpec => ({
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            w: "fill",
            h: fadeDepth(),
            shrink: 0,
            zIndex: 2,
          })}
        />
      ) : null}
      {fadeDepth() > 0 && horizontal() ? (
        <Svg
          label="scroll-fade-left"
          fit="fill"
          svg={() => verticalFadeSvg("left")}
          style={(): StyleSpec => ({
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            w: fadeDepth(),
            h: "fill",
            shrink: 0,
            zIndex: 2,
          })}
        />
      ) : null}
      {fadeDepth() > 0 && horizontal() ? (
        <Svg
          label="scroll-fade-right"
          fit="fill"
          svg={() => verticalFadeSvg("right")}
          style={(): StyleSpec => ({
            position: "absolute",
            top: 0,
            bottom: 0,
            right: 0,
            w: fadeDepth(),
            h: "fill",
            shrink: 0,
            zIndex: 2,
          })}
        />
      ) : null}
    </Box>
  );
}
