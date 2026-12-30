import { Column } from "@mygo-tsx/core";
import { UIArcCallout } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Static inline tinted callout block visually differentiated from elevated Alert cards.",
  code: [
    'import { UIArcCallout } from "mygoui-tsx";',
    "",
    '<UIArcCallout tone="info" title="Tip: press Cmd+K anytime"',
    '  description="Jump directly to any component, block, or appearance preset." />',
  ].join("\n"),
  api: [
    { name: "tone", type: "NoticeTone", defaultValue: "info", description: "InfoTone, SuccessTone, WarningTone, or ErrorTone" },
    { name: "description", type: "Reactive<string>", defaultValue: "—", description: "Supporting guidance copy." },
  ],
  keyboard: [{ keys: "Tab", description: "Callouts are informational and not focusable." }],
  accessibility: "Callouts render as a named group so supporting guidance stays associated.",
  related: ["Alert", "Banner", "Card & Surface"],
}, (_props: ControlPreviewProps): unknown => {
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 12, align: "start" }}>
      <UIArcCallout
        tone="info"
        title="Neutral by default"
        description="All components honor Neutral tokens unless you pick an accent in Appearance."
      />
      <UIArcCallout
        tone="danger"
        title="Check your Go version"
        description="Requires Go 1.27.3+ and github.com/egoist/mygo@v1.0.0-beta.14."
      />
    </Column>
  );
});
