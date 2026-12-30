import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessCommandPalette } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Search and run grouped commands with keyboard navigation.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessCommandPalette } from "mygoui-tsx";',
    "",
    "const last = signal(\"none\");",
    "const commands = [",
    '  { id: "new", label: "New file", group: "File", shortcut: "Ctrl N" },',
    '  { id: "theme", label: "Toggle theme", group: "View", shortcut: "Ctrl T" },',
    "];",
    "",
    '<HeadlessCommandPalette',
    '  triggerLabel="Open command palette" title="Command palette"',
    '  commands={commands} onSelect={(value) => last.set(value)}',
    "/>",
  ].join("\n"),
  api: [
    { name: "commands", type: "Reactive<CommandItem[]>", defaultValue: "[]", description: "Grouped commands with shortcut/description/disabled/danger metadata." },
    { name: "scope", type: "CommandScope", defaultValue: "—", description: "Optional registry populated by HeadlessCommandScope." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls palette visibility." },
    { name: "query / defaultQuery", type: "Reactive<string> / string", defaultValue: "''", description: "Search filter over labels, descriptions, groups and keywords." },
    { name: "recentIds / maxRecent", type: "Reactive<string[]> / number", defaultValue: "local / 4", description: "Recent commands shown in a leading Recent group and updated on select." },
    { name: "onSelect", type: "(value, item) => void", defaultValue: "—", description: "Runs with the chosen command and closes the palette." },
  ],
  keyboard: [
    { keys: "Down / Up", description: "Move the active command (consumed via G25)." },
    { keys: "Home / End", description: "Jump to the first or last enabled command." },
    { keys: "Enter", description: "Run the active command." },
    { keys: "Escape", description: "Dismiss the palette." },
  ],
  accessibility: "DialogBase supplies role=dialog with a named panel and focus containment; the search Input is focused with a G25 ref, command rows are role=option with aria-selected and disabled state, and Escape/Enter/arrow keys are consumed before the native editor sees them.",
  related: ["Command Menu", "Command Scope", "Command palette (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, bodyStyle, stateStyle } = previewContext(app);
  const open = signal(false);
  const last = signal("none");
  const commands = [
    { id: "new-file", label: "New file", group: "File", description: "Create an empty document", shortcut: "Ctrl N", keywords: ["create"] },
    { id: "open-file", label: "Open file", group: "File", shortcut: "Ctrl O" },
    { id: "save-file", label: "Save file", group: "File", shortcut: "Ctrl S" },
    { id: "toggle-theme", label: "Toggle theme", group: "View", shortcut: "Ctrl T" },
    { id: "archive-file", label: "Archive file", group: "Danger", shortcut: "Ctrl A", disabled: true },
    { id: "delete-file", label: "Delete file", group: "Danger", shortcut: "Del", danger: true },
  ];
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <HeadlessCommandPalette
        triggerLabel="Open command palette"
        title="Command palette"
        description="Search commands and press Enter to run one."
        label="Command palette"
        open={open}
        commands={commands}
        placeholder="Search commands..."
        inputStyle={() => ({
          w: "fill",
          h: 38,
          minH: 38,
          px: 11,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          fontSize: 14,
        })}
        titleStyle={() => ({ fg: t().foreground, fontSize: 17, fontWeight: 600 })}
        descriptionTextStyle={bodyStyle}
        groupStyle={() => ({ px: 8, pt: 6, pb: 2, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}
        itemStyle={(item: any) => ({
          w: "fill",
          minW: 0,
          h: 34,
          minH: 34,
          px: 10,
          radius: 8,
          borderWidth: 0,
          bg: "#00000000",
          fg: item.danger ? t().danger : t().foreground,
          fontSize: 14,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
          checked: { bg: t().accentSubtle },
          disabled: { opacity: 0.45, cursor: "default" },
        })}
        descriptionStyle={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}
        shortcutStyle={() => ({ fg: t().textMuted, fontSize: 12, fontFamily: "monospace", noWrap: true })}
        emptyStyle={() => ({ fg: t().textMuted, fontSize: 13, px: 10, py: 12 })}
        onSelect={(value: string) => last.set(value)}
      />
      <Text style={bodyStyle}>{() => "Try filtering with: file, theme or danger."}</Text>
      <Text style={stateStyle}>{() => "palette: " + (open.get() ? "open" : "closed") + " / last: " + last.get()}</Text>
    </Column>
  );
});
