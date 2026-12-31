import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessColorPicker } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";
import { colorPreviewStyles } from "./picker-preview";

export default defineControlPage({
  summary: "Edit HSV channels, RGB or hex with alpha and a swatch grid.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessColorPicker } from "mygoui-tsx";',
    "",
    'const fill = signal("#4976df");',
    "",
    '<HeadlessColorPicker value={fill} showAlpha label="Layer fill" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '"#7747ff"', description: 'Canonical hex "#rrggbb" or "#rrggbbaa".' },
    { name: "showAlpha", type: "Reactive<boolean>", defaultValue: "true", description: "Show the alpha slider and preserve alpha in values." },
    { name: "swatches", type: "Reactive<string[]>", defaultValue: "18 built-in swatches", description: "Swatch grid colors; invalid entries are ignored." },
    { name: "showHsv / showRgb", type: "boolean", defaultValue: "true", description: "Show or hide the HSV sliders and RGB channel inputs." },
    { name: "onChange", type: "(hex) => void", defaultValue: "—", description: "Fires for slider, hex, RGB input and swatch changes." },
    { name: "previewStyle / sliderStyle / inputStyle / swatchStyle", type: "StyleSpec", defaultValue: "—", description: "Headless style hooks for custom chrome." },
  ],
  keyboard: [
    { keys: "Arrow keys / Home / End", description: "Adjust the focused native slider (Hue, Saturation, Brightness, Alpha)." },
    { keys: "Tab", description: "Move between hex/RGB inputs, sliders and swatch buttons." },
    { keys: "Enter / Space", description: "Activate a swatch button." },
  ],
  accessibility: "Sliders are named Hue/Saturation/Brightness/Alpha; inputs are labelled Hex/Red/Green/Blue; swatches announce their hex and selected state.",
  related: ["Color well", "Color picker (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const color = signal("#4976df");
  const styles = colorPreviewStyles(t);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <HeadlessColorPicker
        value={color}
        label="Layer fill"
        swatches={["#4976df", "#19a686", "#c96745", "#8b66d1"]}
        showHsv={false}
        showRgb={false}
        style={styles.style}
        previewStyle={styles.previewStyle}
        sliderStyle={styles.sliderStyle}
        channelStyle={styles.channelStyle}
        labelStyle={styles.labelStyle}
        valueStyle={styles.valueStyle}
        inputStyle={styles.inputStyle}
        swatchGridStyle={styles.swatchGridStyle}
        swatchStyle={styles.swatchStyle}
      />
      <Text style={stateStyle}>{() => "color-picker: " + color.get()}</Text>
    </Column>
  );
});
