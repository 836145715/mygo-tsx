import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcFlyout } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Open a styled anchored flyout panel with rich content.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcFlyout } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<UIArcFlyout triggerLabel="Open flyout" title="Inspector" placement="right" open={open}>',
    "  <Text>Layer: Hero banner</Text>",
    "</UIArcFlyout>",
  ].join("\n"),
  api: [
    { name: "triggerLabel / anchor", type: "Reactive<string> / Reactive<string>", defaultValue: "Open flyout", description: "Trigger caption and accessible name." },
    { name: "title / description", type: "Reactive<string>", defaultValue: "—", description: "Flyout heading and supporting copy." },
    { name: "placement / align / offset", type: "ui.Placement fields", defaultValue: "right / start / 6", description: "Panel placement relative to the trigger." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls flyout visibility." },
    { name: "showClose / closeLabel", type: "boolean / Reactive<string>", defaultValue: "true / Close", description: "Explicit close action in the header." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Toggle the flyout from its trigger." },
    { keys: "Escape", description: "Dismiss the flyout through the native popover layer." },
    { keys: "Tab", description: "Reach the close button and flyout content." },
  ],
  accessibility: "The in-window flyout uses the Overlay host with role=dialog named by its title, r18 SurfaceRaised surface, p16 gap12 body, title 16/500, Escape/outside dismissal and a named close button. Native OS-level flyout windows remain a platform gap.",
  related: ["Popover", "Quick Preview", "Sheet"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <UIArcFlyout
        triggerLabel="Open flyout"
        title="Inspector"
        description="Panel details appear here."
        open={open}
        placement="right"
        closeLabel="Close"
      >
        <Text style={{ noWrap: false }}>Layer: Hero banner</Text>
        <Text style={{ noWrap: false }}>Opacity: 100%</Text>
      </UIArcFlyout>
      <Text style={stateStyle}>{() => "flyout: " + (open.get() ? "open" : "closed")}</Text>
    </Column>
  );
});
