import { Column, Row, Text } from "@mygo-tsx/core";
import { UIArcStatusDot } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Show compact operational status with colored dots and optional halos.",
  code: [
    'import { UIArcStatusDot } from "mygoui-tsx";',
    "",
    '<UIArcStatusDot tone="success" label="Online" />',
    '<UIArcStatusDot tone="warning" label="Degraded" />',
  ].join("\n"),
  api: [
    { name: "tone", type: "FeedbackTone", defaultValue: "neutral", description: "Dot/mark color derived from semantic tokens." },
    { name: "halo", type: "boolean", defaultValue: "true", description: "Wrap the dot in a soft tinted ring." },
    { name: "size", type: "small | medium | large", defaultValue: "medium", description: "Dot diameter 6/8/10 DIP." },
  ],
  keyboard: [{ keys: "Tab", description: "Status dots are not focusable." }],
  accessibility: "Pass label to expose role=status; unlabeled dots are hidden from assistive technology.",
  related: ["Badge", "Alert", "Avatar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle, bodyStyle } = previewContext(app);
  const rows: Array<[any, string, string]> = [
    ["success", "Online", "All systems operational"],
    ["warning", "Degraded", "Elevated response times"],
    ["danger", "Offline", "Connection lost"],
    ["info", "Syncing", "Fetching latest changes"],
  ];
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <Column style={{ w: "fill", gap: 8 }}>
        {rows.map(([tone, name, detail]) => (
          <Row key={name} style={{ direction: "horizontal", gap: 10, align: "center", w: "fill" }}>
            <UIArcStatusDot tone={tone} label={name} />
            <Text style={bodyStyle}>{name + " — " + detail}</Text>
          </Row>
        ))}
      </Column>
      <Text style={stateStyle}>{() => "status: 4 states"}</Text>
    </Column>
  );
});
