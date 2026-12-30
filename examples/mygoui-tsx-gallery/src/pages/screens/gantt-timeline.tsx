import { GanttTimelineScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Six-week gantt timeline with selectable task rows, zoom toggle and progress advancement.",
    code: "import { GanttTimelineScreen } from \"mygoui-tsx\";\n\n<GanttTimelineScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "selected task / progress", type: "internal signals", defaultValue: "Dashboard build", description: "Select a row and advance its progress." },
    ],
    keyboard: [
    { keys: "Tab / Enter", description: "Focus and select a task row or Advance progress." },
    { keys: "Arrow keys", description: "Switch Week / Month zoom." },
    ],
    accessibility: "Rows are named buttons with visible owner and percent; detail pane repeats values as labelled text.",
    related: ["Kanban board", "Project overview", "Week calendar"],
  },
  () => <GanttTimelineScreen />
);