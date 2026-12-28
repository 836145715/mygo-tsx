import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcContextMenu } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const contextMenuMeta: ControlMeta = {
  summary: "Attach contextual actions to a target element.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcContextMenu } from "mygoui-tsx";',
    "",
    'const last = signal("none");',
    "const items = [",
    '  { label: "Copy link", value: "copy" },',
    '  { label: "Delete", value: "delete", danger: true },',
    "];",
    "",
    '<UIArcContextMenu label="File actions" targetLabel="Right-click the card" items={items} onSelect={(v) => last.set(v)} />',
  ].join("\n"),
  api: [
    { name: "targetLabel", type: "Reactive<string>", defaultValue: "—", description: "Focusable trigger caption; right-click or activate to open." },
    { name: "items", type: "Reactive<MenuItemDef[]>", defaultValue: "—", description: "Contextual commands, separators and danger flags." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls panel visibility." },
    { name: "onSelect", type: "(value, item) => void", defaultValue: "—", description: "Runs with the chosen command." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open the action panel from the focusable target." },
    { keys: "Tab", description: "Reach menu items (arrow menu keys inside panels need consumable keys, G25)." },
  ],
  accessibility: "The target is a button with aria-expanded; the panel has role=menu and items carry menuitem/menuitemcheckbox/separator roles. Escape dismissal is not available yet (G25).",
  related: ["Menu", "Menubar", "Context menu (UIArc)"],
};

export function ContextMenuPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const last = signal("none");
  const items = [
    { label: "Copy link", value: "copy" },
    { label: "Duplicate", value: "duplicate" },
    { label: "Sep", value: "", separator: true },
    { label: "Delete", value: "delete", danger: true },
  ];
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcContextMenu
        label="File actions"
        targetLabel="Right-click the card"
        items={items}
        onSelect={(value: string) => last.set(value)}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset context"
          text="Reset context"
          variant="ghost"
          size="small"
          onClick={() => last.set("none")}
        />
        <Text style={stateStyle}>{() => "context: " + last.get()}</Text>
      </Row>
    </Column>
  );
}
