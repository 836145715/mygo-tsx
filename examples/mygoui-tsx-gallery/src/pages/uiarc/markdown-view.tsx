import { Column, Text } from "@mygo-tsx/core";
import { UIArcMarkdownView } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const SOURCE = [
  "# Release notes",
  "",
  "UIArc adds **feedback, viewers and collaboration** components built on tokens.",
  "",
  "- Headings, lists and quotes",
  "- Inline `code` and **bold** emphasis",
  "- Fenced code blocks",
  "",
  "> Every component follows the active light/dark palette.",
  "",
  "```tsx",
  'import { UIArcMarkdownView } from "mygoui-tsx";',
  "```",
].join("\n");

export default defineControlPage({
  summary: "Render headings, emphasis, lists, quotes and code from markdown text.",
  code: [
    'import { UIArcMarkdownView } from "mygoui-tsx";',
    "",
    'const source = "# Release notes\\n\\n- Token-based\\n- Theme aware";',
    "",
    "<UIArcMarkdownView source={source} />",
  ].join("\n"),
  api: [
    { name: "source", type: "Reactive<string>", defaultValue: "—", description: "Markdown text parsed into headings, lists, quotes, code and paragraphs." },
    { name: "children", type: "string | (() => string)", defaultValue: "—", description: "Alternative source when passed as children." },
    { name: "label", type: "Reactive<string>", defaultValue: "Markdown view", description: "Accessible container name." },
  ],
  keyboard: [{ keys: "Tab", description: "Markdown content is read-only." }],
  accessibility: "Headings keep their visual hierarchy and lists use bullet/number text; content stays selectable by readers.",
  related: ["Code block & Snippet", "Diff viewer", "Card & Surface"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 480, gap: 10, align: "start" }}>
      <UIArcMarkdownView source={SOURCE} label="Release notes" />
      <Text style={stateStyle}>{() => "markdown: rendered"}</Text>
    </Column>
  );
});
