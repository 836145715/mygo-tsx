import { Column, Row, Text } from "@mygo-tsx/core";
import { UIArcCodeBlock, UIArcSnippet } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const SAMPLE = [
  'import { signal } from "@mygo-tsx/core";',
  'import { UIArcCodeBlock } from "mygoui-tsx";',
  "",
  'const code = signal("const ready = true;");',
  "",
  '<UIArcCodeBlock filename="example.tsx" language="tsx" code={code} />',
].join("\n");

export default defineControlPage({
  summary: "Present source code in a framed block with inline snippet chips.",
  code: [
    'import { UIArcCodeBlock, UIArcSnippet } from "mygoui-tsx";',
    "",
    '<UIArcCodeBlock filename="example.tsx" language="tsx" code={source} />',
    '<Text>Mount with <UIArcSnippet>ThemeProvider</UIArcSnippet></Text>',
  ].join("\n"),
  api: [
    { name: "code", type: "Reactive<string>", defaultValue: "—", description: "Source text split into lines." },
    { name: "filename / language", type: "Reactive<string>", defaultValue: "example.tsx / tsx", description: "Header metadata." },
    { name: "showLineNumbers / maxHeight", type: "boolean / number", defaultValue: "true / 240", description: "Line gutter and scroll height." },
  ],
  keyboard: [{ keys: "Tab", description: "Scrollable code regions are reachable; text is read-only." }],
  accessibility: "Code blocks are labelled groups with the filename in the header; snippets keep inline text flow.",
  related: ["JSON viewer", "Markdown view", "Diff viewer"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle, bodyStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 480, gap: 12, align: "start" }}>
      <UIArcCodeBlock code={SAMPLE} filename="feedback.tsx" language="tsx" caption="Equivalent TSX" />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <Text style={bodyStyle}>Import with</Text>
        <UIArcSnippet>import {"{ UIArcCodeBlock }"} from "mygoui-tsx"</UIArcSnippet>
      </Row>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <Text style={bodyStyle}>Token</Text>
        <UIArcSnippet tone="accent">surfaceMuted</UIArcSnippet>
        <Text style={stateStyle}>{() => "snippet: inline"}</Text>
      </Row>
    </Column>
  );
});
