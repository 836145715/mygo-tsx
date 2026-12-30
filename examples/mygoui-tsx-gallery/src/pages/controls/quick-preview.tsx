import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessQuickPreview } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Show an anchored quick preview panel next to a trigger.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessQuickPreview } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<HeadlessQuickPreview triggerLabel="Preview note" title="Release notes" open={open}>',
    "  <Text>Draft 0.6 ships the new overlay family.</Text>",
    "</HeadlessQuickPreview>",
  ].join("\n"),
  api: [
    { name: "triggerLabel", type: "Reactive<string>", defaultValue: "—", description: "Focusable trigger label and accessible name." },
    { name: "title / label", type: "Reactive<string>", defaultValue: "—", description: "Heading and accessible name of the preview panel." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls preview visibility." },
    { name: "placement / align / offset", type: '"bottom"|"top"|"left"|"right" / "start"|"end" / number', defaultValue: "bottom / start / 8", description: "Absolute placement around the trigger." },
    { name: "openOnHover", type: "boolean", defaultValue: "false", description: "Open when the pointer enters the trigger (G25 pointer-enter)." },
    { name: "showClose / closeLabel", type: "boolean / Reactive<string>", defaultValue: "false / Close preview", description: "Explicit close action inside the panel." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Toggle the preview from its trigger (consumed via G25)." },
    { keys: "Escape", description: "Dismiss the preview and restore trigger focus." },
    { keys: "Tab", description: "Reach panel actions when visible." },
  ],
  accessibility: "The trigger exposes aria-expanded; the anchored panel is role=dialog named by its title, positioned with absolute left/top/right/bottom styles, and an accessible-hidden backdrop handles outside presses alongside consumable Escape handling.",
  related: ["Preview Card", "Floating Panel", "Flyout (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, bodyStyle, stateStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <HeadlessQuickPreview
        triggerLabel="Preview note"
        title="Release notes"
        open={open}
        placement="bottom"
        showClose
        closeLabel="Close preview"
        style={() => ({ position: "relative", w: "fit", zIndex: 30 })}
        triggerStyle={() => ({
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: "fit",
          h: 36,
          minH: 36,
          px: 12,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          fontSize: 14,
          fontWeight: 500,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        panelStyle={() => ({
          position: "absolute",
          left: 0,
          top: 44,
          zIndex: 20,
          p: 14,
          gap: 8,
          minW: 240,
          maxW: 300,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          shadow: t().shadows.floating,
        })}
        titleStyle={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, grow: 1, noWrap: true })}
        closeStyle={() => ({
          w: "fit",
          h: 26,
          minH: 26,
          px: 8,
          radius: 7,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          fontSize: 12,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
      >
        <Text style={bodyStyle}>Draft 0.6 ships the new overlay family with grouped commands.</Text>
        <Text style={bodyStyle}>Press Escape or click outside to dismiss this preview.</Text>
      </HeadlessQuickPreview>
      <Text style={stateStyle}>{() => "preview: " + (open.get() ? "open" : "closed")}</Text>
    </Column>
  );
});
