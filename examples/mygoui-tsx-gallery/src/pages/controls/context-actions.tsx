import { Column, Row, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessContextActions } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Attach a keyboard-navigable action menu to a target.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessContextActions } from "mygoui-tsx";',
    "",
    "const last = signal(\"none\");",
    "const items = [",
    '  { label: "Copy link", value: "copy", shortcut: "Ctrl C" },',
    '  { label: "Delete", value: "delete", danger: true, shortcut: "Del" },',
    "];",
    "",
    '<HeadlessContextActions targetLabel="Right-click the card" label="File actions" items={items} onSelect={(value) => last.set(value)} />',
  ].join("\n"),
  api: [
    { name: "targetLabel", type: "Reactive<string>", defaultValue: "—", description: "Focusable trigger caption; activation or right-click opens the menu." },
    { name: "items", type: "Reactive<ContextActionItem[]>", defaultValue: "[]", description: "Commands with shortcut/description/disabled/danger/checked metadata." },
    { name: "openOn", type: '"click" | "context" | "both"', defaultValue: "both", description: "Which trigger gestures open the menu." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls panel visibility." },
    { name: "renderTarget", type: "(state) => unknown", defaultValue: "text button", description: "Customize the focusable trigger contents." },
    { name: "onSelect", type: "(value, item) => void", defaultValue: "—", description: "Runs with the chosen action and closes the menu." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open from the focused target; activate a focused item." },
    { keys: "Down / Up / Home / End", description: "Move focus between enabled menu items (consumed via G25)." },
    { keys: "Escape", description: "Close and return focus to the target." },
    { keys: "Right-click", description: "Open the contextual menu over the target." },
  ],
  accessibility: "The target is a focusable role=button with aria-expanded; the popup is a role=menu with menuitem/menuitemcheckbox/separator roles. Disabled items stay focusable-inaccessible and skipped, Escape restores focus, and an accessible-hidden backdrop closes on outside press.",
  related: ["Context Menu", "Dropdown menu (UIArc)", "Command Menu"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, bodyStyle, stateStyle } = previewContext(app);
  const open = signal(false);
  const last = signal("none");
  const items = [
    { label: "Copy link", value: "copy", shortcut: "Ctrl C" },
    { label: "Duplicate", value: "duplicate", description: "Create a copy" },
    { label: "Archive", value: "archive", disabled: true },
    { label: "Sep", value: "", separator: true },
    { label: "Delete", value: "delete", danger: true, shortcut: "Del" },
  ];
  const itemStyle = (item: any): StyleSpec => ({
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
  });
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <HeadlessContextActions
        targetLabel="Right-click the card"
        label="File actions"
        open={open}
        items={items}
        onSelect={(value: string) => last.set(value)}
        targetStyle={() => ({
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: "fit",
          h: 44,
          minH: 44,
          px: 16,
          radius: 12,
          borderWidth: 1,
          borderColor: t().borderStrong,
          bg: t().surface,
          fg: t().textSecondary,
          fontSize: 14,
          fontWeight: 500,
          cursor: "pointer",
          hover: { bg: t().surfaceMuted, fg: t().foreground },
        })}
        menuStyle={() => ({
          p: 4,
          gap: 2,
          minW: 200,
          maxW: 260,
          top: 50,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          shadow: t().shadows.raised,
        })}
        itemStyle={itemStyle}
        shortcutStyle={() => ({ fg: t().textMuted, fontSize: 12, fontFamily: "monospace", noWrap: true })}
        descriptionStyle={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}
        separatorStyle={() => ({ w: "fill", h: 1, minH: 1, shrink: 0, bg: t().borderSubtle })}
      />
      <Text style={bodyStyle}>{() => "Right-click the target or press Enter; arrows move inside the menu."}</Text>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <Text style={stateStyle}>{() => "context: " + last.get() + " / menu: " + (open.get() ? "open" : "closed")}</Text>
      </Row>
    </Column>
  );
});
