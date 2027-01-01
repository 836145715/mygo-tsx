import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessTaskCenter, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Track background tasks in an anchored activity panel.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessTaskCenter } from "mygoui-tsx";',
    "",
    "const tasks = signal([",
    '  { id: "build", title: "Build pipeline", status: "running", progress: 62 },',
    "]);",
    "",
    '<HeadlessTaskCenter tasks={tasks} title="Background tasks" triggerLabel="Tasks" />',
  ].join("\n"),
  api: [
    { name: "tasks", type: "Reactive<TaskItem[]>", defaultValue: "[]", description: "Task rows with title, description, status and progress." },
    { name: "title / triggerLabel", type: "Reactive<string>", defaultValue: "Tasks", description: "Panel heading and trigger caption." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls panel visibility." },
    { name: "placement / align / offset", type: '"bottom"|"top" / "start"|"end" / number', defaultValue: "bottom / start / 8", description: "Absolute panel placement around the trigger." },
    { name: "renderTask", type: "(task) => unknown", defaultValue: "text rows", description: "Customize each task row (progress bars, actions)." },
    { name: "emptyText", type: "Reactive<string>", defaultValue: "No tasks", description: "Shown when the task list is empty." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Toggle the task panel from its trigger (consumed via G25)." },
    { keys: "Escape", description: "Close the panel and restore trigger focus." },
    { keys: "Enter / Space", description: "Activate the close button or custom row actions." },
  ],
  accessibility: "The trigger is a focusable role=button with aria-expanded and a count hint; the panel is role=dialog named by its title containing role=list/listitem rows. Escape is consumed through G25 keydown and outside presses close through a hidden backdrop.",
  related: ["Floating Panel", "Quick Preview", "Toast"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, bodyStyle, stateStyle } = previewContext(app);
  const open = signal(false);
  const tasks = signal([
    { id: "build", title: "Build pipeline", description: "Compiling 128 modules", status: "running", progress: 62 },
    { id: "deploy", title: "Deploy preview", description: "Waiting for approval", status: "queued", progress: 0 },
    { id: "lint", title: "Lint check", description: "No issues found", status: "done", progress: 100 },
  ]);
  const completeBuild = () => {
    tasks.set(
      tasks.get().map((task) =>
        task.id === "build" ? { ...task, status: "done", progress: 100, description: "Build complete" } : task
      )
    );
  };
  const resetTasks = () => {
    tasks.set([
      { id: "build", title: "Build pipeline", description: "Compiling 128 modules", status: "running", progress: 62 },
      { id: "deploy", title: "Deploy preview", description: "Waiting for approval", status: "queued", progress: 0 },
      { id: "lint", title: "Lint check", description: "No issues found", status: "done", progress: 100 },
    ]);
  };
  return (
    <Column style={{ w: "fill", maxW: 520, gap: 10, align: "start" }}>
      <HeadlessTaskCenter
        tasks={tasks}
        title="Background tasks"
        triggerLabel="Tasks"
        open={open}
        showClose
        closeLabel="Close tasks"
        style={() => ({ position: "relative", w: "fit", zIndex: 30 })}
        triggerStyle={() => ({
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: "fit",
          h: 36,
          minH: 36,
          px: 12,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          fontSize: 14,
          fontWeight: 500,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        panelStyle={() => ({
          position: "absolute",
          left: 0,
          top: 44,
          zIndex: 20,
          w: 330,
          p: 12,
          gap: 8,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          shadow: t().shadows.floating,
        })}
        titleStyle={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, grow: 1, noWrap: true })}
        closeStyle={() => ({
          w: "fit",
          h: 26,
          minH: 26,
          px: 8,
          radius: 7,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          fontSize: 12,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        listStyle={() => ({ w: "fill", minW: 0, gap: 6 })}
        itemStyle={() => ({
          w: "fill",
          minW: 0,
          p: 9,
          gap: 4,
          radius: 9,
          bg: t().surfaceMuted,
        })}
        itemTitleStyle={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}
        itemDescriptionStyle={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}
        itemStatusStyle={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}
        emptyStyle={() => ({ fg: t().textMuted, fontSize: 13, px: 8, py: 10 })}
      >
        <Text style={bodyStyle}>{() => "Tasks update reactively while the panel is open."}</Text>
      </HeadlessTaskCenter>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Complete build" text="Complete build" variant="secondary" size="small" onClick={completeBuild} />
        <UIArcButton label="Reset tasks" text="Reset tasks" variant="ghost" size="small" onClick={resetTasks} />
      </Row>
      <Text style={stateStyle}>
        {() => "tasks: " + tasks.get().length + " / panel: " + (open.get() ? "open" : "closed") + " / build: " + (tasks.get()[0]?.status || "none")}
      </Text>
    </Column>
  );
});
