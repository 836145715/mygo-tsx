import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessColorWell } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";
import { colorPreviewStyles, colorWellStyles } from "./picker-preview";

export default defineControlPage({
  summary: "Open a full color picker from a compact color swatch trigger.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessColorWell } from "mygoui-tsx";',
    "",
    'const color = signal("#22c55e");',
    "",
    '<HeadlessColorWell value={color} label="Accent color" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '"#7747ff"', description: "Current color; selecting in the popup updates it live." },
    { name: "open / defaultOpen / onOpenChange", type: "Reactive<boolean> / boolean / callback", defaultValue: "false", description: "Controlled or uncontrolled picker popup." },
    { name: "anchorStyle / style / pickerStyle", type: "StyleSpec", defaultValue: "—", description: "Swatch trigger, popup panel and inner picker styles." },
    { name: "showAlpha / swatches", type: "same as Color picker", defaultValue: "true / built-in grid", description: "Forwarded to the color picker inside the popup." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open the picker popup from the color well trigger." },
    { keys: "Arrow keys / Tab", description: "Adjust sliders, edit inputs and activate swatches inside the popup." },
    { keys: "Escape", description: "Dismiss the popup through PopoverBase or calendar-style Escape." },
  ],
  accessibility: "The trigger shows the current hex value with contrast-aware ink; PopoverBase provides popup semantics and outside-press dismissal.",
  related: ["Color picker", "Color well (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const color = signal("#22c55e");
  const open = signal(false);
  const picker = colorPreviewStyles(t);
  const well = colorWellStyles(t);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <HeadlessColorWell
        value={color}
        open={open}
        label="Accent color"
        style={well.style}
        anchorStyle={well.anchorStyle}
        pickerStyle={well.pickerStyle}
        previewStyle={picker.previewStyle}
        sliderStyle={picker.sliderStyle}
        channelStyle={picker.channelStyle}
        labelStyle={picker.labelStyle}
        valueStyle={picker.valueStyle}
        inputStyle={picker.inputStyle}
        swatchGridStyle={picker.swatchGridStyle}
        swatchStyle={picker.swatchStyle}
      />
      <Text style={stateStyle}>
        {() => "color-well: " + color.get() + " / " + (open.get() ? "open" : "closed")}
      </Text>
    </Column>
  );
});
