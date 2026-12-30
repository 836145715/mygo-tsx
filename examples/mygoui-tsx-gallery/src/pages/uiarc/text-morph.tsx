import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcTextMorph } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const PHRASES = ["Design in motion", "Motion with intent", "Intent in motion"];

export default defineControlPage({
  summary: "Morph styled text through staggered word transitions with theme typography tokens.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTextMorph, UIArcButton } from "mygoui-tsx";',
    "",
    'const phrase = signal("Design in motion");',
    "",
    '<UIArcTextMorph value={phrase} size={26} />',
  ].join("\n"),
  api: [
    { name: "value / text", type: "Reactive<string>", defaultValue: '""', description: "Current phrase; token changes replay enter/exit transitions." },
    { name: "mode", type: '"tokens" | "crossfade"', defaultValue: '"tokens"', description: "Staggered token morph or single crossfade token." },
    { name: "size / weight", type: "number", defaultValue: "22 / 600", description: "Typography overrides from the UIArc scale." },
    { name: "stagger / duration", type: "number (ms)", defaultValue: "40 / 240", description: "Per-token delay and motion duration." },
  ],
  keyboard: [
    { keys: "Tab / Enter / Space", description: "Next and Reset buttons are native keyboard buttons." },
  ],
  accessibility: "The morph group is named by the active phrase and tokens stay readable; shared-glyph morphing remains deferred until native content transitions (G24).",
  related: ["Text reveal", "Text shimmer", "Slot text"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const index = signal(0);
  const phrase = () => PHRASES[((index.get() % PHRASES.length) + PHRASES.length) % PHRASES.length];
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 12, align: "start" }}>
      <UIArcTextMorph
        value={phrase}
        size={26}
        stagger={45}
        duration={220}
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
          label="Reset phrase"
          text="Reset phrase"
          variant="ghost"
          size="small"
          onClick={() => index.set(0)}
        />
      </Row>
      <Text style={stateStyle}>
        {() => "uiarc morph: " + phrase() + " / " + (index.get() % PHRASES.length + 1) + " of " + PHRASES.length}
      </Text>
    </Column>
  );
});
