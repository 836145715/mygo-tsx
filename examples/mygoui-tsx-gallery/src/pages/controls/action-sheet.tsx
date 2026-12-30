import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessActionSheet, UIArcButton, alpha } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Present grouped choices in a modal bottom action sheet.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessActionSheet } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "const actions = [",
    '  { label: "Share link", value: "share" },',
    '  { label: "Delete", value: "delete", danger: true },',
    "];",
    "",
    '<HeadlessActionSheet open={open} title="Playlist options" actions={actions} onSelect={(v) => last.set(v)} />',
  ].join("\n"),
  api: [
    { name: "actions", type: "Reactive<ActionSheetItem[]>", defaultValue: "[]", description: "Action rows with description/disabled/danger/separator metadata." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls sheet visibility." },
    { name: "title / message", type: "Reactive<string>", defaultValue: "—", description: "Sheet heading and supporting copy." },
    { name: "cancelLabel / showCancel", type: "Reactive<string> / boolean", defaultValue: "Cancel / true", description: "Cancel row label and visibility." },
    { name: "onSelect / onCancel", type: "(value, item) => void / () => void", defaultValue: "—", description: "Runs before the sheet closes." },
  ],
  keyboard: [
    { keys: "Escape", description: "Dismiss the action sheet." },
    { keys: "Tab / Shift+Tab", description: "Cycle focus through actions and Cancel." },
    { keys: "Enter / Space", description: "Choose the focused action." },
  ],
  accessibility: "DialogBase supplies role=dialog named by the title with focus containment and Escape/outside dismissal; every action and Cancel is a named button with disabled/danger metadata and the list is grouped.",
  related: ["Bottom Sheet", "Alert Dialog", "Sheet (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, bodyStyle, stateStyle } = previewContext(app);
  const open = signal(false);
  const last = signal("none");
  const actions = [
    { label: "Share link", value: "share", description: "Copy a read-only link" },
    { label: "Duplicate", value: "duplicate", description: "Create a copy of this playlist" },
    { label: "Archive", value: "archive", description: "Hidden from search", disabled: true },
    { label: "Divider", value: "", separator: true },
    { label: "Delete", value: "delete", description: "Remove permanently", danger: true },
  ];
  return (
    <Column style={{ w: "fill", maxW: 400, gap: 10, align: "start" }}>
      <UIArcButton label="Open action sheet" text="Open action sheet" variant="secondary" onClick={() => open.set(true)} />
      <HeadlessActionSheet
        open={open}
        title="Playlist options"
        message="Choose what to do with this playlist."
        actions={actions}
        cancelLabel="Cancel"
        onSelect={(value: string) => last.set(value)}
        onCancel={() => last.set("cancelled")}
        style={() => ({
          p: 18,
          gap: 10,
          w: "fill",
          maxW: 460,
          radius: 18,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          shadow: t().shadows.floating,
        })}
        backdropStyle={() => ({
          align: "stretch",
          justify: "end",
          p: 0,
          bg: alpha("#000000", t().dark ? 0.5 : 0.32),
        })}
        titleStyle={() => ({ fg: t().foreground, fontSize: 17, fontWeight: 600 })}
        messageStyle={() => ({ fg: t().textSecondary, fontSize: 13, lineHeight: 1.5, noWrap: false })}
        listStyle={() => ({ w: "fill", minW: 0, gap: 4 })}
        itemStyle={(item: any) => ({
          w: "fill",
          minW: 0,
          h: 46,
          minH: 46,
          px: 12,
          radius: 10,
          borderWidth: 0,
          bg: "#00000000",
          fg: item.danger ? t().danger : t().foreground,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
          disabled: { opacity: 0.45, cursor: "default" },
        })}
        itemLabelStyle={() => ({ fontSize: 14, fontWeight: 500, noWrap: true })}
        itemDescriptionStyle={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}
        separatorStyle={() => ({ w: "fill", h: 1, minH: 1, shrink: 0, bg: t().borderSubtle })}
        cancelStyle={() => ({
          w: "fill",
          h: 42,
          minH: 42,
          px: 12,
          radius: 11,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          fg: t().foreground,
          fontSize: 14,
          fontWeight: 600,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
      />
      <Text style={bodyStyle}>{() => "Actions close the sheet after reporting the choice."}</Text>
      <Text style={stateStyle}>{() => "action: " + last.get() + " / sheet: " + (open.get() ? "open" : "closed")}</Text>
    </Column>
  );
});
