import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessCommandPalette, HeadlessCommandScope, createCommandScope } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Register nested command groups into an explicit scope.",
  code: [
    'import { HeadlessCommandPalette, HeadlessCommandScope, createCommandScope } from "mygoui-tsx";',
    "",
    "const scope = createCommandScope();",
    "",
    '<HeadlessCommandScope scope={scope} id="workspace" label="Workspace" commands={workspaceCommands}>',
    '  <HeadlessCommandScope scope={scope} id="files" parent="workspace" label="Files" commands={fileCommands}>',
    '    <HeadlessCommandPalette triggerLabel="Open scoped palette" scope={scope} />',
    "  </HeadlessCommandScope>",
    "</HeadlessCommandScope>",
  ].join("\n"),
  api: [
    { name: "scope", type: "CommandScope", defaultValue: "—", description: "Registry created by createCommandScope() and shared with palette/menu." },
    { name: "id / parent", type: "string / string", defaultValue: "—", description: "Scope identity and optional parent id for nested group paths." },
    { name: "label", type: "Reactive<string>", defaultValue: "id", description: "Human-readable scope label shown as the group path." },
    { name: "commands", type: "Reactive<CommandItem[]>", defaultValue: "[]", description: "Commands owned by this scope; item.group overrides the path." },
    { name: "children", type: "unknown", defaultValue: "—", description: "Nested scopes or a palette/menu consuming the registry." },
  ],
  keyboard: [
    { keys: "Down / Up / Enter / Escape", description: "Palette navigation consumes keys after scope commands are flattened." },
    { keys: "Enter / Space", description: "Activate nested controls." },
  ],
  accessibility: "CommandScope is behavior-only and renders a neutral Column; nested scopes appear as group headings (Workspace / Files) inside the consuming palette/listbox, and unmounting a scope unregisters its commands.",
  related: ["Command Palette", "Command Menu", "Context Actions"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, bodyStyle, stateStyle } = previewContext(app);
  const scope = createCommandScope();
  const open = signal(false);
  const last = signal("none");
  const workspaceCommands = [
    { id: "ws-new", label: "New workspace", group: "Workspace", shortcut: "Ctrl Shift N", keywords: ["create"] },
    { id: "ws-settings", label: "Workspace settings", group: "Workspace", shortcut: "Ctrl ," },
  ];
  const fileCommands = [
    { id: "file-new", label: "New file", group: "Workspace / Files", shortcut: "Ctrl N", keywords: ["create"] },
    { id: "file-rename", label: "Rename file", group: "Workspace / Files", shortcut: "F2" },
    { id: "file-delete", label: "Delete file", group: "Workspace / Files", shortcut: "Del", danger: true },
  ];
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <HeadlessCommandScope
        scope={scope}
        id="workspace"
        label="Workspace"
        commands={workspaceCommands}
        style={{ w: "fill", minW: 0, gap: 8, align: "start" }}
      >
        <HeadlessCommandScope
          scope={scope}
          id="files"
          parent="workspace"
          label="Files"
          commands={fileCommands}
          style={{ w: "fill", minW: 0, gap: 8, align: "start" }}
        >
          <HeadlessCommandPalette
            triggerLabel="Open scoped palette"
            title="Scoped commands"
            label="Scoped commands"
            open={open}
            scope={scope}
            onSelect={(value: string) => last.set(value)}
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
            style={() => ({ p: 10, gap: 8, minW: 300, maxW: 440, radius: 14, bg: t().surface, fg: t().foreground })}
            titleStyle={() => ({ fg: t().foreground, fontSize: 17, fontWeight: 600 })}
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
            })}
            shortcutStyle={() => ({ fg: t().textMuted, fontSize: 12, fontFamily: "monospace", noWrap: true })}
            emptyStyle={() => ({ fg: t().textMuted, fontSize: 13, px: 10, py: 12 })}
          />
        </HeadlessCommandScope>
      </HeadlessCommandScope>
      <Text style={bodyStyle}>
        {() => "scopes: " + scope.entries().map((entry) => entry.label).join(" | ")}
      </Text>
      <Text style={stateStyle}>
        {() => "palette: " + (open.get() ? "open" : "closed") + " / last: " + last.get()}
      </Text>
    </Column>
  );
});
