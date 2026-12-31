import { KanbanBoardScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Issue tracker with project navigation, live search and priority filters, column movement, and a New issue dialog.",
    keywords: "kanban board issues larkspur sprint backlog todo progress review dialog",
    whenToUse: [
      "Organize sprint cycles and multi-stage issue workflows where cards move directly between status columns.",
    ],
    code: `kit.Scaffold(kit.ScaffoldOptions{
\tEmbedded:     true,
\tSidebarWidth: ui.NewSignal[float32](184),
\tSidebar:      func() { kit.SidebarWith(nav, "Project navigation", kit.SidebarOptions{Borderless: true}, sidebarFn) },
\tTitleBar:     kit.TitleBarOptions{Embedded: true, Leading: titleFn, Trailing: newIssueBtnFn},
\tContent:      func() { kit.SearchInput(query, kit.InputOptions{Placeholder: "Filter issues..."}) },
})`,
    api: [],
    keyboard: [],
    accessibility: "Larkspur issue tracker with project sidebar, search and priority filter pills, four scrollable columns, issue detail drawer, create issue and share board dialogs.",
    related: ["Project overview", "Gantt timeline", "UIArc Dialog"],
  },
  () => <KanbanBoardScreen />
);
