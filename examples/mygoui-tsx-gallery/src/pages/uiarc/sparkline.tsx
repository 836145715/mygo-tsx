import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcSparkline, UIArcToggleGroup } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const SERIES = [
  { label: "Requests", value: "1.2k", tone: "accent" as const, series: [18, 22, 20, 25, 24, 29, 31, 28, 34, 36, 33, 40] },
  { label: "Sessions", value: "892", tone: "success" as const, series: [120, 128, 124, 136, 142, 138, 150, 158, 152, 164, 170, 178] },
  { label: "Latency p95", value: "246ms", tone: "warning" as const, series: [210, 226, 218, 240, 232, 255, 248, 262, 241, 236, 250, 238] },
  { label: "Errors", value: "0.4%", tone: "danger" as const, series: [2, 1, 3, 2, 1, 0, 1, 2, 1, 0, 1, 2] },
];

export default defineControlPage({
  summary: "Show compact trend lines with semantic tone states and optional area fill.",
  code: [
    'import { UIArcSparkline } from "mygoui-tsx";',
    "",
    "<UIArcSparkline",
    '  values={[18, 22, 20, 25, 24, 29, 31, 28]}',
    '  tone="success"',
    '  label="Requests trend"',
    "/>",
  ].join("\n"),
  api: [
    { name: "values", type: "Reactive<number[]>", defaultValue: "[]", description: "Trend points rendered without axes." },
    { name: "tone / color", type: "FeedbackTone / Reactive<string>", defaultValue: "accent / —", description: "Semantic color state; color overrides with a token name or hex." },
    { name: "width / height", type: "Reactive<number>", defaultValue: "responsive / 36", description: "Sparkline dimensions." },
    { name: "area / showDot", type: "boolean", defaultValue: "true / true", description: "Soft area fill and end point dot." },
    { name: "min / max", type: "Reactive<number>", defaultValue: "auto", description: "Optional explicit Y axis bounds." },
    { name: "label", type: "Reactive<string>", defaultValue: "Sparkline", description: "Accessible name for the mini chart." },
  ],
  keyboard: [{ keys: "Tab", description: "Sparklines are read-only; surrounding controls switch visual state." }],
  accessibility: "Each sparkline exposes role=group with a descriptive label; captions and values are plain text.",
  related: ["Line chart", "Gauge", "Animated counter"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const styleMode = signal("area");
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 12, align: "start" }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8, wrap: true }}>
        <UIArcToggleGroup
          label="Sparkline style"
          items={[
            { value: "area", label: "Area" },
            { value: "line", label: "Line" },
          ]}
          value={styleMode}
          style={{ w: "fit" }}
        />
        <Text style={stateStyle}>{() => "sparkline: " + styleMode.get()}</Text>
      </Row>
      <Column style={{ w: "fill", minW: 0, gap: 10 }}>
        {SERIES.map((item) => (
          <Row
            key={item.label}
            style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 12 }}
          >
            <Column style={{ w: 98, gap: 1, shrink: 0 }}>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>{item.label}</Text>
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, fontFeatures: "tnum", noWrap: true })}>
                {item.value}
              </Text>
            </Column>
            <UIArcSparkline
              label={item.label + " trend"}
              values={item.series}
              tone={item.tone}
              width={168}
              height={34}
              area={() => styleMode.get() === "area"}
            />
          </Row>
        ))}
      </Column>
    </Column>
  );
});
