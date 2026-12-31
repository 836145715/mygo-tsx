import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcTooltip } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Attach a short hint to a named control.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTooltip } from "mygoui-tsx";',
    "",
    "const saved = signal(false);",
    "",
    "<UIArcTooltip",
    '  label={saved.get() ? "Saved" : "Save"}',
    '  text={saved.get() ? "Remove from reading list" : "Add to reading list"}',
    '  onTriggerClick={() => saved.set(!saved.get())}',
    "/>",
  ].join("\n"),
  api: [
    { name: "text", type: "Reactive<string>", defaultValue: "—", description: "Hint text shown in role=tooltip." },
    { name: "label", type: "Reactive<string>", defaultValue: "Show hint", description: "Trigger caption and accessible name." },
    { name: "hoverDelay / leaveDelay", type: "number", defaultValue: "600 / 0", description: "Pointer hover open/close delays in ms." },
    { name: "placement", type: '"bottom" | "top"', defaultValue: "bottom", description: "Which side of the trigger the hint opens on." },
    { name: "open / onOpenChange", type: "Reactive<boolean> / fn", defaultValue: "false", description: "Reports hover/focus/activation visibility." },
  ],
  keyboard: [
    { keys: "Tab", description: "Focusing the trigger shows the hint; leaving hides it." },
    { keys: "Enter / Space", description: "Activate the trigger to show the hint." },
  ],
  accessibility: "The hint panel has role=tooltip named by its text with inverse Foreground/Background colors, p6/12 r11 and 160ms Enter motion; hover (600ms delay) and focus drive visibility.",
  related: ["Popover", "Preview Card", "Tooltip (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const saved = signal(false);
  const text = () => (saved.get() ? "Remove from reading list" : "Add to reading list");
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <UIArcTooltip
        label={() => (saved.get() ? "Saved" : "Save")}
        text={text}
        onTriggerClick={() => saved.set(!saved.get())}
      />
      <Text style={stateStyle}>{() => "saved: " + (saved.get() ? "yes" : "no")}</Text>
    </Column>
  );
});
