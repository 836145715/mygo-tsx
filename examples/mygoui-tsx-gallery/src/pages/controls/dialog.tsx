import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcDialog, UIArcField } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const dialogMeta: ControlMeta = {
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
  accessibility: "MyGo's native modal layer exposes role=dialog named by the title, traps focus, hides background content from assistive technology and restores focus on close.",
  related: ["Alert Dialog", "Drawer", "Popover"],
};

export function DialogPreview(props: ControlPreviewProps): unknown {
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
}
