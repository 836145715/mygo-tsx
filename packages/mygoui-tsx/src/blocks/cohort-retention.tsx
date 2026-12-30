import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { mixOklab } from "../theme";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface CohortRetentionBlockProps extends CompositionBaseProps {}

const WEEK_LABELS = ["W0", "W1", "W2", "W3", "W4"];

const COHORTS: Record<string, Array<{ cohort: string; size: string; values: number[] }>> = {
  Retention: [
    { cohort: "Jan 2026", size: "420", values: [100, 82, 74, 69, 64] },
    { cohort: "Feb 2026", size: "386", values: [100, 86, 77, 71, 66] },
    { cohort: "Mar 2026", size: "512", values: [100, 84, 79, 73, 70] },
    { cohort: "Apr 2026", size: "468", values: [100, 88, 81, 76, 73] },
    { cohort: "May 2026", size: "534", values: [100, 90, 85, 80, 77] },
  ],
  Revenue: [
    { cohort: "Jan 2026", size: "$31k", values: [100, 91, 86, 82, 79] },
    { cohort: "Feb 2026", size: "$28k", values: [100, 93, 88, 85, 82] },
    { cohort: "Mar 2026", size: "$39k", values: [100, 94, 90, 87, 84] },
    { cohort: "Apr 2026", size: "$35k", values: [100, 95, 92, 89, 87] },
    { cohort: "May 2026", size: "$42k", values: [100, 96, 93, 91, 89] },
  ],
};

export function CohortRetentionBlock(props: CohortRetentionBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const metric = signal("Retention");
  const rows = () => COHORTS[metric.get()] || COHORTS.Retention;
  const cell = (value: number) => {
    const strength = Math.max(0.06, Math.min(0.75, (value - 40) / 80));
    return {
      bg: mixOklab(t().surface, t().accent, strength),
      fg: strength > 0.45 ? t().accentForeground : t().foreground,
    };
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Cohort retention"
        subtitle="Weekly retention and expansion by signup cohort"
        trailing={
          <UIArcToggleGroup
            label="Cohort metric"
            items={[
              { value: "Retention", label: "Retention" },
              { value: "Revenue", label: "Revenue" },
            ]}
            value={metric}
            style={{ w: "fit" }}
          />
        }
      />
      <Row style={{ w: "fill", minW: 0, gap: 6, align: "center", wrap: false }}>
        <Text style={() => ({ w: compact() ? 60 : 78, shrink: 0, fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
          COHORT
        </Text>
        {WEEK_LABELS.map((label) => (
          <Text
            key={label}
            style={() => ({
              grow: 1,
              minW: 0,
              fg: t().textMuted,
              fontSize: 11,
              fontWeight: 500,
              fontFeatures: "tnum",
              noWrap: true,
            })}
          >
            {label}
          </Text>
        ))}
      </Row>
      <Column style={{ w: "fill", minW: 0, gap: 5 }}>
        <For
          each={() => rows()}
          key={(row: { cohort: string; size: string; values: number[] }) =>
            row.cohort + ":" + row.values.join("-")
          }
        >
          {(row: { cohort: string; size: string; values: number[] }) => (
            <Row style={{ w: "fill", minW: 0, gap: 6, align: "center", wrap: false }}>
              <Column style={() => ({ w: compact() ? 60 : 78, shrink: 0, gap: 0 })}>
                <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                  {row.cohort}
                </Text>
                <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>
                  {row.size}
                </Text>
              </Column>
              {row.values.map((value, i) => (
                <Row
                  key={row.cohort + "-" + i}
                  style={() => ({
                    grow: 1,
                    minW: 0,
                    h: compact() ? 26 : 30,
                    radius: 7,
                    align: "center",
                    justify: "center",
                    bg: cell(value).bg,
                    animate: { colors: true },
                  })}
                >
                  <Text
                    style={() => ({
                      fg: cell(value).fg,
                      fontSize: compact() ? 10 : 11,
                      fontWeight: 500,
                      fontFeatures: "tnum",
                      noWrap: true,
                    })}
                  >
                    {value + "%"}
                  </Text>
                </Row>
              ))}
            </Row>
          )}
        </For>
      </Column>
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween", wrap: true }}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1 })}>
          {() =>
            metric.get() === "Retention"
              ? "Retention includes weekly active seats opened at least once in the cohort week."
              : "Revenue cohort shows net revenue retained as a share of the first-week value."
          }
        </Text>
        <Badge tone="info" size="small">Cohort size 2,320</Badge>
      </Row>
    </Surface>
  );
}
