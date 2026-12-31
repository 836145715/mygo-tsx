import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcCheckboxGroup } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Select individual folders or change every enabled folder with one checkbox.",
  code: [
    '<UIArcCheckboxGroup',
    '  label="Offline access" parentLabel="All folders"',
    '  items={["Photos", "Videos", "Documents"].map(v => ({ value: v, label: v }))}',
    "  value={selected}",
    "/>",
  ].join("\n"),
  api: [
    { name: "items", type: "HeadlessCheckboxOption[]", defaultValue: "—", description: "Keys and labels of the visible options." },
    { name: "value", type: "Reactive<string[]>", defaultValue: "uncontrolled", description: "Tracks selected keys in the visible list." },
    { name: "parentLabel", type: "string", defaultValue: '"All"', description: "Accessible name of the mixed-capable parent checkbox." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the role=group accessible name." },
    { name: "indent", type: "number", defaultValue: "18", description: "Left indent of the item column." },
  ],
  keyboard: [{ keys: "Space", description: "Toggle the focused checkbox." }],
  accessibility: "Parent reports a mixed state for partial selection.",
  related: ["Checkbox", "Toggle Group", "Toolbar"],
}, (props: ControlPreviewProps): unknown => {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);

  const items = [
    { value: "Photos", label: "Photos" },
    { value: "Videos", label: "Videos" },
    { value: "Documents", label: "Documents" },
  ];
  if (props.section === "uiarc") {
    const selected = signal<string[]>(["Photos"]);
    return (
      <Column style={{ w: "fill", gap: 12, align: "start" }}>
        <UIArcCheckboxGroup
          label="Offline access"
          parentLabel="All folders"
          items={items}
          value={selected}
          style={() => ({ gap: 2 })}
        />
      </Column>
    );
  }

  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcCheckboxGroup
        label="Backup"
        parentLabel="All files"
        items={items}
        value={signals.checkboxGroup}
        style={() => ({ gap: 2 })}
      />
      <Text style={stateStyle}>
        {() => {
          const sel = signals.checkboxGroup.get();
          return "selection: " + (sel.length ? sel.join(",") : "(none)");
        }}
      </Text>
    </Column>
  );
});
