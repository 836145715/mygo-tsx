import { Column, Row, signal } from "@mygo-tsx/core";
import { UIArcBreadcrumb, UIArcButton } from "mygoui-tsx";
import { defineControlPage } from "../controls/types";

const FULL = ["Components", "Tables & Lists", "Tree table", "Settings"];

export default defineControlPage({
  summary: "Reactive navigation trail with chevron separators and Medium active segment.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcBreadcrumb } from "mygoui-tsx";',
    "",
    'const full = ["Components", "Tables & Lists", "Tree table", "Settings"];',
    "const path = signal(FULL);",
    "",
    '<UIArcBreadcrumb label="Navigation path" items={path().map((label) => ({ label }))}',
    "  onNavigate={(_, index) => path.set(FULL.slice(0, index + 1))} />",
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<BreadcrumbItem[]>", defaultValue: "—", description: "Static or reactive trail labels; the last entry is the active segment." },
    { name: "onNavigate", type: "(item, index) => void", defaultValue: "—", description: "Callback invoked when a parent breadcrumb is clicked." },
    { name: "separator / label", type: "Reactive<string>", defaultValue: '"/" / "Breadcrumb"', description: "Accessible landmark name; UIArc renders 14px chevron separators." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across clickable ancestors." },
    { keys: "Enter / Space", description: "Activate the focused ancestor." },
  ],
  accessibility: "Role=navigation names the trail; ancestors are buttons with hover underline feedback and the current page is marked selected.",
  related: ["Pagination", "Steps", "Document tabs"],
}, (): unknown => {
  const path = signal(FULL.slice());
  const items = () => path.get().map((label) => ({ label }));
  return (
    <Column style={{ w: "fill", maxW: 560, gap: 10, align: "start" }}>
      <UIArcBreadcrumb
        label="Navigation path"
        items={items}
        onNavigate={(_item, index) => path.set(FULL.slice(0, index + 1))}
      />
      <Row style={{ direction: "horizontal", align: "center", gap: 8, wrap: true }}>
        <UIArcButton
          label="Restore full path"
          text="Restore full path"
          variant="secondary"
          size="small"
          onClick={() => path.set(FULL.slice())}
        />
      </Row>
    </Column>
  );
});
