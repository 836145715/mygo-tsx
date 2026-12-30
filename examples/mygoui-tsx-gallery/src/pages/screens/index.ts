import metricsDashboard from "./metrics-dashboard";
import marketTerminal from "./market-terminal";
import kanbanBoard from "./kanban-board";
import projectOverview from "./project-overview";
import ganttTimeline from "./gantt-timeline";
import weekCalendar from "./week-calendar";
import inboxTriage from "./inbox-triage";
import helpCenter from "./help-center";
import teamDirectory from "./team-directory";
import aiWorkbench from "./ai-workbench";
import desktopSettings from "./desktop-settings";
import invoiceStudio from "./invoice-studio";

export const SCREEN_PAGES: Record<string, import("../controls/types").ControlPageModule> = {
  "metrics-dashboard": metricsDashboard,
  "market-terminal": marketTerminal,
  "kanban-board": kanbanBoard,
  "project-overview": projectOverview,
  "gantt-timeline": ganttTimeline,
  "week-calendar": weekCalendar,
  "inbox-triage": inboxTriage,
  "help-center": helpCenter,
  "team-directory": teamDirectory,
  "ai-workbench": aiWorkbench,
  "desktop-settings": desktopSettings,
  "invoice-studio": invoiceStudio,
};