import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcDocumentTabs, type DocumentTab } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "IDE-style reorderable document tab strip built on beta.13 TabsBase with close buttons, dirty dots, pinned tabs, and + button.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcDocumentTabs } from "mygoui-tsx";',
    "",
    "const tabs = signal<DocumentTab[]>([",
    '  { id: "readme", title: "README.md", icon: "FileText", pinned: true },',
    '  { id: "actions", title: "actions.go", icon: "FileCode2", dirty: true },',
    "]);",
    'const selected = signal("actions");',
    "",
    '<UIArcDocumentTabs label="Editor tabs" tabs={tabs} value={selected}',
    "  onAdd={addTab} />",
  ].join("\n"),
  api: [
    { name: "tabs / value", type: "Reactive<DocumentTab[]> / Reactive<string>", defaultValue: "[] / first tab", description: "Open documents with id, title, icon, dirty, pinned and closable flags." },
    { name: "maxVisible / overflowLabel", type: "number / Reactive<string>", defaultValue: "6 / More tabs (n)", description: "Tabs beyond maxVisible move into the overflow menu." },
    { name: "onClose / onAdd", type: "(id) => void / () => void", defaultValue: "—", description: "Close and add requests; pinned tabs omit the close button." },
    { name: "addable / closable", type: "boolean", defaultValue: "false / true", description: "Show the trailing + button or disable close controls." },
  ],
  keyboard: [
    { keys: "Left / Right / Home / End", description: "Navigate between open tabs." },
    { keys: "Delete / Backspace", description: "Close focused unpinned tab." },
  ],
  accessibility: "The strip uses role=tablist with selected tabs, named close buttons, an add button and an overflow button with expanded state; the active tab uses a raised token surface.",
  related: ["Tabs (UIArc)", "Title bar & Window", "Blocks & Chrome"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const tabs = signal<DocumentTab[]>([
    { id: "readme", title: "README.md", icon: "FileText", pinned: true },
    { id: "actions", title: "actions.go", icon: "FileCode2", dirty: true },
    { id: "tokens", title: "tokens.go", icon: "Palette" },
    { id: "gallery", title: "gallery.go", icon: "Layers" },
  ]);
  const value = signal("actions");
  const counter = signal(3);
  const closeTab = (id: string) => {
    const list = tabs.get();
    const index = list.findIndex((tab) => tab.id === id);
    if (index < 0) return;
    const remaining = list.filter((tab) => tab.id !== id);
    tabs.set(remaining);
    if (value.get() === id) value.set(remaining[Math.min(index, remaining.length - 1)]?.id ?? "");
  };
  const addTab = () => {
    const n = counter.get() + 1;
    counter.set(n);
    const id = "untitled-" + n;
    const next = [...tabs.get(), { id, title: "untitled-" + n + ".go", icon: "FileCode2", dirty: true }];
    tabs.set(next);
    value.set(id);
  };
  const activeTitle = () => {
    const list = tabs.get();
    const found = list.find((tab) => tab.id === value.get());
    return found ? found.title : "";
  };
  return (
    <Column style={{ w: "fill", maxW: 680, gap: 10, align: "start" }}>
      <UIArcDocumentTabs
        label="Editor tabs"
        tabs={tabs}
        value={value}
        maxVisible={4}
        addable
        onClose={closeTab}
        onAdd={addTab}
        style={{ w: "fill" }}
      />
      <Text style={stateStyle}>{() => (activeTitle() ? "Active document: " + activeTitle() : "No active document")}</Text>
    </Column>
  );
});
