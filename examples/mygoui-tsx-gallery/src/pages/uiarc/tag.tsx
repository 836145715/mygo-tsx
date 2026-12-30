import { Column, For, Row, signal } from "@mygo-tsx/core";
import { UIArcTag } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Neutral or semantic tag tokens with optional pill geometry and inline close button.",
  code: [
    'import { UIArcTag } from "mygoui-tsx";',
    "",
    '<UIArcTag tone="sky" pill removable onClose={removeFn}>us-east-1</UIArcTag>',
  ].join("\n"),
  api: [
    { name: "Tone", type: "BadgeTone", defaultValue: "neutral", description: "Optional semantic tint" },
    { name: "OnClose", type: "() => void", defaultValue: "—", description: "Shows a compact X button when non-nil" },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Removable tags expose a focusable close button." }],
  accessibility: "Tags carry a persistent label and the close button is named Remove.",
  related: ["Badge", "Button", "Slot text"],
}, (_props: ControlPreviewProps): unknown => {
  const items = signal(["Production", "Zero-trust", "us-east-1"]);
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 12, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcTag>Static tag</UIArcTag>
        <UIArcTag tone="violet" pill>
          Beta
        </UIArcTag>
        <For each={items} key={(v: string) => v}>
          {(label: string) => (
            <UIArcTag
              pill
              onClose={() => items.set(items.get().filter((v) => v !== label))}
            >
              {label}
            </UIArcTag>
          )}
        </For>
      </Row>
    </Column>
  );
});
