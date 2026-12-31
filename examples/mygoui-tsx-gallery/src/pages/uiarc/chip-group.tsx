import { Column, signal } from "@mygo-tsx/core";
import { UIArcChipGroup } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Wrapping pill filters that reveal a leading checkmark icon and subtle accent border when selected.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcChipGroup } from "mygoui-tsx";',
    "",
    'const selected = signal(["Keyboard nav", "Oklab tokens"]);',
    "",
    "<UIArcChipGroup",
    '  label="Capabilities"',
    '  mode="multiple"',
    "  value={selected}",
    '  items={["Keyboard nav", "Virtual scroll", "Oklab tokens", "Native flyout"].map((v) => ({ value: v, label: v }))}',
    "/>",
  ].join("\n"),
  api: [
    { name: "mode", type: '"single" | "multiple"', defaultValue: "multiple", description: "Selection model for the chips." },
    { name: "value / defaultValue", type: "Reactive<string | string[]>", defaultValue: "[]", description: "Selected chip values." },
    { name: "items", type: "HeadlessToggleOption[]", defaultValue: "—", description: "Independent pill chips with reactive boolean signals." },
  ],
  keyboard: [
    { keys: "Space / Enter", description: "Toggle chip selection." },
  ],
  accessibility: "Each chip is a toggle button in a named group; checked state is exposed to assistive technology.",
  related: ["Toggle group", "Tag input", "Checkbox group"],
}, (_props: ControlPreviewProps): unknown => {
  const selected = signal<string[]>(["Keyboard nav", "Oklab tokens"]);
  const items = [
    { value: "Keyboard nav", label: "Keyboard nav" },
    { value: "Virtual scroll", label: "Virtual scroll" },
    { value: "Oklab tokens", label: "Oklab tokens" },
    { value: "Native flyout", label: "Native flyout" },
  ];
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcChipGroup
        label="Capabilities"
        mode="multiple"
        value={selected}
        items={items}
      />
    </Column>
  );
});
