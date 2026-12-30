import { Column, Row, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcLogViewer } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const INITIAL = [
  { id: "1", timestamp: "14:20:01.012", level: 0, message: "loading Oklab theme tokens (Neutral)" },
  { id: "2", timestamp: "14:20:01.148", level: 1, message: "edge-gateway listening on 0.0.0.0:8443" },
  { id: "3", timestamp: "14:20:02.410", level: 2, message: "slow upstream response from iad-02 (412ms)" },
  { id: "4", timestamp: "14:20:03.005", level: 3, message: "tls handshake timeout for 203.0.113.42" },
  { id: "5", timestamp: "14:20:03.620", level: 1, message: "reconnected pool iad-02 (latency 18ms)" },
];

export default defineControlPage({
  summary: "Virtualized log stream with level filter pills, SearchInput highlighting, beta.13 FollowEnd auto-scroll, and copy/clear.",
  code: [
    "const entries = signal([",
    '  { id: "1", timestamp: "14:20:01.012", level: 1, message: "listening on :8443" },',
    "]);",
    '<UIArcLogViewer entries={entries} label="Server logs" />',
  ].join("\n"),
  api: [
    { name: "follow", type: "Reactive<boolean>", defaultValue: "true", description: "Controls FollowEnd auto-scroll to newest entry." },
    { name: "levelFilter", type: "Reactive<number>", defaultValue: "-1", description: "Selected filter (-1 = All, 0..3 = Debug/Info/Warn/Error)." },
    { name: "query", type: "Reactive<string>", defaultValue: '""', description: "Filter and highlight matching log messages." },
  ],
  keyboard: [
    { keys: "Tab", description: "Level pills, filter input, Follow, copy and clear are keyboard focusable." },
  ],
  accessibility: "The entry list exposes role=log and level labels are written as text next to color.",
  related: ["JSON viewer", "Diff viewer", "Timeline"],
}, (props: ControlPreviewProps): unknown => {
  void props;
  const entries = signal([...INITIAL]);
  let seq = 5;
  return (
    <Column style={{ w: "fill", maxW: 560, gap: 10, align: "start" }}>
      <UIArcLogViewer entries={entries} label="Runtime logs" maxHeight={240} />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Append info line"
          text="Append info line"
          variant="secondary"
          size="small"
          onClick={() => {
            seq++;
            const stamp = "14:20:" + String(3 + seq).padStart(2, "0") + ".100";
            entries.set(
              entries.get().concat([
                {
                  id: "live-" + String(seq),
                  timestamp: stamp,
                  level: 1,
                  message: "processed batch #" + String(seq) + " in 12ms",
                },
              ])
            );
          }}
        />
      </Row>
    </Column>
  );
});
