import { GanttTimelineScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Project roadmap application with horizontal GPU FadeEdges timeline, zoom scale switcher, Timeline/List toggle, and task schedule Drawer.",
    keywords: "gantt timeline roadmap schedule dependencies milestones drawer",
    whenToUse: [
      "Coordinate multi-week engineering milestones, task dependencies, and schedule adjustments across projects.",
    ],
    code: `galleryHorizontalScroll("Gantt timeline grid", s.Palette.Background, barsFn)
kit.Drawer(drawerOpen, kit.ModalOptions{Title: "Task schedule"}, editorFn)`,
    api: [],
    keyboard: [],
    accessibility: "Roadmap app with active roadmap sidebar, Days/Weeks/Months zoom and Timeline/List view switchers, horizontal schedule lanes, task schedule drawer and new task dialog.",
    related: ["Kanban board", "Project overview", "Week calendar"],
  },
  () => <GanttTimelineScreen />
);
