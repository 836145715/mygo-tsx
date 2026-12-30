import { HelpCenterScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Searchable help center with category filters, article reader and feedback actions.",
    code: "import { HelpCenterScreen } from \"mygoui-tsx\";\n\n<HelpCenterScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "query / category", type: "internal signals", defaultValue: "All articles", description: "Search and category filter narrow the article list." },
    ],
    keyboard: [
    { keys: "Tab", description: "Move between search, category toggle, articles and feedback." },
    { keys: "Enter / Space", description: "Select category or feedback action." },
    ],
    accessibility: "Search is a labelled search input; filtered count is announced in a badge; article selection and feedback use named buttons.",
    related: ["Inbox triage", "Prompt studio", "UIArc Input"],
  },
  () => <HelpCenterScreen />
);