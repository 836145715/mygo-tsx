import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcSplitPane } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Resize two styled panes with a draggable divider or keyboard steps.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSplitPane } from "mygoui-tsx";',
    "",
    "const size = signal(190);",
    "",
    '<UIArcSplitPane size={size} minSize={100} maxSize={300}',
    '  first={<Text>Files</Text>} second={<Text>Canvas</Text>} />',
  ].join("\n"),
  api: [
    { name: "size / defaultSize", type: "Reactive<number> / number", defaultValue: "240", description: "First pane size in DIPs." },
    { name: "minSize / maxSize / step", type: "number", defaultValue: "120 / 640 / 16", description: "Resize bounds and keyboard step." },
    { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Split axis." },
    { name: "onSizeChange", type: "(size: number) => void", defaultValue: "—", description: "Reports resize changes." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Resize horizontally when the divider is focused (consumed via G25)." },
    { keys: "Home / End", description: "Jump to minSize or maxSize." },
  ],
  accessibility: "The divider is a focusable role=separator with token hover/focused feedback; both panes are bordered surface tokens and keyboard resizing is consumed.",
  related: ["Split Pane", "Resizable Group", "Scaffold"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const size = signal(190);
  return (
    <Column style={{ w: "fill", maxW: 540, gap: 10, align: "start" }}>
      <UIArcSplitPane
        label="Styled split preview"
        size={size}
        minSize={100}
        maxSize={300}
        step={14}
        style={() => ({ w: "fill", h: 190, minH: 190, gap: 0 })}
        first={
          <Column style={{ w: "fill", minW: 0, gap: 4 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
              Files
            </Text>
            <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>tokens.ts</Text>
            <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>theme.ts</Text>
          </Column>
        }
        second={
          <Column style={{ w: "fill", minW: 0, gap: 4 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
              Canvas
            </Text>
            <Text style={() => ({ fg: t().textMuted, fontSize: 12, lineHeight: 1.4, noWrap: false })}>
              Drag the divider or focus it and press Left/Right.
            </Text>
          </Column>
        }
      />
      <Row style={{ direction: "horizontal", gap: 6, align: "center", wrap: true }}>
        <UIArcButton
          label="Shrink styled pane"
          text="Shrink"
          variant="ghost"
          size="small"
          onClick={() => size.set(Math.max(100, size.get() - 20))}
        />
        <UIArcButton
          label="Grow styled pane"
          text="Grow"
          variant="ghost"
          size="small"
          onClick={() => size.set(Math.min(300, size.get() + 20))}
        />
        <Text style={stateStyle}>{() => "uiarc-split: " + Math.round(size.get()) + "px"}</Text>
      </Row>
    </Column>
  );
});
