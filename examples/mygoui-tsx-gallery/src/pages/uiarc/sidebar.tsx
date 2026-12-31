import { Box, Column, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcIcon, UIArcSidebar, type SidebarNavGroup, type SidebarNavItem } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const ICONS: Record<string, string> = {
  inbox: "Inbox",
  sent: "Send",
  drafts: "FileText",
};

export default defineControlPage({
  summary: "Neutral navigation sidebar with collapsible SidebarSectionWith counts, search header, and keyboard type-ahead.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSidebar } from "mygoui-tsx";',
    "",
    'const selected = signal("inbox");',
    "",
    '<UIArcSidebar label="Mail folders" borderless selected={selected}',
    "  groups={[{ id: 'mail', label: 'Mailbox', count: '3', items: [...] }]} />",
  ].join("\n"),
  api: [
    { name: "groups / items", type: "Reactive<SidebarNavGroup[]> / SidebarNavItem[]", defaultValue: "[]", description: "Sections with Open, Count/Action and items with Icon, Badge, Trailing, Disabled." },
    { name: "selected / onSelect", type: "Reactive<string> / (id, item) => void", defaultValue: "—", description: "Single-selection state and change callback." },
    { name: "collapsed / collapsible", type: "Reactive<boolean> / boolean", defaultValue: "false / true", description: "Collapse into an icon rail with PanelLeft toggle." },
    { name: "borderless / width", type: "boolean / number", defaultValue: "false / 224", description: "Omit the right hairline; expanded width in DIPs." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across section headers and items." },
    { keys: "Arrows / Home / End", description: "Navigate the sidebar tree and type-ahead labels." },
    { keys: "Enter / Space", description: "Toggle a section or select an item." },
  ],
  accessibility: "The navigation landmark has neutral SurfaceMuted selection, section headers expose expanded state and counts, and items expose selected state.",
  related: ["Scaffold", "Title bar & Window", "Navigation split view"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const selected = signal("inbox");
  const groups: SidebarNavGroup[] = [
    {
      id: "mail",
      label: "Mailbox",
      count: "3",
      items: [
        { id: "inbox", label: "Inbox", icon: "Inbox", badge: "4" },
        { id: "sent", label: "Sent", icon: "Send" },
        { id: "drafts", label: "Drafts", icon: "FileText" },
      ],
    },
  ];
  const renderIcon = (item: SidebarNavItem) => (
    <UIArcIcon name={(ICONS[item.id] || item.icon || "FileText") as any} size={16} />
  );
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <Box
        style={(): StyleSpec => ({
          w: 240,
          minW: 240,
          h: 240,
          minH: 240,
          radius: 16,
          borderWidth: 1,
          borderColor: t().border,
          overflow: "clip",
          bg: t().background,
          shrink: 0,
        })}
      >
        <UIArcSidebar
          label="Mail folders"
          borderless
          selected={selected}
          collapsible={false}
          groups={groups}
          renderIcon={renderIcon}
          style={(): StyleSpec => ({ w: "fill", h: "fill", bg: t().background })}
        />
      </Box>
      <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
        {() => "Selected folder: " + selected.get()}
      </Text>

    </Column>
  );
});
