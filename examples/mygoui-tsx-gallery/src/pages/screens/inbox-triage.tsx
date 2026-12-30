import { InboxTriageScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Support inbox triage with thread list, unread tracking and inline reply composer.",
    code: "import { InboxTriageScreen } from \"mygoui-tsx\";\n\n<InboxTriageScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "thread / reply", type: "internal signals", defaultValue: "2 unread", description: "Opening a thread clears unread; sending appends a reply." },
    ],
    keyboard: [
    { keys: "Tab", description: "Move between threads, reply field and Send reply." },
    { keys: "Enter / Space", description: "Select a thread or send a reply." },
    ],
    accessibility: "Thread rows are named buttons with unread/priority badges; reply field is labelled and replies are readable text.",
    related: ["Help center", "Command & notifications", "UIArc Field"],
  },
  () => <InboxTriageScreen />
);