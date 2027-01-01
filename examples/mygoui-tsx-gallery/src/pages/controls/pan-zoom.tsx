import { Box, Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessPanZoom } from "mygoui-tsx";
import type { PanZoomView } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Pan a bounded canvas by dragging and zoom with controls, keyboard or double click.",
  code: [
    'import { HeadlessPanZoom } from "mygoui-tsx";',
    "",
    "<HeadlessPanZoom",
    '  label="Canvas viewport"',
    "  viewportWidth={320}",
    "  viewportHeight={200}",
    "  contentWidth={420}",
    "  contentHeight={260}",
    "  zoomStep={0.25}",
    "/>",
  ].join("\n"),
  api: [
    { name: "zoom / panX / panY", type: "Reactive<number>", defaultValue: "1 / 0 / 0", description: "Controlled view transform values." },
    { name: "minZoom / maxZoom / zoomStep", type: "number", defaultValue: "0.5 / 3 / 0.25", description: "Zoom bounds and scalar steps." },
    { name: "viewport / content sizes", type: "number", defaultValue: "360x240 / 320x240", description: "Dimensions used to clamp pan overhang." },
    { name: "onViewChange", type: "(view: PanZoomView) => void", defaultValue: "—", description: "Reports clamped zoom and offset changes." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Pan the focused viewport by panStep DIPs." },
    { keys: "+ / -", description: "Zoom in or out by zoomStep (also I / O)." },
    { keys: "Home / 0 / R", description: "Reset zoom and pan to defaults." },
  ],
  accessibility: "The viewport is a focusable named group; zoom/reset buttons are labelled and the numeric zoom/pan readout updates reactively.",
  related: ["Image compare", "Carousel", "Scroll area"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const view = signal<PanZoomView>({ zoom: 1, x: 0, y: 0 });
  return (
    <Column style={{ w: "fill", maxW: 320, gap: 10, align: "start" }}>
      <HeadlessPanZoom
        label="Pan and zoom"
        viewportLabel="Canvas viewport"
        viewportWidth={320}
        viewportHeight={200}
        contentWidth={420}
        contentHeight={260}
        minZoom={0.5}
        maxZoom={2}
        zoomStep={0.25}
        panStep={24}
        onViewChange={(next) => view.set(next)}
        style={{ w: "fill", gap: 8, align: "start" }}
        viewportStyle={(): any => ({
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          cursor: "grab",
          overflow: "clip",
        })}
        contentStyle={(): any => ({
          p: 12,
          gap: 8,
          radius: 12,
          borderWidth: 1,
          borderColor: t().accentBorder,
          bg: t().surface,
          animate: { duration: 140, easing: "easeOut", pose: true, colors: true },
        })}
        controlsStyle={{ w: "fill", gap: 6, align: "center" }}
        buttonStyle={(): any => ({
          w: "fit",
          h: 30,
          minH: 30,
          px: 10,
          radius: 8,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          fontSize: 12,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
          disabled: { opacity: 0.45, cursor: "default" },
        })}
        stateStyle={stateStyle}
      >
        <Text style={(): any => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}>
          Canvas overview
        </Text>
        <Row style={{ direction: "horizontal", gap: 8, wrap: true }}>
          <Box style={(): any => ({ w: 116, h: 58, radius: 10, borderWidth: 1, borderColor: t().accentBorder, bg: t().accentSubtle })}>
            <Text style={(): any => ({ fg: t().foreground, fontSize: 12, fontWeight: 500 })}>Alpha</Text>
          </Box>
          <Box style={(): any => ({ w: 116, h: 58, radius: 10, borderWidth: 1, borderColor: t().border, bg: t().surfaceMuted })}>
            <Text style={(): any => ({ fg: t().textSecondary, fontSize: 12 })}>Beta</Text>
          </Box>
          <Box style={(): any => ({ w: 116, h: 58, radius: 10, borderWidth: 1, borderColor: t().border, bg: t().surfaceMuted })}>
            <Text style={(): any => ({ fg: t().textSecondary, fontSize: 12 })}>Gamma</Text>
          </Box>
          <Box style={(): any => ({ w: 116, h: 58, radius: 10, borderWidth: 1, borderColor: t().border, bg: t().surfaceMuted })}>
            <Text style={(): any => ({ fg: t().textSecondary, fontSize: 12 })}>Delta</Text>
          </Box>
        </Row>
      </HeadlessPanZoom>
      <Text style={stateStyle}>
        {() =>
          "view: " +
          Math.round(view.get().zoom * 100) +
          "% @ " +
          Math.round(view.get().x) +
          "," +
          Math.round(view.get().y)
        }
      </Text>
    </Column>
  );
});
