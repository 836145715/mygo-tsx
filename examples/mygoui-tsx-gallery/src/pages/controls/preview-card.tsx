import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcPreviewCard } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const previewCardMeta: ControlMeta = {
  summary: "Show a short preview beside an existing element.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcPreviewCard } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<UIArcPreviewCard triggerLabel="Preview plan" open={open}>',
    '  <Text style={{ fontWeight: 600 }}>Pro plan</Text>',
    "  <Text>Includes unlimited projects and priority support.</Text>",
    "</UIArcPreviewCard>",
  ].join("\n"),
  api: [
    { name: "triggerLabel", type: "Reactive<string>", defaultValue: "—", description: "Trigger caption and accessible name." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls preview visibility." },
    { name: "placement", type: '"bottom" | "top"', defaultValue: "bottom", description: "Which side of the trigger the card opens on." },
    { name: "onOpenChange", type: "(open: boolean) => void", defaultValue: "—", description: "Reports toggles." },
    { name: "renderTrigger", type: "(state) => unknown", defaultValue: "UIArcButton", description: "Customize the anchored trigger." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Toggle the example preview." },
    { keys: "Tab", description: "Reach the trigger and any focusable card content." },
  ],
  accessibility: "The trigger reports aria-expanded and the preview panel is a named group; hover-open timing needs pointer-enter events not yet exposed, so activation is explicit.",
  related: ["Popover", "Tooltip", "Hover card (UIArc)"],
};

export function PreviewCardPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <UIArcPreviewCard triggerLabel="Preview plan" open={open}>
        <Column style={{ w: "fill", gap: 4 }}>
          <Text style={{ fontWeight: 600, noWrap: true }}>Pro plan</Text>
          <Text style={{ noWrap: false }}>
            Includes unlimited projects and priority support.
          </Text>
        </Column>
      </UIArcPreviewCard>
      <Text style={stateStyle}>{() => "preview: " + (open.get() ? "open" : "closed")}</Text>
    </Column>
  );
}
