import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcSlider } from "../uiarc/slider";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  BarRow,
  type CompositionBaseProps,
  LabelValue,
  SectionHeader,
  SparkBars,
  StatTile,
  Surface,
  useCompositionView,
} from "./shared";

export interface UsageForecastBlockProps extends CompositionBaseProps {}

const HORIZONS: Record<string, { periods: string[]; base: number; label: string }> = {
  "30d": { periods: ["W1", "W2", "W3", "W4"], base: 42.8, label: "Next 30 days" },
  "90d": { periods: ["M1", "M2", "M3"], base: 128.4, label: "Next quarter" },
};

const ACTUAL = [36.2, 38.9, 41.1, 43.5];

export function UsageForecastBlock(props: UsageForecastBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const growth = signal(18);
  const horizon = signal("30d");
  const plan = () => HORIZONS[horizon.get()] || HORIZONS["30d"];
  const projected = () => plan().base * (1 + growth.get() / 100);
  const projectedLabel = () => {
    const value = projected();
    return value >= 100 ? `$${value.toFixed(1)}k` : `${value.toFixed(1)}k events`;
  };
  const forecastSeries = () => {
    const g = 1 + growth.get() / 100;
    return ACTUAL.map((v, i) => Math.round(v * g * (0.96 + i * 0.035) * 10) / 10);
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Usage forecast"
        subtitle="Model metered events against a growth assumption"
        trailing={
          <UIArcToggleGroup
            label="Forecast horizon"
            items={[
              { value: "30d", label: "30d" },
              { value: "90d", label: "90d" },
            ]}
            value={horizon}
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
        <StatTile
          label={() => plan().label}
          value={projectedLabel}
          hint={() => `At ${growth.get()}% monthly growth assumption`}
          trailing={<Badge tone="info" size="small">Projected</Badge>}
        />
        <Column
          style={() => ({
            grow: 1,
            minW: 0,
            p: 12,
            gap: 8,
            radius: 14,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surfaceMuted,
          })}
        >
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            ACTUAL VS FORECAST
          </Text>
          <SparkBars values={forecastSeries} height={54} tone="accent" />
          <Row style={{ w: "fill", gap: 4, align: "center", justify: "spaceBetween" }}>
            <For each={() => plan().periods} key={(p: string) => p}>
              {(p: string) => (
                <Text style={() => ({ fg: t().textMuted, fontSize: 10, fontFeatures: "tnum", noWrap: true })}>
                  {p}
                </Text>
              )}
            </For>
          </Row>
        </Column>
      </Row>
      <UIArcSlider
        label="Growth assumption"
        value={growth}
        min={0}
        max={40}
        step={1}
        format={(v: number) => Math.round(v) + "% / mo"}
        style={{ w: "fill", maxW: "fill" }}
      />
      <Column style={{ w: "fill", minW: 0, gap: 8 }}>
        <BarRow label="Current run rate" value={() => Math.round(plan().base)} max={220} suffix="k" />
        <BarRow label="Projected with assumption" value={() => Math.round(projected())} max={220} suffix="k" tone="success" />
      </Column>
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween", wrap: true }}>
        <LabelValue label="Baseline events" value={() => `${plan().base.toFixed(1)}k`} />
        <Badge tone="success" size="small">Headroom 38%</Badge>
      </Row>
    </Surface>
  );
}
