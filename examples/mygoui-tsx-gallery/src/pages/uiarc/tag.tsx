import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcTag } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Represent compact labels, filters and removable selections with tags.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTag } from "mygoui-tsx";',
    "",
    'const tags = signal(["Design", "API"]);',
    "",
    '<UIArcTag tone="accent" removable onRemove={() => remove("Design")}>Design</UIArcTag>',
  ].join("\n"),
  api: [
    { name: "tone", type: "FeedbackTone", defaultValue: "neutral", description: "Semantic tint for the chip." },
    { name: "removable / onRemove", type: "boolean / () => void", defaultValue: "false", description: "Shows a close affordance and fires removal." },
    { name: "onClick / selected", type: "() => void / Reactive<boolean>", defaultValue: "—", description: "Optional filter activation." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Removable tags expose a focusable close button." }],
  accessibility: "Tags carry a persistent label and the remove button is named Remove <tag>.",
  related: ["Badge", "Button", "Slot text"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle, bodyStyle } = previewContext(app);
  const tags = signal(["Design", "API", "Release"]);
  const remove = (name: string) => tags.set(tags.get().filter((t) => t !== name));
  return (
    <Column style={{ w: "fill", maxW: 400, gap: 12, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <For each={tags} key={(tag: string) => tag}>
          {(tag: string) => (
            <UIArcTag tone={tag === "Design" ? "accent" : tag === "API" ? "info" : "neutral"} removable onRemove={() => remove(tag)}>
              {tag}
            </UIArcTag>
          )}
        </For>
      </Row>
      <Text style={bodyStyle}>{() => "Filter the list with compact, dismissible tags."}</Text>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Add tag"
          text="Add tag"
          variant="secondary"
          size="small"
          onClick={() => tags.set(tags.get().includes("Beta") ? tags.get() : tags.get().concat(["Beta"]))}
        />
        <UIArcButton label="Reset tags" text="Reset tags" variant="ghost" size="small" onClick={() => tags.set(["Design", "API", "Release"])} />
        <Text style={stateStyle}>{() => "tags: " + (tags.get().length ? tags.get().join(", ") : "(none)")}</Text>
      </Row>
    </Column>
  );
});
