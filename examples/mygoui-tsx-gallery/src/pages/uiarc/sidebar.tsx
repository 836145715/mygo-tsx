import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcSidebar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Navigate grouped sidebar sections with selection, badges and a collapsible rail.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSidebar } from "mygoui-tsx";',
    "",
    'const selected = signal("inbox");',
    "const collapsed = signal(false);",
    "",
    '<UIArcSidebar title="Mailbox" groups={groups} selected={selected}',
    '  collapsed={collapsed} width={220} collapsedWidth={56} />',
  ].join("\n"),
  api: [
    { name: "groups / items", type: "Reactive<SidebarNavGroup[]> / SidebarNavItem[]", defaultValue: "[]", description: "Grouped or flat navigation entries." },
    { name: "selected / onSelect", type: "Reactive<string> / (id, item) => void", defaultValue: "—", description: "Selection state and callback." },
    { name: "collapsed / defaultCollapsed", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Collapse into an icon rail." },
    { name: "width / collapsedWidth", type: "number", defaultValue: "224 / 56", description: "Expanded and rail widths in DIPs." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across group headers, items and collapse toggle." },
    { keys: "Enter / Space", description: "Toggle a group, select an item or collapse the sidebar." },
  ],
  accessibility: "The navigation landmark has token active/checked styling, group headers expose expanded state, items expose selected state and the collapse toggle is labelled Collapse/Expand sidebar.",
  related: ["Sidebar", "Scaffold", "Navigation Split View"],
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
        { id: "inbox", label: "Inbox", icon: "I", badge: "3" },
        { id: "drafts", label: "Drafts", icon: "D" },
      ],
    },
    {
      id: "folders",
      label: "FOLDERS",
      items: [
        { id: "sent", label: "Sent", icon: "S" },
        { id: "archive", label: "Archive", icon: "A" },
      ],
    },
  ];
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <UIArcSidebar
        label="Mail navigation"
        title="Mailbox"
        groups={groups}
        selected={selected}
        collapsed={collapsed}
        width={220}
        collapsedWidth={60}
        style={() => ({
          w: collapsed.get() ? 60 : 220,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          p: 8,
        })}
      />
      <Text style={stateStyle}>
        {() => "uiarc-sidebar: " + selected.get() + " / collapsed " + (collapsed.get() ? "yes" : "no")}
      </Text>
    </Column>
  );
});
