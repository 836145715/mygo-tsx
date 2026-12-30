import { Column, Text } from "@mygo-tsx/core";
import { UIArcDiffViewer } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const DIFF = [
  "diff --git a/src/theme.ts b/src/theme.ts",
  "--- a/src/theme.ts",
  "+++ b/src/theme.ts",
  "@@ -12,4 +12,5 @@",
  " export const radii = {",
  "-  control: 16,",
  "+  control: 18,",
  "+  badge: 6,",
  "   panel: 26,",
].join("\n");

export default defineControlPage({
  summary: "Review additions and removals with dual line numbers and tinted rows.",
  code: [
    'import { UIArcDiffViewer } from "mygoui-tsx";',
    "",
    '<UIArcDiffViewer filename="theme.ts" diff={unifiedDiff} />',
  ].join("\n"),
  api: [
    { name: "diff", type: "Reactive<string>", defaultValue: "—", description: "Unified diff text with @@ hunks and +/- lines." },
    { name: "filename", type: "Reactive<string>", defaultValue: "Diff viewer", description: "Accessible container label fallback." },
    { name: "maxHeight", type: "number", defaultValue: "260", description: "Scrollable viewport height." },
  ],
  keyboard: [{ keys: "Tab", description: "Diff content is read-only." }],
  accessibility: "Added and removed rows also carry +/- prefixes so meaning does not rely on color alone.",
  related: ["Code block & Snippet", "Log viewer", "Markdown view"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 480, gap: 10, align: "start" }}>
      <UIArcDiffViewer diff={DIFF} filename="src/theme.ts" />
      <Text style={stateStyle}>{() => "diff: +2 -1"}</Text>
    </Column>
  );
});
