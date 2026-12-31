import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcPagination } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const TOTAL_ITEMS = 240;
const PAGE_SIZE = 20;
const TOTAL_PAGES = 12;

export default defineControlPage({
  summary: "Ellipsis-folding page bar driven by PaginationState with keyboard navigation and compact variant.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcPagination } from "mygoui-tsx";',
    "",
    "const page = signal(1);",
    "",
    '<UIArcPagination label="Pagination" totalPages={12} page={page} siblingCount={2} />',
  ].join("\n"),
  api: [
    { name: "totalPages", type: "Reactive<number>", defaultValue: "—", description: "Total number of pages (1-based)." },
    { name: "page / defaultPage", type: "Reactive<number> / number", defaultValue: "1", description: "Current page number." },
    { name: "onPageChange", type: "(page: number) => void", defaultValue: "—", description: "Reports page changes." },
    { name: "siblingCount", type: "number", defaultValue: "1", description: "Number of sibling pages around the current page." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across previous, numbered pages and next." },
    { keys: "Enter / Space", description: "Activate the focused page control." },
  ],
  accessibility: "The pagination is a named role=navigation landmark; page buttons are labelled Page N with selected state, and previous/next are disabled at bounds.",
  related: ["Breadcrumb", "Steps", "Filter toolbar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const page = signal(1);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcPagination label="Pagination" totalPages={TOTAL_PAGES} page={page} siblingCount={2} />
      <Text style={stateStyle}>
        {() => {
          const p = page.get();
          const start = (p - 1) * PAGE_SIZE + 1;
          const end = Math.min(p * PAGE_SIZE, TOTAL_ITEMS);
          return "Showing items " + start + "–" + end + " of " + TOTAL_ITEMS + " (page " + p + " of " + TOTAL_PAGES + ")";
        }}
      </Text>
    </Column>
  );
});
