import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcBreadcrumb } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Navigate a token-styled breadcrumb trail with hover states and a current page.",
  code: [
    'import { UIArcBreadcrumb } from "mygoui-tsx";',
    "",
    '<UIArcBreadcrumb items={[{ label: "Workspace" }, { label: "Docs" }, { label: "Guide" }]}',
    "  onNavigate={(item) => go(item)} />",
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<BreadcrumbItem[]>", defaultValue: "—", description: "Trail entries with label, optional href, disabled and current flags." },
    { name: "onNavigate", type: "(item, index) => void", defaultValue: "—", description: "Reports clicked ancestor entries." },
    { name: "separator / label", type: "Reactive<string>", defaultValue: '/ / "Breadcrumb"', description: "Divider and navigation landmark name." },
    { name: "itemStyle / currentStyle", type: "StyleSpec", defaultValue: "tokens", description: "Optional style overrides." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across clickable ancestors." },
    { keys: "Enter / Space", description: "Activate the focused ancestor." },
  ],
  accessibility: "Role=navigation names the trail; ancestors are buttons or links with hover focus styling, disabled entries are disabled and the current page is marked selected.",
  related: ["Breadcrumb", "Pagination", "Steps"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const last = signal("none");
  return (
    <Column style={{ w: "fill", maxW: 480, gap: 10, align: "start" }}>
      <UIArcBreadcrumb
        label="Document trail"
        items={[
          { id: "workspace", label: "Workspace" },
          { id: "docs", label: "Docs" },
          { id: "archive", label: "Archive", disabled: true },
          { id: "guide", label: "Guide" },
        ]}
        onNavigate={(item) => last.set(item.label)}
      />
      <Text style={stateStyle}>{() => "breadcrumb: last " + last.get()}</Text>
    </Column>
  );
});
