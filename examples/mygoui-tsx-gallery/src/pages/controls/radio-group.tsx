import { Box, Column, Show, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessRadioGroup, type HeadlessRadioRenderState } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const radioGroupMeta: ControlMeta = {
    summary: "Choose one value from a named set of options.",
    code: [
      '<HeadlessRadioGroup',
      '  label="Email digest" value={delivery}',
      '  items={["Daily digest", "Weekly digest", "No emails"].map(v => ({ value: v, label: v }))}',
      "  renderItem={(item, state) => (",
      "    <Box style={() => ({ w: 18, h: 18, radius: 9, p: 3, borderWidth: 1,",
      "      borderColor: state.selected() ? accent : textMuted })}>",
      "      <Show when={state.selected}>",
      "        <Box style={{ w: 10, h: 10, radius: 5, bg: accent }} />",
      "      </Show>",
      "    </Box>",
      "    <Text>{item.label}</Text>",
      "  )}",
      "/>",
    ].join("\n"),
    api: [
      { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Stores the selected key." },
      { name: "defaultValue", type: "string", defaultValue: '""', description: "Initial selection for uncontrolled usage." },
      { name: "items", type: "HeadlessRadioOption[]", defaultValue: "—", description: "Keys and accessible names of the choices." },
      { name: "renderItem", type: "(item, state) => unknown", defaultValue: "label text", description: "Custom radio mark and label." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the role=radiogroup accessible name." },
    ],
    keyboard: [{ keys: "Arrow keys · Home / End", description: "Move and select an option." }],
    accessibility: "Name each item as well as the group; radios use one Tab stop and arrow selection.",
    related: ["Toggle Group", "Switch", "Select (placeholder)"],
};

export function RadioGroupPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { t, reduce, bodyStyle, stateStyle, rowWrap } = previewContext(app);

      const items = [
        { value: "Daily digest", label: "Daily digest" },
        { value: "Weekly digest", label: "Weekly digest" },
        { value: "No emails", label: "No emails" },
      ];
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessRadioGroup
            label="Email digest"
            items={items}
            value={signals.radioDelivery}
            style={() => ({
              direction: "vertical",
              alignSelf: "start",
              gap: 0,
            })}
            itemStyle={() => ({
              direction: "horizontal",
              align: "center",
              gap: 9,
              p: 7,
              px: 9,
              radius: 8,
              w: "fit",
              hover: { bg: t().surfaceHover },
              animate: { colors: true, pose: true },
            })}
            renderItem={(item, state: HeadlessRadioRenderState) => (
              <>
                <Box
                  style={() => ({
                    w: 18,
                    h: 18,
                    radius: 9,
                    p: 3,
                    align: "center",
                    justify: "center",
                    shrink: 0,
                    borderWidth: 1,
                    borderColor: state.selected() ? t().accent : t().textMuted,
                    animate: { spring: "snappy", colors: true, pose: true },
                  })}
                >
                  <Show when={() => state.selected()}>
                    <Box
                      style={() => ({
                        w: 10,
                        h: 10,
                        radius: 5,
                        bg: t().accent,
                        enter: { scale: 0.5, opacity: 0 },
                        exit: { scale: 0.5, opacity: 0 },
                        animate: {
                          spring: "snappy",
                          opacity: true,
                          pose: true,
                          exitDuration: reduce() ? 0 : 160,
                          exitEasing: "easeOut",
                        },
                      })}
                    />
                  </Show>
                </Box>
                <Text style={{ noWrap: true }}>{item.label}</Text>
              </>
            )}
          />
          <Text style={stateStyle}>
            {() => "digest: " + (signals.radioDelivery.get() || "(none)")}
          </Text>
        </Column>
      );
}
