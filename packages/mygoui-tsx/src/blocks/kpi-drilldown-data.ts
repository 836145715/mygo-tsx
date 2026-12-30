// Reference KPI drilldown sample data (mygoui v0.6.0
// internal/gallery/blocks_analytics.go:45-217). Internal module shared by the
// KPI drilldown block composition and its local chart.

export interface KpiPeriodStats {
  value: string;
  prior: string;
  delta: string;
  /** 1 up, -1 down, 0 flat. */
  dir: number;
  positive: boolean;
  spark: number[];
  current: number[];
  baseline: number[];
}

export interface KpiBreakdownRow {
  segment: string;
  current: string;
  prior: string;
  change: string;
  share: string;
  numVal: number;
}

export interface KpiCardSpec {
  id: string;
  title: string;
  unit: string;
  /** 0 = 7 days, 1 = 30 days, 2 = 90 days. */
  periods: [KpiPeriodStats, KpiPeriodStats, KpiPeriodStats];
  rows: KpiBreakdownRow[];
}

export const KPI_PERIOD_LABELS = ["7 days", "30 days", "90 days"] as const;

export const SAMPLE_KPI_SPECS: KpiCardSpec[] = [
  {
    id: "mrr",
    title: "Monthly recurring revenue",
    unit: "€k",
    periods: [
      {
        value: "€184.3k",
        prior: "€182.1k",
        delta: "+1.2%",
        dir: 1,
        positive: true,
        spark: [176, 177.2, 178.4, 179.1, 180.5, 182.8, 184.3],
        current: [176, 177.2, 178.4, 179.1, 180.5, 182.8, 184.3],
        baseline: [172, 173.4, 174.1, 175.6, 176.2, 177.9, 178.4],
      },
      {
        value: "€184.3k",
        prior: "€178.4k",
        delta: "+3.3%",
        dir: 1,
        positive: true,
        spark: [170.2, 169.4, 167.8, 169.5, 171.8, 172.9, 173.6, 174.1, 176.8, 176.1, 178.2, 178.0, 179.4, 181.9, 184.3],
        current: [170.2, 169.4, 167.8, 169.5, 171.8, 172.9, 173.6, 174.1, 176.8, 176.1, 178.2, 178.0, 179.4, 181.9, 184.3],
        baseline: [164.0, 164.8, 165.1, 166.0, 167.4, 168.1, 169.0, 170.5, 171.2, 172.4, 173.9, 174.8, 176.0, 177.1, 178.4],
      },
      {
        value: "€184.3k",
        prior: "€167.8k",
        delta: "+9.8%",
        dir: 1,
        positive: true,
        spark: [154, 158, 161, 164, 167, 171, 175, 179, 181, 184.3],
        current: [154, 158, 161, 164, 167, 171, 175, 179, 181, 184.3],
        baseline: [142, 144, 147, 149, 152, 155, 158, 161, 164, 167.8],
      },
    ],
    rows: [
      { segment: "North America", current: "€86.4k", prior: "€83.1k", change: "+4.0%", share: "46.9%", numVal: 86.4 },
      { segment: "Europe", current: "€59.2k", prior: "€57.6k", change: "+2.8%", share: "32.1%", numVal: 59.2 },
      { segment: "Asia-Pacific", current: "€26.1k", prior: "€25.2k", change: "+3.6%", share: "14.2%", numVal: 26.1 },
      { segment: "Latin America", current: "€12.6k", prior: "€12.5k", change: "+0.8%", share: "6.8%", numVal: 12.6 },
    ],
  },
  {
    id: "accounts",
    title: "Active accounts",
    unit: "accts",
    periods: [
      {
        value: "2,418",
        prior: "2,399",
        delta: "+0.8%",
        dir: 1,
        positive: true,
        spark: [2385, 2390, 2394, 2401, 2406, 2411, 2418],
        current: [2385, 2390, 2394, 2401, 2406, 2411, 2418],
        baseline: [2350, 2354, 2360, 2368, 2372, 2379, 2385],
      },
      {
        value: "2,418",
        prior: "2,371",
        delta: "+2.0%",
        dir: 1,
        positive: true,
        spark: [2340, 2334, 2348, 2365, 2376, 2368, 2362, 2374, 2391, 2404, 2398, 2394, 2402, 2412, 2418],
        current: [2340, 2334, 2348, 2365, 2376, 2368, 2362, 2374, 2391, 2404, 2398, 2394, 2402, 2412, 2418],
        baseline: [2295, 2301, 2308, 2314, 2322, 2328, 2335, 2340, 2348, 2352, 2358, 2362, 2366, 2369, 2371],
      },
      {
        value: "2,418",
        prior: "2,273",
        delta: "+6.4%",
        dir: 1,
        positive: true,
        spark: [2210, 2235, 2260, 2285, 2315, 2340, 2365, 2384, 2401, 2418],
        current: [2210, 2235, 2260, 2285, 2315, 2340, 2365, 2384, 2401, 2418],
        baseline: [2090, 2110, 2132, 2154, 2178, 2198, 2216, 2236, 2255, 2273],
      },
    ],
    rows: [
      { segment: "Self-serve", current: "1,640", prior: "1,608", change: "+2.0%", share: "67.8%", numVal: 1640 },
      { segment: "Mid-market", current: "584", prior: "572", change: "+2.1%", share: "24.2%", numVal: 584 },
      { segment: "Enterprise", current: "194", prior: "191", change: "+1.6%", share: "8.0%", numVal: 194 },
    ],
  },
  {
    id: "nrr",
    title: "Net revenue retention",
    unit: "%",
    periods: [
      {
        value: "118.5%",
        prior: "118.1%",
        delta: "+0.4 pts",
        dir: 1,
        positive: true,
        spark: [117.4, 117.6, 117.8, 118.0, 118.2, 118.3, 118.5],
        current: [117.4, 117.6, 117.8, 118.0, 118.2, 118.3, 118.5],
        baseline: [116.8, 116.9, 117.1, 117.2, 117.5, 117.8, 118.1],
      },
      {
        value: "118.5%",
        prior: "117.4%",
        delta: "+1.1 pts",
        dir: 1,
        positive: true,
        spark: [115.8, 116.2, 116.0, 116.1, 116.4, 116.8, 117.7, 117.4, 117.1, 117.8, 117.5, 117.4, 117.9, 118.4, 118.5],
        current: [115.8, 116.2, 116.0, 116.1, 116.4, 116.8, 117.7, 117.4, 117.1, 117.8, 117.5, 117.4, 117.9, 118.4, 118.5],
        baseline: [114.6, 114.9, 115.1, 115.4, 115.7, 115.9, 116.1, 116.4, 116.5, 116.8, 116.9, 117.1, 117.2, 117.3, 117.4],
      },
      {
        value: "118.5%",
        prior: "115.8%",
        delta: "+2.7 pts",
        dir: 1,
        positive: true,
        spark: [113.8, 114.4, 115.0, 115.6, 116.1, 116.7, 117.2, 117.8, 118.1, 118.5],
        current: [113.8, 114.4, 115.0, 115.6, 116.1, 116.7, 117.2, 117.8, 118.1, 118.5],
        baseline: [111.5, 112.1, 112.6, 113.0, 113.5, 114.0, 114.4, 114.9, 115.4, 115.8],
      },
    ],
    rows: [
      { segment: "Enterprise", current: "124.2%", prior: "122.8%", change: "+1.4 pts", share: "54.0%", numVal: 124.2 },
      { segment: "Mid-market", current: "115.6%", prior: "114.9%", change: "+0.7 pts", share: "31.5%", numVal: 115.6 },
      { segment: "Self-serve", current: "106.4%", prior: "105.9%", change: "+0.5 pts", share: "14.5%", numVal: 106.4 },
    ],
  },
  {
    id: "churn",
    title: "Logo churn",
    unit: "%",
    periods: [
      {
        value: "1.9%",
        prior: "2.0%",
        delta: "-0.1 pts",
        dir: -1,
        positive: true,
        spark: [2.2, 2.15, 2.1, 2.05, 2.0, 1.94, 1.9],
        current: [2.2, 2.15, 2.1, 2.05, 2.0, 1.94, 1.9],
        baseline: [2.3, 2.28, 2.24, 2.20, 2.16, 2.12, 2.0],
      },
      {
        value: "1.9%",
        prior: "2.1%",
        delta: "-0.2 pts",
        dir: -1,
        positive: true,
        spark: [2.52, 2.38, 2.41, 2.32, 2.34, 2.22, 2.18, 2.16, 2.08, 2.02, 2.04, 1.98, 2.01, 1.91, 1.90],
        current: [2.52, 2.38, 2.41, 2.32, 2.34, 2.22, 2.18, 2.16, 2.08, 2.02, 2.04, 1.98, 2.01, 1.91, 1.90],
        baseline: [2.65, 2.60, 2.55, 2.52, 2.48, 2.44, 2.40, 2.36, 2.33, 2.29, 2.25, 2.21, 2.18, 2.14, 2.10],
      },
      {
        value: "1.9%",
        prior: "2.4%",
        delta: "-0.5 pts",
        dir: -1,
        positive: true,
        spark: [2.7, 2.6, 2.5, 2.4, 2.32, 2.22, 2.15, 2.06, 1.98, 1.9],
        current: [2.7, 2.6, 2.5, 2.4, 2.32, 2.22, 2.15, 2.06, 1.98, 1.9],
        baseline: [2.9, 2.85, 2.80, 2.74, 2.68, 2.62, 2.56, 2.50, 2.45, 2.4],
      },
    ],
    rows: [
      { segment: "Starter tier", current: "2.6%", prior: "2.9%", change: "-0.3 pts", share: "58.0%", numVal: 2.6 },
      { segment: "Growth tier", current: "1.4%", prior: "1.6%", change: "-0.2 pts", share: "31.0%", numVal: 1.4 },
      { segment: "Enterprise", current: "0.4%", prior: "0.5%", change: "-0.1 pts", share: "11.0%", numVal: 0.4 },
    ],
  },
  {
    id: "arpu",
    title: "Revenue per account",
    unit: "€",
    periods: [
      {
        value: "€76.4",
        prior: "€75.9",
        delta: "+0.6%",
        dir: 1,
        positive: true,
        spark: [74.8, 75.1, 75.4, 75.7, 76.0, 76.2, 76.4],
        current: [74.8, 75.1, 75.4, 75.7, 76.0, 76.2, 76.4],
        baseline: [73.6, 73.9, 74.2, 74.5, 74.9, 75.4, 75.9],
      },
      {
        value: "€76.4",
        prior: "€75.0",
        delta: "+1.9%",
        dir: 1,
        positive: true,
        spark: [72.4, 72.1, 72.6, 73.1, 73.8, 74.2, 74.6, 74.9, 75.3, 75.1, 75.6, 75.8, 76.0, 76.2, 76.4],
        current: [72.4, 72.1, 72.6, 73.1, 73.8, 74.2, 74.6, 74.9, 75.3, 75.1, 75.6, 75.8, 76.0, 76.2, 76.4],
        baseline: [70.8, 71.2, 71.6, 71.9, 72.3, 72.7, 73.0, 73.4, 73.7, 74.0, 74.2, 74.4, 74.6, 74.8, 75.0],
      },
      {
        value: "€76.4",
        prior: "€72.9",
        delta: "+4.8%",
        dir: 1,
        positive: true,
        spark: [70.2, 71.0, 71.8, 72.5, 73.1, 73.9, 74.6, 75.3, 75.9, 76.4],
        current: [70.2, 71.0, 71.8, 72.5, 73.1, 73.9, 74.6, 75.3, 75.9, 76.4],
        baseline: [67.8, 68.4, 69.0, 69.6, 70.1, 70.7, 71.2, 71.8, 72.4, 72.9],
      },
    ],
    rows: [
      { segment: "Enterprise", current: "€312.0", prior: "€298.4", change: "+4.6%", share: "48.2%", numVal: 312.0 },
      { segment: "Growth", current: "€84.2", prior: "€82.1", change: "+2.6%", share: "34.5%", numVal: 84.2 },
      { segment: "Starter", current: "€29.0", prior: "€29.0", change: "0.0%", share: "17.3%", numVal: 29.0 },
    ],
  },
  {
    id: "trial",
    title: "Trial conversion",
    unit: "%",
    periods: [
      {
        value: "22.3%",
        prior: "21.9%",
        delta: "+0.4 pts",
        dir: 1,
        positive: true,
        spark: [21.6, 21.8, 21.9, 22.0, 22.1, 22.2, 22.3],
        current: [21.6, 21.8, 21.9, 22.0, 22.1, 22.2, 22.3],
        baseline: [21.2, 21.3, 21.5, 21.6, 21.7, 21.8, 21.9],
      },
      {
        value: "22.3%",
        prior: "22.3%",
        delta: "0.0 pts",
        dir: 0,
        positive: false,
        spark: [22.1, 22.15, 22.2, 22.28, 22.35, 22.32, 22.26, 22.22, 22.25, 22.30, 22.34, 22.29, 22.26, 22.29, 22.30],
        current: [22.1, 22.4, 22.2, 22.0, 22.3, 22.5, 22.4, 22.2, 22.1, 22.3, 22.4, 22.2, 22.1, 22.3, 22.3],
        baseline: [22.0, 22.1, 22.3, 22.2, 22.1, 22.4, 22.3, 22.2, 22.2, 22.4, 22.3, 22.2, 22.2, 22.3, 22.3],
      },
      {
        value: "22.3%",
        prior: "20.7%",
        delta: "+1.6 pts",
        dir: 1,
        positive: true,
        spark: [20.1, 20.4, 20.8, 21.1, 21.4, 21.7, 21.9, 22.1, 22.2, 22.3],
        current: [20.1, 20.4, 20.8, 21.1, 21.4, 21.7, 21.9, 22.1, 22.2, 22.3],
        baseline: [19.0, 19.2, 19.4, 19.6, 19.8, 20.0, 20.2, 20.4, 20.5, 20.7],
      },
    ],
    rows: [
      { segment: "Product-led signup", current: "26.4%", prior: "25.9%", change: "+0.5 pts", share: "62.0%", numVal: 26.4 },
      { segment: "Sales-assisted", current: "31.8%", prior: "31.2%", change: "+0.6 pts", share: "24.0%", numVal: 31.8 },
      { segment: "Partner referral", current: "14.2%", prior: "14.5%", change: "-0.3 pts", share: "14.0%", numVal: 14.2 },
    ],
  },
];

export function findKpiSpec(id: string): KpiCardSpec {
  for (const spec of SAMPLE_KPI_SPECS) {
    if (spec.id === id) return spec;
  }
  return SAMPLE_KPI_SPECS[0];
}

export function kpiPeriodIndex(label: string): number {
  const index = (KPI_PERIOD_LABELS as readonly string[]).indexOf(label);
  if (index < 0) return 1;
  return Math.max(0, Math.min(2, index));
}

export function kpiRowDeltaTone(cardId: string, row: KpiBreakdownRow): "success" | "neutral" | "danger" {
  if (row.change === "0.0%" || row.change === "0.0 pts") return "neutral";
  if (row.change.startsWith("-") && cardId !== "churn") return "danger";
  return "success";
}
