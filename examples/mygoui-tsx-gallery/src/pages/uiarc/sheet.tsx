import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcSheet } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Slide a large modal sheet over the page from an edge.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSheet } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<UIArcSheet triggerLabel="Open sheet" title="Share playlist" open={open}>',
    "  <Text>Anyone with the link can view this playlist.</Text>",
    "</UIArcSheet>",
  ].join("\n"),
  api: [
    { name: "triggerLabel", type: "Reactive<string>", defaultValue: "—", description: "Optional button that opens the sheet." },
    { name: "side", type: '"bottom" | "right" | "left"', defaultValue: "bottom", description: "Edge the sheet slides in from." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls sheet visibility." },
    { name: "title / description", type: "Reactive<string>", defaultValue: "—", description: "Heading and supporting copy inside the panel." },
    { name: "showClose / closeLabel", type: "boolean / Reactive<string>", defaultValue: "true / Close sheet", description: "Explicit close action in the header." },
  ],
  keyboard: [
    { keys: "Escape", description: "Dismiss the sheet." },
    { keys: "Tab / Shift+Tab", description: "Cycle focus inside the sheet panel." },
    { keys: "Enter / Space", description: "Activate the focused action." },
  ],
  accessibility: "Built on the native modal layer with role=dialog named by the title, focus containment, dimmed backdrop, Escape/outside dismissal and focus restoration; the panel follows the UIArc surface, border, radius and shadow tokens.",
  related: ["Drawer", "Bottom Sheet", "Dialog"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <UIArcSheet
        triggerLabel="Open sheet"
        title="Share playlist"
        description="Anyone with the link can view this playlist."
        open={open}
        side="bottom"
        closeLabel="Close sheet"
      >
        <Text style={{ noWrap: false }}>Link: studio.local/p/42</Text>
        <Text style={{ noWrap: false }}>Expires in 7 days. Anyone can duplicate the playlist.</Text>
      </UIArcSheet>
      <Text style={stateStyle}>{() => "sheet: " + (open.get() ? "open" : "closed")}</Text>
    </Column>
  );
});
