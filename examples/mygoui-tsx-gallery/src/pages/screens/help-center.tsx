import { HelpCenterScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Knowledge base studio with instant article search, category filtering, MarkdownView reader, inline editor, and helpfulness voting.",
    keywords: "help center docs knowledge base markdownview search feedback articles",
    whenToUse: [
      "Author, preview, and organize self-serve documentation with live search and reader feedback signals.",
    ],
    code: `kit.SearchInput(query, kit.InputOptions{Placeholder: "Search articles..."})
kit.MarkdownView(articleBody, kit.MarkdownOptions{})`,
    api: [],
    keyboard: [],
    accessibility: "Help Center workspace with category sidebar, search field, article cards, Markdown reader/editor toggle, publish state, helpfulness voting and new article dialog.",
    related: ["Inbox triage", "Prompt studio", "UIArc MarkdownView"],
  },
  () => <HelpCenterScreen />
);
