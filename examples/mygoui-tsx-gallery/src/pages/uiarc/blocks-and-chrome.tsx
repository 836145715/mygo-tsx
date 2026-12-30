import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcBlocksChrome } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Compose desktop blocks and chrome into a working editor shell with tabs, inspector and status feedback.",
  code: [
    'import { UIArcBlocksChrome } from "mygoui-tsx";',
    "",
    '<UIArcBlocksChrome label="Editor workspace"',
    '  onWindowAction={(action) => track(action)} />',
  ].join("\n"),
  api: [
    { name: "label", type: "Reactive<string>", defaultValue: '"Desktop chrome workspace"', description: "Accessible name for the composed shell." },
    { name: "onWindowAction", type: '("minimize" | "maximize" | "close") => void', defaultValue: "—", description: "Receives title bar control intent." },
    { name: "style", type: "StyleSpec", defaultValue: "h: 420", description: "Override the composition height or spacing." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across title bar controls, toolbar, sidebar, tabs and inspector." },
    { keys: "Enter / Space", description: "Activate the focused control or document tab." },
  ],
  accessibility: "The composed shell layers named banner, toolbar, navigation, tablist, complementary and status regions from the reusable workspace components, with every action carrying a descriptive label.",
  related: ["Scaffold", "Document Tabs", "Title Bar", "Workspace"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const lastAction = signal("ready");
  return (
    <Column style={{ w: "fill", maxW: 820, gap: 10, align: "start" }}>
      <UIArcBlocksChrome
        label="Acme Studio desktop chrome"
        style={{ h: 300 }}
        onWindowAction={(action) => lastAction.set(action)}
      />
      <Text style={stateStyle}>{() => "chrome: " + lastAction.get()}</Text>
    </Column>
  );
});
