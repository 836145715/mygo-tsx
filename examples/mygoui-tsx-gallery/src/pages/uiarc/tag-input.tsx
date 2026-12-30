import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcTagInput } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Add and remove tags with Enter, comma or the remove action.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTagInput } from "mygoui-tsx";',
    "",
    'const tags = signal(["design"]);',
    "",
    '<UIArcTagInput label="Tags" value={tags} placeholder="Add a tag..." />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string[]> / string[]", defaultValue: "[]", description: "Committed tags." },
    { name: "inputValue / defaultInputValue", type: "Reactive<string> / string", defaultValue: '""', description: "Draft text in the tag editor." },
    { name: "maxTags", type: "number", defaultValue: "unlimited", description: "Upper bound on committed tags." },
    { name: "onChange / onInputChange", type: "callbacks", defaultValue: "—", description: "Tag list and draft text notifications." },
  ],
  keyboard: [
    { keys: "Enter or comma", description: "Commit the current draft as a tag." },
    { keys: "Backspace", description: "Remove the last tag when the draft is empty." },
  ],
  accessibility: "Tags are listed in a named group; each tag has a Remove <tag> button and the draft uses a labelled textbox.",
  related: ["Search tokens", "Chip group", "Input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const tags = signal(["design"]);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <UIArcTagInput label="Tags" value={tags} placeholder="Add a tag..." />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset tags"
          text="Reset tags"
          variant="ghost"
          size="small"
          onClick={() => tags.set(["design"])}
        />
        <Text style={stateStyle}>{() => "tags: " + (tags.get().join(",") || "(none)")}</Text>
      </Row>
    </Column>
  );
});
