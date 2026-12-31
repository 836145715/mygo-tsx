import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcColorWell } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Compact pill trigger showing a circular checkerboard-backed swatch and monospace hex readout.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcColorWell } from "mygoui-tsx";',
    "",
    'const tint = signal("#10b981");',
    "",
    '<UIArcColorWell value={tint} label="Status tint" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '"#7747ff"', description: "Current color; updates live while editing in the popup." },
    { name: "open / defaultOpen / onOpenChange", type: "Reactive<boolean> / boolean / callback", defaultValue: "false", description: "Popup visibility state." },
    { name: "showAlpha / swatches", type: "same as Color picker", defaultValue: "true / built-in grid", description: "Forwarded to the picker popup." },
    { name: "anchorStyle / style / pickerStyle", type: "StyleSpec", defaultValue: "UIArc tokens", description: "Trigger, popup and inner picker style overrides." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open the color picker popup." },
    { keys: "Arrow keys / Tab / Enter", description: "Edit sliders/inputs and choose swatches inside the popup." },
    { keys: "Escape", description: "Dismiss the popup." },
  ],
  accessibility: "Trigger exposes role=colorwell named by label with the hex readout as its value; Overlay handles focus, outside press and Escape dismissal.",
  related: ["Color picker", "Color well (Headless)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const status = signal("#10b981");
  const highlight = signal("#7747ff");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true }}>
        <UIArcColorWell value={status} label="Status tint" />
        <UIArcColorWell value={highlight} label="Highlight" />
      </Row>
      <Text style={stateStyle}>
        {() => "color-well: " + status.get() + " / " + highlight.get()}
      </Text>
    </Column>
  );
});
