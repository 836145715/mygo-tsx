import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcDocumentTabs } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "IDE-style reorderable document tab strip with close buttons, dirty dots, pinned tabs, and + button.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcDocumentTabs } from "mygoui-tsx";',
    "",
    'const tabs = signal([{ id: "readme", title: "README.md" }, { id: "actions.go", title: "actions.go", dirty: true }]);',
    'const active = signal("actions.go");',
    "",
    '<UIArcDocumentTabs label="Editor tabs" tabs={tabs} value={active} maxVisible={3} addable',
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
    { keys: "Delete / Backspace", description: "Close the focused unpinned tab." },
  ],
  accessibility: "The strip uses role=tablist with selected tabs, named close buttons, an add button and an overflow button with expanded state; the active tab uses a raised token surface.",
  related: ["Document Tabs", "Tabs (UIArc)", "Blocks & Chrome"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const tabs = signal([
    { id: "readme", title: "README.md" },
    { id: "actions.go", title: "actions.go", dirty: true },
    { id: "tokens.go", title: "tokens.go" },
    { id: "gallery.go", title: "gallery.go" },
  ]);
  const value = signal("actions.go");
  const next = signal(4);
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
    tabs.set([...tabs.get(), { id, title: "untitled-" + n + ".go", dirty: true }]);
    value.set(id);
  };
  const activeTitle = () => {
    const list = tabs.get();
    const found = list.find((tab) => tab.id === value.get());
    return found ? found.title : "";
  };
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcDocumentTabs
        label="Editor tabs"
        tabs={tabs}
        value={value}
        maxVisible={3}
        addable
        onClose={closeTab}
        onAdd={addTab}
      />
      <Text style={stateStyle}>
        {() => (activeTitle() ? "Active document: " + activeTitle() : "No active document")}
      </Text>
    </Column>
  );
});
