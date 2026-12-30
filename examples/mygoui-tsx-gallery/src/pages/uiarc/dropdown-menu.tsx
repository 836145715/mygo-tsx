import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcDropdownMenu } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Open a styled action menu from a trigger button.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcDropdownMenu } from "mygoui-tsx";',
    "",
    'const last = signal("none");',
    "const items = [",
    '  { label: "Rename", value: "rename", shortcut: "F2" },',
    '  { label: "Delete", value: "delete", shortcut: "Del", danger: true },',
    "];",
    "",
    '<UIArcDropdownMenu label="Actions" items={items} onSelect={(value) => last.set(value)} />',
  ].join("\n"),
  api: [
    { name: "label", type: "Reactive<string>", defaultValue: "Actions", description: "Trigger caption, menu label and accessible name." },
    { name: "items", type: "Reactive<ContextActionItem[]>", defaultValue: "[]", description: "Action items with shortcut/description/disabled/danger/checked metadata." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls menu visibility." },
    { name: "onSelect", type: "(value, item) => void", defaultValue: "—", description: "Runs with the chosen item and closes the menu." },
    { name: "anchorStyle / style", type: "StyleSpec", defaultValue: "UIArc tokens", description: "Override trigger or panel styling." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open the menu from the trigger." },
    { keys: "Down / Up / Home / End", description: "Move focus between enabled items (consumed via G25)." },
    { keys: "Escape", description: "Close and restore focus to the trigger." },
    { keys: "Enter / Space", description: "Select the focused item." },
  ],
  accessibility: "The trigger exposes aria-expanded and the panel is role=menu named by its label with menuitem/menuitemcheckbox/separator rows. Disabled items are skipped, Escape closes, and an accessible-hidden backdrop dismisses outside presses.",
  related: ["Dropdown menu (UIArc)", "Context Actions", "Split Button"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  const last = signal("none");
  const items = [
    { label: "Duplicate", value: "duplicate", shortcut: "Ctrl D" },
    { label: "Rename", value: "rename", shortcut: "F2" },
    { label: "Archive", value: "archive", disabled: true },
    { label: "Sep", value: "", separator: true },
    { label: "Delete", value: "delete", shortcut: "Del", danger: true },
  ];
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <UIArcDropdownMenu
        label="Actions"
        open={open}
        items={items}
        onSelect={(value: string) => last.set(value)}
      />
      <Text style={stateStyle}>{() => "menu: " + (open.get() ? "open" : "closed") + " / action: " + last.get()}</Text>
    </Column>
  );
});
