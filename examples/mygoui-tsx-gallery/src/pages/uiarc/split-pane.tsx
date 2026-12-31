import { Box, Column, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcSplitPane } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Resizable split container with centered 4×32px pill hover grip, Limits clamping, and Collapsed animation.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSplitPane } from "mygoui-tsx";',
    "",
    "const size = signal(220);",
    "",
    "<UIArcSplitPane size={size} minSize={120} maxSize={420} gripAlways",
    '  first={<Text>Leading pane</Text>} second={<Text>Drag the centered divider grip</Text>} />',
  ].join("\n"),
  api: [
    { name: "size / defaultSize", type: "Reactive<number> / number", defaultValue: "240", description: "First pane width or height in DIPs." },
    { name: "minSize / maxSize / step", type: "number", defaultValue: "120 / 640 / 16", description: "Resize bounds and keyboard step." },
    { name: "gripAlways", type: "boolean", defaultValue: "false", description: "Keeps the centered 4×32 pill handle visible at rest." },
    { name: "orientation / onSizeChange", type: '"horizontal" | "vertical" / callback', defaultValue: "horizontal / —", description: "Split axis and resize callback." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Resize horizontally when the divider is focused (consumed via G25)." },
    { keys: "Up / Down", description: "Resize vertically for vertical split panes." },
    { keys: "Home / End", description: "Jump to minSize or maxSize." },
  ],
  accessibility: "The divider is a focusable role=separator with a 12px hit area, hairline border, 4×32 centered pill grip and keyboard resizing consumed so the page never scrolls.",
  related: ["Resizable Group", "Scaffold", "Workspace"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const size = signal(220);
  return (
    <Column style={{ w: "fill", maxW: 640, gap: 10, align: "start" }}>
      <Box
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          h: 180,
          minH: 180,
          radius: 16,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          overflow: "clip",
          shrink: 0,
        })}
      >
        <UIArcSplitPane
          label="Split preview"
          size={size}
          minSize={120}
          maxSize={420}
          step={14}
          gripAlways
          style={(): StyleSpec => ({ w: "fill", h: "fill", gap: 0 })}
          first={
            <Box style={{ p: 16 }}>
              <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
                Leading pane
              </Text>
            </Box>
          }
          second={
            <Box style={{ p: 16 }}>
              <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 14, noWrap: true })}>
                Drag the centered divider grip
              </Text>
            </Box>
          }
        />
      </Box>
      <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
        {() => "Leading pane: " + Math.round(size.get()) + "px"}
      </Text>
    </Column>
  );
});
