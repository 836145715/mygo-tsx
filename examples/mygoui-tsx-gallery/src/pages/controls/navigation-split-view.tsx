import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessNavigationSplitView } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const ITEMS = [
  { id: "inbox", label: "Inbox", content: "12 unread conversations waiting for triage." },
  { id: "reports", label: "Reports", content: "Weekly metrics, retention and revenue summaries." },
  { id: "settings", label: "Settings", content: "Workspace identity, members and integrations." },
];

export default defineControlPage({
  summary: "Pick items in a collapsible sidebar and render their detail pane.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessNavigationSplitView } from "mygoui-tsx";',
    "",
    'const value = signal("inbox");',
    "",
    '<HeadlessNavigationSplitView items={items} value={value} sidebarOpen={sidebarOpen} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<NavigationSplitItem[]>", defaultValue: "—", description: "Sidebar entries with optional content for the detail pane." },
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: "first item", description: "Selected item id." },
    { name: "detail / renderDetail", type: "unknown / (item) => unknown", defaultValue: "item content", description: "Custom detail pane content." },
    { name: "sidebarOpen / onSidebarOpenChange", type: "Reactive<boolean> / (open) => void", defaultValue: "true", description: "Controlled sidebar collapse state." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move between sidebar items and the collapse toggle." },
    { keys: "Enter / Space", description: "Select the focused item or toggle the sidebar." },
  ],
  accessibility: "The sidebar is a named navigation landmark with selected item state; the collapse/expand buttons are named Collapse/Expand sidebar and the detail pane title follows the selection.",
  related: ["Sidebar", "Split Pane", "Scaffold (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const value = signal("inbox");
  const sidebarOpen = signal(true);
  return (
    <Column style={{ w: "fill", maxW: 520, gap: 10, align: "start" }}>
      <HeadlessNavigationSplitView
        label="Mail split view"
        sidebarLabel="Mailboxes"
        items={ITEMS}
        value={value}
        sidebarOpen={sidebarOpen}
        sidebarWidth={150}
        style={() => ({
          w: "fill",
          minH: 170,
          p: 8,
          gap: 8,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
        })}
        sidebarStyle={() => ({
          w: 150,
          minW: 0,
          shrink: 0,
          p: 6,
          gap: 4,
          radius: 8,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        sidebarHeaderStyle={() => ({ direction: "horizontal", align: "center", gap: 6, w: "fill", minW: 0 })}
        sidebarTitleStyle={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 600, noWrap: true, grow: 1 })}
        toggleStyle={() => ({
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
        itemStyle={() => ({
          direction: "horizontal",
          align: "center",
          gap: 8,
          w: "fill",
          minW: 0,
          px: 8,
          py: 6,
          radius: 7,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          fontSize: 13,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
          checked: { bg: t().accentSubtle, fg: t().foreground },
        })}
        itemLabelStyle={() => ({ fg: t().foreground, fontSize: 13, noWrap: true })}
        detailStyle={() => ({ grow: 1, w: "fill", minW: 0, p: 10, gap: 6, radius: 8, borderWidth: 1, borderColor: t().borderSubtle, bg: t().background })}
        detailHeaderStyle={() => ({ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 })}
        detailTitleStyle={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}
        emptyStyle={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.4, noWrap: false })}
      />
      <Text style={stateStyle}>
        {() =>
          "split-view: " +
          value.get() +
          " / sidebar " +
          (sidebarOpen.get() ? "open" : "closed")
        }
      </Text>
    </Column>
  );
});
