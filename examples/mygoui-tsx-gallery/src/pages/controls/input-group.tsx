import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessInputGroup, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Compose an input with leading addons and a clear action.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessInputGroup } from "mygoui-tsx";',
    "",
    'const repo = signal("acme/widgets");',
    "",
    "<HeadlessInputGroup",
    '  label="Repository"',
    "  value={repo}",
    "  clearable",
    '  prefix={<Text>github.com/</Text>}',
    "/>",
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Current editor text." },
    { name: "prefix / suffix", type: "unknown", defaultValue: "—", description: "Leading/trailing addon slots around the editor." },
    { name: "clearable", type: "boolean", defaultValue: "false", description: "Shows a clear action while the field has content." },
    { name: "clearLabel", type: "Reactive<string>", defaultValue: '"Clear"', description: "Accessible name for the clear action." },
    { name: "onClear", type: "() => void", defaultValue: "—", description: "Runs after the clear action empties the value." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move between addons, editor and clear action." },
    { keys: "Enter", description: "Submit the field value." },
  ],
  accessibility: "The group is named by label; addons are plain text and the clear action is a labelled button.",
  related: ["Input", "Search input (UIArc)", "Text input (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const repo = signal("acme/widgets");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <HeadlessInputGroup
        label="Repository"
        value={repo}
        clearable
        clearLabel="Clear repository"
        prefix={<Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>github.com/</Text>}
        suffix={<Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>.git</Text>}
        style={() => ({
          direction: "horizontal",
          align: "center",
          gap: 6,
          w: "fill",
          h: 38,
          minH: 38,
          px: 10,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        inputStyle={() => ({
          w: "fill",
          minW: 0,
          grow: 1,
          h: 32,
          minH: 32,
          px: 0,
          py: 0,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().foreground,
          placeholderColor: t().textMuted,
          fontSize: 13,
          cursor: "text",
        })}
        actionStyle={() => ({
          w: 24,
          h: 24,
          minW: 24,
          minH: 24,
          px: 0,
          py: 0,
          radius: 6,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textMuted,
          cursor: "pointer",
        })}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset repository"
          text="Reset repository"
          variant="ghost"
          size="small"
          onClick={() => repo.set("acme/widgets")}
        />
        <Text style={stateStyle}>{() => "repo: " + repo.get() + ".git"}</Text>
      </Row>
    </Column>
  );
});
