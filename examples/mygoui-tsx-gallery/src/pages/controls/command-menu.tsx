import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessCommandMenu } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Open a filtered menu of grouped commands with shortcut hints.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessCommandMenu } from "mygoui-tsx";',
    "",
    "const last = signal(\"none\");",
    "const commands = [",
    '  { id: "duplicate", label: "Duplicate", group: "Edit", shortcut: "Ctrl D" },',
    '  { id: "delete", label: "Delete", group: "Danger", shortcut: "Del", danger: true },',
    "];",
    "",
    '<HeadlessCommandMenu label="Actions" menuLabel="Command menu" commands={commands} onSelect={(value) => last.set(value)} />',
  ].join("\n"),
  api: [
    { name: "label / menuLabel", type: "Reactive<string>", defaultValue: "Commands", description: "Trigger caption and accessible menu name." },
    { name: "commands", type: "Reactive<CommandItem[]>", defaultValue: "[]", description: "Grouped commands with shortcuts and disabled/danger flags." },
    { name: "scope", type: "CommandScope", defaultValue: "—", description: "Optional nested command registry." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls the anchored menu." },
    { name: "placement / align / offset", type: "ui.Placement fields", defaultValue: "bottom / start / 6", description: "Popup placement relative to the trigger." },
    { name: "onSelect", type: "(value, item) => void", defaultValue: "—", description: "Runs with the chosen command and closes the menu." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Toggle the menu from its trigger." },
    { keys: "Down / Up", description: "Move the active command inside the filter input." },
    { keys: "Enter", description: "Run the active command." },
    { keys: "Escape", description: "Close the menu." },
  ],
  accessibility: "The trigger is a native popup anchor with aria-expanded; PopoverMenuBase/PopoverBase dismisses on outside press and Escape while the filter Input exposes a listbox of option rows with aria-selected and disabled state.",
  related: ["Command Palette", "Command Scope", "Menu"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const open = signal(false);
  const last = signal("none");
  const commands = [
    { id: "duplicate", label: "Duplicate", group: "Edit", description: "Create a copy", shortcut: "Ctrl D" },
    { id: "rename", label: "Rename", group: "Edit", shortcut: "F2" },
    { id: "archive", label: "Archive", group: "Edit", shortcut: "Ctrl A", disabled: true },
    { id: "delete", label: "Delete", group: "Danger", shortcut: "Del", danger: true },
  ];
  return (
    <Column style={{ w: "fill", maxW: 400, gap: 10, align: "start" }}>
      <HeadlessCommandMenu
        label="Actions"
        menuLabel="Command menu"
        open={open}
        commands={commands}
        placement="bottom"
        align="start"
        anchorStyle={() => ({
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: "fit",
          h: 36,
          minH: 36,
          px: 12,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          fontSize: 14,
          fontWeight: 500,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        style={() => ({
          p: 6,
          gap: 6,
          minW: 260,
          maxW: 320,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        inputStyle={() => ({
          w: "fill",
          h: 34,
          minH: 34,
          px: 9,
          radius: 8,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          fontSize: 13,
        })}
        groupStyle={() => ({ px: 8, pt: 4, pb: 2, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}
        itemStyle={(item: any) => ({
          w: "fill",
          minW: 0,
          h: 32,
          minH: 32,
          px: 9,
          radius: 8,
          borderWidth: 0,
          bg: "#00000000",
          fg: item.danger ? t().danger : t().foreground,
          fontSize: 13,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
          checked: { bg: t().accentSubtle },
          disabled: { opacity: 0.45, cursor: "default" },
        })}
        descriptionStyle={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}
        shortcutStyle={() => ({ fg: t().textMuted, fontSize: 12, fontFamily: "monospace", noWrap: true })}
        onSelect={(value: string) => last.set(value)}
      />
      <Text style={stateStyle}>{() => "menu: " + (open.get() ? "open" : "closed") + " / last: " + last.get()}</Text>
    </Column>
  );
});
