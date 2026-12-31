import { Box, ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { UIArcBarChart } from "../uiarc/bar-chart";
import { UIArcButton } from "../uiarc/button";
import { UIArcDataTable } from "../uiarc/data-table";
import { UIArcLineChart } from "../uiarc/line-chart";
import { alpha, mixOklab } from "../theme";
import {
  DialogButton,
  FieldError,
  KeyValue,
  KpiCard,
  ProgressBar,
  PropertyList,
  ScreenAvatar,
  ScreenDialog,
  ScreenDrawer,
  ScreenField,
  ScreenSelect,
  ScreenShell,
  ScreenSurface,
  SegmentedControl,
  Separator,
  SidebarHeading,
  SidebarItem,
  TabsUnderline,
  TogglePill,
  TitleButton,
  formatIntComma,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";

export interface MetricsDashboardScreenProps extends CompositionBaseProps {}

interface MetricsKpi {
  id: string;
  label: string;
  unit: string;
  values: [string, string, string];
  deltas: [string, string, string];
  dir: number;
  positive: boolean;
  current: [number[], number[], number[]];
  prior: [number[], number[], number[]];
}

const KPI_DATA: MetricsKpi[] = [
  {
    id: "visitors",
    label: "Visitors",
    unit: "",
    values: ["14,280", "55,333", "148,920"],
    deltas: ["+14.2%", "+21.6%", "+28.4%"],
    dir: 1,
    positive: true,
    current: [
      [1820, 1940, 2010, 2110, 2080, 2190, 2130],
      [2450, 2580, 2410, 2690, 2810, 2740, 2920, 3110, 2980, 3260, 3410, 3590, 3480, 3720, 3890],
      [3800, 4120, 4390, 4210, 4680, 4950, 5120, 5490, 5810, 6120],
    ],
    prior: [
      [1610, 1690, 1740, 1810, 1790, 1860, 1880],
      [2040, 2110, 2080, 2190, 2240, 2290, 2380, 2460, 2410, 2540, 2680, 2790, 2850, 2960, 3110],
      [2950, 3180, 3320, 3490, 3680, 3890, 4050, 4280, 4490, 4710],
    ],
  },
  {
    id: "views",
    label: "Page views",
    unit: "",
    values: ["41,910", "160,860", "432,140"],
    deltas: ["+16.8%", "+21.9%", "+26.1%"],
    dir: 1,
    positive: true,
    current: [
      [5400, 5820, 5910, 6140, 6080, 6390, 6170],
      [7120, 7480, 7090, 7820, 8190, 8010, 8480, 9020, 8790, 9480, 9910, 10420, 10180, 10860, 11340],
      [11200, 12100, 12800, 12450, 13600, 14400, 14950, 15980, 16910, 17840],
    ],
    prior: [
      [4720, 4910, 5020, 5210, 5180, 5360, 5410],
      [5920, 6140, 6080, 6420, 6590, 6710, 6980, 7210, 7120, 7490, 7880, 8190, 8390, 8740, 9120],
      [8600, 9240, 9780, 10210, 10780, 11320, 11840, 12490, 13120, 13800],
    ],
  },
  {
    id: "signups",
    label: "Signups",
    unit: "",
    values: ["498", "1,926", "5,180"],
    deltas: ["+12.4%", "+17.5%", "+22.0%"],
    dir: 1,
    positive: true,
    current: [
      [64, 68, 71, 74, 72, 76, 73],
      [82, 86, 84, 91, 96, 94, 102, 108, 105, 116, 121, 128, 125, 134, 142],
      [138, 149, 156, 152, 168, 179, 186, 198, 208, 219],
    ],
    prior: [
      [58, 60, 62, 65, 63, 67, 66],
      [71, 73, 72, 77, 81, 80, 86, 91, 89, 97, 102, 106, 109, 114, 119],
      [112, 120, 126, 131, 138, 145, 152, 160, 169, 178],
    ],
  },
  {
    id: "bounce",
    label: "Bounce rate",
    unit: "%",
    values: ["42.4%", "41.9%", "43.1%"],
    deltas: ["-0.8 pts", "-1.0 pts", "-1.4 pts"],
    dir: -1,
    positive: true,
    current: [
      [43.8, 43.4, 43.0, 42.9, 42.6, 42.5, 42.4],
      [44.2, 43.9, 43.7, 43.4, 43.1, 43.2, 42.8, 42.6, 42.5, 42.3, 42.2, 42.1, 42.0, 41.9, 41.9],
      [45.8, 45.2, 44.9, 44.6, 44.3, 44.0, 43.8, 43.5, 43.3, 43.1],
    ],
    prior: [
      [44.6, 44.3, 44.1, 43.9, 43.6, 43.4, 43.2],
      [45.1, 44.9, 44.8, 44.5, 44.2, 44.1, 43.9, 43.7, 43.6, 43.4, 43.3, 43.2, 43.1, 43.0, 42.9],
      [47.0, 46.6, 46.2, 45.9, 45.6, 45.3, 45.1, 44.9, 44.7, 44.5],
    ],
  },
  {
    id: "duration",
    label: "Visit duration",
    unit: "s",
    values: ["2m 24s", "2m 29s", "2m 18s"],
    deltas: ["+0.2%", "+0.4%", "+3.1%"],
    dir: 1,
    positive: true,
    current: [
      [138, 140, 141, 143, 142, 145, 144],
      [141, 143, 140, 144, 146, 145, 147, 149, 148, 150, 149, 151, 148, 150, 149],
      [128, 130, 132, 131, 134, 135, 136, 137, 138, 138],
    ],
    prior: [
      [137, 138, 139, 141, 140, 143, 143],
      [139, 140, 139, 142, 144, 143, 145, 147, 146, 148, 147, 149, 147, 149, 148],
      [123, 125, 127, 126, 129, 130, 131, 132, 133, 134],
    ],
  },
];

interface BreakdownItem {
  name: string;
  count: string;
  share: number;
}

interface GoalEntry {
  name: string;
  current: string;
  target: string;
  conversion: string;
  progress: number;
}

interface DimRow {
  name: string;
  val: string;
  share: string;
  bounce: string;
  num: number;
}

const DIM_DATA: Record<string, DimRow[]> = {
  Pages: [
    { name: "/", val: "32,093", share: "41.2%", bounce: "36.4%", num: 32093 },
    { name: "/pricing", val: "14,940", share: "19.2%", bounce: "28.1%", num: 14940 },
    { name: "/product/invoicing", val: "8,853", share: "11.4%", bounce: "31.5%", num: 8853 },
    { name: "/signup", val: "6,640", share: "8.5%", bounce: "19.2%", num: 6640 },
    { name: "/docs/api", val: "4,120", share: "5.3%", bounce: "24.0%", num: 4120 },
  ],
  Sources: [
    { name: "Direct", val: "19,920", share: "36.0%", bounce: "38.2%", num: 19920 },
    { name: "Google", val: "14,940", share: "27.0%", bounce: "41.0%", num: 14940 },
    { name: "X / Twitter", val: "4,703", share: "8.5%", bounce: "46.8%", num: 4703 },
    { name: "Hacker News", val: "3,431", share: "6.2%", bounce: "44.1%", num: 3431 },
    { name: "GitHub", val: "2,656", share: "4.8%", bounce: "29.4%", num: 2656 },
  ],
  Locations: [
    { name: "United States", val: "18,813", share: "34.0%", bounce: "40.2%", num: 18813 },
    { name: "Germany", val: "6,087", share: "11.0%", bounce: "35.8%", num: 6087 },
    { name: "United Kingdom", val: "4,980", share: "9.0%", bounce: "39.1%", num: 4980 },
    { name: "Switzerland", val: "3,320", share: "6.0%", bounce: "33.4%", num: 3320 },
    { name: "Canada", val: "2,213", share: "4.0%", bounce: "41.7%", num: 2213 },
  ],
  Devices: [
    { name: "Desktop · macOS", val: "24,346", share: "44.0%", bounce: "34.2%", num: 24346 },
    { name: "Desktop · Windows", val: "13,833", share: "25.0%", bounce: "42.5%", num: 13833 },
    { name: "Mobile · iOS", val: "11,620", share: "21.0%", bounce: "48.0%", num: 11620 },
    { name: "Mobile · Android", val: "4,426", share: "8.0%", bounce: "51.2%", num: 4426 },
    { name: "Tablet · iPadOS", val: "1,108", share: "2.0%", bounce: "39.0%", num: 1108 },
  ],
};

const PERIOD_NAMES = ["7d", "30d", "90d"];

function findKpi(id: string): MetricsKpi {
  return KPI_DATA.find((k) => k.id === id) || KPI_DATA[0];
}

/** Source metrics dashboard: halden.io product analytics app (screens_dashboards.go). */
export function MetricsDashboardScreen(props: MetricsDashboardScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const nav = signal("Overview");
  const collapsed = signal(false);
  const period = signal(1);
  const compare = signal(false);
  const activeKPI = signal("visitors");
  const pagesTab = signal(0);
  const refTab = signal(0);
  const geoTab = signal(0);
  const activeFilter = signal("");
  const exportOpen = signal(false);
  const exportFormat = signal("CSV");
  const inspectOpen = signal(false);
  const inspectTitle = signal("");
  const inspectMetric = signal("");
  const goalDialogOpen = signal(false);
  const newGoalName = signal("");
  const newGoalTarget = signal("2,500");
  const goalErr = signal("");
  const goals = signal<GoalEntry[]>([
    { name: "Account signup", current: "1,926", target: "2,200", conversion: "3.48%", progress: 0.88 },
    { name: "Workspace created", current: "1,412", target: "1,600", conversion: "2.55%", progress: 0.88 },
    { name: "First API key issued", current: "984", target: "1,200", conversion: "1.78%", progress: 0.82 },
    { name: "Paid checkout", current: "312", target: "400", conversion: "0.56%", progress: 0.78 },
  ]);

  const periodIdx = () => Math.max(0, Math.min(2, period.get()));
  const activeKpi = () => findKpi(activeKPI.get());
  const effectiveFilterWith = (curNav: string, fallback: string): string => {
    if (curNav === "Launch week") return "Launch week";
    if (curNav === "Pricing page") return "Pricing";
    if (curNav === "DACH visitors") return "DACH";
    return fallback;
  };
  const effectiveFilterForNav = (curNav: string): string => effectiveFilterWith(curNav, activeFilter.get());

  const breakdownCard = (
    tab: ReturnType<typeof signal<number>>,
    labelA: string,
    labelB: string,
    rowsA: BreakdownItem[],
    rowsB: BreakdownItem[]
  ) => (
    <ScreenSurface
      padding={14}
      gap={10}
      radius={12}
      style={{ grow: 210, minW: 190 }}
    >
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
        <TabsUnderline
          label={`${labelA} or ${labelB}`}
          items={[labelA, labelB]}
          value={tab}
          style={{ w: "fit", gap: 12 }}
          fontSize={12}
        />
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true, shrink: 0 })}>
          {() => activeKpi().label}
        </Text>
      </Row>
      <Show when={() => tab.get() === 0}>
        <BreakdownList rows={rowsA} filterValue={() => effectiveFilterForNav(nav.get())} labelA={labelA} onInspect={(name, count) => {
          inspectTitle.set(name);
          inspectMetric.set(count);
          inspectOpen.set(true);
        }} />
      </Show>
      <Show when={() => tab.get() !== 0}>
        <BreakdownList rows={rowsB} filterValue={() => effectiveFilterForNav(nav.get())} labelA={labelA} onInspect={(name, count) => {
          inspectTitle.set(name);
          inspectMetric.set(count);
          inspectOpen.set(true);
        }} />
      </Show>
    </ScreenSurface>
  );

  const viewVisible = () => {
    const n = nav.get();
    return n === "Overview" || n === "Launch week" || n === "Pricing page" || n === "DACH visitors";
  };
  const dimVisible = () => {
    const n = nav.get();
    return n === "Pages" || n === "Sources" || n === "Locations" || n === "Devices";
  };

  return (
    <>
      <ScreenShell
        label={props.label}
        style={props.style}
        height={680}
        sidebarWidth={184}
        sidebarLimits={{ firstMin: 150, firstMax: 230, secondMin: 260 }}
        collapseSignal={collapsed}
        toggleLabel="Toggle metrics sidebar"
        scrollContent
        scrollLabel="Metrics workspace"
        contentPadding={16}
        contentGap={14}
        toasts={toasts}
        startBarLeading={
          <Row style={{ direction: "horizontal", align: "center", gap: 7 }}>
            <Box
              style={() => ({
                w: 18,
                h: 18,
                radius: 5,
                align: "center",
                justify: "center",
                bg: t().foreground,
              })}
            >
              <Text style={() => ({ fg: t().background, fontSize: 11, fontWeight: 500 })}>h</Text>
            </Box>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
              halden.io
            </Text>
          </Row>
        }
        titleLeading={
          <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
            {() => nav.get()}
          </Text>
        }
        trailing={
          <>
            <SegmentedControl label="Analytics time window" items={["7d", "30d", "90d"]} value={period} />
            <TogglePill
              label="Compare"
              ariaLabel="Compare baseline"
              icon="GitCompareArrows"
              active={() => compare.get()}
              onToggle={() => compare.set(!compare.get())}
            />
            <TitleButton text="Export" leading="Download" onClick={() => exportOpen.set(true)} />
          </>
        }
        sidebar={
          <>
            <Column style={{ w: "fill", p: 10, px: 12, gap: 8 }}>
              <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
                <Box style={() => ({ w: 7, h: 7, radius: 999, bg: t().success, shrink: 0 })} />
                <Text style={() => ({ fg: t().textSecondary, fontSize: 11.5, noWrap: true })}>
                  Online now · 142
                </Text>
              </Row>
              <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
                <ScreenAvatar name="Chloe Nguyen" size="sm" status="online" />
                <Column style={{ minW: 0, grow: 1, gap: 1 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                    Chloe Nguyen
                  </Text>
                  <Text style={() => ({ fg: t().textMuted, fontSize: 10.5, noWrap: true })}>
                    chloe@halden.io
                  </Text>
                </Column>
              </Row>
            </Column>
            <SidebarItem label="Overview" icon="LayoutDashboard" active={() => nav.get() === "Overview"} onClick={() => nav.set("Overview")} />
            <SidebarItem label="Pages" icon="FileText" active={() => nav.get() === "Pages"} onClick={() => nav.set("Pages")} />
            <SidebarItem label="Sources" icon="Share2" active={() => nav.get() === "Sources"} onClick={() => nav.set("Sources")} />
            <SidebarItem label="Locations" icon="Globe" active={() => nav.get() === "Locations"} onClick={() => nav.set("Locations")} />
            <SidebarItem label="Devices" icon="Monitor" active={() => nav.get() === "Devices"} onClick={() => nav.set("Devices")} />
            <SidebarItem
              label="Goals"
              icon="Target"
              active={() => nav.get() === "Goals"}
              onClick={() => nav.set("Goals")}
              trailing={<CountPillLike label={() => String(goals.get().length)} />}
            />
            <SidebarHeading text="Saved views" />
            <SidebarItem label="Launch week" icon="Bookmark" active={() => nav.get() === "Launch week"} onClick={() => nav.set("Launch week")} />
            <SidebarItem label="Pricing page" icon="Tag" active={() => nav.get() === "Pricing page"} onClick={() => nav.set("Pricing page")} />
            <SidebarItem label="DACH visitors" icon="Compass" active={() => nav.get() === "DACH visitors"} onClick={() => nav.set("DACH visitors")} />
          </>
        }
        content={
          <>
            <Show when={() => effectiveFilterForNav(nav.get()) !== ""}>
              <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
                <Box
                  style={() => ({
                    h: 20,
                    minH: 20,
                    px: 8,
                    radius: 999,
                    align: "center",
                    justify: "center",
                    borderWidth: 1,
                    borderColor: "#00000000",
                    bg: t().tones.sky ? mixOklab(t().surface, t().tones.sky, 0.12) : t().accentSubtle,
                  })}
                >
                  <Text style={() => ({ fg: t().textSecondary, fontSize: 11, fontWeight: 500, noWrap: true })}>
                    {() => "Saved view filter: " + effectiveFilterForNav(nav.get())}
                  </Text>
                </Box>
                <UIArcButton
                  text="Reset view"
                  variant="ghost"
                  size="small"
                  onClick={() => {
                    activeFilter.set("");
                    nav.set("Overview");
                  }}
                  style={{ minH: 28, h: 28, radius: 8, px: 9, fontSize: 12 }}
                />
              </Row>
            </Show>

            <Show when={dimVisible}>
              <DimensionView nav={nav} period={period} activeKpiLabel={() => activeKpi().label} onInspect={(name, metric) => {
                inspectTitle.set(name);
                inspectMetric.set(metric);
                inspectOpen.set(true);
              }} />
            </Show>

            <Show when={() => nav.get() === "Goals"}>
              <ScreenSurface padding={16} gap={12} radius={12}>
                <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween" }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 15, fontWeight: 500, noWrap: true })}>
                    Conversion goals
                  </Text>
                  <DialogButton
                    text="New goal"
                    variant="primary"
                    onClick={() => {
                      newGoalName.set("");
                      goalErr.set("");
                      goalDialogOpen.set(true);
                    }}
                  />
                </Row>
                <Column style={{ w: "fill", minW: 0, gap: 10 }}>
                  <For each={() => goals.get()} key={(goal: GoalEntry) => goal.name}>
                    {(goal: GoalEntry) => (
                      <ScreenSurface muted padding={12} gap={6} radius={10}>
                        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
                          <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                            {goal.name}
                          </Text>
                          <Text style={() => ({ fg: t().textSecondary, fontSize: 11.5, fontFeatures: "tnum", noWrap: true })}>
                            {`${goal.current} / ${goal.target} · ${goal.conversion} conv.`}
                          </Text>
                        </Row>
                        <ProgressBar value={() => goal.progress} />
                      </ScreenSurface>
                    )}
                  </For>
                </Column>
              </ScreenSurface>
            </Show>

            <Show when={viewVisible}>
              <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, gap: 8 }}>
                <For each={() => KPI_DATA} key={(kpi: MetricsKpi) => kpi.id}>
                  {(kpi: MetricsKpi) => (
                    <KpiCard
                      title={kpi.label}
                      ariaLabel={"Metric " + kpi.label}
                      value={() => kpi.values[periodIdx()]}
                      delta={() => kpi.deltas[periodIdx()]}
                      dir={() => kpi.dir}
                      positive={() => kpi.positive}
                      selected={() => activeKPI.get() === kpi.id}
                      basis={126}
                      minWidth={118}
                      onClick={() => activeKPI.set(kpi.id)}
                    />
                  )}
                </For>
              </Row>

              <LineChartBlock
                activeKpi={() => activeKpi()}
                periodIdx={periodIdx}
                compare={() => compare.get()}
                scale={() => {
                  const f = effectiveFilterForNav(nav.get());
                  if (f === "DACH") return 0.22;
                  if (f === "Pricing") return 0.34;
                  return 1;
                }}
              />

              <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, gap: 10, align: "stretch" }}>
                {breakdownCard(pagesTab, "Top pages", "Entry pages", [
                  { name: "/", count: "32,093", share: 1.0 },
                  { name: "/pricing", count: "14,940", share: 0.56 },
                  { name: "/product/invoicing", count: "8,853", share: 0.36 },
                  { name: "/signup", count: "6,640", share: 0.28 },
                  { name: "/changelog", count: "3,652", share: 0.16 },
                ], [
                  { name: "/pricing", count: "18,420", share: 1.0 },
                  { name: "/", count: "15,190", share: 0.82 },
                  { name: "/blog/net-30", count: "6,810", share: 0.42 },
                  { name: "/docs/api", count: "4,120", share: 0.24 },
                  { name: "/signup", count: "2,890", share: 0.18 },
                ])}
                {breakdownCard(refTab, "Referrers", "Campaigns", [
                  { name: "Direct", count: "19,920", share: 1.0 },
                  { name: "Google", count: "14,940", share: 0.75 },
                  { name: "X / Twitter", count: "4,703", share: 0.28 },
                  { name: "Hacker News", count: "3,431", share: 0.22 },
                  { name: "GitHub", count: "2,656", share: 0.18 },
                ], [
                  { name: "q4-launch-26", count: "9,410", share: 1.0 },
                  { name: "eu-invoicing", count: "6,280", share: 0.67 },
                  { name: "dev-newsletter", count: "3,890", share: 0.41 },
                  { name: "partner-referral", count: "2,110", share: 0.22 },
                  { name: "docs-cta", count: "1,420", share: 0.15 },
                ])}
                {breakdownCard(geoTab, "Countries", "Cities", [
                  { name: "United States", count: "18,813", share: 1.0 },
                  { name: "Germany", count: "6,087", share: 0.36 },
                  { name: "United Kingdom", count: "4,980", share: 0.30 },
                  { name: "Switzerland", count: "3,320", share: 0.20 },
                  { name: "Canada", count: "2,213", share: 0.14 },
                ], [
                  { name: "San Francisco", count: "5,420", share: 1.0 },
                  { name: "Berlin", count: "3,890", share: 0.72 },
                  { name: "London", count: "3,410", share: 0.63 },
                  { name: "New York", count: "3,120", share: 0.58 },
                  { name: "Zurich", count: "2,040", share: 0.38 },
                ])}
              </Row>
            </Show>
          </>
        }
      />

      <ScreenDialog
        open={exportOpen}
        title="Export analytics report"
        description="Choose an export format for the active metric and timeframe."
        label="Export analytics dialog"
        footer={
          <>
            <DialogButton text="Cancel" onClick={() => exportOpen.set(false)} />
            <DialogButton
              text="Copy export"
              variant="primary"
              onClick={() => {
                const k = activeKpi();
                const pn = PERIOD_NAMES[periodIdx()];
                let payload = `metric,period,value,delta\n${k.label},${pn},${k.values[periodIdx()]},${k.deltas[periodIdx()]}`;
                if (exportFormat.get() === "JSON") {
                  payload = `{"metric":"${k.label}","period":"${pn}","value":"${k.values[periodIdx()]}"}`;
                }
                try {
                  const navAny = navigator as any;
                  if (navAny && navAny.clipboard && navAny.clipboard.writeText) navAny.clipboard.writeText(payload);
                } catch (_) {
                  // Clipboard is optional in headless previews.
                }
                exportOpen.set(false);
                toasts.push({ title: "Copied " + exportFormat.get() + " analytics export", tone: "success" });
              }}
            />
          </>
        }
      >
        <Column style={{ w: "fill", minW: 0, gap: 12 }}>
          <ScreenSelect
            label="Export format"
            options={["CSV", "JSON"]}
            value={exportFormat}
          />
          <PropertyList padding={10} gap={8} radius={10}>
            <KeyValue label="View" value={() => nav.get()} />
            <Separator />
            <KeyValue label="Metric" value={() => activeKpi().label} />
            <Separator />
            <KeyValue label="Timeframe" value={() => PERIOD_NAMES[periodIdx()]} />
          </PropertyList>
        </Column>
      </ScreenDialog>

      <ScreenDrawer open={inspectOpen} title="Segment insight" label="Segment insight drawer" width={360}>
        <Column style={{ w: "fill", minW: 0, gap: 12 }}>
          <Text style={() => ({ fg: t().foreground, fontSize: 17, fontWeight: 500, noWrap: false })}>
            {() => inspectTitle.get()}
          </Text>
          <PropertyList padding={10} gap={8} radius={10}>
            <KeyValue label="Selected slice" value={() => inspectMetric.get()} />
            <Separator />
            <KeyValue label="Avg session" value="2m 41s" />
            <Separator />
            <KeyValue label="Conversion lift" value="+14.2%" />
          </PropertyList>
          <UIArcButton
            text="Filter dashboard to slice"
            variant="primary"
            onClick={() => {
              activeFilter.set(inspectTitle.get());
              inspectOpen.set(false);
            }}
            style={{ w: "fill" }}
          />
        </Column>
      </ScreenDrawer>

      <ScreenDialog
        open={goalDialogOpen}
        title="Create conversion goal"
        label="New goal dialog"
        width={380}
        footer={
          <>
            <DialogButton text="Cancel" onClick={() => goalDialogOpen.set(false)} />
            <DialogButton
              text="Add goal"
              variant="primary"
              onClick={() => {
                const name = newGoalName.get().trim();
                if (name === "") {
                  goalErr.set("Enter a goal event name.");
                  return;
                }
                goalErr.set("");
                goals.set([
                  ...goals.get(),
                  {
                    name,
                    current: "0",
                    target: newGoalTarget.get(),
                    conversion: "0.00%",
                    progress: 0.05,
                  },
                ]);
                goalDialogOpen.set(false);
              }}
            />
          </>
        }
      >
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          <ScreenField label="Goal name" value={newGoalName} placeholder="e.g. Invited teammate" />
          <ScreenField label="Monthly target" value={newGoalTarget} />
          <FieldError error={goalErr} />
        </Column>
      </ScreenDialog>
    </>
  );
}

function CountPillLike(props: { label: () => string }) {
  const { t } = useScreenKit();
  return (
    <Box
      style={() => ({
        h: 18,
        minH: 18,
        minW: 18,
        px: 6,
        radius: 999,
        align: "center",
        justify: "center",
        shrink: 0,
        borderWidth: 1,
        borderColor: t().borderSubtle,
        bg: t().surfaceMuted,
      })}
    >
      <Text style={() => ({ fg: t().textSecondary, fontSize: 10.5, fontWeight: 500, fontFeatures: "tnum" })}>
        {() => props.label()}
      </Text>
    </Box>
  );
}

function BreakdownList(props: {
  rows: BreakdownItem[];
  filterValue: () => string;
  labelA: string;
  onInspect: (name: string, count: string) => void;
}) {
  const { t } = useScreenKit();
  const visible = () =>
    props.rows.filter((row) => {
      const f = props.filterValue();
      if (f === "DACH" && props.labelA === "Countries" && row.name !== "Germany" && row.name !== "Switzerland") return false;
      if (f === "Pricing" && props.labelA === "Top pages" && row.name !== "/pricing" && row.name !== "/signup") return false;
      return true;
    });
  return (
    <Column style={{ w: "fill", minW: 0, gap: 2 }}>
      <For each={visible} key={(row: BreakdownItem) => row.name}>
        {(row: BreakdownItem) => (
          <ButtonBase
            role="button"
            label={"Filter " + row.name}
            onClick={() => props.onInspect(row.name, row.count)}
            style={() => ({
              direction: "vertical",
              align: "start",
              w: "fill",
              minW: 0,
              gap: 4,
              p: 3,
              px: 4,
              radius: 6,
              borderWidth: 0,
              bg: "#00000000",
              cursor: "pointer",
              hover: { bg: t().surfaceHover },
            })}
          >
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
              <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true, grow: 1, minW: 0 })}>
                {row.name}
              </Text>
              <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                {row.count}
              </Text>
            </Row>
            <MiniBarRow ratio={row.share} />
          </ButtonBase>
        )}
      </For>
    </Column>
  );
}

function MiniBarRow(props: { ratio: number }) {
  const { t } = useScreenKit();
  const r = Math.max(0, Math.min(1, props.ratio));
  return (
    <Row style={() => ({ w: "fill", minW: 0, h: 3, minH: 3, radius: 999, overflow: "clip", bg: t().surfaceMuted })}>
      <Box style={() => ({ grow: Math.max(0.0001, r), h: "fill", bg: alpha(t().tones.sky, 0.75) })} />
      <Box style={{ grow: Math.max(0.0001, 1 - r), h: "fill" }} />
    </Row>
  );
}

function LineChartBlock(props: {
  activeKpi: () => MetricsKpi;
  periodIdx: () => number;
  compare: () => boolean;
  scale: () => number;
}) {
  const { t } = useScreenKit();
  const current = () => {
    const k = props.activeKpi();
    const pi = props.periodIdx();
    const scale = props.scale();
    return k.current[pi].map((v) => v * scale);
  };
  const prior = () => {
    const k = props.activeKpi();
    const pi = props.periodIdx();
    const scale = props.scale();
    return k.prior[pi].map((v) => v * scale);
  };
  const labels = () => current().map((_v, i) => (props.periodIdx() === 2 ? `W${i + 1}` : `D${i + 1}`));
  const formatValue = (v: number) => {
    const unit = props.activeKpi().unit;
    if (unit === "%") return `${v.toFixed(1)}%`;
    if (unit === "s") return `${Math.round(v)}s`;
    return formatIntComma(v);
  };
  return (
    <UIArcLineChart
      title={() => `${props.activeKpi().label} · ${PERIOD_NAMES[props.periodIdx()]}`}
      subtitle={() => "Click any KPI card above to switch metric or toggle Compare for prior baseline"}
      labels={labels}
      series={() => {
        const k = props.activeKpi();
        const list: Array<{ id: string; name: string; values: number[]; area?: boolean; color?: string; dashed?: boolean }> = [
          {
            id: "current",
            name: `${k.label} (${PERIOD_NAMES[props.periodIdx()]})`,
            values: current(),
            area: true,
          },
        ];
        if (props.compare()) {
          list.push({
            id: "prior",
            name: "Prior period",
            values: prior(),
            dashed: true,
            color: t().textMuted,
            area: false,
          });
        }
        return list;
      }}
      height={205}
      formatValue={formatValue}
      style={() => ({ radius: 26, p: 18, px: 20, gap: 14, borderWidth: 1, borderColor: t().border, bg: t().surface })}
    />
  );
}

function DimensionView(props: {
  nav: { get: () => string };
  period: { get: () => number };
  activeKpiLabel: () => string;
  onInspect: (name: string, metric: string) => void;
}) {
  const { t } = useScreenKit();
  const dim = () => props.nav.get();
  const rows = () => DIM_DATA[dim()] || [];
  const columns = () => [
    { id: "name", header: dim(), accessor: (r: DimRow) => r.name, sortable: false },
    { id: "val", header: props.activeKpiLabel(), accessor: (r: DimRow) => r.val, width: 100, align: "end" as const, sortable: false },
    { id: "share", header: "Share", accessor: (r: DimRow) => r.share, width: 80, align: "end" as const, sortable: false },
    { id: "bounce", header: "Bounce", accessor: (r: DimRow) => r.bounce, width: 80, align: "end" as const, sortable: false },
  ];
  return (
    <>
      <UIArcBarChart
        title={() => `${dim()} breakdown · ${PERIOD_NAMES[Math.max(0, Math.min(2, props.period.get()))]}`}
        subtitle="Click any table row to inspect conversion and retention slice"
        labels={() => rows().map((r) => r.name)}
        series={() => [{ id: "kpi", name: props.activeKpiLabel(), values: rows().map((r) => r.num) }]}
        height={210}
        showAverage={true}
        style={() => ({ radius: 26, p: 18, px: 20, gap: 14, borderWidth: 1, borderColor: t().border, bg: t().surface })}
      />
      <UIArcDataTable
        label={dim() + " table"}
        columns={columns}
        rows={rows}
        rowKey={(r: DimRow) => r.name}
        style={() => ({ w: "fill", maxW: "fill", h: 240, radius: 12, borderColor: t().border, bg: t().surface })}
        headerStyle={() => ({ h: 36, minH: 36, bg: t().surface, borderWidth: 0 })}
        rowStyle={(_r: DimRow) => ({ h: 42, minH: 42, borderWidth: 0 })}
        headerCellStyle={() => ({ h: 36, minH: 36, px: 10, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
        cellStyle={() => ({ h: 42, minH: 42, px: 10, fontSize: 12 })}
        renderCell={(col, row: DimRow) =>
          col.id === "name" ? (
            <ButtonBase
              role="button"
              label={"Inspect " + row.name}
              onClick={() => props.onInspect(row.name, `${row.val} (${row.share})`)}
              style={{ direction: "horizontal", align: "center", w: "fill", h: "fill", borderWidth: 0, bg: "#00000000", cursor: "pointer" }}
            >
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>{row.name}</Text>
            </ButtonBase>
          ) : (
            <Text
              style={() => ({
                fg: t().foreground,
                fontSize: col.id === "val" ? 13 : 12,
                fontFeatures: "tnum",
                noWrap: true,
              })}
            >
              {String(col.id === "val" ? row.val : col.id === "share" ? row.share : row.bounce)}
            </Text>
          )
        }
      />
    </>
  );
}
