import { ProjectOverviewScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Project workspace combining live milestone completion, interactive task checkboxes, Timeline, and team roster.",
    keywords: "project overview tidewater tasks milestones progress checkbox timeline team",
    whenToUse: [
      "Present executive project status, live milestone progress bars, interactive task checklists, and team ownership in one view.",
    ],
    code: `kit.Scaffold(kit.ScaffoldOptions{
\tEmbedded:     true,
\tSidebarWidth: ui.NewSignal[float32](184),
\tSidebar:      func() { kit.SidebarWith(nav, "Workspace projects", kit.SidebarOptions{Borderless: true}, sidebarFn) },
\tTitleBar:     kit.TitleBarOptions{Embedded: true, Leading: breadcrumbFn, Trailing: actionsFn},
\tContent:      func() { kit.ProgressWith(completionRatio, kit.ProgressOptions{Label: "Complete", ShowValue: true}); kit.Timeline(events, kit.TimelineOptions{}) },
})`,
    api: [],
    keyboard: [],
    accessibility: "Tidewater project workspace with sidebar projects, project health select, overview/tasks/activity segmented tabs, interactive milestone checkboxes, activity timeline and team roster.",
    related: ["Kanban board", "Gantt timeline", "Week calendar"],
  },
  () => <ProjectOverviewScreen />
);
