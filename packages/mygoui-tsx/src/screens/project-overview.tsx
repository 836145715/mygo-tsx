import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcAvatar } from "../uiarc/avatar";
import { UIArcCheckbox } from "../uiarc/checkbox";
import { UIArcProgress } from "../uiarc/progress";
import { UIArcTabs } from "../uiarc/tabs";
import {
  type CompositionBaseProps,
  Inset,
  LabelValue,
  SectionHeader,
  StatTile,
  useCompositionView,
} from "../blocks/shared";
import { ScreenFrame } from "./shared";

export interface ProjectOverviewScreenProps extends CompositionBaseProps {}

const MILESTONES = [
  { id: "m1", title: "Discovery interviews", done: true },
  { id: "m2", title: "Design system audit", done: true },
  { id: "m3", title: "Dashboard rebuild", done: false },
  { id: "m4", title: "Beta rollout", done: false },
];

const ACTIVITY = [
  { id: "a1", who: "Priya Nair", action: "moved Dashboard rebuild to In review", when: "12 min ago" },
  { id: "a2", who: "Devon Ruiz", action: "commented on Northstar IA spec", when: "1 hour ago" },
  { id: "a3", who: "Maya Chen", action: "completed Design system audit", when: "Yesterday" },
];

const TEAM = ["Maya Chen", "Devon Ruiz", "Priya Nair", "Jonas Weber"];

export function ProjectOverviewScreen(props: ProjectOverviewScreenProps = {}) {
  const { t } = useCompositionView();
  const tab = signal("overview");
  const checks = signal<Record<string, boolean>>({
    m1: true,
    m2: true,
    m3: false,
    m4: false,
  });
  const doneCount = () => MILESTONES.filter((m) => checks.get()[m.id]).length;
  const tabs = [
    { value: "overview", label: "Overview", content: "" },
    { value: "milestones", label: "Milestones", content: "" },
    { value: "activity", label: "Activity", content: "" },
  ];

  const panel = (item: { value: string }) => {
    if (item.value === "overview") {
      return (
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          <UIArcProgress
            label="Project completion"
            value={() => doneCount() / MILESTONES.length}
            min={0}
            max={1}
            format={(v: number) => Math.round(v * MILESTONES.length) + " of " + MILESTONES.length + " milestones"}
            style={{ w: "fill", maxW: "fill" }}
          />
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween", wrap: true }}>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
              Northstar unifies dashboards, projects and reporting into one workspace.
            </Text>
            <Row style={{ gap: 4, align: "center" }}>
              {TEAM.slice(0, 3).map((name) => (
                <UIArcAvatar key={name} name={name} size="small" />
              ))}
              <Badge tone="info" size="small">4 owners</Badge>
            </Row>
          </Row>
          <Row style={{ w: "fill", minW: 0, gap: 10, wrap: true }}>
            <StatTile label="Milestones" value={() => `${doneCount()} / ${MILESTONES.length}`} hint="Two remaining" />
            <StatTile label="Open tasks" value="18" hint="6 in review" />
            <StatTile label="Target ship" value="Aug 14" hint="23 days remaining" />
          </Row>
        </Column>
      );
    }
    if (item.value === "milestones") {
      return (
        <Column style={{ w: "fill", minW: 0, gap: 6 }}>
          {MILESTONES.map((milestone) => (
            <Row
              key={milestone.id}
              style={() => ({
                w: "fill",
                minW: 0,
                p: 9,
                radius: 10,
                borderWidth: 1,
                borderColor: checks.get()[milestone.id] ? t().accentBorder : t().borderSubtle,
                bg: checks.get()[milestone.id] ? t().accentSubtle : t().surfaceMuted,
                align: "center",
                animate: { colors: true },
              })}
            >
              <UIArcCheckbox
                label={milestone.title}
                checked={() => Boolean(checks.get()[milestone.id])}
                onChange={(checked: boolean) => {
                  checks.update((prev) => ({ ...prev, [milestone.id]: checked }));
                }}
              />
            </Row>
          ))}
        </Column>
      );
    }
    return (
      <Column style={{ w: "fill", minW: 0, gap: 8 }}>
        {ACTIVITY.map((item) => (
          <Inset key={item.id} style={() => ({ gap: 4, p: 9 })}>
            <Row style={{ w: "fill", minW: 0, gap: 8, align: "center" }}>
              <UIArcAvatar name={item.who} size="small" />
              <Column style={{ minW: 0, gap: 1, grow: 1 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: false })}>
                  {item.who}
                </Text>
                <Text style={() => ({ fg: t().textSecondary, fontSize: 11, lineHeight: 1.4, noWrap: false })}>
                  {item.action}
                </Text>
              </Column>
              <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true, shrink: 0 })}>
                {item.when}
              </Text>
            </Row>
          </Inset>
        ))}
      </Column>
    );
  };

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="Northstar redesign"
      subtitle="Project overview"
      badge="On track"
      trailing={<Badge tone="success" size="small">Sprint 12</Badge>}
    >
      <UIArcTabs
        label="Project sections"
        tabs={tabs}
        value={tab}
        renderPanel={panel}
        style={{ w: "fill" }}
      />
      <Separator />
      <Row style={{ w: "fill", minW: 0, gap: 10, wrap: true }}>
        <LabelValue label="Project owner" value="Maya Chen" />
        <LabelValue label="Budget" value="$48,000" />
        <LabelValue label="Last updated" value="8 minutes ago" />
      </Row>
      <SectionHeader
        title="Team"
        subtitle="Core contributors across design, engineering and ops"
        trailing={<Badge tone="neutral" size="small">4 members</Badge>}
      />
    </ScreenFrame>
  );
}
