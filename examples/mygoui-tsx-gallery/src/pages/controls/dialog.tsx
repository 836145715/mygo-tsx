import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcDialog, UIArcField } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Open a modal surface with a backdrop and focus management.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcDialog, UIArcField } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    'const workspace = signal("Studio");',
    "",
    '<UIArcDialog',
    '  triggerLabel="Open dialog" title="Rename workspace" open={open}',
    '  description="Choose a short name for this workspace."',
    ">",
    '  <UIArcField label="Workspace name" value={workspace} />',
    "</UIArcDialog>",
  ].join("\n"),
  api: [
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls dialog visibility." },
    { name: "title / description", type: "Reactive<string>", defaultValue: "—", description: "Heading and supporting copy inside the panel." },
    { name: "triggerLabel", type: "Reactive<string>", defaultValue: "—", description: "Optional button that opens the dialog." },
    { name: "showClose / closeLabel", type: "boolean / Reactive<string>", defaultValue: "true / Close", description: "Explicit close action inside the panel." },
    { name: "onOpenChange", type: "(open: boolean) => void", defaultValue: "—", description: "Reports open, Escape, backdrop and close changes." },
  ],
  keyboard: [
    { keys: "Escape", description: "Dismiss the dialog." },
    { keys: "Tab / Shift+Tab", description: "Cycle focus inside the dialog panel." },
    { keys: "Enter / Space", description: "Activate the focused action." },
  ],
  accessibility: "The Overlay modal layer exposes role=dialog named by the title, traps focus and restores focus; the SurfaceRaised w440 r24 panel uses structured header/body/footer anatomy, scrim .42/.56 and a 32px X close button.",
  related: ["Alert Dialog", "Drawer", "Popover"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  const workspace = signal("Studio");
  return (
    <Column style={{ w: "fill", maxW: 400, gap: 10, align: "start" }}>
      <UIArcDialog
        triggerLabel="Open dialog"
        title="Rename workspace"
        description="Choose a short name for this workspace."
        open={open}
        style={{ gap: 12 }}
      >
        <UIArcField label="Workspace name" value={workspace} placeholder="Workspace" />
        <Text style={stateStyle}>{() => "draft: " + workspace.get()}</Text>
      </UIArcDialog>
      <Text style={stateStyle}>{() => "dialog: " + (open.get() ? "open" : "closed")}</Text>
    </Column>
  );
});
