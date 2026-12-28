import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcCollapsible } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const collapsibleMeta: ControlMeta = {
  summary: "Show a panel only while its trigger is expanded.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcCollapsible } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<UIArcCollapsible label="Advanced settings" open={open}>',
    '  <Text>Model, region and runtime flags.</Text>',
    "</UIArcCollapsible>",
  ].join("\n"),
  api: [
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Trigger title and accessible name." },
    { name: "open", type: "Reactive<boolean>", defaultValue: "false", description: "Controls panel lifetime." },
    { name: "onOpenChange", type: "(open: boolean) => void", defaultValue: "—", description: "Reports expansion changes." },
    { name: "children", type: "unknown", defaultValue: "—", description: "Panel content mounted only while open." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Toggle the panel." },
    { keys: "Tab", description: "Move focus from the trigger into panel content." },
  ],
  accessibility: "The trigger announces aria-expanded and names the panel region.",
  related: ["Accordion", "Tabs", "Collapsible (UIArc)"],
};

export function CollapsiblePreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <UIArcCollapsible label="Advanced settings" open={open} style={{ w: "fill" }}>
        <Column style={{ w: "fill", gap: 6 }}>
          <Text style={{ noWrap: false }}>Model: UIArc default</Text>
          <Text style={{ noWrap: false }}>Region: local preview</Text>
          <Text style={{ noWrap: false }}>Runtime flags: strict validation on</Text>
        </Column>
      </UIArcCollapsible>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset collapsible"
          text="Reset collapsible"
          variant="ghost"
          size="small"
          onClick={() => open.set(false)}
        />
        <Text style={stateStyle}>{() => "collapsible: " + (open.get() ? "open" : "closed")}</Text>
      </Row>
    </Column>
  );
}
