import { Box, Column, Row, Svg, Text } from "@mygo-tsx/core";
import { UIArcScrollArea } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const EVENTS = [
  "Review requested",
  "Build started",
  "Tests passed",
  "Release approved",
  "Deploy started",
  "Health check passed",
  "Deploy complete",
  "Release published",
  "Branch archived",
];

function checkerGradientSvg(): string {
  let checker = "";
  for (let y = 0; y < 212; y += 16) {
    for (let x = (Math.floor(y / 16) % 2) * 16; x < 320; x += 32) {
      checker += `<rect x="${x}" y="${y}" width="16" height="16" fill="#ffffff" fill-opacity="0.22"/>`;
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="212" viewBox="0 0 320 212" preserveAspectRatio="none">` +
    `<defs><linearGradient id="scroll-frame-gradient" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="#44bcb2"/><stop offset="1" stop-color="#a08be9"/>` +
    `</linearGradient></defs>` +
    `<rect x="0" y="0" width="320" height="212" fill="url(#scroll-frame-gradient)"/>` +
    checker +
    `</svg>`
  );
}

function scrollFadeExample(title: string, transparent: boolean, t: () => any, transparentSvg: string): unknown {
  return (
    <Column style={{ direction: "vertical", grow: 1, minW: 0, gap: 8 }}>
      <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
        {title}
      </Text>
      <Box
        style={(): import("@mygo-tsx/core").StyleSpec => ({
          position: "relative",
          w: "fill",
          minW: 0,
          h: 212,
          minH: 212,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          overflow: "clip",
          bg: transparent ? "#00000000" : t().surface,
          shrink: 0,
        })}
      >
        {transparent ? (
          <Svg
            label="scroll-fade-backdrop"
            fit="fill"
            svg={transparentSvg}
            style={(): import("@mygo-tsx/core").StyleSpec => ({
              position: "absolute",
              top: 0,
              left: 0,
              w: "fill",
              h: "fill",
            })}
          />
        ) : null}
        <UIArcScrollArea
          label={title + " activity"}
          fadeEdges
          fadeColor={transparent ? "#a08be9" : t().surface}
          style={{ position: "absolute", top: 0, left: 0, w: "fill", h: "fill" }}
        >
          <Column style={{ w: "fill", minW: 0, p: 12, gap: 6 }}>
            {EVENTS.map((event, i) => (
              <Row
                key={event}
                style={(): import("@mygo-tsx/core").StyleSpec => ({
                  direction: "horizontal",
                  align: "center",
                  w: "fill",
                  minW: 0,
                  h: 38,
                  minH: 38,
                  px: 10,
                  gap: 10,
                  radius: 8,
                  borderWidth: 1,
                  borderColor: t().border,
                  bg: t().surface,
                  shrink: 0,
                })}
              >
                <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
                  {"09:" + String(12 + 4 * i).padStart(2, "0")}
                </Text>
                <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().foreground, fontSize: 14, noWrap: true, grow: 1, minW: 0 })}>
                  {event}
                </Text>
              </Row>
            ))}
          </Column>
        </UIArcScrollArea>
      </Box>
    </Column>
  );
}

export default defineControlPage({
  summary: "Edges fade only where there’s more to scroll. Try the same list on two backgrounds.",
  code: [
    'import { UIArcScrollArea } from "mygoui-tsx";',
    "",
    "<UIArcScrollArea",
    "  fadeEdges",
    '  fadeColor={t().surface} // Omit over a gradient or image.',
    "  style={{ height: 200 }}",
    ">",
    "  {content}",
    "</UIArcScrollArea>",
  ].join("\n"),
  api: [
    { name: "orientation", type: '"vertical" | "horizontal" | "both"', defaultValue: "vertical", description: "ScrollVertical, ScrollHorizontal or ScrollBoth axes." },
    { name: "fadeEdges / fadeSize", type: "boolean / number", defaultValue: "false / 28", description: "Fade up to 28 DIPs at each scrollable edge; a positive depth enables fading on its own." },
    { name: "fadeColor", type: "string", defaultValue: "Surface", description: "Opaque background behind faded content; leave unset for translucency approximations." },
    { name: "hideScrollbars / followEnd", type: "boolean", defaultValue: "false", description: "Overlay scrollbar visibility and follow-end intent (native bridge gaps noted)." },
    { name: "onEdgeChange", type: "(edges) => void", defaultValue: "—", description: "Edge overflow observer contract (requires native scroll-state callback)." },
  ],
  keyboard: [
    { keys: "Tab", description: "Focus moves to interactive content inside the viewport." },
    { keys: "Mouse wheel / drag", description: "Scroll content with native wheel and draggable thumb." },
  ],
  accessibility: "Named native scroll viewport with overlay scrollbars and decorative edge fades.",
  related: ["Scroll bar in Gallery", "Virtual List", "Tree View"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const transparentSvg = checkerGradientSvg();
  return (
    <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", gap: 12, wrap: true }}>
      {scrollFadeExample("Solid surface", false, t, transparentSvg)}
      {scrollFadeExample("Transparent", true, t, transparentSvg)}
    </Row>
  );
});
