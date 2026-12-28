import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcPopover } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const popoverMeta: ControlMeta = {
  summary: "Compare anchored floating panels on a trigger.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcPopover } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<UIArcPopover anchor="Open popover" title="Quick tips" open={open}>',
    "  <Text>Popovers anchor to their trigger and dismiss on outside press.</Text>",
    "</UIArcPopover>",
  ].join("\n"),
  api: [
    { name: "anchor", type: "string", defaultValue: "Open", description: "Text of the trigger button." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls panel visibility." },
    { name: "placement / align / offset", type: "ui.Placement fields", defaultValue: "bottom / start / 4", description: "Panel anchoring relative to the trigger." },
    { name: "anchorStyle / style", type: "StyleSpec", defaultValue: "UIArc tokens", description: "Styles for the trigger and panel." },
    { name: "onOpenChange", type: "(open: boolean) => void", defaultValue: "—", description: "Reports open, Escape and outside dismissal." },
  ],
  keyboard: [
    { keys: "Escape", description: "Dismiss the popover." },
    { keys: "Enter / Space", description: "Toggle the popover from the trigger." },
  ],
  accessibility: "MyGo PopoverBase gives the panel native popup semantics and dismisses on outside press/Escape; the trigger label is limited to text with anchorStyle (G31).",
  related: ["Tooltip", "Preview Card", "Popover (UIArc)"],
};

export function PopoverPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <UIArcPopover
        anchor="Open popover"
        title="Quick tips"
        open={open}
        placement="bottom"
      >
        <Text style={{ noWrap: false }}>
          Popovers anchor to their trigger and dismiss on outside press.
        </Text>
      </UIArcPopover>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <Text style={stateStyle}>{() => "popover: " + (open.get() ? "open" : "closed")}</Text>
      </Row>
    </Column>
  );
}
