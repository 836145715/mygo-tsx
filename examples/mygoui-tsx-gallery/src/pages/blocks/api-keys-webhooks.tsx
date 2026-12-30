import { ApiKeysWebhooksBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Masked token list with CopyButton and Popconfirm revocation, scoped Create key Dialog, and webhook toggles.",
    keywords: "api keys webhooks tokens copybutton popconfirm dialog",
    whenToUse: [
      "Manage developer credentials with safe masked rendering, explicit permission scopes, and webhook delivery switches.",
    ],
    code: `kit.CopyButton("Copy", fullKeyFn, kit.CopyOptions{NotifyToast: true})
kit.Popconfirm(revBtn, popOpen, kit.PopconfirmOptions{Title: "Revoke key?", Destructive: true})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across key cards, actions, webhook toggles and create dialog fields." },
      { keys: "Enter / Space", description: "Reveal, rotate, copy or revoke a key; toggle a webhook; send a test event." },
      { keys: "Esc", description: "Close the create key dialog or revoke popconfirm." },
    ],
    accessibility: "Masked secrets stay masked until revealed, copy and reveal actions are labelled, permission checkboxes are named, and revocation uses a labelled popconfirm dialog.",
    related: ["Environment variables", "Team & access", "Copy button"],
  },
  () => <ApiKeysWebhooksBlock />
);
