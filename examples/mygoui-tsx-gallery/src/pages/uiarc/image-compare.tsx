import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcImageCompare } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const BEFORE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="#e5e7eb"/><circle cx="110" cy="95" r="42" fill="#9ca3af"/><rect x="180" y="120" width="160" height="16" rx="8" fill="#cbd5e1"/></svg>';
const AFTER =
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="#7747ff"/><circle cx="110" cy="95" r="42" fill="#ffffff"/><rect x="180" y="120" width="160" height="16" rx="8" fill="#c7b7ff"/></svg>';

export default defineControlPage({
  summary: "Compare two images with a native slider that splits the view.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcImageCompare } from "mygoui-tsx";',
    "",
    "const split = signal(50);",
    "",
    '<UIArcImageCompare before={beforeSvg} after={afterSvg} value={split} label="Theme compare" />',
  ].join("\n"),
  api: [
    { name: "before / after", type: "Reactive<string>", defaultValue: "—", description: "SVG markup or data URLs for each side." },
    { name: "value / defaultValue", type: "Reactive<number> / number", defaultValue: "50", description: "Split percentage 0..100." },
    { name: "beforeLabel / afterLabel", type: "Reactive<string>", defaultValue: "Before / After", description: "Corner badges for each image." },
  ],
  keyboard: [{ keys: "Tab, ArrowLeft, ArrowRight, Home, End", description: "The native slider moves the split position." }],
  accessibility: "The underlying slider exposes role=slider named Compare position with a percentage value.",
  related: ["Carousel", "Image", "Card & Surface"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const split = signal(50);
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 10, align: "start" }}>
      <UIArcImageCompare
        before={BEFORE}
        after={AFTER}
        beforeLabel="Before"
        afterLabel="After"
        value={split}
        label="Compare position"
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Show 25%" text="Show 25%" variant="secondary" size="small" onClick={() => split.set(25)} />
        <UIArcButton label="Show 75%" text="Show 75%" variant="ghost" size="small" onClick={() => split.set(75)} />
        <Text style={stateStyle}>{() => "compare: " + Math.round(split.get()) + "%"}</Text>
      </Row>
    </Column>
  );
});
