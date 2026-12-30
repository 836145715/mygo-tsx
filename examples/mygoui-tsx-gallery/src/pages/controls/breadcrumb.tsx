import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessBreadcrumb } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Show a clickable trail with current and disabled entries for hierarchical navigation.",
  code: [
    'import { HeadlessBreadcrumb } from "mygoui-tsx";',
    "",
    '<HeadlessBreadcrumb items={[{ label: "Workspace" }, { label: "Projects" },',
    '  { label: "Atlas" }]} onNavigate={handleNavigate} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<BreadcrumbItem[]>", defaultValue: "—", description: "Trail entries with label, optional href, disabled and current flags." },
    { name: "onNavigate", type: "(item, index) => void", defaultValue: "—", description: "Reports ancestor activation; the host performs routing." },
    { name: "separator", type: "Reactive<string>", defaultValue: '"/"', description: "Divider text rendered between entries." },
    { name: "label", type: "Reactive<string>", defaultValue: '"Breadcrumb"', description: "Accessible name of the navigation landmark." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across clickable ancestor entries." },
    { keys: "Enter / Space", description: "Activate the focused ancestor entry." },
  ],
  accessibility: "The trail is a named role=navigation landmark; ancestors are labelled buttons or links, disabled entries are disabled buttons and the current page is selected and non-actionable.",
  related: ["Breadcrumb (UIArc)", "Navigation Stack", "Steps (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const last = signal("none");
  const items = [
    { id: "workspace", label: "Workspace" },
    { id: "archived", label: "Archive", disabled: true },
    { id: "projects", label: "Projects" },
    { id: "atlas", label: "Atlas" },
  ];
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 10, align: "start" }}>
      <HeadlessBreadcrumb
        label="Project location"
        items={items}
        onNavigate={(item) => last.set(item.label)}
        style={() => ({
          w: "fill",
          minW: 0,
          p: 8,
          gap: 4,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          wrap: true,
        })}
        itemStyle={() => ({
          direction: "horizontal",
          align: "center",
          w: "fit",
          minW: 0,
          px: 6,
          py: 3,
          radius: 6,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          fontSize: 12,
          cursor: "pointer",
          hover: { bg: t().surfaceHover, fg: t().foreground },
          disabled: { opacity: 0.45, cursor: "default" },
        })}
        currentStyle={() => ({ px: 6, py: 3, radius: 6, fg: t().foreground, fontSize: 12, fontWeight: 600, noWrap: true })}
        separatorStyle={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}
        labelStyle={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}
      />
      <Text style={stateStyle}>{() => "breadcrumb: last " + last.get()}</Text>
    </Column>
  );
});
