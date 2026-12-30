import { ProjectOverviewScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Project hub with Overview, Milestones and Activity tabs, progress and interactive checklist.",
    code: "import { ProjectOverviewScreen } from \"mygoui-tsx\";\n\n<ProjectOverviewScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "tab / milestones", type: "UIArcTabs + signals", defaultValue: "Overview", description: "Switch sections; checking milestones updates progress." },
    ],
    keyboard: [
    { keys: "Left / Right", description: "Move focus between project tabs." },
    { keys: "Enter / Space", description: "Select tab or toggle a milestone checkbox." },
    ],
    accessibility: "Tabs expose role=tab with selected state and named panels; milestones are labelled checkboxes.",
    related: ["Kanban board", "Gantt timeline", "UIArc Tabs"],
  },
  () => <ProjectOverviewScreen />
);