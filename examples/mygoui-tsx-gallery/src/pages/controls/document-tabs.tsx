import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessDocumentTabs } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Select, close, add and overflow document tabs in a workspace editor strip.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessDocumentTabs } from "mygoui-tsx";',
    "",
    "const tabs = signal([{ id: \"app\", title: \"App.tsx\" }]);",
    'const value = signal("app");',
    "",
    '<HeadlessDocumentTabs tabs={tabs} value={value} maxVisible={3} addable',
    '  onClose={(id) => removeTab(id)} onAdd={addTab} />',
  ].join("\n"),
  api: [
    { name: "tabs", type: "Reactive<DocumentTab[]>", defaultValue: "[]", description: "Open documents with id, title, dirty and closable flags." },
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: "first tab", description: "Active document id." },
    { name: "onClose / onAdd", type: "(id) => void / () => void", defaultValue: "—", description: "Close and add requests." },
    { name: "maxVisible", type: "number", defaultValue: "6", description: "Tabs beyond this count move into the overflow menu." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Move focus across tabs in the tab list." },
    { keys: "Enter / Space", description: "Select the focused tab or activate close/add/overflow." },
  ],
  accessibility: "Tabs use role=tab inside a named tablist with selected state; close buttons are named Close <title>, the add button is named New tab and overflow is announced via aria-expanded.",
  related: ["Document tabs (UIArc)", "Tabs", "Navigation Stack"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const tabs = signal([
    { id: "app", title: "App.tsx" },
    { id: "theme", title: "Theme.ts", dirty: true },
    { id: "notes", title: "Notes.md" },
    { id: "readme", title: "README.md" },
  ]);
  const value = signal("app");
  const next = signal(5);
  const closeTab = (id: string) => {
    const list = tabs.get();
    const index = list.findIndex((tab) => tab.id === id);
    if (index < 0) return;
    const remaining = list.filter((tab) => tab.id !== id);
    tabs.set(remaining);
    if (value.get() === id) value.set(remaining[Math.min(index, remaining.length - 1)]?.id ?? "");
  };
  const addTab = () => {
    const n = next.get();
    next.set(n + 1);
    const id = "untitled-" + n;
    tabs.set([...tabs.get(), { id, title: "Untitled-" + n + ".tsx", dirty: true }]);
    value.set(id);
  };
  return (
    <Column style={{ w: "fill", maxW: 520, gap: 10, align: "start" }}>
      <HeadlessDocumentTabs
        label="Editor documents"
        tabs={tabs}
        value={value}
        maxVisible={3}
        addable
        onClose={closeTab}
        onAdd={addTab}
        style={() => ({ w: "fill", minW: 0, gap: 6 })}
        listStyle={() => ({
          direction: "horizontal",
          align: "center",
          gap: 2,
          w: "fill",
          minW: 0,
          p: 3,
          radius: 10,
          bg: t().surfaceMuted,
        })}
        cellStyle={() => ({ direction: "horizontal", align: "center", gap: 1, w: "fit", shrink: 0 })}
        tabStyle={() => ({
          direction: "horizontal",
          align: "center",
          gap: 4,
          w: "fit",
          minW: 0,
          shrink: 0,
          px: 8,
          py: 5,
          radius: 7,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          fontSize: 12,
          cursor: "pointer",
          hover: { bg: t().surfaceHover, fg: t().foreground },
        })}
        activeTabStyle={() => ({ bg: t().surface, fg: t().foreground })}
        titleStyle={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}
        dirtyStyle={() => ({ fg: t().accent, fontSize: 12, fontWeight: 700, noWrap: true })}
        closeStyle={() => ({
          w: 20,
          h: 20,
          minW: 20,
          minH: 20,
          px: 0,
          py: 0,
          radius: 5,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textMuted,
          cursor: "pointer",
          hover: { bg: t().surfaceHover, fg: t().foreground },
        })}
        addStyle={() => ({
          w: 24,
          h: 24,
          minW: 24,
          minH: 24,
          px: 0,
          py: 0,
          radius: 7,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        overflowStyle={() => ({
          w: 26,
          h: 24,
          minW: 26,
          minH: 24,
          px: 0,
          py: 0,
          radius: 7,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        menuStyle={() => ({
          w: "fill",
          minW: 0,
          p: 4,
          gap: 2,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        menuItemStyle={() => ({
          w: "fill",
          minW: 0,
          px: 8,
          py: 5,
          radius: 7,
          bg: t().surface,
          fg: t().foreground,
          fontSize: 12,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <Text style={stateStyle}>
          {() => "document-tabs: " + value.get() + " / " + tabs.get().length + " open"}
        </Text>
      </Row>
    </Column>
  );
});
