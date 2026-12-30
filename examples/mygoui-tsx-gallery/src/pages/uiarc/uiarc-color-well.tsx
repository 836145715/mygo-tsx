import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcColorWell } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "44px pill color trigger with 30px circular checkerboard chip and HEX readout opening the picker popup.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcColorWell } from "mygoui-tsx";',
    "",
    'const color = signal("#22c55e");',
    "",
    '<UIArcColorWell value={color} label="Accent color" />',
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
  const color = signal("#22c55e");
  const open = signal(false);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcColorWell value={color} open={open} label="Accent color" />
      <Text style={stateStyle}>
        {() => "color-well: " + color.get() + " / " + (open.get() ? "open" : "closed")}
      </Text>
    </Column>
  );
});
