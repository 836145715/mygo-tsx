import { AccountHealthBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Triage accounts by health state with owner, adoption meters and quick state actions.",
    code: "import { AccountHealthBlock } from \"mygoui-tsx\";\n\n<AccountHealthBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "selected account", type: "internal signal", defaultValue: "Northwind Traders", description: "Select a row to inspect meters and update health state." },
    ],
    keyboard: [
    { keys: "Tab / Enter", description: "Move to account rows and action buttons; activate with Enter/Space." },
    ],
    accessibility: "Account rows are named buttons; meters expose role=meter with labels and formatted percentages; state badges announce text changes.",
    related: ["Team & access", "Team directory", "UIArc Meter"],
  },
  () => <AccountHealthBlock />
);