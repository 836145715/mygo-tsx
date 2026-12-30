import { Column, Text } from "@mygo-tsx/core";
import { UIArcTextReveal } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Reveal a headline word by word with declarative stagger timing.",
  code: [
    'import { UIArcTextReveal } from "mygoui-tsx";',
    "",
    '<UIArcTextReveal size={22}>Design systems that feel alive</UIArcTextReveal>',
  ].join("\n"),
  api: [
    { name: "children / text", type: "string | number", defaultValue: "Reveal your content", description: "Text split into animated words." },
    { name: "size / weight", type: "number", defaultValue: "22 / 600", description: "Typography controls." },
    { name: "stagger", type: "number (ms)", defaultValue: "40", description: "Delay between words; zero under reduced motion." },
  ],
  keyboard: [{ keys: "Tab", description: "Revealed text is not interactive." }],
  accessibility: "Words mount immediately as readable text; motion is progressive and respects reduced motion.",
  related: ["Text shimmer", "Slot text", "Animated counter"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle, bodyStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 12, align: "start" }}>
      <UIArcTextReveal size={24}>Design systems that feel alive</UIArcTextReveal>
      <Text style={bodyStyle}>{() => "Each word enters with a declarative delay from the motion tokens."}</Text>
      <Text style={stateStyle}>{() => "reveal: words staggered"}</Text>
    </Column>
  );
});
