import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcColorPicker } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Token-styled HSV/RGB/hex color picker with alpha and swatches.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcColorPicker } from "mygoui-tsx";',
    "",
    'const color = signal("#7747ff");',
    "",
    '<UIArcColorPicker value={color} showAlpha label="Accent color" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '"#7747ff"', description: 'Hex color "#rrggbb" / "#rrggbbaa".' },
    { name: "showAlpha", type: "Reactive<boolean>", defaultValue: "true", description: "Toggle the alpha slider." },
    { name: "swatches", type: "Reactive<string[]>", defaultValue: "18 built-in swatches", description: "Swatch grid entries." },
    { name: "style / previewStyle / sliderStyle / swatchStyle", type: "StyleSpec", defaultValue: "UIArc tokens", description: "Token-face style overrides." },
  ],
  keyboard: [
    { keys: "Arrow keys / Home / End", description: "Adjust HSV/alpha sliders." },
    { keys: "Tab", description: "Move across sliders, inputs and swatches." },
    { keys: "Enter / Space", description: "Activate a swatch." },
  ],
  accessibility: "Named sliders and inputs plus labelled swatch buttons. UIArc supplies surface/border/focus tokens and accent selected-swatch borders.",
  related: ["Color well", "Color picker (Headless)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const color = signal("#7747ff");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcColorPicker value={color} label="Accent color" />
      <Text style={stateStyle}>{() => "color-picker: " + color.get()}</Text>
    </Column>
  );
});
