import { InboxTriageScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Three-pane customer triage workspace with unread/starred/archived queues, channel filters, ChatThread reply/note modes, and Undo archive.",
    keywords: "inbox triage support customer chatthread unread starred archive",
    whenToUse: [
      "Triage high-volume customer conversations with queue routing, quick replies, internal notes, and reversible archiving.",
    ],
    code: `kit.ChatThread(messages, kit.ChatThreadOptions{Height: 240, OnSend: sendFn})
galleryIDList(threadIDs, renderRowFn)`,
    api: [],
    keyboard: [],
    accessibility: "Triage three-pane inbox with queue sidebar, channel filter pills, conversation queue rows, thread card with customer property list, reply/note mode and composer, plus Undo archive toast.",
    related: ["Help center", "Command & notifications", "UIArc ChatThread"],
  },
  () => <InboxTriageScreen />
);
