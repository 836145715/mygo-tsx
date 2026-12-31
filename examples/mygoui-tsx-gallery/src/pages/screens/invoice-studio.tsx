import { InvoiceStudioScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Interactive billing studio with editable line items, currency and tax-rate controls, live WYSIWYG invoice preview, and payment recording.",
    keywords: "invoice studio billing line items tax currency preview payment dialog",
    whenToUse: [
      "Create, edit, and preview itemized customer invoices with live tax/discount calculation and payment status tracking.",
    ],
    code: `kit.Stepper(taxPct, kit.NumberOptions{Label: "Tax (%)", Min: 0, Max: 25, Step: 1})
kit.AnimatedCounter(totalDue, kit.AnimatedCounterOptions{Prefix: "$", Decimals: 2})`,
    api: [],
    keyboard: [],
    accessibility: "Invoices studio with status sidebar, invoice filter pills, editor card (customer/currency/tax/discount/line items), live preview card with totals, payment recording and invoice summary dialog.",
    related: ["Plan & billing", "Pricing calculator", "UIArc CodeBlock"],
  },
  () => <InvoiceStudioScreen />
);
