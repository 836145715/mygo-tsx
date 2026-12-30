import { ApiKeysWebhooksBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Reveal or mask API secrets, create new keys and configure webhook delivery.",
    code: "import { ApiKeysWebhooksBlock } from \"mygoui-tsx\";\n\n<ApiKeysWebhooksBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "keys / webhook", type: "internal signals", defaultValue: "2 keys", description: "Reveal secrets, create a key and send a test webhook." },
    ],
    keyboard: [
    { keys: "Tab / Enter", description: "Move to Reveal/Create/Send actions and activate them." },
    { keys: "Space", description: "Toggle the webhook delivery switch." },
    ],
    accessibility: "Each Reveal button is labelled with its key name; masked values stay as text and status updates are announced visually.",
    related: ["Environment variables", "Deployments & logs", "UIArc Switch"],
  },
  () => <ApiKeysWebhooksBlock />
);