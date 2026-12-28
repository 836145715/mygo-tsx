import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcMenu } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const menuMeta: ControlMeta = {
  summary: "Present commands or mutually exclusive choices in a popup.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcMenu } from "mygoui-tsx";',
    "",
    'const last = signal("none");',
    "const items = [",
    '  { label: "Duplicate", value: "duplicate" },',
    '  { label: "Delete", value: "delete", danger: true },',
    "];",
    "",
    '<UIArcMenu label="Actions" items={items} onSelect={(v) => last.set(v)} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<MenuItemDef[]>", defaultValue: "—", description: "Labels, values, separators, disabled/checked/danger flags." },
    { name: "label / anchor", type: "Reactive<string> / string", defaultValue: "Menu", description: "Trigger caption and accessible name." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Tracks popup visibility." },
    { name: "placement / align / offset", type: "ui.Placement fields", defaultValue: "bottom / start", description: "Popup placement relative to the trigger." },
    { name: "onSelect", type: "(value, item) => void", defaultValue: "—", description: "Runs with the chosen item." },
  ],
  keyboard: [
    { keys: "Up / Down", description: "Move between menu items in the native popup." },
    { keys: "Enter / Space", description: "Activate the focused command." },
    { keys: "Escape", description: "Close the popup menu." },
  ],
  accessibility: "MyGo's native popup menu supplies menu/menuitem keyboard handling, checked/disabled/danger items and Escape/outside dismissal; panel visuals follow the native theme palette.",
  related: ["Context Menu", "Menubar", "Menu (UIArc)"],
};

export function MenuPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const last = signal("none");
  const items = [
    { label: "Duplicate", value: "duplicate" },
    { label: "Rename", value: "rename" },
    { label: "Archive", value: "archive", disabled: true },
    { label: "Divider", value: "", separator: true },
    { label: "Delete", value: "delete", danger: true },
  ];
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcMenu
        label="Actions"
        items={items}
        onSelect={(value: string) => last.set(value)}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset menu"
          text="Reset menu"
          variant="ghost"
          size="small"
          onClick={() => last.set("none")}
        />
        <Text style={stateStyle}>{() => "menu action: " + last.get()}</Text>
      </Row>
    </Column>
  );
}
