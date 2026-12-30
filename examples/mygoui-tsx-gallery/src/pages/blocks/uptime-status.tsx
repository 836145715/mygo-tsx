import { UptimeStatusBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Service availability matrix with 30-day clickable status bars, day-level incident inspection, and expandable incident timeline.",
    keywords: "uptime status availability sla timeline incident banner",
    whenToUse: [
      "Communicate live service health, 30-day SLA history, and postmortem incident timelines in status pages or ops consoles.",
    ],
    code: `kit.Alert("All systems operational", kit.NoticeOptions{Tone: kit.SuccessTone})
kit.Timeline(incidents, kit.TimelineOptions{Label: "Incident timeline"})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move between service day bars and header actions." },
      { keys: "Enter / Space", description: "Select a service day bar, toggle simulate/restore incident, or activate buttons." },
      { keys: "Esc", description: "Close the report service incident dialog." },
    ],
    accessibility: "Status bars are named buttons with day labels, alerts use role=alert, and the incident timeline is a named list with time and tone per entry.",
    related: ["Metric explorer", "Release readiness", "UIArc Timeline"],
  },
  () => <UptimeStatusBlock />
);
