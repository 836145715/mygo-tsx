import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessBottomSheet, UIArcButton, alpha } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Open a modal sheet anchored to the bottom edge.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessBottomSheet } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<HeadlessBottomSheet open={open} title="Share playlist" showClose>',
    "  <Text>Anyone with the link can view this playlist.</Text>",
    "</HeadlessBottomSheet>",
  ].join("\n"),
  api: [
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls sheet visibility." },
    { name: "side", type: '"bottom" | "right" | "left"', defaultValue: "bottom", description: "Edge the modal sheet anchors to." },
    { name: "title / description / label", type: "Reactive<string>", defaultValue: "—", description: "Heading, supporting copy and accessible name." },
    { name: "showClose / closeLabel", type: "boolean / Reactive<string>", defaultValue: "false / Close sheet", description: "Explicit close action inside the header." },
    { name: "backdropStyle / style", type: "StyleSpec", defaultValue: "token surface", description: "Override backdrop placement/dimming or panel styling." },
  ],
  keyboard: [
    { keys: "Escape", description: "Dismiss the sheet through the native modal layer." },
    { keys: "Tab / Shift+Tab", description: "Cycle focus inside the sheet." },
    { keys: "Enter / Space", description: "Activate focused actions." },
  ],
  accessibility: "DialogBase exposes role=dialog named by the title, traps focus, hides background content from assistive technology, dims the backdrop and dismisses on Escape, backdrop press or the close button while restoring focus.",
  related: ["Drawer", "Action Sheet", "Sheet (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, bodyStyle, stateStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 400, gap: 10, align: "start" }}>
      <UIArcButton label="Open bottom sheet" text="Open bottom sheet" variant="secondary" onClick={() => open.set(true)} />
      <HeadlessBottomSheet
        open={open}
        title="Share playlist"
        description="Anyone with the link can view this playlist."
        showClose
        closeLabel="Close sheet"
        style={() => ({
          p: 20,
          gap: 10,
          w: "fill",
          maxW: 520,
          radius: 18,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          shadow: t().shadows.floating,
        })}
        backdropStyle={() => ({
          align: "stretch",
          justify: "end",
          p: 0,
          bg: alpha("#000000", t().dark ? 0.5 : 0.32),
        })}
        titleStyle={() => ({ fg: t().foreground, fontSize: 17, fontWeight: 600, grow: 1 })}
        descriptionStyle={() => ({ fg: t().textSecondary, fontSize: 13, lineHeight: 1.5, noWrap: false })}
        closeStyle={() => ({
          w: "fit",
          h: 28,
          minH: 28,
          px: 9,
          radius: 8,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          fontSize: 12,
          cursor: "pointer",
          hover: { bg: t().surfaceHover, fg: t().foreground },
        })}
      >
        <Text style={bodyStyle}>Link: studio.local/p/42</Text>
        <Text style={bodyStyle}>Expires in 7 days. Anyone can duplicate the playlist.</Text>
      </HeadlessBottomSheet>
      <Text style={stateStyle}>{() => "sheet: " + (open.get() ? "open" : "closed")}</Text>
    </Column>
  );
});
