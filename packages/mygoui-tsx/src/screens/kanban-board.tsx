import { Column, For, Grid, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcButton } from "../uiarc/button";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  Inset,
  useCompositionView,
} from "../blocks/shared";
import { ScreenFrame } from "./shared";

export interface KanbanBoardScreenProps extends CompositionBaseProps {}

type ColumnId = "Backlog" | "In progress" | "Done";
type TaskTone = "neutral" | "info" | "success" | "warning" | "violet";

interface Task {
  id: string;
  title: string;
  tag: string;
  tone: TaskTone;
  status: ColumnId;
  owner: string;
  mine: boolean;
}

const COLUMNS: ColumnId[] = ["Backlog", "In progress", "Done"];
const NEXT: Record<ColumnId, ColumnId> = {
  Backlog: "In progress",
  "In progress": "Done",
  Done: "Backlog",
};
const INITIAL: Task[] = [
  { id: "t1", title: "Draft launch checklist", tag: "Ops", tone: "info", status: "Backlog", owner: "Maya Chen", mine: true },
  { id: "t2", title: "Update pricing page copy", tag: "Content", tone: "violet", status: "Backlog", owner: "Devon Ruiz", mine: false },
  { id: "t3", title: "QA responsive gallery", tag: "QA", tone: "warning", status: "In progress", owner: "Priya Nair", mine: true },
  { id: "t4", title: "Wire billing webhook retries", tag: "API", tone: "info", status: "In progress", owner: "Jonas Weber", mine: false },
  { id: "t5", title: "Publish migration guide", tag: "Docs", tone: "success", status: "Done", owner: "Maya Chen", mine: true },
];
const SAMPLE_TITLES = ["Review empty states", "Polish theme tokens", "Capture gallery screenshots"];

export function KanbanBoardScreen(props: KanbanBoardScreenProps = {}) {
  const { t, compact } = useCompositionView();
  const tasks = signal<Task[]>(INITIAL);
  const scope = signal("All");
  const status = signal("Click any card to move it to the next column");
  const sampleIndex = signal(0);
  const visible = (column: ColumnId) =>
    tasks.get().filter((task) => task.status === column && (scope.get() === "All" || task.mine));
  const move = (task: Task) => {
    const next = NEXT[task.status];
    tasks.update((list) =>
      list.map((item) => (item.id === task.id ? { ...item, status: next } : item))
    );
    status.set(`Moved “${task.title}” to ${next}`);
  };
  const addTask = () => {
    const idx = sampleIndex.get() % SAMPLE_TITLES.length;
    sampleIndex.set(sampleIndex.get() + 1);
    const id = "t" + (tasks.get().length + 1);
    tasks.update((list) => [
      ...list,
      {
        id,
        title: SAMPLE_TITLES[idx],
        tag: "New",
        tone: "violet",
        status: "Backlog",
        owner: "You",
        mine: true,
      },
    ]);
    status.set(`Added “${SAMPLE_TITLES[idx]}” to Backlog`);
  };

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="Product launch"
      subtitle="Kanban board · Q3 release"
      badge="5 tasks"
      trailing={
        <Row style={{ gap: 6, align: "center", wrap: true }}>
          <UIArcToggleGroup
            label="Board scope"
            items={[
              { value: "All", label: "All" },
              { value: "Mine", label: "Mine" },
            ]}
            value={scope}
            style={{ w: "fit" }}
          />
          <UIArcButton label="Add task" text="Add task" variant="primary" size="small" onClick={addTask} />
        </Row>
      }
    >
      <Grid columns={() => (compact() ? 1 : 3)} style={{ w: "fill", minW: 0, gap: 10 }}>
        <For each={() => COLUMNS} key={(col: ColumnId) => col}>
          {(column: ColumnId) => (
            <Inset style={() => ({ gap: 8, p: 8 })}>
              <Row style={{ w: "fill", minW: 0, gap: 6, align: "center", justify: "spaceBetween" }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 600, noWrap: true })}>
                  {column}
                </Text>
                <Badge tone="neutral" size="small">{() => String(visible(column).length)}</Badge>
              </Row>
              <For
                each={() => visible(column)}
                key={(task: Task) => task.id + ":" + task.status + ":" + scope.get()}
              >
                {(task: Task) => (
                  <Column
                    style={() => ({
                      w: "fill",
                      minW: 0,
                    })}
                  >
                    <UIArcButton
                      label={`task-${task.title}`}
                      variant="secondary"
                      size="small"
                      style={() => ({
                        w: "fill",
                        minW: 0,
                        h: "fit",
                        direction: "vertical",
                        align: "start",
                        justify: "start",
                        p: 9,
                        gap: 6,
                        radius: 10,
                        bg: t().surface,
                        borderColor: t().border,
                      })}
                      onClick={() => move(task)}
                    >
                      <Column style={{ w: "fill", minW: 0, gap: 5 }}>
                        <Row style={{ w: "fill", minW: 0, gap: 6, align: "center", justify: "spaceBetween" }}>
                          <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: false, grow: 1, minW: 0 })}>
                            {task.title}
                          </Text>
                          <Badge tone={task.tone} size="small">{task.tag}</Badge>
                        </Row>
                        <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>
                          {task.owner} · click to move
                        </Text>
                      </Column>
                    </UIArcButton>
                  </Column>
                )}
              </For>
              <Text style={() => ({ fg: t().textMuted, fontSize: 10, lineHeight: 1.4, noWrap: false })}>
                {() => (column === "Done" ? "Click a card to reopen it." : "Click a card to advance it.")}
              </Text>
            </Inset>
          )}
        </For>
      </Grid>
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
          {() => status.get()}
        </Text>
      </Row>
    </ScreenFrame>
  );
}
