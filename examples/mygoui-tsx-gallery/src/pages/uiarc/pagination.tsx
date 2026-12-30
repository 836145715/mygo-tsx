import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcPagination } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Page through numbered results with ellipsis gaps and accessible current-page state.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcPagination } from "mygoui-tsx";',
    "",
    "const page = signal(3);",
    "",
    '<UIArcPagination totalPages={8} page={page} />',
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
  const page = signal(3);
  return (
    <Column style={{ w: "fill", maxW: 520, gap: 10, align: "start" }}>
      <UIArcPagination label="Results pages" totalPages={8} page={page} siblingCount={1} />
      <Text style={stateStyle}>{() => "page: " + page.get() + " / 8"}</Text>
    </Column>
  );
});
