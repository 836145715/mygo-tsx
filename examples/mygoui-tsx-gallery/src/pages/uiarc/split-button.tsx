import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcSplitButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Combine a primary action with a secondary menu trigger.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSplitButton } from "mygoui-tsx";',
    "",
    'const saves = signal(0);',
    'const last = signal("none");',
    "const items = [",
    '  { label: "Save as draft", value: "draft", shortcut: "Ctrl D" },',
    '  { label: "Save a copy", value: "copy" },',
    "];",
    "",
    '<UIArcSplitButton primaryLabel="Save" menuLabel="More save options"',
    '  items={items} onPrimary={() => saves.set(saves.get() + 1)}',
    '  onSelect={(value) => last.set(value)} />',
  ].join("\n"),
  api: [
    { name: "primaryLabel / label", type: "Reactive<string>", defaultValue: "Action", description: "Caption of the primary action button." },
    { name: "items", type: "Reactive<ContextActionItem[]>", defaultValue: "[]", description: "Actions in the chevron dropdown menu." },
    { name: "onPrimary / onClick", type: "() => void / (event) => void", defaultValue: "—", description: "Runs when the primary action is activated." },
    { name: "onSelect", type: "(value, item) => void", defaultValue: "—", description: "Runs with the chosen menu action." },
    { name: "menuLabel", type: "Reactive<string>", defaultValue: "More actions", description: "Accessible name of the menu trigger and menu." },
    { name: "variant / size / disabled", type: "ButtonVariant / LooseSize / Reactive<boolean>", defaultValue: "primary / medium / false", description: "Primary button styling and shared disabled state." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Activate the focused primary or menu trigger button." },
    { keys: "Down / Up / Home / End", description: "Move focus between enabled menu items." },
    { keys: "Escape", description: "Close the menu and restore focus to the chevron trigger." },
  ],
  accessibility: "The primary action and the chevron menu trigger are separate named buttons; the menu trigger exposes aria-expanded and opens a role=menu of menuitem rows with disabled/danger metadata.",
  related: ["Button", "Dropdown menu (UIArc)", "Popconfirm"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const saves = signal(0);
  const last = signal("none");
  const open = signal(false);
  const items = [
    { label: "Save as draft", value: "draft", shortcut: "Ctrl D" },
    { label: "Save a copy", value: "copy", shortcut: "Ctrl Shift S" },
    { label: "Archive", value: "archive", disabled: true },
    { label: "Delete", value: "delete", danger: true },
  ];
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <UIArcSplitButton
        primaryLabel="Save"
        menuLabel="More save options"
        open={open}
        items={items}
        onPrimary={() => saves.update((n) => n + 1)}
        onSelect={(value: string) => last.set(value)}
      />
      <Text style={stateStyle}>
        {() => "saves: " + saves.get() + " / last: " + last.get() + " / menu: " + (open.get() ? "open" : "closed")}
      </Text>
    </Column>
  );
});
