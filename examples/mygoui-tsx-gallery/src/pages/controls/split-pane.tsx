import { Column, Row, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessSplitPane, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Drag the divider or use keyboard steps to resize two panes.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessSplitPane } from "mygoui-tsx";',
    "",
    "const size = signal(200);",
    "",
    '<HeadlessSplitPane size={size} minSize={120} maxSize={320}',
    '  first={<Text>Files</Text>} second={<Text>Preview</Text>} />',
  ].join("\n"),
  api: [
    { name: "size / defaultSize", type: "Reactive<number> / number", defaultValue: "240", description: "First pane width or height in DIPs." },
    { name: "minSize / maxSize / step", type: "number", defaultValue: "120 / 640 / 16", description: "Resize bounds and keyboard step." },
    { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Split axis." },
    { name: "onSizeChange", type: "(size: number) => void", defaultValue: "—", description: "Reports drag and keyboard resize results." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Resize horizontally by step when the divider is focused (consumed via G25)." },
    { keys: "Up / Down", description: "Resize vertically for vertical split panes." },
    { keys: "Home / End", description: "Jump to minSize or maxSize." },
  ],
  accessibility: "The divider is a focusable role=separator named Resize panes; pointer drags use window coordinates and keyboard arrows are consumed so the surrounding page never scrolls.",
  related: ["Resizable Group", "Split pane (UIArc)", "Scaffold (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const size = signal(200);
  const pane = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    gap: 4,
    p: 10,
    radius: 10,
    borderWidth: 1,
    borderColor: t().border,
    bg: t().surface,
  });
  const handleStyle = (): StyleSpec => ({
    w: 10,
    minW: 10,
    h: "fill",
    shrink: 0,
    radius: 5,
    bg: t().surfaceHover,
    hover: { bg: t().accentSubtle },
    focused: { bg: t().accentSubtle },
    cursor: "ew-resize",
    align: "center",
    justify: "center",
  });
  return (
    <Column style={{ w: "fill", maxW: 520, gap: 10, align: "start" }}>
      <HeadlessSplitPane
        label="Split preview"
        size={size}
        minSize={120}
        maxSize={320}
        step={12}
        style={() => ({ w: "fill", h: 190, minH: 190, gap: 6 })}
        firstStyle={pane}
        secondStyle={pane}
        handleStyle={handleStyle}
        first={
          <Column style={{ w: "fill", minW: 0, gap: 4 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
              Files
            </Text>
            <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>src/App.tsx</Text>
          </Column>
        }
        second={
          <Column style={{ w: "fill", minW: 0, gap: 4 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
              Preview
            </Text>
            <Text style={() => ({ fg: t().textMuted, fontSize: 12, lineHeight: 1.4, noWrap: false })}>
              Drag the divider or focus it and use Left/Right.
            </Text>
          </Column>
        }
      />
      <Row style={{ direction: "horizontal", gap: 6, align: "center", wrap: true }}>
        <UIArcButton
          label="Shrink first pane"
          text="Shrink"
          variant="ghost"
          size="small"
          onClick={() => size.set(Math.max(120, size.get() - 20))}
        />
        <UIArcButton
          label="Grow first pane"
          text="Grow"
          variant="ghost"
          size="small"
          onClick={() => size.set(Math.min(320, size.get() + 20))}
        />
        <Text style={stateStyle}>{() => "split: " + Math.round(size.get()) + "px"}</Text>
      </Row>
    </Column>
  );
});
