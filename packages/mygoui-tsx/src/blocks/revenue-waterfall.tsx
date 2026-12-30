import { Row, Show, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcBarChart } from "../uiarc/bar-chart";
import { UIArcDataTable } from "../uiarc/data-table";
import { UIArcScrollArea } from "../uiarc/scroll-area";
import {
  BlockButton,
  BlockEmptyState,
  BlockFrame,
  BlockHeaderBar,
  BlockKeyValue,
  BlockPropertyList,
  BlockSegmented,
  BlockSeparator,
  BlockStatStrip,
  PillOption,
  useBlockChartWidth,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface RevenueWaterfallBlockProps extends CompositionBaseProps {}

interface Movement {
  account: string;
  category: string;
  delta: string;
  reason: string;
}

interface WaterfallQuarter {
  label: string;
  start: string;
  net: string;
  delta: string;
  ending: string;
  quick: string;
  grossRet: string;
  expansion: string;
  bars: Array<{ label: string; value: number }>;
  movements: Movement[];
}

const QUARTERS: WaterfallQuarter[] = [
  {
    label: "Q1 2026",
    start: "€148.0k",
    net: "+€14.2k",
    delta: "+9.6%",
    ending: "€162.2k",
    quick: "3.9x",
    grossRet: "96.8%",
    expansion: "€6.4k",
    bars: [
      { label: "Start", value: 148.0 },
      { label: "New", value: 12.1 },
      { label: "Expansion", value: 6.4 },
      { label: "Reactiv.", value: 1.4 },
      { label: "Contract.", value: -2.6 },
      { label: "Churn", value: -3.1 },
      { label: "Ending", value: 162.2 },
    ],
    movements: [
      { account: "Helios Robotics", category: "New", delta: "+€7.5k", reason: "Annual Enterprise signup" },
      { account: "Kestrel Systems", category: "Expansion", delta: "+€4.2k", reason: "Added 45 engineering seats" },
      { account: "Vesper Media", category: "Contract.", delta: "-€1.8k", reason: "Downsized staging cluster" },
      { account: "Orbit Retail", category: "Churn", delta: "-€3.1k", reason: "Consolidated billing" },
    ],
  },
  {
    label: "Q2 2026",
    start: "€162.2k",
    net: "+€22.1k",
    delta: "+13.6%",
    ending: "€184.3k",
    quick: "4.8x",
    grossRet: "97.6%",
    expansion: "€9.8k",
    bars: [
      { label: "Start", value: 162.2 },
      { label: "New", value: 16.4 },
      { label: "Expansion", value: 9.8 },
      { label: "Reactiv.", value: 1.7 },
      { label: "Contract.", value: -2.4 },
      { label: "Churn", value: -3.4 },
      { label: "Ending", value: 184.3 },
    ],
    movements: [
      { account: "Northstar Labs", category: "New", delta: "+€9.2k", reason: "Global SAML rollout" },
      { account: "Boreal Analytics", category: "Expansion", delta: "+€6.4k", reason: "Upgraded to 100M event tier" },
      { account: "Cinder AI", category: "Reactiv.", delta: "+€1.7k", reason: "Resumed production cluster" },
      { account: "Quartz Logistics", category: "Contract.", delta: "-€2.4k", reason: "Seasonal seat reduction" },
      { account: "SignalCraft", category: "Churn", delta: "-€3.4k", reason: "Acquired by parent org" },
    ],
  },
  {
    label: "Q3 2026",
    start: "€184.3k",
    net: "+€25.6k",
    delta: "+13.9%",
    ending: "€209.9k",
    quick: "5.2x",
    grossRet: "98.1%",
    expansion: "€11.5k",
    bars: [
      { label: "Start", value: 184.3 },
      { label: "New", value: 18.2 },
      { label: "Expansion", value: 11.5 },
      { label: "Reactiv.", value: 1.9 },
      { label: "Contract.", value: -2.2 },
      { label: "Churn", value: -3.8 },
      { label: "Ending", value: 209.9 },
    ],
    movements: [
      { account: "Aether Cloud", category: "New", delta: "+€11.4k", reason: "Multi-region deployment" },
      { account: "Northstar Labs", category: "Expansion", delta: "+€7.1k", reason: "Added compliance pack" },
      { account: "Foundry Labs", category: "Reactiv.", delta: "+€1.9k", reason: "Renewed annual contract" },
      { account: "DeltaOps", category: "Churn", delta: "-€3.8k", reason: "Project sunset" },
    ],
  },
];

const CATEGORIES = ["All", "New", "Expansion", "Reactiv.", "Contract.", "Churn"];

export function RevenueWaterfallBlock(props: RevenueWaterfallBlockProps = {}) {
  const { t } = useCompositionView();
  const chartWidth = useBlockChartWidth();
  const quarter = signal("Q2 2026");
  const categoryFilter = signal("All");

  const curQ = (): WaterfallQuarter => QUARTERS.find((q) => q.label === quarter.get()) || QUARTERS[1];
  const movementRows = (): Movement[] => {
    const q = curQ();
    const f = categoryFilter.get();
    return f === "All" ? q.movements : q.movements.filter((m) => m.category === f);
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="MRR bridge & movements"
        subtitle="Compare starting, expansion, contraction, and ending recurring revenue"
        trailing={
          <BlockSegmented
            label="Fiscal quarter"
            items={["Q1 2026", "Q2 2026", "Q3 2026"]}
            value={quarter}
          />
        }
      />

      <BlockStatStrip
        items={[
          { label: "Starting MRR", value: () => curQ().start, basis: 170 },
          { label: "Net new MRR", value: () => curQ().net, delta: "+13.6%", trend: "success", basis: 170 },
          { label: "Ending MRR", value: () => curQ().ending, basis: 170 },
        ]}
      />

      <UIArcBarChart
        title={() => `${curQ().label} MRR components`}
        subtitle="Positive inflows vs negative contraction & churn (€k)"
        labels={() => curQ().bars.map((b) => b.label)}
        series={() => [{ name: "MRR (€k)", values: curQ().bars.map((b) => b.value) }]}
        height={210}
        width={chartWidth()}
        showLegend={false}
        formatValue={(v: number) => `${Math.round(v * 10) / 10}`}
      />

      <Row style={{ direction: "horizontal", align: "center", gap: 6, wrap: true }}>
        {CATEGORIES.map((cat) => (
          <PillOption
            key={cat}
            label={cat}
            active={() => categoryFilter.get() === cat}
            onClick={() => categoryFilter.set(cat)}
          />
        ))}
      </Row>

      <Show
        when={() => movementRows().length > 0}
        fallback={
          <BlockEmptyState
            title="No movements in this category"
            action={<BlockButton label="Show all" variant="primary" onClick={() => categoryFilter.set("All")} />}
          />
        }
      >
        <UIArcScrollArea
          label="MRR movement ledger viewport"
          style={() => ({
            w: "fill",
            maxW: "fill",
            h: 185,
            minH: 0,
            p: 0,
            gap: 0,
            radius: 14,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surface,
          } as StyleSpec)}
        >
          <UIArcDataTable
            label="MRR movement ledger"
            columns={[
              {
                id: "account",
                header: "Account",
                sortable: false,
                accessor: (row: Movement) => row.account + "|" + row.category,
                render: (_v: unknown, row: Movement) => (
                  <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>{row.account}</Text>
                ),
              },
              {
                id: "driver",
                header: "Driver",
                width: 96,
                sortable: false,
                accessor: (row: Movement) => row.category,
                render: (_v: unknown, row: Movement) => (
                  <Badge
                    tone={row.category === "Reactiv." ? "info" : row.category === "Contract." || row.category === "Churn" ? "danger" : "success"}
                    size="small"
                    pill
                  >
                    {row.category}
                  </Badge>
                ),
              },
              {
                id: "delta",
                header: "MRR delta",
                width: 92,
                align: "end",
                sortable: false,
                accessor: (row: Movement) => row.delta,
                render: (_v: unknown, row: Movement) => (
                  <Text style={() => ({ fg: t().foreground, fontSize: 14, fontFeatures: "tnum", noWrap: true })}>{row.delta}</Text>
                ),
              },
              {
                id: "notes",
                header: "Notes",
                sortable: false,
                accessor: (row: Movement) => row.reason,
                render: (_v: unknown, row: Movement) => (
                  <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>{row.reason}</Text>
                ),
              },
            ]}
            rows={() => movementRows()}
            rowKey={(row: Movement) => row.account + "|" + row.category}
            style={{ w: "fill", maxW: "fill" }}
            headerStyle={() => ({ h: 36, minH: 36, bg: t().surfaceMuted })}
            headerCellStyle={() => ({ px: 10, h: 36, minH: 36, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
            rowStyle={() => ({ h: 40, minH: 40, bg: "#00000000", hover: { bg: t().surfaceHover } })}
            cellStyle={() => ({ px: 10, h: 40, minH: 40, fontSize: 14 })}
          />
        </UIArcScrollArea>
      </Show>

      <BlockPropertyList>
        <BlockKeyValue label="SaaS quick ratio" value={() => curQ().quick} />
        <BlockSeparator />
        <BlockKeyValue label="Gross dollar retention" value={() => curQ().grossRet} />
        <BlockSeparator />
        <BlockKeyValue label="Expansion MRR" value={() => curQ().expansion} />
      </BlockPropertyList>
    </BlockFrame>
  );
}
