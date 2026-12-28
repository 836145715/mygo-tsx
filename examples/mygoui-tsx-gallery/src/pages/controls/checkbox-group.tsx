import { Column, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessCheckboxGroup } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const checkboxGroupMeta: ControlMeta = {
    summary: "Select individual items or change all visible items together.",
    code: [
      '<HeadlessCheckboxGroup',
      '  label="Backup" parentLabel="All files"',
      '  items={["Photos", "Videos", "Documents"].map(v => ({ value: v, label: v }))}',
      "  value={selected}",
      "  parentStyle={{ hover: { bg: surfaceHover } }}",
      "/>",
    ].join("\n"),
    api: [
      { name: "items", type: "HeadlessCheckboxOption[]", defaultValue: "—", description: "Keys and labels of the visible options." },
      { name: "value", type: "Reactive<string[]>", defaultValue: "uncontrolled", description: "Tracks selected keys in the visible list." },
      { name: "parentLabel", type: "string", defaultValue: '"All"', description: "Accessible name of the mixed-capable parent checkbox." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the role=group accessible name." },
      { name: "onChange", type: "(selected: string[]) => void", defaultValue: "—", description: "Receives selection changes including parent select-all." },
    ],
    keyboard: [{ keys: "Space / Enter", description: "Toggle the focused checkbox." }],
    accessibility: "Parent reports a mixed state for partial selection.",
    related: ["Checkbox", "Toggle Group", "Toolbar"],
};

export function CheckboxGroupPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { t, reduce, bodyStyle, stateStyle, rowWrap } = previewContext(app);

      const items = [
        { value: "Photos", label: "Photos" },
        { value: "Videos", label: "Videos" },
        { value: "Documents", label: "Documents" },
      ];
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessCheckboxGroup
            label="Backup"
            parentLabel="All files"
            items={items}
            value={signals.checkboxGroup}
            parentStyle={() => ({
              hover: { bg: t().surfaceHover },
              animate: { colors: true, pose: true },
            })}
            itemStyle={() => ({
              hover: { bg: t().surfaceHover },
              animate: { colors: true, pose: true },
            })}
          />
          <Text style={stateStyle}>
            {() => {
              const sel = signals.checkboxGroup.get();
              return "selection: " + (sel.length ? sel.join(",") : "(none)");
            }}
          </Text>
        </Column>
      );
}
