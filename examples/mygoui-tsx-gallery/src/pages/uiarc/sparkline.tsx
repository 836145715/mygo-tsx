import { Column, Row, Text } from "@mygo-tsx/core";
import { UIArcSparkline } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const REQUESTS = [18, 24, 21, 30, 28, 39, 44, 41, 52];
const ERROR_RATE = [0.42, 0.36, 0.31, 0.28, 0.22, 0.19, 0.16, 0.14];

export default defineControlPage({
  summary: "Compact inline trend line powered by ui/chart Line/Area with semantic tones, gradient fill, and optional pointer/keyboard scrubbing.",
  code: [
    'import { UIArcSparkline } from "mygoui-tsx";',
    "",
    "<UIArcSparkline",
    "  values={values}",
    '  label="Latency"',
    '  tone="success"',
    "  area",
    "  interactive",
    "/>",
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
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const card = (title: string, value: string, delta: string, trend: "green" | "sky", values: number[], label: string, tone: "success" | "info") => (
    <Column
      style={(): import("@mygo-tsx/core").StyleSpec => ({
        grow: 1,
        minW: 220,
        p: 16,
        gap: 8,
        radius: 26,
        borderWidth: 1,
        borderColor: t().border,
        bg: t().surface,
      })}
    >
      <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>{title}</Text>
      <Row style={{ direction: "horizontal", align: "baseline", gap: 8 }}>
        <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().foreground, fontSize: 22, fontWeight: 500, fontFeatures: "tnum", letterSpacing: -0.5, noWrap: true })}>{value}</Text>
        <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: trend === "green" ? t().success : t().tones.sky, fontSize: 12, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>{delta}</Text>
      </Row>
      <UIArcSparkline label={label} values={values} tone={tone} area interactive width={190} height={46} />
    </Column>
  );
  return (
    <Column style={{ w: "fill", maxW: 620, gap: 14, align: "start" }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "stretch", gap: 12, wrap: true }}>
        {card("Requests / min", "12,480", "+14.2%", "green", REQUESTS, "Requests trend", "info")}
        {card("Error rate", "0.14%", "-0.08%", "green", ERROR_RATE, "Error rate trend", "success")}
      </Row>
    </Column>
  );
});
