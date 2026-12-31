import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcTagInput } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const SUGGESTIONS = ["Design", "Platform", "Security", "Performance", "Mobile", "Web"];

export default defineControlPage({
  summary: "Balanced 42px multi-token editor with centered pill chips, inline input, and optional suggestions.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTagInput } from "mygoui-tsx";',
    "",
    'const labels = signal(["Design", "Platform"]);',
    'const suggestions = ["Design", "Platform", "Security", "Performance", "Mobile", "Web"];',
    "",
    '<UIArcTagInput label="Labels" value={labels} suggestions={suggestions} placeholder="Add tag and press Enter" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string[]> / string[]", defaultValue: "[]", description: "Committed tags." },
    { name: "inputValue / defaultInputValue", type: "Reactive<string> / string", defaultValue: '""', description: "Draft text in the tag editor." },
    { name: "suggestions", type: "Reactive<string[]>", defaultValue: "[]", description: "Optional match-highlighted suggestion popup list." },
    { name: "maxTags", type: "number", defaultValue: "unlimited", description: "Upper bound on committed tags." },
    { name: "onChange / onInputChange", type: "callbacks", defaultValue: "—", description: "Tag list and draft text notifications." },
  ],
  keyboard: [
    { keys: "Enter or comma", description: "Commit the active suggestion or current draft as a tag." },
    { keys: "ArrowUp / ArrowDown", description: "Move the highlighted suggestion in the popup." },
    { keys: "Backspace", description: "Remove the last tag when the draft is empty." },
    { keys: "Escape", description: "Dismiss the suggestion popup." },
  ],
  accessibility: "Tags are listed in a named group; each tag has a Remove <tag> button and the draft uses a labelled textbox; suggestions open in a measured listbox popup.",
  related: ["Search tokens", "Chip group", "Input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const tags = signal(["Design", "Platform"]);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <UIArcTagInput
        label="Labels"
        value={tags}
        suggestions={SUGGESTIONS}
        placeholder="Add tag and press Enter"
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset tags"
          text="Reset tags"
          variant="ghost"
          size="small"
          onClick={() => tags.set(["Design", "Platform"])}
        />
        <Text style={stateStyle}>{() => "tags: " + (tags.get().join(",") || "(none)")}</Text>
      </Row>
    </Column>
  );
});
