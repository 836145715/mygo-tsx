import { Column, signal } from "@mygo-tsx/core";
import { UIArcRadioCards, type UIArcRadioCardOption } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Rich selectable cards combining radio indicators, descriptions, and right-aligned pricing or metadata.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcRadioCards } from "mygoui-tsx";',
    "",
    'const plan = signal("performance");',
    "const items = [",
    '  { value: "standard", label: "Standard", description: "2 vCPU · 4 GB memory · shared burst", meta: "$18/mo" },',
    '  { value: "performance", label: "Performance", description: "4 vCPU · 16 GB memory · dedicated NVMe", meta: "$64/mo" },',
    '  { value: "cluster", label: "Cluster", description: "16 vCPU · 64 GB memory · multi-AZ HA", meta: "$220/mo" },',
    "];",
    "",
    '<UIArcRadioCards label="Compute tier" value={plan} items={items} />',
  ].join("\n"),
  api: [
    { name: "items", type: "UIArcRadioCardOption[]", defaultValue: "—", description: "Cards with value, label, optional description and meta." },
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Selected card value." },
    { name: "orientation", type: '"vertical" | "horizontal"', defaultValue: "vertical", description: "Card stack direction." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move selection between radio cards." },
    { keys: "Enter / Space", description: "Select the focused card." },
  ],
  accessibility: "Cards are native radio buttons in a named radio group; each card's label names the option.",
  related: ["Radio group", "Checkbox group", "Segmented control"],
}, (_props: ControlPreviewProps): unknown => {
  const plan = signal("performance");
  const items: UIArcRadioCardOption[] = [
    {
      value: "standard",
      label: "Standard",
      description: "2 vCPU · 4 GB memory · shared burst",
      meta: "$18/mo",
    },
    {
      value: "performance",
      label: "Performance",
      description: "4 vCPU · 16 GB memory · dedicated NVMe",
      meta: "$64/mo",
    },
    {
      value: "cluster",
      label: "Cluster",
      description: "16 vCPU · 64 GB memory · multi-AZ HA",
      meta: "$220/mo",
    },
  ];
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcRadioCards label="Compute tier" value={plan} items={items} />
    </Column>
  );
});
