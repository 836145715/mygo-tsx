import { Column, Row, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcPagination } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const TOTAL = 240;
const SIZE = 20;

export default defineControlPage({
  summary: "Ellipsis-folding page bar driven by PaginationState with keyboard navigation and compact variant.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcPagination } from "mygoui-tsx";',
    "",
    "const page = signal(1);",
    "",
    '<UIArcPagination label="Pagination" totalPages={12} page={page}',
    "  onPageChange={(next) => page.set(next)} />",
  ].join("\n"),
  api: [
    { name: "totalPages / page", type: "Reactive<number>", defaultValue: "— / 1", description: "One-based page count and current page." },
    { name: "compact", type: "boolean", defaultValue: "false", description: "Renders compact 'Page X / Y' summary instead of page buttons." },
    { name: "onPageChange", type: "(page: number) => void", defaultValue: "—", description: "Reports page changes; page is clamped to bounds." },
    { name: "previousLabel / nextLabel", type: "Reactive<string>", defaultValue: 'Previous page / Next page', description: "Accessible labels for the chevron step buttons." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across previous, numbered pages and next." },
    { keys: "Enter / Space", description: "Activate the focused page control." },
  ],
  accessibility: "The pagination is a named role=navigation landmark; page buttons are labelled Page N with selected state, and chevron previous/next buttons are disabled at bounds.",
  related: ["Breadcrumb", "Steps", "Tree table"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const page = signal(1);
  const totalPages = Math.ceil(TOTAL / SIZE);
  const bounds = (): string => {
    const p = page.get();
    const start = (p - 1) * SIZE;
    const end = Math.min(TOTAL, start + SIZE);
    return "Showing items " + (start + 1) + "–" + end + " of " + TOTAL + " (page " + p + " of " + totalPages + ")";
  };
  return (
    <Column style={{ w: "fill", maxW: 620, gap: 10, align: "start" }}>
      <Column style={{ w: "fill", minW: 0, gap: 8, align: "start" }}>
        <UIArcPagination
          label="Pagination"
          totalPages={totalPages}
          page={page}
          onPageChange={(next) => page.set(next)}
        />
        <Text style={stateStyle}>{bounds}</Text>
      </Column>
      <Column
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          pt: 10,
          gap: 8,
          align: "start",
          borderWidth: 0,
          borderTopWidth: 1,
          borderColor: t().borderSubtle,
        })}
      >
        <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
          Compact variant
        </Text>
        <Row style={{ direction: "horizontal", align: "center", gap: 8, wrap: true }}>
          <UIArcPagination
            label="Compact pagination"
            totalPages={10}
            defaultPage={1}
            compact
            previousLabel="Previous compact page"
            nextLabel="Next compact page"
          />
        </Row>
      </Column>
    </Column>
  );
});
