import { Column, Text } from "@mygo-tsx/core";
import { UIArcKbd, UIArcSlotText, UIArcStatusDot } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Compose list rows from leading/trailing slots, primary text and hints.",
  code: [
    'import { UIArcSlotText, UIArcStatusDot } from "mygoui-tsx";',
    "",
    '<UIArcSlotText before={<UIArcStatusDot tone="success" />} hint="Ready" after={<UIArcKbd>Enter</UIArcKbd>}>',
    "  Production cluster",
    "</UIArcSlotText>",
  ].join("\n"),
  api: [
    { name: "before / after", type: "unknown", defaultValue: "—", description: "Leading and trailing slots." },
    { name: "hint", type: "Reactive<string>", defaultValue: "—", description: "Muted trailing hint text." },
    { name: "size / tone", type: "small | medium | large / primary | secondary | muted", defaultValue: "medium / primary", description: "Text scale and emphasis." },
  ],
  keyboard: [{ keys: "Tab", description: "Slots may contain focusable controls; text itself is static." }],
  accessibility: "The row label defaults to the primary text; icon slots stay decorative unless labelled.",
  related: ["Kbd", "Status dot", "Timeline"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <UIArcSlotText before={<UIArcStatusDot tone="success" />} hint="Ready" after={<UIArcKbd>Enter</UIArcKbd>}>
        Production cluster
      </UIArcSlotText>
      <UIArcSlotText before={<UIArcStatusDot tone="warning" />} hint="Syncing" tone="secondary">
        Staging environment
      </UIArcSlotText>
      <UIArcSlotText hint="Last deploy 2m ago" tone="muted" size="small">
        Audit log
      </UIArcSlotText>
      <Text style={stateStyle}>{() => "slot text: 3 rows"}</Text>
    </Column>
  );
});
