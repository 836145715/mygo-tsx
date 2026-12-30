import { AccountHealthBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Customer health distribution DonutChart, threshold UsageMeters, and FilterToolbar-driven DataTable with quick playbooks.",
    keywords: "account health donutchart usagemeter filtertoolbar datatable",
    whenToUse: [
      "Combine portfolio-level health distribution with filterable account-level renewal risk triage.",
    ],
    code: `kit.DonutChart(slices, kit.DonutChartOptions{Title: "Account health", TotalLabel: "Accounts"})
kit.FilterToolbar(filters, kit.FilterToolbarOptions{Query: query, Fields: fields})
stacktable.DataTable(tbl, cellFn, kit.TableOptions{Label: "Account health directory"})
stacktable.Pagination(tbl, kit.PaginationOptions{Label: "Account health pages"})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move through search, facet pills, selection toolbar, table cells and pagination." },
      { keys: "Arrow keys", description: "Navigate table cells; Home/End move within a row." },
      { keys: "Enter / Space", description: "Toggle selection, activate a facet pill, or open the account review." },
      { keys: "Esc", description: "Close the account health review drawer." },
    ],
    accessibility: "Facet pills expose toggle state, the directory is a named grid with sortable headers, pagination is labelled, and the review drawer is a named dialog.",
    related: ["Team & access", "Meter", "UIArc Donut chart"],
  },
  () => <AccountHealthBlock />
);
