import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  BarRow,
  type CompositionBaseProps,
  SectionHeader,
  StatTile,
  Surface,
  useCompositionView,
} from "./shared";

export interface RevenueWaterfallBlockProps extends CompositionBaseProps {}

interface WaterfallRow {
  id: string;
  label: string;
  value: number;
  kind: "base" | "gain" | "loss" | "total";
}

const PERIODS: Record<string, { rows: WaterfallRow[]; net: string; growth: string }> = {
  Monthly: {
    rows: [
      { id: "start", label: "Starting MRR", value: 120, kind: "base" },
      { id: "new", label: "New business", value: 18, kind: "gain" },
      { id: "expansion", label: "Expansion", value: 9, kind: "gain" },
      { id: "churn", label: "Churn", value: -6, kind: "loss" },
      { id: "net", label: "Net MRR", value: 141, kind: "total" },
    ],
    net: "$141k",
    growth: "+17.5%",
  },
  Quarterly: {
    rows: [
      { id: "start", label: "Starting ARR", value: 1380, kind: "base" },
      { id: "new", label: "New business", value: 186, kind: "gain" },
      { id: "expansion", label: "Expansion", value: 104, kind: "gain" },
      { id: "churn", label: "Churn", value: -72, kind: "loss" },
      { id: "net", label: "Net ARR", value: 1598, kind: "total" },
    ],
    net: "$1.60M",
    growth: "+15.8%",
  },
};

export function RevenueWaterfallBlock(props: RevenueWaterfallBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const period = signal("Monthly");
  const data = () => PERIODS[period.get()] || PERIODS.Monthly;
  const max = () => Math.max(...data().rows.map((r) => Math.abs(r.value)));

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Revenue waterfall"
        subtitle="New, expansion and churn contributions to recurring revenue"
        trailing={
          <UIArcToggleGroup
            label="Waterfall period"
            items={[
              { value: "Monthly", label: "Monthly" },
              { value: "Quarterly", label: "Quarterly" },
            ]}
            value={period}
            style={{ w: "fit" }}
          />
        }
      />
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "stretch",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <StatTile label="Net revenue" value={() => data().net} hint={() => data().growth + " vs prior period"} trailing={<Badge tone="success" size="small">On plan</Badge>} />
        <StatTile label="Net new" value={() => (period.get() === "Monthly" ? "+$21k" : "+$218k")} hint="New business plus expansion minus churn" />
      </Row>
      <Column style={{ w: "fill", minW: 0, gap: 9 }}>
        <For
          each={() => data().rows}
          key={(row: WaterfallRow) => row.id + ":" + row.value}
        >
          {(row: WaterfallRow) => (
            <BarRow
              label={row.label}
              value={Math.abs(row.value)}
              max={max()}
              suffix="k"
              tone={row.kind === "loss" ? "danger" : row.kind === "gain" ? "success" : row.kind === "total" ? "accent" : "info"}
            />
          )}
        </For>
      </Column>
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <Badge tone="success" size="small" dot>Expansion</Badge>
        <Badge tone="danger" size="small" dot>Churn</Badge>
        <Badge tone="info" size="small" dot>Baseline</Badge>
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: false, grow: 1 })}>
          {() => `Churn is ${period.get() === "Monthly" ? "4.1%" : "4.4%"} of starting revenue.`}
        </Text>
      </Row>
    </Surface>
  );
}
