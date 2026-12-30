import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessInspector } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Inspect selected properties in collapsible sections with inline row actions.",
  code: [
    'import { HeadlessInspector } from "mygoui-tsx";',
    "",
    '<HeadlessInspector title="Inspector" sections={sections} onAction={handleAction} />',
  ].join("\n"),
  api: [
    { name: "title", type: "Reactive<string>", defaultValue: '"Inspector"', description: "Panel heading." },
    { name: "sections", type: "Reactive<InspectorSection[]>", defaultValue: "[]", description: "Collapsible groups of label/value rows." },
    { name: "collapsible", type: "boolean", defaultValue: "true", description: "Allow section headers to fold rows." },
    { name: "onAction", type: "(action, row, section) => void", defaultValue: "—", description: "Fires when an inline row action is activated." },
    { name: "emptyLabel", type: "Reactive<string>", defaultValue: '"No properties"', description: "Shown when there are no sections." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Toggle the focused section header or activate a row action." },
    { keys: "Tab", description: "Move between section headers and row actions." },
  ],
  accessibility: "The panel is a named complementary landmark; section headers expose aria-expanded and rows pair labels with values plus labelled action buttons.",
  related: ["Workspace", "Inspector block", "Sidebar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const last = signal("none");
  const sections = [
    {
      id: "layout",
      title: "LAYOUT",
      rows: [
        {
          id: "width",
          label: "Width",
          value: "fill",
          actions: [{ id: "reset-width", label: "Reset width" }],
        },
        { id: "height", label: "Height", value: "auto" },
      ],
    },
    {
      id: "appearance",
      title: "APPEARANCE",
      rows: [
        { id: "radius", label: "Radius", value: "14" },
        { id: "background", label: "Background", value: "surface" },
      ],
    },
  ];
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <HeadlessInspector
        label="Selection inspector"
        title="Inspector"
        sections={sections}
        onAction={(action) => last.set(action.id)}
        style={() => ({
          w: "fill",
          minW: 0,
          p: 12,
          gap: 8,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        titleStyle={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}
        sectionStyle={() => ({ w: "fill", minW: 0, gap: 4 })}
        sectionHeaderStyle={() => ({
          direction: "horizontal",
          align: "center",
          gap: 6,
          w: "fill",
          minW: 0,
          py: 3,
          borderWidth: 0,
          bg: "#00000000",
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        sectionTitleStyle={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 600, letterSpacing: 0.4, noWrap: true })}
        rowStyle={() => ({ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0, py: 3 })}
        labelStyle={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}
        valueStyle={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}
        actionStyle={() => ({
          w: "fit",
          h: 24,
          minH: 24,
          px: 8,
          radius: 6,
          borderWidth: 0,
          bg: t().surfaceHover,
          fg: t().textSecondary,
          fontSize: 11,
          cursor: "pointer",
          hover: { bg: t().surfacePressed, fg: t().foreground },
        })}
      />
      <Text style={stateStyle}>{() => "inspector: last " + last.get()}</Text>
    </Column>
  );
});
