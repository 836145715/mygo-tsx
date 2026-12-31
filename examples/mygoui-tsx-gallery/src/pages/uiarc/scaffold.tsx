import { Box, Column, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  UIArcIcon,
  UIArcScaffold,
  UIArcSidebar,
  UIArcSidebarToggle,
  UIArcTitleBar,
  type SidebarNavItem,
} from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const ITEMS: SidebarNavItem[] = [
  { id: "Overview", label: "Overview", icon: "LayoutGrid" },
  { id: "Metrics", label: "Metrics", icon: "Activity" },
  { id: "Settings", label: "Settings", icon: "Settings" },
];

export default defineControlPage({
  summary: "Full desktop shell uniting TitleBar, collapsible Sidebar, main Content, optional right Inspector, and StatusBar.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcScaffold, UIArcSidebar, UIArcSidebarToggle, UIArcTitleBar } from "mygoui-tsx";',
    "",
    "const collapsed = signal(false);",
    'const selected = signal("Overview");',
    "",
    "<UIArcScaffold embedded fullWidthTitleBar sidebarOpen={() => !collapsed.get()}",
    '  titleBar={<UIArcTitleBar title="Desktop Shell" minHeight={44}',
    '    leading={<UIArcSidebarToggle collapsed={collapsed} />} />}',
    '  sidebar={<UIArcSidebar selected={selected} items={items} />}>',
    '  <Text>{"Active pane: " + selected.get()}</Text>',
    "</UIArcScaffold>",
  ].join("\n"),
  api: [
    { name: "fullWidthTitleBar / embedded", type: "boolean", defaultValue: "false", description: "Spans TitleBar across the entire window above split panes." },
    { name: "compactBelow / compactDrawer", type: "number / boolean", defaultValue: "760", description: "Breakpoint below which Sidebar switches to a compact layout." },
    { name: "Sidebar / Inspector / StatusBar", type: "slots", defaultValue: "optional", description: "Optional collapsible left rail, right inspector and bottom status bar." },
    { name: "titleBar / toolbar / children", type: "slots", defaultValue: "—", description: "Window chrome, optional legacy toolbar and main content." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus through chrome controls, sidebar items and content." },
    { keys: "Enter / Space", description: "Toggle sidebar collapse or select the focused navigation item." },
  ],
  accessibility: "The scaffold is a named region; embedded titlebar toggle, sidebar navigation and main content keep their individual roles and labels.",
  related: ["Title bar & Window", "Sidebar", "Blocks & Chrome"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const collapsed = signal(false);
  const selected = signal("Overview");
  const sidebarOpen = () => !collapsed.get();
  return (
    <Column style={{ w: "fill", maxW: 720, gap: 10, align: "start" }}>
      <Box
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          h: 300,
          minH: 300,
          radius: 16,
          borderWidth: 1,
          borderColor: t().border,
          overflow: "clip",
          bg: t().background,
          shrink: 0,
        })}
      >
        <UIArcScaffold
          label="Embedded desktop shell"
          embedded
          fullWidthTitleBar
          sidebarOpen={sidebarOpen}
          sidebarWidth={224}
          compactBelow={0}
          titleBar={
            <UIArcTitleBar
              title="Desktop Shell"
              minHeight={44}
              borderless
              embedded
              showWindowControls={false}
              leading={
                <UIArcSidebarToggle
                  collapsed={collapsed}
                  label="Toggle embedded sidebar"
                />
              }
            />
          }
          sidebar={
            <UIArcSidebar
              label="Embedded sidebar"
              items={ITEMS}
              selected={selected}
              collapsible={false}
              width={224}
              renderIcon={(item: SidebarNavItem) => (
                <UIArcIcon name={(item.icon || "LayoutGrid") as any} size={16} />
              )}
              style={(): StyleSpec => ({ w: "fill", h: "fill" })}
            />
          }
          style={(): StyleSpec => ({ w: "fill", h: "fill" })}
        >
          <Column style={{ p: 20, gap: 8, w: "fill", minW: 0 }}>
            <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, noWrap: true })}>
              {() => "Active pane: " + selected.get()}
            </Text>
            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, lineHeight: 1.45, noWrap: false })}>
              Click the toggle icon in the embedded header to collapse/expand the sidebar.
            </Text>
          </Column>
        </UIArcScaffold>
      </Box>
    </Column>
  );
});
