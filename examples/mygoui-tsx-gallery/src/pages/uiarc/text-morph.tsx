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
    '<UIArcTextMorph value={phrase} label={phrase} size={26} />',
  ].join("\n"),
  api: [
    { name: "value / text", type: "Reactive<string>", defaultValue: '""', description: "Current phrase; changes morph shared glyphs and spring the fit width." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Optional group label; omit for a bare label like the native TextMorph." },
    { name: "size / weight", type: "number", defaultValue: "16 / 500", description: "Typography overrides from the UIArc scale." },
  ],
  keyboard: [
    { keys: "Tab / Enter / Space", description: "Next and Reset buttons are native keyboard buttons." },
  ],
  accessibility: "The label remains one readable text node; an optional label names the morph group by the active phrase.",
  related: ["Text reveal", "Text shimmer", "Slot text"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const index = signal(0);
  const phrase = () => PHRASES[((index.get() % PHRASES.length) + PHRASES.length) % PHRASES.length];
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcTextMorph value={phrase} label={phrase} size={26} />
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
