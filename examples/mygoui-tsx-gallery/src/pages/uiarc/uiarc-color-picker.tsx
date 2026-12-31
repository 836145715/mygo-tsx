import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcColorPicker } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "2D saturation/brightness canvas, circular hue/alpha thumbs, hex editor, and curated swatch presets.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcColorPicker } from "mygoui-tsx";',
    "",
    'const color = signal("#3b82f6");',
    "",
    '<UIArcColorPicker value={color} label="Brand accent" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '"#7747ff"', description: 'Hex color "#rrggbb" / "#rrggbbaa".' },
    { name: "showAlpha", type: "Reactive<boolean>", defaultValue: "true", description: "Show the opacity slider and preserve alpha in values." },
    { name: "swatches", type: "Reactive<string[]>", defaultValue: "12 reference swatches", description: "2×6 circular swatch grid entries." },
    { name: "style / label / disabled", type: "StyleSpec / Reactive<string> / Reactive<boolean>", defaultValue: "UIArc tokens", description: "Panel override, accessible group name and disabled state." },
  ],
  keyboard: [
    { keys: "Arrow keys / Home / End", description: "Adjust the SV area (Saturation), Hue or Opacity slider." },
    { keys: "Tab", description: "Move across the SV area, Hue/Opacity sliders, HEX field and swatches." },
    { keys: "Enter / Space", description: "Activate a swatch." },
  ],
  accessibility: "SV area and Hue/Opacity sliders expose role=slider with ranges; HEX input is labelled Hex; swatches announce their color name and selected state.",
  related: ["Color well", "Color picker (Headless)"],
}, (_props: ControlPreviewProps): unknown => {
  const { app } = _props;
  const { stateStyle } = previewContext(app);
  const color = signal("#3b82f6");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcColorPicker value={color} label="Brand accent" />
      <Text style={stateStyle}>{() => "color-picker: " + color.get()}</Text>
    </Column>
  );
});
