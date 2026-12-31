import { Column, signal } from "@mygo-tsx/core";
import { UIArcSegmentedControl } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Compact pill tray with a raised selection thumb for switching mutually exclusive view modes.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSegmentedControl } from "mygoui-tsx";',
    "",
    'const mode = signal("Metrics");',
    "",
    "<UIArcSegmentedControl",
    '  label="View mode"',
    "  value={mode}",
    '  items={["Overview", "Metrics", "Logs"].map((v) => ({ value: v, label: v }))}',
    "/>",
  ].join("\n"),
  api: [
    { name: "items", type: "HeadlessToggleOption[]", defaultValue: "—", description: "Segments to render." },
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Selected segment value." },
    { name: "onChange", type: "(value: string) => void", defaultValue: "—", description: "Notifies the next selected value." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Select previous or next segment." },
  ],
  accessibility: "The tray is a named group of toggle buttons with roving focus from HeadlessToggleGroup.",
  related: ["Toggle group", "Segmented control", "Button group"],
}, (_props: ControlPreviewProps): unknown => {
  const mode = signal("Metrics");
  const items = [
    { value: "Overview", label: "Overview" },
    { value: "Metrics", label: "Metrics" },
    { value: "Logs", label: "Logs" },
  ];
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcSegmentedControl label="View mode" value={mode} items={items} />
    </Column>
  );
});
