import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcNavigationMenu } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const navigationMenuMeta: ControlMeta = {
  summary: "Combine direct links with grouped navigation panels.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcNavigationMenu } from "mygoui-tsx";',
    "",
    'const active = signal("home");',
    'const open = signal("");',
    'const items = [{ value: "products", label: "Products", links: [{ value: "frontend", label: "Frontend" }] }];',
    "",
    '<UIArcNavigationMenu label="Main" items={items} active={active} openValue={open} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<NavMenuItem[]>", defaultValue: "—", description: "Top links with optional grouped link panels." },
    { name: "active", type: "Reactive<string>", defaultValue: "—", description: "Identifies the active entry." },
    { name: "openValue / onOpenChange", type: "Reactive<string> / fn", defaultValue: '""', description: "Which grouped panel is open." },
    { name: "onChange", type: "(value: string) => void", defaultValue: "—", description: "Reports activation of a link or direct item." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Move focus between top-level triggers." },
    { keys: "Enter / Space", description: "Open a grouped panel or follow a direct link." },
  ],
  accessibility: "The region is named navigation; triggers are menubuttons with aria-expanded and grouped panels contain menuitem links. Escape is not consumable yet (G25).",
  related: ["Menubar", "Tabs", "Navigation menu (UIArc)"],
};

export function NavigationMenuPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const active = signal("home");
  const openValue = signal("");
  const items = [
    { value: "home", label: "Home", content: "Welcome home." },
    {
      value: "products",
      label: "Products",
      links: [
        { value: "frontend", label: "Frontend" },
        { value: "backend", label: "Backend" },
      ],
    },
    {
      value: "docs",
      label: "Docs",
      links: [
        { value: "guide", label: "Guide" },
        { value: "api", label: "API reference" },
      ],
    },
  ];
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <UIArcNavigationMenu
        label="Main"
        items={items}
        active={active}
        openValue={openValue}
        style={{ w: "fill" }}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset navigation"
          text="Reset navigation"
          variant="ghost"
          size="small"
          onClick={() => {
            active.set("home");
            openValue.set("");
          }}
        />
        <Text style={stateStyle}>{() => "nav: " + (active.get() || "(none)")}</Text>
      </Row>
    </Column>
  );
}
