import { Column, Text } from "@mygo-tsx/core";
import { UIArcJsonViewer } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const DATA = {
  name: "mygo-tsx",
  version: "0.5.0",
  features: ["runtime", "gallery", "mygoui-tsx"],
  stable: true,
  metrics: { nodes: 128, fps: 60 },
};

export default defineControlPage({
  summary: "Inspect JSON values with indentation, scrollbars and token colors.",
  code: [
    'import { UIArcJsonViewer } from "mygoui-tsx";',
    "",
    'const data = { name: "mygo-tsx", stable: true, metrics: { fps: 60 } };',
    "",
    '<UIArcJsonViewer data={data} label="Package metadata" />',
  ].join("\n"),
  api: [
    { name: "data", type: "Reactive<unknown>", defaultValue: "null", description: "Value serialized with 2-space indentation." },
    { name: "json", type: "Reactive<string>", defaultValue: "—", description: "Preformatted JSON source that takes precedence." },
    { name: "maxHeight", type: "number", defaultValue: "240", description: "Scrollable viewport height in DIP." },
  ],
  keyboard: [{ keys: "Tab", description: "The viewer is read-only; scroll with wheel or keyboard once focused." }],
  accessibility: "The viewer is a named container of monospace token text; quotes and punctuation stay readable.",
  related: ["Code block & Snippet", "Log viewer", "Diff viewer"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 10, align: "start" }}>
      <UIArcJsonViewer data={DATA} label="Package metadata" />
      <Text style={stateStyle}>{() => "json: 6 top-level keys"}</Text>
    </Column>
  );
});
