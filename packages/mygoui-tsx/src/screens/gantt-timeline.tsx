import { Box, ButtonBase, Column, For, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { UIArcDataTable } from "../uiarc/data-table";
import { UIArcField } from "../uiarc/field";
import { UIArcSlider } from "../uiarc/slider";
import { Badge } from "../components/badge";
import { alpha } from "../theme";
import {
  DialogButton,
  FieldError,
  KeyValue,
  PropertyList,
  ScreenDialog,
  ScreenDrawer,
  ScreenField,
  ScreenSelectField,
  ScreenShell,
  SegmentedControl,
  Separator,
  SidebarHeading,
  SidebarItem,
  StatCard,
  TitleButton,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";

export interface GanttTimelineScreenProps extends CompositionBaseProps {}

interface GanttTask {
  id: string;
  project: string;
  title: string;
  owner: string;
  startW: number;
  spanW: number;
  progress: number;
  dep: string;
  status: string;
}

const INITIAL_TASKS: GanttTask[] = [
  { id: "g-1", project: "Checkout v3", title: "Express Apple Pay token bridge", owner: "Maya Lin", startW: 0, spanW: 3, progress: 100, dep: "—", status: "Done" },
  { id: "g-2", project: "Checkout v3", title: "Idempotency key middleware v3", owner: "Liam Chen", startW: 1, spanW: 3, progress: 75, dep: "g-1", status: "On track" },
  { id: "g-3", project: "Checkout v3", title: "3DS2 challenge fallback flow", owner: "Elena Vance", startW: 3, spanW: 3, progress: 45, dep: "g-2", status: "At risk" },
  { id: "g-4", project: "Checkout v3", title: "Load test 12k RPS canary", owner: "Samir Patel", startW: 5, spanW: 2, progress: 15, dep: "g-3", status: "On track" },
  { id: "g-5", project: "iOS 4.2", title: "SwiftUI sheet transition polish", owner: "Noah Kim", startW: 0, spanW: 2, progress: 100, dep: "—", status: "Done" },
  { id: "g-6", project: "iOS 4.2", title: "Passkey sign-in biometrics", owner: "Maya Lin", startW: 2, spanW: 3, progress: 60, dep: "g-5", status: "On track" },
  { id: "g-7", project: "iOS 4.2", title: "TestFlight external beta", owner: "Elena Vance", startW: 5, spanW: 2, progress: 0, dep: "g-6", status: "On track" },
  { id: "g-8", project: "Platform Q4", title: "Zero-downtime shard rebalance", owner: "Samir Patel", startW: 1, spanW: 4, progress: 55, dep: "—", status: "At risk" },
  { id: "g-9", project: "Platform Q4", title: "OpenTelemetry span compression", owner: "Liam Chen", startW: 4, spanW: 3, progress: 30, dep: "g-8", status: "On track" },
];

const OWNERS = ["Maya Lin", "Liam Chen", "Elena Vance", "Samir Patel"];

function colHeadersFor(zoom: number): string[] {
  if (zoom === 0) return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon+"];
  if (zoom === 2) return ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May"];
  return ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8"];
}

/** Source gantt timeline: Roadmap app (screens_operations.go). */
export function GanttTimelineScreen(props: GanttTimelineScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const nav = signal("Checkout v3");
  const collapsed = signal(false);
  const zoomMode = signal(1);
  const viewMode = signal(0);
  const drawerOpen = signal(false);
  const newTaskOpen = signal(false);
  const selectedTaskID = signal("g-1");
  const draftTitle = signal("");
  const draftOwner = signal("Maya Lin");
  const draftErr = signal("");
  const tasks = signal<GanttTask[]>(INITIAL_TASKS);
  let nextTaskSeq = 10;

  const projectTaskIDs = (): string[] =>
    tasks.get().filter((task) => task.project === nav.get()).map((task) => task.id);
  const findTask = (id: string): GanttTask | undefined => tasks.get().find((task) => task.id === id);
  const updateTask = (id: string, fn: (task: GanttTask) => void) => {
    tasks.set(
      tasks.get().map((task) => {
        if (task.id !== id) return task;
        const copy = { ...task };
        fn(copy);
        return copy;
      })
    );
  };
  const projectTasks = (): GanttTask[] => tasks.get().filter((task) => task.project === nav.get());
  const avgCompletion = (): string => {
    const list = projectTasks();
    if (list.length === 0) return "0%";
    const sum = list.reduce((acc, task) => acc + task.progress, 0);
    return `${Math.round(sum / list.length)}%`;
  };
  const atRiskCount = (): number => projectTasks().filter((task) => task.status === "At risk").length;

  return (
    <>
      <ScreenShell
        label={props.label}
        style={props.style}
        height={660}
        sidebarWidth={188}
        collapseSignal={collapsed}
        toggleLabel="Toggle roadmap sidebar"
        brandIcon="GanttChart"
        brandName="Roadmap"
        scrollContent
        scrollLabel="Gantt workspace"
        contentPadding={0}
        contentGap={0}
        toasts={toasts}
        sidebarFooter={
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
            {() => `${projectTaskIDs().length} milestones`}
          </Text>
        }
        titleLeading={
          <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
            {() => nav.get()}
          </Text>
        }
        trailing={
          <>
            <SegmentedControl label="Timeline scale" items={["Days", "Weeks", "Months"]} value={zoomMode} />
            <SegmentedControl label="View mode" items={["Timeline", "List"]} value={viewMode} />
            <TitleButton
              text="New task"
              variant="primary"
              onClick={() => {
                draftTitle.set("");
                draftErr.set("");
                newTaskOpen.set(true);
              }}
            />
          </>
        }
        sidebar={
          <>
            <SidebarHeading text="Active roadmaps" />
            <SidebarItem label="Checkout v3" icon="CreditCard" active={() => nav.get() === "Checkout v3"} onClick={() => nav.set("Checkout v3")} />
            <SidebarItem label="iOS 4.2" icon="Smartphone" active={() => nav.get() === "iOS 4.2"} onClick={() => nav.set("iOS 4.2")} />
            <SidebarItem label="Platform Q4" icon="Server" active={() => nav.get() === "Platform Q4"} onClick={() => nav.set("Platform Q4")} />
          </>
        }
        content={
          <Column style={{ w: "fill", minW: 0, p: 14, px: 16, gap: 12 }}>
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, gap: 12 }}>
              <StatCard label="Tasks in scope" value={() => String(projectTaskIDs().length)} caption="Click any bar to adjust schedule" basis={160} />
              <StatCard label="Avg completion" value={avgCompletion} caption="Weighted by active tasks" basis={160} />
              <StatCard label="At risk" value={() => String(atRiskCount())} caption="Flagged dependencies" basis={160} />
            </Row>

            <Show when={() => viewMode.get() === 1}>
              <GanttList tasks={projectTasks} onEdit={(id) => {
                selectedTaskID.set(id);
                drawerOpen.set(true);
              }} findTask={findTask} />
            </Show>

            <Show when={() => viewMode.get() === 0}>
              <ScrollView
                label="Gantt schedule lanes"
                keepScrollbars={false}
                style={() => ({ w: "fill", minW: 0, overflow: "scrollX" })}
              >
                <Column
                  style={() => ({
                    minW: 680,
                    w: "fill",
                    radius: 12,
                    borderWidth: 1,
                    borderColor: t().border,
                    bg: t().surface,
                    overflow: "clip",
                    gap: 0,
                  })}
                >
                  <Row
                    style={() => ({
                      w: "fill",
                      direction: "horizontal",
                      align: "center",
                      p: 8,
                      px: 12,
                      gap: 8,
                      bg: t().surfaceMuted,
                    })}
                  >
                    <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontWeight: 500, w: 196, shrink: 0, noWrap: true })}>
                      Deliverable
                    </Text>
                    <For each={() => colHeadersFor(zoomMode.get())} key={(h: string, i: number) => i + ":" + h}>
                      {(h: string, i: number) => (
                        <Row style={{ direction: "horizontal", justify: "center", grow: 1, minW: 0 }}>
                          <Text
                            style={() => ({
                              fg: i === 2 ? t().accent : t().textMuted,
                              fontSize: 12,
                              fontWeight: 500,
                              noWrap: true,
                            })}
                          >
                            {h}
                          </Text>
                        </Row>
                      )}
                    </For>
                  </Row>
                  <Separator />
                  <For each={() => projectTasks()} key={(task: GanttTask) => task.id}>
                    {(initial: GanttTask) => {
                      const live = () => findTask(initial.id) || initial;
                      const leadPad = () => Math.max(0, live().startW);
                      const barSpan = () => Math.max(1, live().spanW);
                      const tailPad = () => Math.max(0, 8 - live().startW - live().spanW);
                      return (
                        <Column style={{ w: "fill", minW: 0, gap: 0 }}>
                          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", p: 8, px: 12, gap: 8 }}>
                            <Column style={{ w: 196, minW: 196, shrink: 0, gap: 2 }}>
                              <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                                {initial.title}
                              </Text>
                              <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                                {initial.owner}
                              </Text>
                            </Column>
                            <Row style={{ direction: "horizontal", align: "center", grow: 1, minW: 0, h: 30, gap: 0 }}>
                              {leadPad() > 0 ? <Box style={{ grow: leadPad(), minW: 0 }} /> : null}
                              <ButtonBase
                                role="button"
                                label={"Inspect " + initial.title}
                                onClick={() => {
                                  selectedTaskID.set(initial.id);
                                  drawerOpen.set(true);
                                }}
                                style={() => {
                                  const cur = live();
                                  let bg = alpha(t().accent, 0.18);
                                  let bd = alpha(t().accent, 0.55);
                                  if (cur.status === "At risk") {
                                    bg = alpha(t().warning, 0.2);
                                    bd = t().warning;
                                  } else if (cur.status === "Done") {
                                    bg = alpha(t().success, 0.2);
                                    bd = t().success;
                                  }
                                  return {
                                    direction: "horizontal",
                                    align: "center",
                                    justify: "center",
                                    h: 26,
                                    minH: 26,
                                    radius: 7,
                                    borderWidth: 1,
                                    borderColor: bd,
                                    bg,
                                    overflow: "clip",
                                    cursor: "pointer",
                                    px: 8,
                                    grow: barSpan(),
                                    minW: 0,
                                  };
                                }}
                              >
                                <Text style={() => ({ fg: t().foreground, fontSize: 11, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                                  {() => `${Math.round(live().progress)}%`}
                                </Text>
                              </ButtonBase>
                              {tailPad() > 0 ? <Box style={{ grow: tailPad(), minW: 0 }} /> : null}
                            </Row>
                          </Row>
                          <Separator />
                        </Column>
                      );
                    }}
                  </For>
                </Column>
              </ScrollView>
            </Show>
          </Column>
        }
      />

      <ScreenDrawer open={drawerOpen} title="Task schedule" label="Task schedule drawer" width={380}>
        <For
          each={() => {
            const task = findTask(selectedTaskID.get());
            if (!task) return [""];
            return [`${task.id}:${task.startW}:${task.spanW}:${Math.round(task.progress)}:${task.status}`];
          }}
          key={(k: string) => k}
        >
          {(_k: string) => (
            <TaskScheduleEditor
              task={findTask(selectedTaskID.get())}
              onShift={(delta) => {
                const task = findTask(selectedTaskID.get());
                if (!task) return;
                updateTask(task.id, (gt) => {
                  if (delta < 0 && gt.startW > 0) gt.startW -= 1;
                  if (delta > 0 && gt.startW + gt.spanW < 8) gt.startW += 1;
                });
              }}
              onApply={(progress, status) => {
                const task = findTask(selectedTaskID.get());
                if (!task) return;
                updateTask(task.id, (gt) => {
                  gt.progress = progress;
                  gt.status = status;
                });
                drawerOpen.set(false);
                toasts.push({ title: "Updated " + task.title, tone: "success" });
              }}
            />
          )}
        </For>
      </ScreenDrawer>

      <ScreenDialog
        open={newTaskOpen}
        title="New roadmap task"
        label="New roadmap task dialog"
        width={400}
        footer={
          <>
            <DialogButton text="Cancel" variant="ghost" onClick={() => newTaskOpen.set(false)} />
            <DialogButton
              text="Add task"
              variant="primary"
              onClick={() => {
                const title = draftTitle.get().trim();
                if (title === "") {
                  draftErr.set("Enter a task title.");
                  return;
                }
                nextTaskSeq += 1;
                tasks.set([
                  ...tasks.get(),
                  {
                    id: `g-${nextTaskSeq}`,
                    project: nav.get(),
                    title,
                    owner: draftOwner.get(),
                    startW: 2,
                    spanW: 2,
                    progress: 0,
                    dep: "—",
                    status: "On track",
                  },
                ]);
                newTaskOpen.set(false);
              }}
            />
          </>
        }
      >
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          <ScreenField label="Task title" value={draftTitle} placeholder="API rate limit audit" />
          <ScreenSelectField label="Owner" options={OWNERS} value={draftOwner} />
          <FieldError error={draftErr} />
        </Column>
      </ScreenDialog>
    </>
  );
}

function GanttList(props: {
  tasks: () => GanttTask[];
  onEdit: (id: string) => void;
  findTask: (id: string) => GanttTask | undefined;
}) {
  const { t } = useScreenKit();
  const columns = [
    { id: "task", header: "Task", accessor: (task: GanttTask) => task.title, sortable: true },
    { id: "owner", header: "Owner", accessor: (task: GanttTask) => task.owner, width: 112, sortable: false },
    { id: "window", header: "Window", accessor: (task: GanttTask) => task.startW, width: 88, sortable: false },
    { id: "progress", header: "Progress", accessor: (task: GanttTask) => task.progress, width: 84, align: "end" as const, sortable: false },
    { id: "status", header: "Status", accessor: (task: GanttTask) => task.status, width: 92, sortable: false },
  ];
  return (
    <UIArcDataTable
      label="Roadmap task list"
      columns={columns}
      rows={props.tasks}
      rowKey={(task: GanttTask) => task.id}
      style={() => ({ w: "fill", maxW: "fill", h: 250, radius: 12, borderColor: t().border, bg: t().surface })}
      headerStyle={() => ({ h: 40, minH: 40, bg: t().surfaceMuted, borderWidth: 0 })}
      rowStyle={() => ({ h: 44, minH: 44, borderWidth: 0 })}
      headerCellStyle={() => ({ h: 40, minH: 40, px: 10, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
      cellStyle={() => ({ h: 44, minH: 44, px: 10, fontSize: 12 })}
      renderCell={(col, task: GanttTask) => {
        if (col.id === "task") {
          return (
            <ButtonBase
              role="button"
              label={"Edit " + task.title}
              onClick={() => props.onEdit(task.id)}
              style={{ direction: "horizontal", align: "center", w: "fill", h: "fill", borderWidth: 0, bg: "#00000000", cursor: "pointer" }}
            >
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                {task.title}
              </Text>
            </ButtonBase>
          );
        }
        if (col.id === "owner") {
          return <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>{task.owner}</Text>;
        }
        if (col.id === "window") {
          return (
            <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
              {`W${task.startW + 1}–W${task.startW + task.spanW}`}
            </Text>
          );
        }
        if (col.id === "progress") {
          return (
            <Text style={() => ({ fg: t().foreground, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
              {`${Math.round(task.progress)}%`}
            </Text>
          );
        }
        const tone = task.status === "At risk" ? "warning" : task.status === "On track" ? "sky" : "success";
        return <Badge tone={tone} size="small" pill>{task.status}</Badge>;
      }}
    />
  );
}

function TaskScheduleEditor(props: {
  task: GanttTask | undefined;
  onShift: (delta: number) => void;
  onApply: (progress: number, status: string) => void;
}) {
  const { t } = useScreenKit();
  const task = props.task;
  if (!task) return null;
  const progSig = signal(task.progress);
  const statusSig = signal(task.status);
  return (
    <Column style={{ w: "fill", minW: 0, gap: 12 }}>
      <Text style={() => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, noWrap: false })}>
        {task.title}
      </Text>
      <PropertyList>
        <KeyValue label="Owner" value={task.owner} />
        <Separator />
        <KeyValue label="Window" value={`W${task.startW + 1} – W${task.startW + task.spanW} (${task.spanW}w)`} />
        <Separator />
        <KeyValue label="Dependency" value={task.dep} />
      </PropertyList>
      <UIArcField label="Completion (%)">
        <UIArcSlider
          label="Task completion"
          value={progSig}
          min={0}
          max={100}
          step={5}
          style={{ w: "fill", maxW: "fill", px: 0 }}
        />
      </UIArcField>
      <ScreenSelectField label="Status" options={["On track", "At risk", "Done"]} value={statusSig} />
      <Row style={{ w: "fill", direction: "horizontal", gap: 8, wrap: true }}>
        <UIArcButton
          text="Shift -1w"
          variant="secondary"
          size="small"
          disabled={task.startW <= 0}
          onClick={() => props.onShift(-1)}
          style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
        />
        <UIArcButton
          text="Shift +1w"
          variant="secondary"
          size="small"
          disabled={task.startW + task.spanW >= 8}
          onClick={() => props.onShift(1)}
          style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
        />
      </Row>
      <UIArcButton
        text="Apply changes"
        variant="primary"
        onClick={() => props.onApply(progSig.get(), statusSig.get())}
        style={{ w: "fill" }}
      />
    </Column>
  );
}
