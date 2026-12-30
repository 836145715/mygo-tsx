import { InvoiceStudioScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Invoice editor with client fields, editable line items, totals and status controls.",
    code: "import { InvoiceStudioScreen } from \"mygoui-tsx\";\n\n<InvoiceStudioScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "line items / status", type: "internal signals", defaultValue: "Draft / 2 items", description: "Add or remove items; totals recompute; status switches Draft/Sent/Paid." },
    ],
    keyboard: [
    { keys: "Tab / Enter", description: "Move between client fields, line items, status and Download PDF." },
    { keys: "Space", description: "Activate focused buttons." },
    ],
    accessibility: "Client fields have visible labels; line items are readable rows with labelled Remove buttons; totals repeat as text.",
    related: ["Plan & billing", "Pricing calculator", "UIArc Field"],
  },
  () => <InvoiceStudioScreen />
);