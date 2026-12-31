import { Row, Show, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcBarChart } from "../uiarc/bar-chart";
import { UIArcDataTable } from "../uiarc/data-table";
import { UIArcLineChart } from "../uiarc/line-chart";
import { UIArcScrollArea } from "../uiarc/scroll-area";
import { UIArcSelect } from "../uiarc/select";
import {
  BlockButton,
  BlockEmptyState,
  BlockFrame,
  BlockHeaderBar,
  BlockMuted,
  BlockSegmented,
  BlockStatStrip,
  TogglePill,
  useBlockChartWidth,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface MetricExplorerBlockProps extends CompositionBaseProps {}

interface MetricSpec {
  unit: string;
  avg: [string, string, string];
  peak: [string, string, string];
  p95: [string, string, string];
  vals: [number[], number[], number[]];
  base: [number[], number[], number[]];
}

const METRICS = ["Request throughput", "P95 latency", "Error rate"];
const RANGES = ["24h", "7d", "30d"];

const SPECS: Record<string, MetricSpec> = {
  "Request throughput": {
    unit: "req/s",
    avg: ["2,324 req/s", "2,443 req/s", "2,389 req/s"],
    peak: ["3,120 req/s", "3,420 req/s", "3,420 req/s"],
    p95: ["2,890 req/s", "2,980 req/s", "3,210 req/s"],
    vals: [
      [1480, 1620, 1940, 2280, 2640, 2410, 2890, 3120],
      [1640, 1890, 2040, 2380, 2740, 2980, 3420],
      [1420, 1580, 1790, 2110, 2260, 2490, 2820, 3050, 3210, 3420],
    ],
    base: [
      [1320, 1490, 1710, 1990, 2210, 2150, 2480, 2700],
      [1480, 1690, 1820, 2060, 2390, 2610, 2940],
      [1280, 1410, 1590, 1850, 2010, 2180, 2460, 2690, 2840, 3010],
    ],
  },
  "P95 latency": {
    unit: "ms",
    avg: ["42 ms", "49 ms", "47 ms"],
    peak: ["49 ms", "68 ms", "58 ms"],
    p95: ["46 ms", "62 ms", "55 ms"],
    vals: [
      [38, 41, 44, 49, 46, 42, 39, 37],
      [44, 48, 52, 68, 51, 43, 40],
      [51, 49, 47, 45, 58, 52, 46, 44, 41, 39],
    ],
    base: [
      [45, 46, 48, 52, 50, 47, 45, 43],
      [52, 54, 56, 61, 55, 49, 47],
      [56, 55, 53, 52, 54, 51, 49, 48, 46, 44],
    ],
  },
  "Error rate": {
    unit: "%",
    avg: ["0.18%", "0.23%", "0.22%"],
    peak: ["0.24%", "0.42%", "0.31%"],
    p95: ["0.21%", "0.36%", "0.29%"],
    vals: [
      [0.21, 0.19, 0.17, 0.24, 0.18, 0.15, 0.14, 0.13],
      [0.28, 0.22, 0.19, 0.42, 0.21, 0.16, 0.14],
      [0.31, 0.29, 0.25, 0.22, 0.28, 0.21, 0.18, 0.16, 0.15, 0.14],
    ],
    base: [
      [0.26, 0.25, 0.24, 0.28, 0.23, 0.21, 0.20, 0.19],
      [0.32, 0.30, 0.28, 0.35, 0.26, 0.24, 0.22],
      [0.36, 0.34, 0.32, 0.29, 0.31, 0.27, 0.25, 0.23, 0.21, 0.20],
    ],
  },
};

interface BucketRow {
  window: string;
  observed: string;
  baseline: string;
  delta: string;
  status: "Healthy" | "Elevated";
  num: number;
  v: number;
  b: number;
}

function fmtNumber(v: number): string {
  if (v >= 10) return String(Math.round(v));
  const s = Number(v.toPrecision(2));
  return String(s);
}

export function MetricExplorerBlock(props: MetricExplorerBlockProps = {}) {
  const { t } = useCompositionView();
  const chartWidth = useBlockChartWidth();
  const metric = signal("Request throughput");
  const chartMode = signal("Line");
  const range = signal("7d");
  const elevatedOnly = signal(false);
  const selected = signal<string[]>([]);

  const spec = (): MetricSpec => SPECS[metric.get()] || SPECS[METRICS[0]];
  const rangeIdx = (): number => Math.max(0, RANGES.indexOf(range.get()));
  const selectedWindow = (): string => selected.get()[0] || "";

  const bucketRows = (): BucketRow[] => {
    const sp = spec();
    const ri = rangeIdx();
    const vals = sp.vals[ri];
    const base = sp.base[ri];
    const rows: BucketRow[] = [];
    for (let i = 0; i < vals.length; i++) {
      const v = vals[i];
      const b = base[i];
      const diff = v - b;
      let status: BucketRow["status"] = "Healthy";
      if (metric.get() === "Error rate" && v > 0.25) status = "Elevated";
      else if (metric.get() === "P95 latency" && v > 50) status = "Elevated";
      else if (metric.get() === "Request throughput" && v > 2900) status = "Elevated";
      rows.push({
        window: `Window ${String(i + 1).padStart(2, "0")}`,
        observed: `${fmtNumber(v)} ${sp.unit}`,
        baseline: `${fmtNumber(b)} ${sp.unit}`,
        delta: `${diff >= 0 ? "+" : ""}${fmtNumber(diff)}`,
        status,
        num: v,
        v,
        b,
      });
    }
    return elevatedOnly.get() ? rows.filter((r) => r.status === "Elevated") : rows;
  };

  const pointLabels = () => spec().vals[rangeIdx()].map((_v, i) => `T${i + 1}`);

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Metric explorer"
        subtitle="Inspect live telemetry across chart modes and aggregation windows"
        trailing={
          <>
            <UIArcSelect
              label="Select metric"
              options={METRICS}
              value={metric}
              triggerStyle={{ minW: 175 }}
              style={{ maxW: 240 }}
            />
            <TogglePill
              label="Elevated only"
              icon="AlertTriangle"
              active={() => elevatedOnly.get()}
              onClick={() => elevatedOnly.set(!elevatedOnly.get())}
              height={32}
            />
            <BlockSegmented label="Chart style" items={["Line", "Bar"]} value={chartMode} />
            <BlockSegmented label="Time range" items={RANGES} value={range} />
          </>
        }
      />

      <BlockStatStrip
        items={[
          { label: "Rolling mean", value: () => spec().avg[rangeIdx()], caption: "Selected metric average", basis: 180 },
          { label: "Observed peak", value: () => spec().peak[rangeIdx()], caption: "Highest bucket sample", basis: 180 },
          { label: "95th percentile", value: () => spec().p95[rangeIdx()], caption: "Steady-state envelope", basis: 180 },
        ]}
      />

      <Show
        when={() => chartMode.get() === "Line"}
        fallback={
          <UIArcBarChart
            title={() => metric.get()}
            subtitle={() => `${spec().unit}`}
            labels={pointLabels}
            series={() => [{ name: metric.get(), values: spec().vals[rangeIdx()] }]}
            height={210}
            width={chartWidth()}
            showAverage={true}
            showLegend={false}
          />
        }
      >
        <UIArcLineChart
          title={() => metric.get()}
          labels={pointLabels}
          series={() => [
            { name: metric.get(), values: spec().vals[rangeIdx()] },
            { name: "Baseline", values: spec().base[rangeIdx()], dashed: true },
          ]}
          height={210}
          width={chartWidth()}
        />
      </Show>

      <Show
        when={() => bucketRows().length > 0}
        fallback={
          <BlockEmptyState
            title="No elevated windows"
            description="All buckets in this timeframe remained within baseline bounds."
            action={
              <BlockButton
                label="Show all windows"
                variant="primary"
                onClick={() => elevatedOnly.set(false)}
              />
            }
          />
        }
      >
        <UIArcScrollArea
          label="Metric buckets viewport"
          style={() => ({
            w: "fill",
            maxW: "fill",
            h: 210,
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
            label="Metric buckets"
            columns={[
              {
                id: "window",
                header: "Window",
                sortable: true,
                render: (_v, row: BucketRow) => (
                  <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>{row.window}</Text>
                ),
                accessor: (row: BucketRow) => row.window,
              },
              {
                id: "observed",
                header: "Observed",
                width: 110,
                align: "end",
                sortable: true,
                key: "num",
                render: (_v, row: BucketRow) => (
                  <Text style={() => ({ fg: t().foreground, fontSize: 14, fontFeatures: "tnum", noWrap: true })}>{row.observed}</Text>
                ),
                accessor: (row: BucketRow) => row.num,
              },
              {
                id: "baseline",
                header: "Baseline",
                width: 110,
                align: "end",
                render: (_v, row: BucketRow) => (
                  <Text style={() => ({ fg: t().textMuted, fontSize: 14, fontFeatures: "tnum", noWrap: true })}>{row.baseline}</Text>
                ),
                accessor: (row: BucketRow) => row.baseline,
              },
              {
                id: "delta",
                header: "Delta",
                width: 86,
                align: "end",
                render: (_v, row: BucketRow) => (
                  <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>{row.delta}</Text>
                ),
                accessor: (row: BucketRow) => row.delta,
              },
              {
                id: "status",
                header: "Status",
                width: 96,
                align: "end",
                render: (_v, row: BucketRow) => (
                  <Badge tone={row.status === "Healthy" ? "success" : "warning"} size="small" pill>
                    {row.status}
                  </Badge>
                ),
                accessor: (row: BucketRow) => row.status,
              },
            ]}
            rows={() => bucketRows()}
            rowKey={(row: BucketRow) => row.window}
            selectionMode="single"
            selected={selected}
            onSelectionChange={(keys: string[]) => selected.set(keys)}
            style={{ w: "fill", maxW: "fill" }}
            headerStyle={() => ({ h: 36, minH: 36, bg: t().surfaceMuted })}
            headerCellStyle={() => ({ px: 10, h: 36, minH: 36, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
            rowStyle={() => ({ h: 40, minH: 40, bg: "#00000000", hover: { bg: t().surfaceHover } })}
            cellStyle={() => ({ px: 10, h: 40, minH: 40, fontSize: 14 })}
          />
        </UIArcScrollArea>
      </Show>

      <Show when={() => selectedWindow() !== ""}>
        <BlockMuted padding={10} gap={8} radius={10} style={{ px: 12 }}>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8, wrap: true }}>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontFeatures: "tnum", noWrap: false, grow: 1, minW: 0 })}>
              {() => `${metric.get()} · ${selectedWindow()} trace: upstream pool queue = 14ms · cache hit = 96.4%`}
            </Text>
            <Badge tone="info" size="small" pill>Root cause: Burst traffic</Badge>
          </Row>
        </BlockMuted>
      </Show>
    </BlockFrame>
  );
}
