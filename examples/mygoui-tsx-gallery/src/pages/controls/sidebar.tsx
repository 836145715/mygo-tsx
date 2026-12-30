import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessSidebar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Navigate grouped entries with selection, collapse and a compact rail mode.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessSidebar } from "mygoui-tsx";',
    "",
    'const selected = signal("inbox");',
    "const collapsed = signal(false);",
    "",
    '<HeadlessSidebar title="Mail" groups={groups} selected={selected}',
    '  collapsed={collapsed} collapsible />',
  ].join("\n"),
  api: [
    { name: "groups / items", type: "Reactive<SidebarNavGroup[]> / SidebarNavItem[]", defaultValue: "[]", description: "Grouped or flat navigation entries." },
    { name: "selected / onSelect", type: "Reactive<string> / (id, item) => void", defaultValue: "—", description: "Single selection state and change callback." },
    { name: "collapsed / onCollapsedChange", type: "Reactive<boolean> / (collapsed) => void", defaultValue: "false", description: "Collapse the sidebar into a slim rail." },
    { name: "collapsible", type: "boolean", defaultValue: "false", description: "Shows the collapse/expand header button." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus between group headers, items and the collapse button." },
    { keys: "Enter / Space", description: "Toggle a group or activate the focused item." },
  ],
  accessibility: "The sidebar is a role=navigation landmark; group headers expose aria-expanded and items expose selected state with their labels; collapse/expand buttons carry descriptive names.",
  related: ["Sidebar (UIArc)", "Navigation Split View", "Workspace"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const selected = signal("inbox");
  const collapsed = signal(false);
  const groups = [
    {
      id: "mail",
      label: "MAIL",
      items: [
        { id: "inbox", label: "Inbox", badge: "3" },
        { id: "drafts", label: "Drafts" },
      ],
    },
    {
      id: "folders",
      label: "FOLDERS",
      items: [
        { id: "sent", label: "Sent" },
        { id: "archive", label: "Archive" },
      ],
    },
  ];
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <HeadlessSidebar
        label="Mail navigation"
        title="Mailbox"
        groups={groups}
        selected={selected}
        collapsed={collapsed}
        collapsible
        style={() => ({
          w: collapsed.get() ? 64 : 220,
          minW: 0,
          p: 8,
          gap: 6,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        headerStyle={() => ({ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 })}
        titleStyle={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true, grow: 1 })}
        collapseButtonStyle={() => ({
          w: 24,
          h: 24,
          minW: 24,
          minH: 24,
          px: 0,
          py: 0,
          radius: 6,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        groupHeaderStyle={() => ({
          direction: "horizontal",
          align: "center",
          gap: 6,
          w: "fill",
          minW: 0,
          px: 6,
          py: 4,
          radius: 6,
          borderWidth: 0,
          bg: "#00000000",
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        groupLabelStyle={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 600, noWrap: true })}
        itemStyle={() => ({
          direction: "horizontal",
          align: "center",
          gap: 8,
          w: "fill",
          minW: 0,
          px: 8,
          py: 6,
          radius: 8,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          fontSize: 13,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
          checked: { bg: t().accentSubtle, fg: t().foreground },
        })}
        iconStyle={() => ({ fg: t().textMuted, fontSize: 12, fontWeight: 600, noWrap: true })}
        itemLabelStyle={() => ({ fg: t().foreground, fontSize: 13, noWrap: true })}
        badgeStyle={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}
      />
      <Text style={stateStyle}>
        {() => "sidebar: " + selected.get() + " / collapsed: " + (collapsed.get() ? "yes" : "no")}
      </Text>
    </Column>
  );
});
