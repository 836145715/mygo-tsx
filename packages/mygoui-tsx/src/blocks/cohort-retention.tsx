import { Box, ButtonBase, Column, Grid, Row, Show, Text, signal } from "@mygo-tsx/core";
import { alpha } from "../theme";
import { UIArcLineChart } from "../uiarc/line-chart";
import {
  BlockFrame,
  BlockHeaderBar,
  BlockHScroll,
  BlockMuted,
  BlockSegmented,
  BlockStatStrip,
  formatIntComma,
  useBlockChartWidth,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface CohortRetentionBlockProps extends CompositionBaseProps {}

interface CohortRow {
  label: string;
  size: number;
  rates: number[];
}

const COHORTS: Record<string, CohortRow[]> = {
  All: [
    { label: "Sep 01", size: 420, rates: [100, 78, 66, 58, 53, 49, 46] },
    { label: "Sep 08", size: 485, rates: [100, 81, 69, 61, 56, 52] },
    { label: "Sep 15", size: 512, rates: [100, 83, 72, 65, 60] },
    { label: "Sep 22", size: 498, rates: [100, 80, 70, 62] },
    { label: "Sep 29", size: 540, rates: [100, 84, 74] },
    { label: "Oct 06", size: 568, rates: [100, 86] },
  ],
  Enterprise: [
    { label: "Sep 01", size: 92, rates: [100, 91, 86, 82, 79, 77, 75] },
    { label: "Sep 08", size: 104, rates: [100, 92, 88, 84, 81, 79] },
    { label: "Sep 15", size: 118, rates: [100, 94, 89, 86, 83] },
    { label: "Sep 22", size: 110, rates: [100, 91, 87, 84] },
    { label: "Sep 29", size: 126, rates: [100, 95, 91] },
    { label: "Oct 06", size: 134, rates: [100, 96] },
  ],
  "Self-serve": [
    { label: "Sep 01", size: 328, rates: [100, 74, 60, 51, 45, 41, 38] },
    { label: "Sep 08", size: 381, rates: [100, 78, 64, 55, 49, 45] },
    { label: "Sep 15", size: 394, rates: [100, 80, 67, 59, 53] },
    { label: "Sep 22", size: 388, rates: [100, 77, 65, 56] },
    { label: "Sep 29", size: 414, rates: [100, 81, 69] },
    { label: "Oct 06", size: 434, rates: [100, 83] },
  ],
};

const BENCH = [100, 76, 63, 55, 49, 45, 42];
const WEEKS = ["W0", "W1", "W2", "W3", "W4", "W5", "W6"];

function avgWeekRate(rows: CohortRow[], w: number): number {
  let sum = 0;
  let n = 0;
  for (const r of rows) {
    if (w < r.rates.length) {
      sum += r.rates[w];
      n++;
    }
  }
  return n === 0 ? 0 : sum / n;
}

function sumSizes(rows: CohortRow[]): number {
  let total = 0;
  for (const r of rows) total += r.size;
  return total;
}

export function CohortRetentionBlock(props: CohortRetentionBlockProps = {}) {
  const { t } = useCompositionView();
  const chartWidth = useBlockChartWidth();
  const segment = signal("All");
  const viewMode = signal("Heatmap");
  const selectedRow = signal(0);
  const selectedWeek = signal(2);

  const activeRows = (): CohortRow[] => COHORTS[segment.get()] || COHORTS.All;

  const cellBg = (pct: number): string => {
    if (pct >= 85) return alpha(t().accent, 0.32);
    if (pct >= 70) return alpha(t().accent, 0.22);
    if (pct >= 55) return alpha(t().accent, 0.14);
    return t().surfaceMuted;
  };

  const footerText = (): string => {
    const rows = activeRows();
    const r = rows[Math.max(0, Math.min(rows.length - 1, selectedRow.get()))];
    const w = Math.max(0, Math.min(r.rates.length - 1, selectedWeek.get()));
    const pct = r.rates[w];
    const retained = Math.floor((r.size * pct) / 100);
    return `Cohort ${r.label} · Week ${w}: ${retained} of ${r.size} accounts active (${pct}%)`;
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Cohort retention"
        subtitle="Weekly active account retention across acquisition cohorts"
        trailing={
          <>
            <BlockSegmented label="Cohort segment" items={["All", "Enterprise", "Self-serve"]} value={segment} />
            <BlockSegmented label="Cohort view" items={["Heatmap", "Curve"]} value={viewMode} />
          </>
        }
      />

      <BlockStatStrip
        items={[
          {
            label: "W1 avg retention",
            value: () => `${avgWeekRate(activeRows(), 1).toFixed(1)}%`,
            caption: "First-week return rate",
          },
          {
            label: "W4 avg retention",
            value: () => `${avgWeekRate(activeRows(), 4).toFixed(1)}%`,
            caption: "Month-one stickiness",
          },
          {
            label: "Tracked accounts",
            value: () => formatIntComma(sumSizes(activeRows())),
            caption: "Across 6 weekly cohorts",
          },
        ]}
      />

      <Show
        when={() => viewMode.get() === "Curve"}
        fallback={
          <BlockHScroll label="Cohort retention matrix">
            <Column style={{ gap: 4, minW: 600, w: "fill" }}>
              <Grid
                columns={() => "116px 1fr 1fr 1fr 1fr 1fr 1fr 1fr"}
                style={{ gap: 4, px: 2, pt: 0, pb: 4, w: "fill", align: "center" }}
              >
                <Text style={() => ({ w: 116, shrink: 0, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
                  Cohort
                </Text>
                {WEEKS.map((w) => (
                  <Row key={w} style={{ w: "fill", justify: "center" }}>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>{w}</Text>
                  </Row>
                ))}
              </Grid>
              {activeRows().map((row, rIdx) => (
                <Grid
                  key={row.label}
                  columns={() => "116px 1fr 1fr 1fr 1fr 1fr 1fr 1fr"}
                  style={() => ({
                    gap: 4,
                    p: 2,
                    radius: 8,
                    w: "fill",
                    align: "center",
                    bg: selectedRow.get() === rIdx ? t().surfaceMuted : "#00000000",
                  })}
                >
                  <Row style={{ direction: "horizontal", align: "center", justify: "spaceBetween", w: 116, px: 6, shrink: 0 }}>
                    <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>{row.label}</Text>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFeatures: "tnum", noWrap: true })}>{String(row.size)}</Text>
                  </Row>
                  {WEEKS.map((_w, wi) => {
                    if (wi >= row.rates.length) {
                      return <Box key={row.label + "-empty-" + wi} style={{ h: 32, radius: 6 }} />;
                    }
                    const pct = row.rates[wi];
                    const chosen = () => selectedRow.get() === rIdx && selectedWeek.get() === wi;
                    return (
                      <ButtonBase
                        key={row.label + "-" + wi}
                        role="radio"
                        label={`${row.label} W${wi} ${pct}%`}
                        checked={chosen}
                        style={() => ({
                          w: "fill",
                          h: 32,
                          minH: 32,
                          radius: 6,
                          borderWidth: 1,
                          borderColor: chosen() ? t().foreground : "#00000000",
                          bg: cellBg(pct),
                          align: "center",
                          justify: "center",
                          cursor: "pointer",
                        })}
                        onClick={() => {
                          selectedRow.set(rIdx);
                          selectedWeek.set(wi);
                        }}
                      >
                        <Text style={() => ({ fg: t().foreground, fontSize: 11.5, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                          {pct}%
                        </Text>
                      </ButtonBase>
                    );
                  })}
                </Grid>
              ))}
            </Column>
          </BlockHScroll>
        }
      >
        <UIArcLineChart
          title="Retention curve (W0–W6)"
          labels={WEEKS}
          series={() => [
            { name: "Selected segment (%)", values: WEEKS.map((_w, i) => Number(avgWeekRate(activeRows(), i).toFixed(2))) },
            { name: "SaaS median (%)", values: BENCH, dashed: true },
          ]}
          height={220}
          width={chartWidth()}
          formatValue={(v: number) => `${Math.round(v * 10) / 10}%`}
        />
      </Show>

      <BlockMuted padding={10} gap={8} radius={10} style={{ px: 12 }}>
        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
          <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: false })}>
            {() => footerText()}
          </Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: false })}>
            Click any cell to inspect retained volume
          </Text>
        </Row>
      </BlockMuted>
    </BlockFrame>
  );
}
