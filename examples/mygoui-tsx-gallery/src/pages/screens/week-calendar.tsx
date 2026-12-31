import { WeekCalendarScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Desktop scheduling workspace with mini Calendar picker, calendar layer toggles, 5-day time grid, RSVP drawer, and event creation dialog.",
    keywords: "week calendar schedule meetings time grid rsvp dialog calendar",
    whenToUse: [
      "Present multi-day team schedules with layer filtering, inline event creation, and invitation responses.",
    ],
    code: `kit.Calendar(selectedDate, "Jump to date")
kit.Drawer(eventDrawerOpen, kit.ModalOptions{Title: "Event details"}, detailFn)
kit.Dialog(newEventOpen, kit.ModalOptions{Title: "New event"}, formFn)`,
    api: [],
    keyboard: [],
    accessibility: "Calendar workspace with mini month calendar, calendar layer checkboxes, Week/Agenda views, 5-day time grid with schedule slots, event details drawer and new event dialog.",
    related: ["Gantt timeline", "Project overview", "UIArc Calendar"],
  },
  () => <WeekCalendarScreen />
);
