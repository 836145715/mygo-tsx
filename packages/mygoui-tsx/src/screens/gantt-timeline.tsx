import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  DynamicBadge,
  Inset,
  LabelValue,
  SectionHeader,
  SelectableRow,
  useCompositionView,
} from "../blocks/shared";
import { ScreenFrame } from "./shared";

export interface GanttTimelineScreenProps extends CompositionBaseProps {}

interface GanttTask {
  id: string;
  title: string;
  owner: string;
  start: number;
  span: number;
  progress: number;
}

const WEEKS = ["W1", "W2", "W3", "W4", "W5", "W6"];
const INITIAL: GanttTask[] = [
  { id: "g1", title: "Design tokens", owner: "Priya Nair", start: 0, span: 2, progress: 100 },
  { id: "g2", title: "API groundwork", owner: "Jonas Weber", start: 1, span: 3, progress: 80 },
  { id: "g3", title: "Dashboard build", owner: "Maya Chen", start: 2, span: 2, progress: 45 },
  { id: "g4", title: "Beta launch", owner: "Devon Ruiz", start: 4, span: 2, progress: 10 },
];

export function GanttTimelineScreen(props: GanttTimelineScreenProps = {}) {
  const { t, compact } = useCompositionView();
  const tasks = signal<GanttTask[]>(INITIAL);
  const selectedId = signal("g3");
  const zoom = signal("Week");
  const status = signal("Select a task row to inspect its timeline");
  const active = () => tasks.get().find((task) => task.id === selectedId.get()) || tasks.get()[0];
  const advance = () => {
    const task = active();
    if (!task) return;
    const next = Math.min(100, task.progress + 20);
    tasks.update((list) =>
      list.map((item) => (item.id === task.id ? { ...item, progress: next } : item))
    );
    status.set(`${task.title} advanced to ${next}% complete`);
  };

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="Atlas rollout"
      subtitle="Gantt timeline · six-week plan"
      badge="6 weeks"
      trailing={
        <UIArcToggleGroup
          label="Timeline zoom"
          items={[
            { value: "Week", label: "Week" },
            { value: "Month", label: "Month" },
          ]}
          value={zoom}
          style={{ w: "fit" }}
        />
      }
    >
      <Column style={{ w: "fill", minW: 0, gap: 6 }}>
        <Row style={{ w: "fill", minW: 0, gap: 6, align: "center" }}>
          <Text style={() => ({ w: compact() ? 100 : 160, shrink: 0, fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            TASK
          </Text>
          <Row style={{ grow: 1, minW: 0, gap: 2 }}>
            <For each={() => WEEKS} key={(week: string) => week}>
              {(week: string) => (
                <Text
                  style={() => ({
                    grow: 1,
                    minW: 0,
                    fg: t().textMuted,
                    fontSize: 10,
                    fontWeight: 500,
                    fontFeatures: "tnum",
                    noWrap: true,
                  })}
                >
                  {() => (zoom.get() === "Week" ? week : week.replace("W", "M"))}
                </Text>
              )}
            </For>
          </Row>
        </Row>
        <For each={() => tasks.get()} key={(task: GanttTask) => task.id + ":" + task.progress}>
          {(task: GanttTask) => (
            <SelectableRow
              label={`gantt-${task.title}`}
              active={() => selectedId.get() === task.id}
              onClick={() => {
                selectedId.set(task.id);
                status.set(`Selected ${task.title} · ${task.progress}% complete`);
              }}
              padding={7}
            >
              <Row style={{ w: "fill", minW: 0, gap: 6, align: "center" }}>
                <Column style={() => ({ w: compact() ? 100 : 160, shrink: 0, gap: 1 })}>
                  <Text style={{ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true }}>
                    {task.title}
                  </Text>
                  <Text style={{ fg: t().textMuted, fontSize: 10, noWrap: true }}>
                    {task.owner}
                  </Text>
                </Column>
                <Row style={{ grow: 1, minW: 0, gap: 2 }}>
                  <For each={() => [0, 1, 2, 3, 4, 5]} key={(n: number) => n}>
                    {(week: number) => {
                      const inRange = week >= task.start && week < task.start + task.span;
                      return (
                        <Row
                          style={() => ({
                            grow: 1,
                            minW: 0,
                            h: 12,
                            radius: 3,
                            bg: inRange ? t().accent : t().surfaceHover,
                            opacity: inRange ? 0.55 + task.progress / 220 : 1,
                            animate: { colors: true },
                          })}
                        />
                      );
                    }}
                  </For>
                </Row>
                <Badge tone={task.progress >= 100 ? "success" : task.progress >= 50 ? "info" : "warning"} size="small">
                  {task.progress + "%"}
                </Badge>
              </Row>
            </SelectableRow>
          )}
        </For>
      </Column>
      <Separator />
      <Inset style={() => ({ gap: 8 })}>
        <SectionHeader
          title={() => active()?.title || "No task selected"}
          subtitle={() => (active() ? `Owner: ${active().owner}` : "Select a row above")}
          trailing={
            <DynamicBadge tone={() => ((active()?.progress || 0) >= 100 ? "success" : "info")} size="small">
              {() => ((active()?.progress || 0) >= 100 ? "Complete" : "In progress")}
            </DynamicBadge>
          }
        />
        <Row style={{ w: "fill", minW: 0, gap: 10, wrap: true }}>
          <LabelValue label="Start" value={() => "Week " + ((active()?.start || 0) + 1)} />
          <LabelValue label="Duration" value={() => (active()?.span || 0) + " weeks"} />
          <LabelValue label="Progress" value={() => (active()?.progress || 0) + "%"} />
        </Row>
        <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
          <UIArcButton label="Advance task progress" text="Advance progress" variant="secondary" size="small" onClick={advance} />
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
            {() => status.get()}
          </Text>
        </Row>
      </Inset>
    </ScreenFrame>
  );
}
