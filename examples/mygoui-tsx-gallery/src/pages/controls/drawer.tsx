import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcDrawer } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const drawerMeta: ControlMeta = {
  summary: "Present a dismissible panel at the edge of the window.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcDrawer } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<UIArcDrawer triggerLabel="Open drawer" title="Filters" side="right" open={open}>',
    '  <Text>Status: All</Text>',
    "</UIArcDrawer>",
  ].join("\n"),
  api: [
    { name: "side", type: '"right" | "left" | "bottom"', defaultValue: "right", description: "Edge the panel anchors to." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls drawer visibility." },
    { name: "title / description", type: "Reactive<string>", defaultValue: "—", description: "Panel heading and supporting copy." },
    { name: "backdropStyle", type: "StyleSpec", defaultValue: "token overlay", description: "Override backdrop placement/dimming." },
    { name: "showClose / closeLabel", type: "boolean / Reactive<string>", defaultValue: "true / Close drawer", description: "Explicit close action inside the header." },
  ],
  keyboard: [
    { keys: "Escape", description: "Dismiss the drawer." },
    { keys: "Tab / Shift+Tab", description: "Cycle focus inside the drawer." },
  ],
  accessibility: "The drawer uses the native modal layer with role=dialog named by the title, focus containment and backdrop/Escape dismissal. Swipe gestures are not wired yet (G31).",
  related: ["Dialog", "Alert Dialog", "Sheet (UIArc)"],
};

export function DrawerPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 400, gap: 10, align: "start" }}>
      <UIArcDrawer
        triggerLabel="Open drawer"
        title="Filters"
        description="Narrow results by status."
        side="right"
        open={open}
      >
        <Text style={{ noWrap: false }}>Status: All</Text>
        <Text style={{ noWrap: false }}>Owner: Anyone</Text>
        <Text style={{ noWrap: false }}>Updated: Any time</Text>
      </UIArcDrawer>
      <Text style={stateStyle}>{() => "drawer: " + (open.get() ? "open" : "closed")}</Text>
    </Column>
  );
}
