import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcTitleBar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Frame a workspace with window-like title bar chrome and intent controls.",
  code: [
    'import { UIArcTitleBar } from "mygoui-tsx";',
    "",
    '<UIArcTitleBar title="Acme Studio" subtitle="workspace.tsx"',
    '  onMinimize={onMin} onMaximize={onMax} onClose={onClose} />',
  ].join("\n"),
  api: [
    { name: "title / subtitle", type: "Reactive<string>", defaultValue: "—", description: "Window title and optional subtitle." },
    { name: "leading / trailing", type: "unknown", defaultValue: "—", description: "Slots before and after the title." },
    { name: "showWindowControls / controlsPosition", type: "boolean / left|right", defaultValue: "true / right", description: "Window control visibility and placement." },
    { name: "onMinimize / onMaximize / onClose", type: "() => void", defaultValue: "—", description: "Report window control intent." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across leading, trailing and window control buttons." },
    { keys: "Enter / Space", description: "Activate the focused window control." },
  ],
  accessibility: "The bar is named banner chrome with labelled window control buttons and token-driven hover/pressed states; closing uses danger token feedback.",
  related: ["Title Bar", "Scaffold", "Blocks & Chrome"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const last = signal("ready");
  return (
    <Column style={{ w: "fill", maxW: 540, gap: 10, align: "start" }}>
      <UIArcTitleBar
        label="Editor window title bar"
        title="Acme Studio"
        subtitle="workspace.tsx"
        leading={
          <Row style={{ direction: "horizontal", align: "center", gap: 4, shrink: 0 }}>
            <Text style={() => ({ fg: t().tones.rose, fontSize: 11, fontWeight: 700, noWrap: true })}>
              ●
            </Text>
            <Text style={() => ({ fg: t().tones.amber, fontSize: 11, fontWeight: 700, noWrap: true })}>
              ●
            </Text>
            <Text style={() => ({ fg: t().tones.green, fontSize: 11, fontWeight: 700, noWrap: true })}>
              ●
            </Text>
          </Row>
        }
        trailing={<Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>Desktop</Text>}
        onMinimize={() => last.set("minimize")}
        onMaximize={() => last.set("maximize")}
        onClose={() => last.set("close")}
        style={() => ({ w: "fill", radius: 10, borderWidth: 1, borderColor: t().border })}
      />
      <Text style={stateStyle}>{() => "titlebar: " + last.get()}</Text>
    </Column>
  );
});
