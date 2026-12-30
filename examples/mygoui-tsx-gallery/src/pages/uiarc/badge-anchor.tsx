import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcBadgeAnchor, UIArcButton, UIArcIcon } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Anchor a count or dot badge to the corner of an icon or avatar.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcBadgeAnchor, UIArcIcon } from "mygoui-tsx";',
    "",
    "const unread = signal(2);",
    "",
    '<UIArcBadgeAnchor count={unread}>',
    '  <UIArcIcon name="Info" size={20} />',
    "</UIArcBadgeAnchor>",
  ].join("\n"),
  api: [
    { name: "count", type: "Reactive<string | number>", defaultValue: "—", description: "Numeric/text badge content; hidden when empty or zero." },
    { name: "dot", type: "boolean", defaultValue: "false", description: "Show a plain dot instead of a count pill." },
    { name: "max", type: "number", defaultValue: "99", description: "Values above max render as max+." },
  ],
  keyboard: [{ keys: "Tab", description: "The anchor itself is not focusable; wrap an interactive control inside it." }],
  accessibility: "The badge label is exposed alongside the anchor content; decorative dot is not announced.",
  related: ["Badge", "Avatar", "Notification center"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle, bodyStyle } = previewContext(app);
  const count = signal(2);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 12, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 18, align: "center" }}>
        <UIArcBadgeAnchor count={count}>
          <Row style={{ w: 40, h: 40, radius: 12, align: "center", justify: "center" }}>
            <UIArcIcon name="Info" size={20} tone="secondary" />
          </Row>
        </UIArcBadgeAnchor>
        <UIArcBadgeAnchor dot>
          <UIArcIcon name="Eye" size={20} tone="secondary" />
        </UIArcBadgeAnchor>
      </Row>
      <Text style={bodyStyle}>{() => "Unread mentions appear on the corner badge."}</Text>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Add notification" text="Add notification" variant="secondary" size="small" onClick={() => count.update((n) => n + 1)} />
        <UIArcButton label="Clear notifications" text="Clear notifications" variant="ghost" size="small" onClick={() => count.set(0)} />
        <Text style={stateStyle}>{() => "badge: " + count.get()}</Text>
      </Row>
    </Column>
  );
});
