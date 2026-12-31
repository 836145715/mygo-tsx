import { Column, Row, Text } from "@mygo-tsx/core";
import { UIArcScrollArea } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const SONGS = [
  { title: "First Light", duration: "3:42" },
  { title: "Coastline", duration: "4:16" },
  { title: "Blue Hour", duration: "2:58" },
  { title: "Night Train", duration: "3:25" },
  { title: "Afterglow", duration: "4:03" },
  { title: "Home Again", duration: "3:12" },
  { title: "Last Ferry", duration: "4:38" },
  { title: "Daybreak", duration: "3:55" },
];

export default defineControlPage({
  summary: "Compose a viewport, scrollable content and draggable scrollbar.",
  code: [
    'import { UIArcScrollArea } from "mygoui-tsx";',
    "",
    '<UIArcScrollArea label="Playlist" fadeEdges fadeSize={28} style={{ w: "fill", maxW: 360, h: 144 }}>',
    "  {songs.map((song) => (",
    '    <Row style={{ h: 36, align: "center", justify: "spaceBetween" }}>',
    "      <Text>{song.title}</Text>",
    "      <Text>{song.duration}</Text>",
    "    </Row>",
    "  ))}",
    "</UIArcScrollArea>",
  ].join("\n"),
  api: [
    { name: "state", type: "*ui.ScrollState", defaultValue: "—", description: "Shares offsets between the viewport and scrollbar." },
    { name: "opts", type: "...ScrollAreaOptions", defaultValue: "optional", description: "Set scroll axes, fade depth, overflow thresholds and native scrollbars." },
  ],
  keyboard: [],
  accessibility: "Keep interactive content keyboard reachable.",
  related: ["Scroll area (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  return (
    <Column style={{ w: "fill", gap: 8, align: "start" }}>
      <UIArcScrollArea
        label="Playlist"
        fadeEdges
        fadeSize={28}
        style={() => ({ w: "fill", maxW: 360, h: 144, minH: 144, radius: 8 })}
      >
        <Column style={{ w: "fill", minW: 0, py: 0, pl: 8, pr: 14, gap: 0 }}>
          {SONGS.map((song) => (
            <Row
              key={song.title}
              style={{ direction: "horizontal", align: "center", justify: "spaceBetween", h: 36, minH: 36, shrink: 0 }}
            >
              <Text style={() => ({ fg: t().foreground, fontSize: 13, noWrap: true })}>{song.title}</Text>
              <Text style={() => ({ fg: t().textMuted, fontSize: 13, noWrap: true })}>{song.duration}</Text>
            </Row>
          ))}
        </Column>
      </UIArcScrollArea>
    </Column>
  );
});
