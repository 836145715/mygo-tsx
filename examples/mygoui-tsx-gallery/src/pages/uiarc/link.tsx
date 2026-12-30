import { Row } from "@mygo-tsx/core";
import { UIArcLink } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Accessible inline hyperlink with crisp hover underline and optional external-link indicator.",
  code: [
    'import { UIArcLink } from "mygoui-tsx";',
    "",
    '<UIArcLink text="Read architecture guide"',
    '  href="https://github.com/Cyenoch/mygoui" external />',
  ].join("\n"),
  api: [
    { name: "External", type: "boolean", defaultValue: "false", description: "Appends a subtle ArrowUpRight icon" },
    { name: "Tone", type: "BadgeTone", defaultValue: "neutral", description: "Optional semantic or categorical ink tone" },
    { name: "Style", type: "StyleSpec", defaultValue: "—", description: "Custom typography or spacing attributes" },
  ],
  keyboard: [{ keys: "Enter", description: "Open link" }],
  accessibility: "The element exposes role=link and its text as the accessible name; activation is keyboard reachable.",
  related: ["Button", "Breadcrumb", "Action button"],
}, (_props: ControlPreviewProps): unknown => {
  return (
    <Row style={{ direction: "horizontal", gap: 16, align: "center", wrap: true }}>
      <UIArcLink text="Documentation" href="https://github.com/Cyenoch/mygoui" />
      <UIArcLink
        text="GitHub Repository"
        href="https://github.com/Cyenoch/mygoui"
        external
      />
      <UIArcLink text="Accent link" href="https://github.com/Cyenoch/mygoui" tone="sky" />
    </Row>
  );
});
