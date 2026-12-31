import { Box, Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessScrubInput, UIArcScrubInput, alpha } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Horizontal drag-to-scrub numeric field with a live fill bar, drag grip, and unit suffix.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcScrubInput } from "mygoui-tsx";',
    "",
    "const opacity = signal(75);",
    "const blur = signal(16);",
    "",
    '<UIArcScrubInput label="Opacity" gripLabel="Adjust Opacity" value={opacity} min={0} max={100} step={1} unit="%" />',
    '<UIArcScrubInput label="Blur radius" gripLabel="Adjust Blur radius" value={blur} min={0} max={48} step={1} unit="px" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<number> / number", defaultValue: "0", description: "Current numeric value." },
    { name: "min / max / step", type: "Reactive<number>", defaultValue: "unbounded / 1", description: "Range bounds and increment." },
    { name: "unit", type: "string", defaultValue: "—", description: "Trailing unit text inside the pill." },
    { name: "gripLabel", type: "Reactive<string>", defaultValue: '"Scrub value"', description: "Accessible name for the scrub grip." },
  ],
  keyboard: [
    { keys: "Arrow Left / Right", description: "Nudge value by Step." },
    { keys: "Home / End", description: "Jump to the minimum or maximum on the grip." },
    { keys: "Enter", description: "Submit direct text entry in the editor." },
  ],
  accessibility: "The field is a textbox with a named scrub grip (role=slider); both expose the same numeric value.",
  related: ["Decimal input", "Number input", "Slider"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);

  if (props.section === "uiarc") {
    const opacity = signal(75);
    const blur = signal(16);
    return (
      <Column style={{ w: "fill", gap: 10, align: "start" }}>
        <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true }}>
          <UIArcScrubInput
            label="Opacity"
            gripLabel="Adjust Opacity"
            value={opacity}
            min={0}
            max={100}
            step={1}
            unit="%"
          />
          <UIArcScrubInput
            label="Blur radius"
            gripLabel="Adjust Blur radius"
            value={blur}
            min={0}
            max={48}
            step={1}
            unit="px"
          />
        </Row>
      </Column>
    );
  }

  const radius = signal(12);
  const scrubbing = signal(false);
  return (
    <Column style={{ w: "fill", gap: 16, align: "center" }}>
      <Box
        style={() => ({
          w: 140,
          h: 80,
          radius: radius.get(),
          bg: t().accent,
        })}
      />
      <HeadlessScrubInput
        label="Corner radius"
        gripLabel="Adjust Corner radius"
        value={radius}
        min={0}
        max={40}
        step={1}
        unit="px"
        onScrubbingChange={(next: boolean) => scrubbing.set(next)}
        style={() => ({
          w: 198,
          h: 38,
          minH: 38,
          px: 10,
          radius: 9,
          gap: 6,
          bg: t().surface,
          borderWidth: 1,
          borderColor: t().border,
          focusWithin: { borderColor: t().accent },
        })}
        gripStyle={() => ({
          px: 6,
          py: 6,
          radius: 6,
          fg: t().textSecondary,
          hover: { bg: t().surfaceHover },
          ...(scrubbing.get() ? { bg: alpha(t().accent, 0.22) } : {}),
        })}
        inputStyle={() => ({
          grow: 1,
          basis: 0,
          minW: 0,
          textAlign: "end",
          fg: t().foreground,
          fontSize: 13,
        })}
        handle={
          <Row style={{ direction: "horizontal", align: "center", gap: 4 }}>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>↔</Text>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 13, noWrap: true })}>Radius</Text>
          </Row>
        }
      />
    </Column>
  );
});
