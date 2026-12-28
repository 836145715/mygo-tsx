import { Column, Text } from "@mygo-tsx/core";
import { UIArcScrollArea } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const EVENTS = Array.from({ length: 24 }, (_, i) => "Event " + (i + 1) + " · build log line");

export const scrollAreaMeta: ControlMeta = {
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
    { name: "scrollbar", type: "ScrollbarStyleSpec", defaultValue: "6px thumb", description: "Per-container thumb/track widths and colors." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the scroll region." },
  ],
  keyboard: [
    { keys: "Tab", description: "Focus moves to interactive content inside the viewport." },
    { keys: "Mouse wheel / drag", description: "Scroll content with native wheel and draggable thumb." },
  ],
  accessibility: "The native ScrollView exposes role=scroll with a named region; scroll bars are drag targets and keyboard focus scrolls items into view.",
  related: ["Scroll bar in Gallery", "Scroll area (UIArc)", "Separator"],
};

export function ScrollAreaPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 8, align: "start" }}>
      <UIArcScrollArea label="Activity feed" style={{ h: 160, w: "fill" }}>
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
      <Text style={stateStyle}>scroll-area: wheel or drag the visible scrollbar</Text>
    </Column>
  );
}
