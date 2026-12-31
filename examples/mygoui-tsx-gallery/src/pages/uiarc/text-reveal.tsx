import { Column, Row, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcSurface, UIArcTextReveal } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Staggered word-by-word and line-by-line entrance animation honoring ReduceMotion.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcButton, UIArcSurface, UIArcTextReveal } from "mygoui-tsx";',
    "",
    "const replay = signal(0);",
    "",
    '<UIArcTextReveal replay={replay} mode="word">Crafted native motion with Oklab clarity</UIArcTextReveal>',
    '<UIArcTextReveal replay={replay} mode="line" size={13} weight={400}>Staggered word and line entrances\\nSettle immediately under ReduceMotion</UIArcTextReveal>',
    '<UIArcButton label="Replay reveal" text="Replay reveal" variant="secondary" size="small" onClick={() => replay.set(replay.get() + 1)} />',
  ].join("\n"),
  api: [
    { name: "mode", type: '"word" | "line"', defaultValue: '"word"', description: "Split and stagger by words or by lines." },
    { name: "replay", type: "Reactive<number>", defaultValue: "—", description: "Incrementing replays the entrance reveal." },
    { name: "size / weight / stagger", type: "number", defaultValue: "22 / 600 / 40ms", description: "Typography and per-item delay controls." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Replay reveal is a native button." }],
  accessibility: "Words mount immediately as readable text; motion is progressive and respects reduced motion.",
  related: ["Text shimmer", "Slot text", "Animated counter"],
}, (_props: ControlPreviewProps): unknown => {
  const replay = signal(0);
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcSurface variant="surface" padding={20} style={{ w: "fill" }}>
        <Column style={{ gap: 12 }}>
          <UIArcTextReveal
            mode="word"
            replay={replay}
            size={22}
            weight={600}
          >
            Crafted native motion with Oklab clarity
          </UIArcTextReveal>
          <UIArcTextReveal
            mode="line"
            replay={replay}
            size={13}
            weight={400}
          >
            {"Staggered word and line entrances\nSettle immediately under ReduceMotion"}
          </UIArcTextReveal>
        </Column>
      </UIArcSurface>
      <Row style={{ direction: "horizontal", gap: 8, align: "center" }}>
        <UIArcButton
          label="Replay reveal"
          text="Replay reveal"
          variant="secondary"
          size="small"
          onClick={() => replay.set(replay.get() + 1)}
        />
      </Row>
    </Column>
  );
});
