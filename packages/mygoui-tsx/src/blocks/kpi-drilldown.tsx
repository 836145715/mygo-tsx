import { Box, ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { mergeStyle } from "../shared/style";
import { strOf } from "../shared/reactive";
import { MotionTokens, TypeScale, alpha } from "../theme";
import { UIArcButton } from "../uiarc/button";
import { UIArcDataTable } from "../uiarc/data-table";
import { UIArcDrawer } from "../uiarc/drawer";
import { UIArcIcon, UIARC_ICONS } from "../uiarc/icons";
import type { UIArcIconName } from "../uiarc/icons";
import { UIArcSegmentedControl } from "../uiarc/segmented-control";
import { KpiLineChart, KpiSparkline, type KpiLineSeries } from "./kpi-drilldown-chart";
import {
  findKpiSpec,
  KPI_PERIOD_LABELS,
  kpiPeriodIndex,
  kpiRowDeltaTone,
  SAMPLE_KPI_SPECS,
  type KpiBreakdownRow,
  type KpiCardSpec,
} from "./kpi-drilldown-data";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface KpiDrilldownBlockProps extends CompositionBaseProps {}

const KPI_TOP_ACCOUNTS: Array<{ name: string; share: string }> = [
  { name: "Northstar Labs", share: "42.0% share" },
  { name: "Boreal Analytics", share: "30.5% share" },
  { name: "Kestrel Systems", share: "19.0% share" },
];

/** Approximate inner width of the block inside the gallery preview column. */
function previewBlockInnerWidth(viewWidth: number): number {
  const docked = viewWidth >= 780;
  const inspector = viewWidth >= 1180;
  const px = viewWidth < 600 ? 12 : viewWidth < 1024 ? 24 : 36;
  const avail = viewWidth - (docked ? 248 : 0) - (inspector ? 188 : 0);
  const pageInner = Math.max(120, Math.min(avail, 860 + px * 2) - px * 2);
  const previewPad = viewWidth < 600 ? 11 : 28;
  return Math.max(120, pageInner - previewPad * 2 - 40);
}

function sparkWidthFor(viewWidth: number): number {
  const inner = previewBlockInnerWidth(viewWidth);
  const perRow = inner >= 3 * 240 + 24 ? 3 : inner >= 2 * 240 + 12 ? 2 : 1;
  const cardWidth = (inner - (perRow - 1) * 12) / perRow;
  return Math.max(120, Math.round(cardWidth - 28));
}

function TogglePill(props: {
  label: string;
  icon: UIArcIconName;
  active: () => boolean;
  onClick: () => void;
  height?: number;
  radius?: number;
  style?: StyleSpec | (() => StyleSpec);
}) {
  const { t } = useCompositionView();
  const height = props.height === undefined ? 30 : props.height;
  const radius = props.radius === undefined ? 9 : props.radius;
  return (
    <ButtonBase
      role="togglebutton"
      label={props.label}
      checked={props.active}
      onClick={props.onClick}
      style={mergeStyle(
        () => {
          const tk = t();
          const active = props.active();
          return {
            direction: "horizontal",
            align: "center",
            gap: 6,
            h: height,
            minH: height,
            px: 10,
            py: 0,
            radius,
            borderWidth: 1,
            shrink: 0,
            cursor: "pointer",
            bg: active ? tk.surfaceMuted : tk.surface,
            borderColor: active ? tk.foreground : tk.border,
            fg: active ? tk.foreground : tk.textSecondary,
            hover: active
              ? { borderColor: tk.foreground }
              : { borderColor: tk.borderStrong, fg: tk.foreground },
            animate: { spring: MotionTokens.spring.snappy, colors: true },
          };
        },
        props.style
      )}
    >
      <UIArcIcon
        name={props.icon}
        size={13.5}
        style={() => ({ fg: props.active() ? t().foreground : t().textSecondary, shrink: 0 })}
      />
      <Text
        style={() => ({
          fg: props.active() ? t().foreground : t().textSecondary,
          fontSize: TypeScale.xs,
          fontWeight: TypeScale.labelWeight,
          noWrap: true,
        })}
      >
        {props.label}
      </Text>
    </ButtonBase>
  );
}

function DeltaInline(props: {
  delta: () => string;
  dir: () => number;
  positive: () => boolean;
}) {
  const { t } = useCompositionView();
  const color = () => {
    const tk = t();
    if (props.dir() === 0) return tk.textMuted;
    return props.positive() ? tk.success : tk.danger;
  };
  const icon = (): UIArcIconName => {
    if (props.dir() === 1) return "TrendingUp";
    if (props.dir() === -1) return "TrendingDown";
    return "ArrowRight";
  };
  return (
    <Row style={{ direction: "horizontal", align: "center", gap: 4, shrink: 0 }}>
      <UIArcIcon
        svg={() => UIARC_ICONS[icon()]}
        size={13}
        accessHidden={true}
        style={() => ({ fg: color(), shrink: 0 })}
      />
      <Text
        style={() => ({
          fg: color(),
          fontSize: 12,
          fontWeight: TypeScale.labelWeight,
          fontFeatures: "tnum",
          noWrap: true,
        })}
      >
        {() => props.delta()}
      </Text>
    </Row>
  );
}

function KpiCard(props: {
  card: KpiCardSpec;
  periodIndex: () => number;
  sparkWidth: () => number;
  onOpen: () => void;
}) {
  const { t } = useCompositionView();
  const stats = () => {
    const index = Math.max(0, Math.min(2, props.periodIndex()));
    return props.card.periods[index];
  };
  return (
    <ButtonBase
      role="button"
      label={props.card.title}
      onClick={props.onOpen}
      style={() => {
        const tk = t();
        return {
          w: 290,
          minW: 240,
          grow: 1,
          direction: "vertical",
          align: "start",
          p: 12,
          px: 14,
          gap: 6,
          radius: 12,
          borderWidth: 1,
          cursor: "pointer",
          bg: tk.surface,
          borderColor: tk.border,
          hover: { bg: tk.surfaceMuted, borderColor: tk.borderStrong },
          animate: { spring: MotionTokens.spring.snappy, colors: true },
        };
      }}
    >
      <Text
        style={() => ({
          fg: t().textSecondary,
          fontSize: TypeScale.xs,
          noWrap: true,
          w: "fill",
        })}
      >
        {props.card.title}
      </Text>
      <Row style={{ direction: "horizontal", align: "baseline", gap: 8, wrap: true }}>
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: 22,
            fontWeight: TypeScale.headingWeight,
            fontFeatures: "tnum",
            letterSpacing: -0.5,
            noWrap: true,
          })}
        >
          {() => stats().value}
        </Text>
        <DeltaInline
          delta={() => stats().delta}
          dir={() => stats().dir}
          positive={() => stats().positive}
        />
      </Row>
      <For
        each={() => [String(Math.max(0, Math.min(2, props.periodIndex())))]}
        key={(periodKey: string) => periodKey}
      >
        {(periodKey: string) => (
          <KpiSparkline
            label={props.card.title + " trend"}
            color={() => t().tones.sky}
            height={54}
            values={() => props.card.periods[Number(periodKey)].spark}
            width={() => props.sparkWidth()}
          />
        )}
      </For>
    </ButtonBase>
  );
}

function MutedPanel(props: { children?: unknown; style?: StyleSpec | (() => StyleSpec) }) {
  const { t } = useCompositionView();
  return (
    <Column
      style={mergeStyle(
        () => ({
          w: "fill",
          minW: 0,
          p: 12,
          gap: 8,
          radius: 12,
          borderWidth: 1,
          borderColor: t().borderSubtle,
          bg: t().surfaceMuted,
          animate: { colors: true },
        }),
        props.style
      )}
    >
      {props.children}
    </Column>
  );
}

function PropertyList(props: { children?: unknown }) {
  const { t } = useCompositionView();
  return (
    <Column
      role="group"
      style={() => ({
        w: "fill",
        minW: 0,
        p: 16,
        gap: 12,
        radius: 16,
        borderWidth: 1,
        borderColor: t().border,
        bg: t().surface,
        animate: { colors: true },
      })}
    >
      {props.children}
    </Column>
  );
}

function PropertyRow(props: { label: string; value: Reactive<string> }) {
  const { t } = useCompositionView();
  return (
    <Row
      style={{
        direction: "horizontal",
        align: "center",
        justify: "spaceBetween",
        gap: 12,
        w: "fill",
        minW: 0,
      }}
    >
      <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.sm, noWrap: true })}>
        {props.label}
      </Text>
      <Row style={{ direction: "horizontal", align: "center", justify: "end", grow: 1, minW: 0 }}>
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: TypeScale.sm,
            fontWeight: TypeScale.labelWeight,
            fontFeatures: "tnum",
            noWrap: true,
          })}
        >
          {() => strOf(props.value)}
        </Text>
      </Row>
    </Row>
  );
}

export function KpiDrilldownBlock(props: KpiDrilldownBlockProps = {}) {
  const { t, width } = useCompositionView();
  const period = signal<string>("30 days");
  const compare = signal(false);
  const selectedKpi = signal("");
  const selectedSegment = signal("");
  const drawerOpen = signal(false);

  const small = () => width() < 600;
  const periodIdx = () => kpiPeriodIndex(period.get());
  const spec = () => findKpiSpec(selectedKpi.get());
  const currentStats = () => {
    const sp = spec();
    const index = Math.max(0, Math.min(2, periodIdx()));
    return sp.periods[index];
  };
  const sparkWidth = () => sparkWidthFor(width());
  const chartWidth = () => Math.max(260, Math.round(previewBlockInnerWidth(width()) - 40));
  const drawerSparkWidth = () => Math.max(180, Math.round(Math.min(380, width() * 0.92) - 60));
  const drawerRow = (): KpiBreakdownRow => {
    const sp = spec();
    const segName = selectedSegment.get() || (sp.rows[0] ? sp.rows[0].segment : "");
    for (const row of sp.rows) {
      if (row.segment === segName) return row;
    }
    return sp.rows[0];
  };

  const tableColumns = [
    { id: "segment", header: "Segment", accessor: (row: KpiBreakdownRow) => row.segment, sortable: true, align: "start" as const },
    { id: "current", header: "Current", accessor: (row: KpiBreakdownRow) => row.numVal, sortable: true, width: 96, align: "end" as const },
    { id: "prior", header: "Prior", key: "prior", sortable: false, width: 96, align: "end" as const },
    { id: "change", header: "Change", key: "change", sortable: false, width: 96, align: "end" as const },
    { id: "share", header: "Share", key: "share", sortable: false, width: 76, align: "end" as const },
  ];

  const onTablePointer = (row: KpiBreakdownRow) => (event: EventPayload) => {
    if (String(event.kind || "") !== "press") return;
    selectedSegment.set(row.segment);
    const clicks = Number(event.clicks) || 1;
    if (clicks >= 2) drawerOpen.set(true);
  };

  const renderTableCell = (
    col: { id: string; align?: "start" | "center" | "end" },
    rowValue: unknown
  ) => {
    const row = rowValue as KpiBreakdownRow;
    const wrap = (content: unknown) => (
      <Box
        onPointer={onTablePointer(row)}
        style={{
          w: "fill",
          minW: 0,
          h: 42,
          minH: 42,
          direction: "horizontal",
          align: "center",
          justify: col.align === "end" ? "end" : "start",
          gap: 4,
        }}
      >
        {content}
      </Box>
    );
    switch (col.id) {
      case "segment":
        return wrap(
          <Text
            style={() => ({
              fg: t().foreground,
              fontSize: TypeScale.sm,
              fontWeight: TypeScale.labelWeight,
              noWrap: true,
            })}
          >
            {row.segment}
          </Text>
        );
      case "current":
        return wrap(
          <Text
            style={() => ({
              fg: t().foreground,
              fontSize: TypeScale.sm,
              fontFeatures: "tnum",
              noWrap: true,
            })}
          >
            {row.current}
          </Text>
        );
      case "prior":
        return wrap(
          <Text
            style={() => ({
              fg: t().textMuted,
              fontSize: TypeScale.sm,
              fontFeatures: "tnum",
              noWrap: true,
            })}
          >
            {row.prior}
          </Text>
        );
      case "change":
        return wrap(
          <Badge tone={kpiRowDeltaTone(selectedKpi.get(), row)} size="small" pill>
            {row.change}
          </Badge>
        );
      case "share":
        return wrap(
          <Text
            style={() => ({
              fg: t().textSecondary,
              fontSize: TypeScale.xs,
              fontFeatures: "tnum",
              noWrap: true,
            })}
          >
            {row.share}
          </Text>
        );
      default:
        return wrap(<Text>{row.segment}</Text>);
    }
  };

  return (
    <Column
      label={props.label}
      style={mergeStyle(
        () => ({
          w: "fill",
          minW: 0,
          p: small() ? 12 : 20,
          gap: small() ? 12 : 16,
          radius: 16,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          animate: { colors: true },
        }),
        props.style
      )}
    >
      <Row
        style={{
          direction: "horizontal",
          align: "center",
          justify: "spaceBetween",
          w: "fill",
          minW: 0,
          gap: 12,
          wrap: true,
        }}
      >
        <Show when={() => selectedKpi.get() === ""}>
          <Text
            style={() => ({
              fg: t().foreground,
              fontSize: 15,
              fontWeight: TypeScale.headingWeight,
              noWrap: true,
            })}
          >
            Overview
          </Text>
        </Show>
        <Show when={() => selectedKpi.get() !== ""}>
          <Row style={{ direction: "horizontal", align: "center", gap: 10, minW: 0 }}>
            <UIArcButton
              text="Back to overview"
              variant="secondary"
              size="small"
              leading={<UIArcIcon name="ArrowLeft" size={14} style={{ shrink: 0 }} />}
              style={{ minH: 30, h: 30, radius: 9, px: 10, py: 0 }}
              onClick={() => {
                drawerOpen.set(false);
                selectedKpi.set("");
              }}
            />
            <Text
              style={() => ({
                fg: t().foreground,
                fontSize: 15,
                fontWeight: TypeScale.headingWeight,
                noWrap: true,
                maxLines: 1,
                grow: 1,
                minW: 0,
              })}
            >
              {() => spec().title}
            </Text>
          </Row>
        </Show>
        <Row
          style={{
            direction: "horizontal",
            align: "center",
            gap: 8,
            wrap: true,
            minW: 0,
            maxW: "fill",
          }}
        >
          <TogglePill
            label="Compare"
            icon="GitCompareArrows"
            active={() => compare.get()}
            onClick={() => compare.set(!compare.get())}
            height={32}
            radius={10}
          />
          <UIArcSegmentedControl
            label="KPI time window"
            items={KPI_PERIOD_LABELS.map((label) => ({ value: label, label }))}
            value={period}
            onChange={(value) => period.set(Array.isArray(value) ? value[0] || "30 days" : value)}
            style={() => ({
              h: 32,
              minH: 32,
              p: 2,
              gap: 2,
              radius: 10,
              bg: t().surfaceMuted,
              borderWidth: 1,
              borderColor: t().border,
              align: "center",
            })}
            itemStyle={() => ({
              minH: 26,
              h: 26,
              px: 10,
              py: 0,
              radius: 8,
              fontSize: TypeScale.xs,
              fontWeight: TypeScale.labelWeight,
              borderWidth: 1,
              borderColor: "#00000000",
              fg: t().textMuted,
              hover: { bg: t().surfaceHover, fg: t().foreground },
              checked: {
                bg: t().surface,
                fg: t().foreground,
                borderColor: t().border,
                shadow: t().shadows.resting,
              },
            })}
            renderItem={(item, state) => (
              <Text
                style={() => ({
                  fg: state.checked() ? t().foreground : t().textMuted,
                  fontSize: TypeScale.xs,
                  fontWeight: TypeScale.labelWeight,
                  noWrap: true,
                })}
              >
                {item.label}
              </Text>
            )}
          />
        </Row>
      </Row>

      <Show when={() => selectedKpi.get() === ""}>
        <Row
          style={() => ({
            direction: "horizontal",
            wrap: true,
            gap: 12,
            w: "fill",
            minW: 0,
            align: "stretch",
            animate: { spring: MotionTokens.spring.smooth, opacity: true, pose: true },
            enter: { opacity: 0, y: 4 },
            exit: { opacity: 0 },
          })}
        >
          <For each={() => SAMPLE_KPI_SPECS} key={(card: KpiCardSpec) => card.id}>
            {(card: KpiCardSpec) => (
              <KpiCard
                card={card}
                periodIndex={periodIdx}
                sparkWidth={sparkWidth}
                onOpen={() => {
                  selectedSegment.set("");
                  selectedKpi.set(card.id);
                }}
              />
            )}
          </For>
        </Row>
      </Show>

      <Show when={() => selectedKpi.get() !== ""}>
        <Column
          style={() => ({
            w: "fill",
            minW: 0,
            gap: 16,
            animate: { spring: MotionTokens.spring.smooth, opacity: true, pose: true },
            enter: { opacity: 0, y: 4 },
            exit: { opacity: 0 },
          })}
        >
          <Row
            style={{
              direction: "horizontal",
              align: "baseline",
              justify: "spaceBetween",
              w: "fill",
              minW: 0,
              wrap: true,
              gap: 12,
            }}
          >
            <Row style={{ direction: "horizontal", align: "baseline", gap: 12, wrap: true, minW: 0 }}>
              <Text
                style={() => ({
                  fg: t().foreground,
                  fontSize: 30,
                  fontWeight: TypeScale.headingWeight,
                  fontFeatures: "tnum",
                  letterSpacing: -0.6,
                  noWrap: true,
                })}
              >
                {() => currentStats().value}
              </Text>
              <DeltaInline
                delta={() => currentStats().delta}
                dir={() => currentStats().dir}
                positive={() => currentStats().positive}
              />
            </Row>
            <Show when={() => compare.get()}>
              <Badge tone="neutral" pill>
                {() =>
                  "Prior " +
                  KPI_PERIOD_LABELS[Math.max(0, Math.min(2, periodIdx()))] +
                  ": " +
                  currentStats().prior
                }
              </Badge>
            </Show>
          </Row>

          <For
            each={() => [
              selectedKpi.get() + ":" + period.get() + ":" + String(compare.get()),
            ]}
            key={(chartKey: string) => chartKey}
          >
            {(_chartKey: string) => {
              const sp = spec();
              const pi = Math.max(0, Math.min(2, periodIdx()));
              const stats = sp.periods[pi];
              const prefix = pi === 2 ? "W" : "D";
              const labels: string[] = [];
              for (let i = 0; i < stats.current.length; i++) labels.push(prefix + (i + 1));
              const series: KpiLineSeries[] = [
                {
                  key: "current",
                  label: "Current (" + KPI_PERIOD_LABELS[pi] + ")",
                  values: stats.current,
                },
              ];
              const comparing = compare.get();
              if (comparing) {
                series.push({
                  key: "prior",
                  label: "Prior period",
                  values: stats.baseline,
                  dashed: true,
                });
              }
              const title =
                sp.title + " · " + (comparing ? "Period comparison" : KPI_PERIOD_LABELS[pi]);
              const subtitle = comparing
                ? "Click legend pills to isolate current vs prior baseline"
                : "Enable Compare to overlay the previous period";
              return (
                <KpiLineChart
                  title={title}
                  subtitle={subtitle}
                  unit={sp.unit}
                  height={230}
                  labels={labels}
                  series={series}
                  width={chartWidth}
                />
              );
            }}
          </For>

          <UIArcDataTable
            label="KPI segment breakdown"
            columns={tableColumns}
            rows={() => spec().rows}
            rowKey={(row: KpiBreakdownRow) => row.segment}
            selectionMode="single"
            selected={() => (selectedSegment.get() ? [selectedSegment.get()] : [])}
            onSelectionChange={(keys) => selectedSegment.set(keys[0] || "")}
            renderCell={(col, row) => renderTableCell(col, row)}
            style={() => ({
              w: "fill",
              minW: 0,
              maxW: "fill",
              alignSelf: "stretch",
              gap: 0,
              h: 210,
              minH: 210,
              radius: 16,
              borderWidth: 1,
              borderColor: t().border,
              bg: t().surface,
              overflow: "clip",
              animate: { colors: true },
            })}
            headerStyle={() => ({
              direction: "horizontal",
              align: "center",
              w: "fill",
              minW: 0,
              h: 36,
              minH: 36,
              shrink: 0,
              gap: 0,
              bg: t().surface,
            })}
            headerCellStyle={(col) => () => ({
              px: 10,
              h: 36,
              minH: 36,
              minW: 0,
              gap: 4,
              direction: "horizontal",
              align: "center",
              justify: col.align === "end" ? "end" : "start",
              borderWidth: 0,
              bg: "#00000000",
              fg: t().textMuted,
              fontSize: TypeScale.xs,
              fontWeight: TypeScale.labelWeight,
              cursor: "pointer",
              hover: { bg: t().surfaceHover, fg: t().foreground },
              animate: { duration: MotionTokens.duration.fast, colors: true },
            })}
            rowStyle={(_row, _index, state) => () => {
              const tk = t();
              const selectedBg = alpha(tk.accent, 0.08);
              return {
                direction: "horizontal",
                align: "center",
                w: "fill",
                minW: 0,
                h: 42,
                minH: 42,
                shrink: 0,
                px: 0,
                gap: 0,
                bg: state.selected() ? selectedBg : "#00000000",
                hover: state.selected() ? { bg: selectedBg } : { bg: tk.surfaceHover },
                animate: { duration: MotionTokens.duration.fast, colors: true },
              };
            }}
            cellStyle={(col, _row, _index, state) => () => {
              const tk = t();
              return {
                px: 10,
                h: 42,
                minH: 42,
                minW: 0,
                gap: 4,
                direction: "horizontal",
                align: "center",
                justify: col.align === "end" ? "end" : "start",
                borderWidth: 0,
                bg: state.active() ? tk.surfacePressed : "#00000000",
                fg: tk.foreground,
                fontSize: TypeScale.sm,
                cursor: "default",
              };
            }}
          />

          <Row
            style={{
              direction: "horizontal",
              align: "center",
              justify: "spaceBetween",
              w: "fill",
              minW: 0,
              gap: 12,
              wrap: true,
            }}
          >
            <Text
              style={() => ({
                fg: t().textMuted,
                fontSize: TypeScale.xs,
                lineHeight: 1.45,
                noWrap: false,
                grow: 1,
                minW: 0,
              })}
            >
              Select or double-click any segment row to inspect 6-month trajectory and top accounts.
            </Text>
            <UIArcButton
              text="Inspect segment"
              variant="secondary"
              size="small"
              disabled={() => selectedSegment.get() === ""}
              onClick={() => drawerOpen.set(true)}
            />
          </Row>
        </Column>
      </Show>

      <UIArcDrawer
        open={drawerOpen}
        label="Segment detail drawer"
        title="Segment breakdown"
        titleStyle={() => ({
          fg: t().foreground,
          fontSize: TypeScale.lg,
          fontWeight: TypeScale.headingWeight,
          grow: 1,
          noWrap: false,
        })}
        style={() => ({
          w: 380,
          maxW: Math.max(280, Math.round(width() * 0.92)),
          p: 18,
          gap: 12,
          radius: 0,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          shadow: t().shadows.floating,
        })}
      >
        <Column style={{ w: "fill", minW: 0, gap: 14 }}>
          <Text
            style={() => ({
              fg: t().foreground,
              fontSize: TypeScale.base,
              fontWeight: TypeScale.headingWeight,
              noWrap: false,
            })}
          >
            {() => spec().title + " · " + drawerRow().segment}
          </Text>
          <PropertyList>
            <PropertyRow label="Current period" value={() => drawerRow().current} />
            <Separator />
            <PropertyRow label="Prior period" value={() => drawerRow().prior} />
            <Separator />
            <PropertyRow label="Period delta" value={() => drawerRow().change} />
            <Separator />
            <PropertyRow label="Portfolio share" value={() => drawerRow().share} />
          </PropertyList>
          <MutedPanel>
            <Text
              style={() => ({
                fg: t().textSecondary,
                fontSize: TypeScale.xs,
                fontWeight: TypeScale.labelWeight,
                noWrap: false,
              })}
            >
              6-month trend
            </Text>
            <KpiSparkline
              label={() => drawerRow().segment + " 6-month trend"}
              color={() => t().tones.green}
              height={64}
              values={() => {
                const n = drawerRow().numVal;
                return [n * 0.84, n * 0.88, n * 0.91, n * 0.94, n * 0.97, n];
              }}
              width={drawerSparkWidth}
            />
          </MutedPanel>
          <MutedPanel>
            <Text
              style={() => ({
                fg: t().textSecondary,
                fontSize: TypeScale.xs,
                fontWeight: TypeScale.labelWeight,
                noWrap: false,
              })}
            >
              Top contributing accounts
            </Text>
            <PropertyRow label={"1. " + KPI_TOP_ACCOUNTS[0].name} value={KPI_TOP_ACCOUNTS[0].share} />
            <PropertyRow label={"2. " + KPI_TOP_ACCOUNTS[1].name} value={KPI_TOP_ACCOUNTS[1].share} />
            <PropertyRow label={"3. " + KPI_TOP_ACCOUNTS[2].name} value={KPI_TOP_ACCOUNTS[2].share} />
          </MutedPanel>
        </Column>
      </UIArcDrawer>
    </Column>
  );
}
