import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcTooltip } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const tooltipMeta: ControlMeta = {
  summary: "Attach a short hint to a named control.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTooltip } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<UIArcTooltip label="What is this?" text="A short hint attached to the trigger." open={open} />',
  ].join("\n"),
  api: [
    { name: "text", type: "Reactive<string>", defaultValue: "—", description: "Hint text shown in role=tooltip." },
    { name: "label", type: "Reactive<string>", defaultValue: "Show hint", description: "Trigger caption and accessible name." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls hint visibility." },
    { name: "placement", type: '"bottom" | "top"', defaultValue: "bottom", description: "Which side of the trigger the hint opens on." },
    { name: "onOpenChange", type: "(open: boolean) => void", defaultValue: "—", description: "Reports focus/activation visibility." },
  ],
  keyboard: [
    { keys: "Tab", description: "Focusing the trigger shows the hint; leaving hides it." },
    { keys: "Enter / Space", description: "Activate the trigger to show the hint." },
  ],
  accessibility: "The hint panel has role=tooltip named by its text; the trigger keeps its own action label. Hover-only timing needs pointer-enter events not yet exposed, so focus and activation drive visibility.",
  related: ["Popover", "Preview Card", "Tooltip (UIArc)"],
};

export function TooltipPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 10, align: "center", wrap: true }}>
        <UIArcTooltip
          label="What is this?"
          text="A short hint attached to the trigger."
          open={open}
        />
        <UIArcButton
          label="Dismiss hint"
          text="Dismiss hint"
          variant="ghost"
          size="small"
          onClick={() => open.set(false)}
        />
      </Row>
      <Text style={stateStyle}>{() => "tooltip: " + (open.get() ? "open" : "closed")}</Text>
    </Column>
  );
}
