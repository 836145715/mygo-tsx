import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcMenubar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Navigate several command menus in one row.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcMenubar } from "mygoui-tsx";',
    "",
    'const openMenu = signal("");',
    'const menus = [{ id: "file", label: "File", items: [{ label: "New", value: "new" }] }];',
    "",
    '<UIArcMenubar label="Application" menus={menus} openMenu={openMenu} onSelect={(m, v) => active.set(m.id + ":" + v)} />',
  ].join("\n"),
  api: [
    { name: "menus", type: "Reactive<MenubarMenu[]>", defaultValue: "—", description: "Top-level menus with labels and item lists." },
    { name: "openMenu / defaultOpenMenu", type: "Reactive<string> / string", defaultValue: '""', description: "Id of the single open menu panel." },
    { name: "onSelect", type: "(menu, value, item) => void", defaultValue: "—", description: "Reports chosen commands with their menu." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the menubar group and row." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Move focus between Ghost Small menubar triggers." },
    { keys: "Enter / Space / ArrowDown", description: "Open or close the focused menu." },
    { keys: "ArrowUp / ArrowDown / Escape", description: "Navigate the Overlay menu rows, then close back to the trigger." },
  ],
  accessibility: "The row has role=menubar with menubutton triggers reporting aria-expanded; each open Overlay panel has role=menu with r18 p5 rows and focusable menu items.",
  related: ["Menu", "Context Menu", "Menubar (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const openMenu = signal("");
  const last = signal("none");
  const menus = [
    {
      id: "file",
      label: "File",
      items: [
        { label: "New", value: "new" },
        { label: "Open", value: "open" },
      ],
    },
    {
      id: "edit",
      label: "Edit",
      items: [
        { label: "Undo", value: "undo" },
        { label: "Redo", value: "redo", disabled: true },
      ],
    },
  ];
  return (
    <Column
      style={() => ({
        w: "fill",
        ...(props.section === "uiarc" ? { maxW: 300 } : {}),
        gap: 10,
        align: "start",
      })}
    >
      <UIArcMenubar
        label="Application"
        menus={menus}
        openMenu={openMenu}
        onSelect={(menu: { id?: string; label: string }, value: string) =>
          last.set((menu.id || menu.label) + ":" + value)
        }
        style={{ w: "fill" }}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset menubar"
          text="Reset menubar"
          variant="ghost"
          size="small"
          onClick={() => {
            last.set("none");
            openMenu.set("");
          }}
        />
        <Text style={stateStyle}>{() => "menubar: " + last.get()}</Text>
      </Row>
    </Column>
  );
});
