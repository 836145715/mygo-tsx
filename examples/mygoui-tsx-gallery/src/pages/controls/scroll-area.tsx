import { Box, Column, Text } from "@mygo-tsx/core";
import { UIArcScrollArea } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const EVENTS = Array.from({ length: 24 }, (_, i) => "Event " + (i + 1) + " · build log line");

export default defineControlPage({
  summary: "Compose a viewport with native wheel, drag and visible scrollbars.",
  code: [
    'import { UIArcScrollArea } from "mygoui-tsx";',
    "",
    '<UIArcScrollArea label="Activity feed" style={{ h: 160 }}>',
    "  {events.map((event) => <Text key={event}>{event}</Text>)}",
    "</UIArcScrollArea>",
  ].join("\n"),
  api: [
    { name: "orientation", type: '"vertical" | "horizontal" | "both"', defaultValue: "vertical", description: "Scroll axis mapped to native overflow mode." },
    { name: "keepScrollbars", type: "Reactive<boolean>", defaultValue: "true", description: "Keep native bars visible while content overflows." },
    { name: "scrollbar", type: "ScrollbarStyleSpec", defaultValue: "11px track / 5px thumb", description: "Per-container thumb/track widths and colors." },
    { name: "fadeEdges / fadeSize / fadeColor", type: "boolean / number / string", defaultValue: "false / 28 / Surface", description: "Reachable native ScrollView edge fades with optional depth." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the scroll region." },
  ],
  keyboard: [
    { keys: "Tab", description: "Focus moves to interactive content inside the viewport." },
    { keys: "Mouse wheel / drag", description: "Scroll content with native wheel and draggable thumb." },
  ],
  accessibility: "The native ScrollView exposes a named scroll region; scroll bars are drag targets and keyboard focus scrolls items into view.",
  related: ["Scroll bar in Gallery", "Scroll area (UIArc)", "Separator"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 8, align: "start" }}>
      <Box
        style={(): import("@mygo-tsx/core").StyleSpec => ({
          w: "fill",
          minW: 0,
          h: 160,
          minH: 160,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          overflow: "clip",
          shrink: 0,
        })}
      >
        <Box style={{ w: "fill", minW: 0, h: "fill", p: 10, gap: 0 }}>
          <UIArcScrollArea label="Activity feed" style={{ w: "fill", h: "fill" }}>
            <Column style={{ w: "fill", gap: 4 }}>
              {EVENTS.map((event, i) => (
                <Text
                  key={i}
                  label={"event-" + (i + 1)}
                  style={{ fontSize: 13, h: 24, minH: 24, shrink: 0, noWrap: true }}
                >
                  {event}
                </Text>
              ))}
            </Column>
          </UIArcScrollArea>
        </Box>
      </Box>
      <Text style={stateStyle}>scroll-area: wheel or drag the visible scrollbar</Text>
    </Column>
  );
});
