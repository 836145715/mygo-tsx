import { Column, Row } from "@mygo-tsx/core";
import { UIArcSparkline, UIArcStatCard } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const REQUESTS = [18, 24, 21, 30, 28, 39, 44, 41, 52];
const ERROR_RATE = [0.42, 0.36, 0.31, 0.28, 0.22, 0.19, 0.16, 0.14];

export default defineControlPage({
  summary: "Compact inline trend line powered by ui/chart Line/Area with semantic tones, gradient fill, and optional pointer/keyboard scrubbing.",
  code: [
    'import { UIArcStatCard, UIArcSparkline } from "mygoui-tsx";',
    "",
    '<UIArcStatCard title="Requests / min" value="12,480" delta="+14.2%"',
    '  footer={<UIArcSparkline values={values} tone="info" area interactive width={190} height={46} />} />',
  ].join("\n"),
  api: [
    { name: "values", type: "Reactive<number[]>", defaultValue: "[]", description: "Trend samples; non-finite values create gaps and show an em dash in the tooltip." },
    { name: "tone / color", type: "BadgeTone / Reactive<string>", defaultValue: "neutral (Sky) / —", description: "Semantic color tone or custom stroke color." },
    { name: "area / interactive", type: "boolean", defaultValue: "false", description: "Gradient area under line and pointer/keyboard selection scrubbing." },
    { name: "width / height / labels", type: "number / string[]", defaultValue: "150 / 44 / —", description: "Sparkline dimensions and optional point labels for tooltips." },
    { name: "formatValue / label", type: "function / Reactive<string>", defaultValue: "grouped number / Trend", description: "Tooltip value formatter and accessible name." },
  ],
  keyboard: [
    { keys: "Left / Right / Home / End", description: "Scrub data points when Interactive is enabled." },
    { keys: "Escape", description: "Clear active scrub selection." },
  ],
  accessibility: "Non-interactive sparklines are labelled trends; interactive sparklines focus and scrub with a floating tabular-nums tooltip.",
  related: ["Line chart", "Gauge", "Animated counter"],
}, (_props: ControlPreviewProps): unknown => (
  <Column style={{ w: "fill", gap: 14, align: "start" }}>
    <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "stretch", gap: 12, wrap: true }}>
      <UIArcStatCard
        title="Requests / min"
        value="12,480"
        delta="+14.2%"
        style={{ grow: 1, basis: 220, minW: 200 }}
        footer={
          <UIArcSparkline label="Requests trend" values={REQUESTS} tone="info" area interactive width={190} height={46} />
        }
      />
      <UIArcStatCard
        title="Error rate"
        value="0.14%"
        delta="-0.08%"
        trend="success"
        style={{ grow: 1, basis: 220, minW: 200 }}
        footer={
          <UIArcSparkline label="Error rate trend" values={ERROR_RATE} tone="success" area interactive width={190} height={46} />
        }
      />
    </Row>
  </Column>
));
