import { Column, Row } from "@mygo-tsx/core";
import {
  UIArcKeyValue,
  UIArcPropertyList,
  UIArcSeparator,
  UIArcStatCard,
} from "mygoui-tsx";
import { defineControlPage } from "../controls/types";

export default defineControlPage({
  summary: "Ready-made composition blocks: StatCard, PropertyList, KeyValue, PageHeader, SettingsSection, SettingsShell, MasterDetail, and ConfirmFlow.",
  code: [
    'import { UIArcStatCard, UIArcPropertyList, UIArcKeyValue } from "mygoui-tsx";',
    "",
    '<UIArcStatCard title="Weekly deploys" value="1,284" delta="+8.4%"',
    '  caption="Across 14 clusters" />',
    '<UIArcPropertyList>',
    '  <UIArcKeyValue label="Default accent" value="Neutral" />',
    "</UIArcPropertyList>",
  ].join("\n"),
  api: [
    { name: "StatCard", type: "func(title, value, StatOptions)", defaultValue: "—", description: "KPI metric card with trend badge and tabular-nums." },
    { name: "PropertyList / KeyValue", type: "helpers", defaultValue: "—", description: "Structured key-value metadata container." },
    { name: "PageHeader / PageHeaderWith", type: "helpers", defaultValue: "—", description: "Level-1 heading with optional breadcrumb trail." },
    { name: "SettingsShell / MasterDetail / ConfirmFlow", type: "blocks", defaultValue: "—", description: "Full interactive pattern blocks." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across interactive block controls." },
    { keys: "Enter / Space", description: "Activate the focused control." },
  ],
  accessibility: "StatCard exposes a trend pill beside its tabular value; PropertyList is a named group of KeyValue rows with muted labels and right-aligned values.",
  related: ["Blocks", "Scaffold", "Toolbar & Status bar"],
}, (): unknown => (
  <Column style={{ w: "fill", maxW: 700, gap: 14, align: "start" }}>
    <Row style={{ direction: "horizontal", align: "stretch", gap: 12, wrap: true, w: "fill", minW: 0 }}>
      <UIArcStatCard
        title="Weekly deploys"
        value="1,284"
        delta="+8.4%"
        caption="Across 14 clusters"
        style={{ grow: 1, basis: 200, minW: 180 }}
      />
      <UIArcStatCard
        title="P99 latency"
        value="18 ms"
        delta="-3.1%"
        trend="success"
        caption="us-east-1 edge"
        style={{ grow: 1, basis: 200, minW: 180 }}
      />
    </Row>
    <UIArcPropertyList style={{ w: "fill" }}>
      <UIArcKeyValue label="Default accent" value="Neutral" />
      <UIArcSeparator />
      <UIArcKeyValue label="ConfirmFlow guard" value="Built-in AlertDialog" />
    </UIArcPropertyList>
  </Column>
));
