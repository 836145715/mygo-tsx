import { Column, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessToggleGroup, alpha } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const toggleGroupMeta: ControlMeta = {
    summary: "Combine related toggles with one keyboard entry point.",
    code: [
      '<HeadlessToggleGroup',
      '  label="Project view" mode="single"',
      '  items={["List", "Grid", "Board"].map(v => ({ value: v, label: v }))}',
      "  value={view}",
      "  itemStyle={() => ({",
      "    px: 12, py: 7, radius: 8,",
      "    hover: { bg: surfacePressed },",
      "    checked: { bg: alpha(accent, 0.22) },",
      "  })}",
      "/>",
    ].join("\n"),
    api: [
      { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Sets the navigation direction." },
      { name: "mode", type: '"single" | "multiple"', defaultValue: "single", description: "Single selection model or independent multi-selection." },
      { name: "value", type: "Reactive<string | string[]>", defaultValue: "uncontrolled", description: "Selected key(s)." },
      { name: "allowEmpty", type: "boolean", defaultValue: "false", description: "Whether a single-selection group may clear to empty." },
      { name: "items", type: "HeadlessToggleOption[]", defaultValue: "—", description: "Options for the toggles." },
    ],
    keyboard: [
      { keys: "Arrow keys · Home / End", description: "Move focus between toggles without changing selection." },
      { keys: "Space / Enter", description: "Toggle the focused item." },
    ],
    accessibility: "Give the group (role=group) a name describing the choice; each item is role=togglebutton.",
    related: ["Toggle", "Toolbar", "Radio Group"],
};

export function ToggleGroupPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { t, reduce, bodyStyle, stateStyle, rowWrap } = previewContext(app);

      const items = [
        { value: "List", label: "List" },
        { value: "Grid", label: "Grid" },
        { value: "Board", label: "Board" },
      ];
      const groupStyle = (): StyleSpec => ({
        direction: "horizontal" as const,
        align: "center" as const,
        alignSelf: "start" as const,
        gap: 4,
        p: 4,
        radius: 12,
        w: "fit" as const,
        bg: t().surfaceHover,
        animate: { colors: true },
      });
      const itemStyle = (): StyleSpec => ({
        px: 12,
        py: 7,
        radius: 8,
        w: "fit" as const,
        borderWidth: 0,
        bg: "#00000000",
        fg: t().foreground,
        hover: { bg: t().surfacePressed },
        checked: { bg: alpha(t().accent, 0.22) },
        animate: { spring: "snappy", colors: true, pose: true },
      });
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessToggleGroup
            label="Project view"
            mode="single"
            orientation="horizontal"
            items={items}
            value={signals.toggleGroupView}
            style={groupStyle}
            itemStyle={itemStyle}
          />
          <Text style={stateStyle}>
            {() => "view: " + (signals.toggleGroupView.get() || "none")}
          </Text>
        </Column>
      );
}

