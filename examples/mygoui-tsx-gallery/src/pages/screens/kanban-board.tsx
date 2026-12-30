import { KanbanBoardScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Kanban board with Backlog, In progress and Done columns; clicking a card advances it.",
    code: "import { KanbanBoardScreen } from \"mygoui-tsx\";\n\n<KanbanBoardScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "tasks / scope", type: "internal signals", defaultValue: "5 tasks / All", description: "Cards move between columns; Add task appends a Backlog item." },
    ],
    keyboard: [
    { keys: "Tab / Enter", description: "Focus and activate task cards, Add task and scope toggle." },
    { keys: "Space", description: "Activate focused buttons." },
    ],
    accessibility: "Each card button includes the task title and action; counts appear as text; scope filter is a named toggle group.",
    related: ["Project overview", "Gantt timeline", "UIArc Button"],
  },
  () => <KanbanBoardScreen />
);