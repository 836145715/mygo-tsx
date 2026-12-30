import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcDocumentTabs } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Manage open documents with a styled tab strip, dirty markers, close/add controls and overflow.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcDocumentTabs } from "mygoui-tsx";',
    "",
    'const tabs = signal([{ id: "app", title: "App.tsx" }]);',
    'const active = signal("app");',
    "",
    '<UIArcDocumentTabs tabs={tabs} value={active} maxVisible={3} addable',
    '  onClose={closeTab} onAdd={addTab} />',
  ].join("\n"),
  api: [
    { name: "tabs", type: "Reactive<DocumentTab[]>", defaultValue: "[]", description: "Open documents with id, title, dirty and closable flags." },
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: "first tab", description: "Active document id." },
    { name: "maxVisible / overflowLabel", type: "number / Reactive<string>", defaultValue: "6 / More tabs (n)", description: "Tabs beyond maxVisible move into the overflow menu." },
    { name: "onClose / onAdd", type: "(id) => void / () => void", defaultValue: "—", description: "Close and add requests." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Move focus across visible tabs." },
    { keys: "Enter / Space", description: "Select a tab or activate close/add/overflow." },
  ],
  accessibility: "The strip uses role=tablist with selected tabs, named close buttons, an add button and an overflow button with expanded state; the active tab uses a raised token surface.",
  related: ["Document Tabs", "Tabs (UIArc)", "Blocks & Chrome"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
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
    <Column style={{ w: "fill", maxW: 540, gap: 10, align: "start" }}>
      <UIArcDocumentTabs
        label="Open files"
        tabs={tabs}
        value={value}
        maxVisible={3}
        addable
        onClose={closeTab}
        onAdd={addTab}
      />
      <Text style={stateStyle}>
        {() => "doc-tabs: " + value.get() + " / " + tabs.get().length + " open"}
      </Text>
    </Column>
  );
});
