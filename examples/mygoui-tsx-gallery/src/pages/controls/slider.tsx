import { Column, Text } from "@mygo-tsx/core";
import { HeadlessSlider } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const sliderMeta: ControlMeta = {
    summary: "Drag a thumb along a track to adjust a numeric value.",
    code: [
      "<HeadlessSlider",
      '  label="Volume" value={volume}',
      "  min={0} max={100} step={1}",
      "  format={(v) => Math.round(v) + '%'}",
      "/>",
    ].join("\n"),
    api: [
      { name: "value", type: "Reactive<number>", defaultValue: "min / 0", description: "Tracks the current value." },
      { name: "min / max", type: "number", defaultValue: "0 / 100", description: "Inclusive range bounds." },
      { name: "step", type: "number", defaultValue: "0", description: "Step increment; 0 uses range/100 for keyboard steps." },
      { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Track axis." },
      { name: "format", type: "(value: number) => string", defaultValue: "String(value)", description: "Formats the visible value text." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the accessible slider name." },
    ],
    keyboard: [
      { keys: "Arrow keys", description: "Adjust the value by one step." },
      { keys: "Page Up / Page Down", description: "Adjust by a larger step." },
      { keys: "Home / End", description: "Move to the minimum or maximum." },
    ],
    accessibility: "Include the unit in the label or value text; role=slider exposes min/max/now.",
    related: ["Progress (placeholder)", "Meter (placeholder)", "Toggle Group"],
};

export function SliderPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { t, reduce, bodyStyle, stateStyle, rowWrap } = previewContext(app);

      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessSlider
            label="Volume"
            value={signals.sliderVolume}
            min={0}
            max={100}
            step={1}
            format={(v: number) => Math.round(v) + "%"}
            style={() => ({ w: "fill", maxW: 360, px: 10, gap: 8 })}
          />
          <Text style={stateStyle}>
            {() => "volume: " + Math.round(signals.sliderVolume.get()) + "%"}
          </Text>
        </Column>
      );
}
