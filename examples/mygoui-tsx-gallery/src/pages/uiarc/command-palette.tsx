import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcCommandPalette } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Search grouped commands in a styled modal palette.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcCommandPalette } from "mygoui-tsx";',
    "",
    'const last = signal("none");',
    "const commands = [",
    '  { id: "new", label: "New project", group: "Projects", shortcut: "Ctrl N" },',
    '  { id: "invite", label: "Invite teammate", group: "Team", shortcut: "Ctrl I" },',
    "];",
    "",
    '<UIArcCommandPalette triggerLabel="Open command palette" title="Command palette"',
    '  commands={commands} onSelect={(value) => last.set(value)} />',
  ].join("\n"),
  api: [
    { name: "commands / scope", type: "Reactive<CommandItem[]> / CommandScope", defaultValue: "[] / —", description: "Grouped commands or nested scope registry." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls palette visibility." },
    { name: "query / defaultQuery", type: "Reactive<string> / string", defaultValue: "''", description: "Search filter over labels, descriptions, groups and keywords." },
    { name: "recentIds / maxRecent", type: "Reactive<string[]> / number", defaultValue: "local / 4", description: "Recent command group and limit." },
    { name: "onSelect", type: "(value, item) => void", defaultValue: "—", description: "Runs with the chosen command and closes the palette." },
    { name: "triggerLabel / triggerStyle", type: "Reactive<string> / StyleSpec", defaultValue: "—", description: "Optional styled trigger button." },
  ],
  keyboard: [
    { keys: "Down / Up", description: "Move the active command (consumed via G25)." },
    { keys: "Home / End", description: "Jump to first or last enabled command." },
    { keys: "Enter", description: "Run the active command." },
    { keys: "Escape", description: "Dismiss the palette." },
  ],
  accessibility: "The Overlay modal supplies the .42/.56 scrim, focus containment and role=dialog; the r20 p0 palette has a 54px search header with clear and ESC buttons, 38px command rows with Command icon and kbd pills, and a search empty state.",
  related: ["Command Palette", "Command Menu", "Command Scope"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  const last = signal("none");
  const commands = [
    { id: "new-project", label: "New project", group: "Projects", description: "Start a blank workspace", shortcut: "Ctrl N", keywords: ["create"] },
    { id: "open-recent", label: "Open recent", group: "Projects", shortcut: "Ctrl O" },
    { id: "invite", label: "Invite teammate", group: "Team", description: "Send email invitation", shortcut: "Ctrl I" },
    { id: "settings", label: "Open settings", group: "Workspace", shortcut: "Ctrl ," },
    { id: "delete", label: "Delete project", group: "Danger", shortcut: "Del", danger: true },
  ];
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <UIArcCommandPalette
        triggerLabel="Open command palette"
        title="Command palette"
        description="Search commands and press Enter to run one."
        label="Command palette"
        open={open}
        commands={commands}
        onSelect={(value: string) => last.set(value)}
      />
      <Text style={stateStyle}>{() => "palette: " + (open.get() ? "open" : "closed") + " / last: " + last.get()}</Text>
    </Column>
  );
});
