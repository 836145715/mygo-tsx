import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessTextMorph, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const PHRASES = ["Design in motion", "Motion with intent", "Intent in motion"];

export default defineControlPage({
  summary: "Crossfade and stagger text changes with declarative token morphing between phrases.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessTextMorph } from "mygoui-tsx";',
    "",
    'const phrase = signal("Design in motion");',
    "",
    '<HeadlessTextMorph value={phrase} mode="tokens" stagger={40} duration={220} />',
  ].join("\n"),
  api: [
    { name: "value / text", type: "Reactive<string>", defaultValue: '""', description: "Current text; changes remount tokens with enter/exit transitions." },
    { name: "mode", type: '"tokens" | "crossfade"', defaultValue: '"tokens"', description: "Per-word stagger or single crossfade token." },
    { name: "stagger / duration", type: "number (ms)", defaultValue: "40 / 240", description: "Per-token delay and transition duration." },
    { name: "reducedMotion", type: "Reactive<boolean>", defaultValue: "false", description: "Collapses delays and durations when enabled." },
  ],
  keyboard: [
    { keys: "Tab / Enter / Space", description: "Phrase buttons are native keyboard buttons." },
  ],
  accessibility: "The morph group is named by the current phrase; tokens are readable text and motion is declarative. Shared-glyph morphing waits for native content transitions (G24).",
  related: ["Text morph (UIArc)", "Text reveal", "Motion group"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, reduce, stateStyle } = previewContext(app);
  const index = signal(0);
  const phrase = () => PHRASES[((index.get() % PHRASES.length) + PHRASES.length) % PHRASES.length];
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 12, align: "start" }}>
      <HeadlessTextMorph
        value={phrase}
        label="Morphing phrase"
        mode="tokens"
        size={24}
        weight={600}
        stagger={40}
        duration={220}
        reducedMotion={() => reduce()}
        style={{ w: "fit", wrap: true, align: "center" }}
        tokenStyle={(): any => ({ fg: t().foreground, letterSpacing: -0.4, lineHeight: 1.25 })}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Next phrase"
          text="Next phrase"
          variant="secondary"
          size="small"
          onClick={() => index.set(index.get() + 1)}
        />
        <UIArcButton
          label="Previous phrase"
          text="Previous phrase"
          variant="ghost"
          size="small"
          onClick={() => index.set(index.get() - 1)}
        />
      </Row>
      <Text style={stateStyle}>{() => "morph: " + phrase()}</Text>
    </Column>
  );
});
