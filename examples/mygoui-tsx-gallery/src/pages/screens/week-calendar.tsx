import { WeekCalendarScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Work-week calendar with day columns, selectable events and week navigation.",
    code: "import { WeekCalendarScreen } from \"mygoui-tsx\";\n\n<WeekCalendarScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "week / selected event", type: "internal signals", defaultValue: "Mar 16 – 20, 2026", description: "Prev/Next/Today shift the week; selecting an event shows details." },
    ],
    keyboard: [
    { keys: "Arrow keys", description: "Move focus across day selector." },
    { keys: "Enter / Space", description: "Select an event or week navigation button." },
    ],
    accessibility: "Events are named buttons with time and title text; the detail pane repeats day, time and week as labels.",
    related: ["Gantt timeline", "Inbox triage", "UIArc Toggle group"],
  },
  () => <WeekCalendarScreen />
);