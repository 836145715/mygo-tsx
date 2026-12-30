import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcExpandableCard } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Collapse secondary card details behind an accessible disclosure header.",
  code: [
    'import { UIArcExpandableCard } from "mygoui-tsx";',
    "",
    '<UIArcExpandableCard title="Advanced settings" description="Runtime flags">',
    '  <Text>Model: UIArc default</Text>',
    "</UIArcExpandableCard>",
  ].join("\n"),
  api: [
    { name: "title", type: "Reactive<string>", defaultValue: "—", description: "Disclosure trigger label." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controlled or uncontrolled expansion state." },
    { name: "onOpenChange", type: "(open: boolean) => void", defaultValue: "—", description: "Notifies expansion changes." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "The header toggles expansion through the native button." }],
  accessibility: "The header button exposes aria-expanded and controls a labelled region panel.",
  related: ["Card & Surface", "Collapsible", "Collapsible (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle, bodyStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 440, gap: 10, align: "start" }}>
      <UIArcExpandableCard
        title="Advanced settings"
        description="Runtime flags applied to this workspace."
        open={open}
        onOpenChange={(next: boolean) => open.set(next)}
      >
        <Text style={bodyStyle}>{() => "Model: UIArc default"}</Text>
        <Text style={bodyStyle}>{() => "Streaming: enabled · Telemetry: off"}</Text>
      </UIArcExpandableCard>
      <Text style={stateStyle}>{() => "expanded: " + (open.get() ? "open" : "closed")}</Text>
    </Column>
  );
});
