import { Column } from "@mygo-tsx/core";
import { UIArcMarkdownView, UIArcSurface } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const DOC = `# Architecture Overview

Built on **MyGo beta.13** native layout with *Oklab* color mixing and \`TypeScale\` metrics.

> [!TIP]
> Theme tokens adapt automatically between Light and Dark modes.

| Module | Role | Status |
| --- | --- | --- |
| Tokens | Oklab light & dark palette | Ready |
| DiffViewer | Virtualized side-by-side diff | Ready |

\`\`\`go
kit.MarkdownView(doc, kit.MarkdownOptions{})
\`\`\`
`;

export default defineControlPage({
  summary: "Native beta.13 ui/markdown parser and renderer styled with mygoui typography, Oklab code tokens, tables, and alerts.",
  code: [
    "<UIArcMarkdownView",
    "  source={markdownSource}",
    "  wrapCode",
    "/>",
  ].join("\n"),
  api: [
    { name: "UIArcMarkdownView", type: "(source, options)", defaultValue: "—", description: "Renders complete Markdown document." },
    { name: "UIArcMarkdownStream / MarkdownTheme", type: "(source, done, options)", defaultValue: "—", description: "Streams incoming Markdown tokens smoothly until done and exposes the theme tokens." },
    { name: "wrapCode / preserveLineBreaks", type: "boolean", defaultValue: "false", description: "Wrap code fences or keep soft breaks." },
  ],
  keyboard: [{ keys: "Tab", description: "Markdown content is read-only; links and task checkboxes remain keyboard reachable." }],
  accessibility: "Headings keep their visual hierarchy, tables expose labelled cells, and alerts keep a readable title plus body.",
  related: ["Code block & Snippet", "Diff viewer", "Card & Surface"],
}, (props: ControlPreviewProps): unknown => {
  void props;
  return (
    <Column style={{ w: "fill", maxW: 560, gap: 10, align: "start" }}>
      <UIArcSurface padding={20} radius={26} style={{ w: "fill" }}>
        <UIArcMarkdownView source={DOC} wrapCode label="Architecture overview" />
      </UIArcSurface>
    </Column>
  );
});
