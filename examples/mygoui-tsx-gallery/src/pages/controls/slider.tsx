import { HeadlessSlider } from "mygoui-tsx";
import { defineControlPage } from "./types";

export default defineControlPage({
  summary: "A native single-thumb slider with a custom track, thumb, label, and live value.",
  code: [
    'const volume = signal(65);',
    "",
    '<HeadlessSlider label="Volume" value={volume} min={0} max={100} step={1}',
    '  format={(v) => Math.round(v) + "%"}',
    '  sliderAppearance={{ trackSize: 6, thumbSize: 18, thumbColor: "accent" }} />',
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<number>", defaultValue: "min / 0", description: "Tracks the current value." },
    { name: "min / max", type: "number", defaultValue: "0 / 100", description: "Inclusive range bounds." },
    { name: "step", type: "number", defaultValue: "0", description: "Step increment; 0 uses range/100 for keyboard steps." },
    { name: "format", type: "(value: number) => string", defaultValue: "String(value)", description: "Formats the accessible value text." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the accessible slider name." },
    { name: "sliderAppearance", type: "Reactive<SliderAppearance>", defaultValue: "theme", description: "Overrides the native track, fill and thumb appearance of a single slider." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Adjust the value by one step." },
    { keys: "Home / End", description: "Jump to the minimum or maximum." },
  ],
  accessibility: "The native slider exposes its name, range, step, and formatted value.",
  related: ["Number input", "Rating", "Meter"],
}, ({ signals }) => {
  return (
    <HeadlessSlider
      label="Volume"
      value={signals.sliderVolume}
      min={0}
      max={100}
      step={1}
      format={(v) => Math.round(v) + "%"}
      style={{ w: "fill", maxW: 360, px: 10, gap: 0 }}
      controlStyle={{ h: 36, radius: 8, focused: { bg: "surfaceHover" } }}
      labelStyle={{ fontWeight: 600 }}
      valueStyle={{ fg: "textMuted" }}
      sliderAppearance={{
        trackSize: 6,
        thumbSize: 18,
        trackColor: "surfacePressed",
        fillColor: "accent",
        thumbColor: "accent",
        thumbBorderColor: "background",
        thumbBorderWidth: 2,
      }}
    />
  );
});
