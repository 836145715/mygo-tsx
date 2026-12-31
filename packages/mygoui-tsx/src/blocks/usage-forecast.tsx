import { Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcLineChart } from "../uiarc/line-chart";
import { UIArcSelect } from "../uiarc/select";
import { UIArcSlider } from "../uiarc/slider";
import { UIArcSwitch } from "../uiarc/switch";
import {
  BlockAlert,
  BlockButton,
  BlockFrame,
  BlockHeaderBar,
  BlockMuted,
  BlockSegmented,
  BlockStatStrip,
  BlockUsageMeter,
  formatIntComma,
  useBlockChartWidth,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface UsageForecastBlockProps extends CompositionBaseProps {}

const ACTUAL_MTD = 1340;

function projectedVal(mode: string): number {
  if (mode === "Steady") return 1980;
  if (mode === "Spike") return 3280;
  return 2640;
}

function breachDayVal(proj: number, cap: number): string {
  if (proj <= cap) return "On track";
  const ratio = cap / proj;
  const day = Math.max(16, Math.min(30, Math.floor(15 + ratio * 15)));
  return `Day ${day}`;
}

export function UsageForecastBlock(props: UsageForecastBlockProps = {}) {
  const { t } = useCompositionView();
  const chartWidth = useBlockChartWidth();
  const budgetCap = signal(2400);
  const growthMode = signal("Current");
  const alertEnabled = signal(true);
  const alertChannel = signal("Slack #ops-billing");
  const alertSentLog = signal("");

  const projectedFor = (): number => projectedVal(growthMode.get());
  const breachDayFor = (): string => breachDayVal(projectedFor(), budgetCap.get());

  const spendSeries = (): number[] => {
    const proj = projectedFor();
    return [120, 440, 890, ACTUAL_MTD, ACTUAL_MTD + (proj - ACTUAL_MTD) * 0.33, ACTUAL_MTD + (proj - ACTUAL_MTD) * 0.67, proj];
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Usage forecast"
        subtitle="Adjust monthly spend cap and growth trajectory to inspect overage risk"
        trailing={
          <>
            <Show
              when={() => projectedFor() > budgetCap.get()}
              fallback={<Badge tone="success" pill>Within budget</Badge>}
            >
              <Badge tone="warning" pill>Projected overrun</Badge>
            </Show>
            <BlockSegmented label="Forecast trajectory" items={["Steady", "Current", "Spike"]} value={growthMode} />
          </>
        }
      />

      <BlockStatStrip
        items={[
          { label: "Month-to-date", value: "$1,340", caption: "Day 15 of 30" },
          { label: "Projected EOM", value: () => `$${formatIntComma(projectedFor())}`, caption: "Based on selected trajectory" },
          {
            label: "Headroom / Overage",
            value: () => {
              const diff = budgetCap.get() - projectedFor();
              if (diff >= 0) return `+$${formatIntComma(diff)} left`;
              return `-$${formatIntComma(-diff)} over`;
            },
            caption: "Vs configured cap",
          },
          { label: "Threshold crossing", value: () => breachDayFor(), caption: "Estimated cap intersection" },
        ]}
      />

      <BlockMuted padding={14} gap={10} radius={12}>
        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
          <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
            Monthly spend ceiling
          </Text>
          <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
            {() => `$${formatIntComma(budgetCap.get())} / mo`}
          </Text>
        </Row>
        <UIArcSlider
          label="Monthly spend ceiling"
          value={budgetCap}
          min={1000}
          max={5000}
          step={100}
          showLabel={false}
          showValue={false}
          style={{ maxW: "fill", px: 0, gap: 0 }}
        />
        <BlockUsageMeter
          label="Projected EOM spend"
          value={() => projectedFor()}
          max={5000}
          unit="USD"
          warnAt={0.5}
          dangerAt={0.7}
        />
      </BlockMuted>

      <Show when={() => true}>
        <UIArcLineChart
          title="30-day cumulative spend projection"
          labels={["D1", "D5", "D10", "D15", "D20", "D25", "D30"]}
          series={() => [
            { name: "Actual & projected ($)", values: spendSeries() },
            { name: "Budget cap ($)", values: [budgetCap.get(), budgetCap.get(), budgetCap.get(), budgetCap.get(), budgetCap.get(), budgetCap.get(), budgetCap.get()], dashed: true },
          ]}
          height={210}
          width={chartWidth()}
          formatValue={(v: number) => `$${formatIntComma(v)}`}
        />
      </Show>

      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 10 }}>
        <UIArcSwitch label="Alert at 85% budget" checked={alertEnabled} />
        <Row style={{ direction: "horizontal", align: "center", gap: 8, wrap: true }}>
          <UIArcSelect
            label="Alert destination"
            options={["Slack #ops-billing", "Email finance@acme.dev", "PagerDuty"]}
            value={alertChannel}
            style={{ maxW: 240, minW: 180 }}
            triggerStyle={{ minW: 180, h: 32, minH: 32 }}
          />
          <BlockButton
            label="Test alert"
            variant="secondary"
            disabled={() => !alertEnabled.get()}
            onClick={() => {
              const proj = projectedFor();
              const capVal = budgetCap.get();
              alertSentLog.set(
                `Alert dispatched to ${alertChannel.get()}: projected $${formatIntComma(proj)} vs $${formatIntComma(capVal)} cap (${breachDayVal(proj, capVal)})`
              );
            }}
          />
        </Row>
      </Row>

      <Show when={() => alertSentLog.get() !== ""}>
        <BlockAlert tone="info" title={() => alertSentLog.get()} />
      </Show>
    </BlockFrame>
  );
}
