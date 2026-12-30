import { EnvSecretsManagerBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Manage encrypted environment variables per scope with reveal toggles and add form.",
    code: "import { EnvSecretsManagerBlock } from \"mygoui-tsx\";\n\n<EnvSecretsManagerBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "scope / variables", type: "internal signals", defaultValue: "Production", description: "Filter variables by scope and append new key/value pairs." },
    ],
    keyboard: [
    { keys: "Tab / Enter", description: "Move through scope toggle, reveal buttons and add form." },
    { keys: "Space", description: "Activate the focused button." },
    ],
    accessibility: "Variable names are monospace text; Reveal buttons include the variable name; inputs are named for assistive tech.",
    related: ["API keys & webhooks", "Workspace settings", "UIArc Toggle group"],
  },
  () => <EnvSecretsManagerBlock />
);