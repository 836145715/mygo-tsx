import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcSlotText, UIArcSurface } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const STATUSES = ["Queued", "Building", "Healthy"];

export default defineControlPage({
  summary: "Clipped vertical slot roller for numbers and short status words, snapping under ReduceMotion.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcButton, UIArcSlotText, UIArcSurface } from "mygoui-tsx";',
    "",
    "const count = signal(128);",
    "const status = signal(\"Queued\");",
    "",
    '<UIArcSurface padding={16}><Row><Text>Workers</Text><UIArcSlotText text={() => String(count.get())} /></Row></UIArcSurface>',
  ].join("\n"),
  api: [
    { name: "text / children", type: "Reactive<string | number>", defaultValue: "—", description: "Reactive value that triggers the slot transition." },
    { name: "direction", type: '"up" | "down"', defaultValue: '"up"', description: "Slide direction for value changes." },
    { name: "size / tone / style / textStyle", type: "props", defaultValue: "—", description: "Typography, emphasis and style overrides." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "The increment, decrement and status buttons are native buttons." }],
  accessibility: "Slot text values remain readable text; each demo card is paired with a muted label.",
  related: ["Animated counter", "Text morph", "Kbd"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const count = signal(128);
  const status = signal(0);
  const mutedLabel = (): any => ({ fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true });
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 12, align: "stretch", wrap: true }}>
        <UIArcSurface variant="surface" padding={16} style={{ grow: 1, basis: 200 }}>
          <Row style={{ direction: "horizontal", align: "center", gap: 10 }}>
            <Text style={mutedLabel}>Workers</Text>
            <UIArcSlotText
              text={() => String(count.get())}
              textStyle={{ fontSize: 20, fontWeight: 600, grow: 0 }}
              style={{ w: "fit", gap: 0 }}
            />
          </Row>
        </UIArcSurface>
        <UIArcSurface variant="surface" padding={16} style={{ grow: 1, basis: 200 }}>
          <Row style={{ direction: "horizontal", align: "center", gap: 10 }}>
            <Text style={mutedLabel}>State</Text>
            <UIArcSlotText
              text={() => STATUSES[status.get() % STATUSES.length]}
              textStyle={{ fontSize: 14, fontWeight: 600, grow: 0 }}
              style={{ w: "fit", gap: 0 }}
            />
          </Row>
        </UIArcSurface>
      </Row>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="+1 worker" text="+1 worker" variant="secondary" size="small" onClick={() => count.set(count.get() + 1)} />
        <UIArcButton label="-1 worker" text="-1 worker" variant="ghost" size="small" onClick={() => count.set(Math.max(0, count.get() - 1))} />
        <UIArcButton label="Next status" text="Next status" variant="secondary" size="small" onClick={() => status.set((status.get() + 1) % STATUSES.length)} />
      </Row>
    </Column>
  );
});
