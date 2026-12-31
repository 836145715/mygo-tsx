import { Box, Checkbox, Text, signal } from "@mygo-tsx/core";
import type { EventPayload } from "@mygo-tsx/core";
import { alpha, HeadlessFloatingPanel, type FloatingPanelRect } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";

export default defineControlPage({
  summary: "Move and resize a tool panel while keeping the workspace interactive.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessFloatingPanel } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "const bounds = signal({ x: 80, y: 120, width: 264, height: 184 });",
    "",
    "<HeadlessFloatingPanel",
    '  open={open} bounds={bounds} minimum={{ width: 190, height: 150 }}',
    '  triggerLabel="View options" title="Canvas" closeLabel="Done" showClose',
    "  triggerStyle={() => ({ alignSelf: 'center', py: 10, px: 14, bg: 'surfaceHover', radius: 9 })}",
    ">",
    '  <Checkbox label="Show grid" />',
    "  ...",
    "</HeadlessFloatingPanel>",
  ].join("\n"),
  api: [
    { name: "open", type: "*ui.Signal[bool]", defaultValue: "—", description: "Controls visibility, including external dismissal." },
    { name: "bounds", type: "*ui.Signal[ui.Rect]", defaultValue: "—", description: "Stores the preferred window-relative rectangle." },
    { name: "minimum", type: "ui.Size", defaultValue: "—", description: "Minimum size when space permits." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move or resize by eight logical pixels." },
    { keys: "Escape", description: "Cancel a drag or close the panel." },
  ],
  accessibility: "Label the panel and keep both handles reachable by Tab.",
  related: ["Dialog", "Flyout"],
}, (_props: ControlPreviewProps): unknown => {
  const open = signal(false);
  const bounds = signal<FloatingPanelRect>({ x: 80, y: 120, width: 264, height: 184 });
  const grid = signal(true);
  const guides = signal(false);
  return (
    <HeadlessFloatingPanel
      open={open}
      bounds={bounds}
      defaultBounds={{ x: 80, y: 120, width: 264, height: 184 }}
      minimum={{ width: 190, height: 150 }}
      triggerLabel="View options"
      triggerStyle={() => ({
        alignSelf: "center",
        py: 10,
        px: 14,
        bg: "surfaceHover",
        radius: 9,
      })}
      title="Canvas"
      titleStyle={{ fontWeight: 600, noWrap: true }}
      closeLabel="Done"
      showClose
      closeStyle={{ alignSelf: "start", py: 4, px: 8 }}
      panelStyle={() => ({
        p: 12,
        gap: 10,
        radius: 14,
        bg: "surface",
        shadow: { y: 6, blur: 22, color: alpha("#000000", 0.25) },
      })}
      moveStyle={{ h: 30, justify: "center", radius: 6, hover: { bg: "surfaceHover" } }}
      resizeStyle={{
        position: "absolute",
        right: 6,
        bottom: 6,
        w: 26,
        h: 26,
        align: "center",
        justify: "center",
      }}
      resizeContent={<Text style={{ fg: "textMuted", noWrap: true }}>↘</Text>}
    >
      <Checkbox
        label="Show grid"
        checked={() => grid.get()}
        onChange={(event: EventPayload) => grid.set(Boolean(event.value))}
      />
      <Checkbox
        label="Show guides"
        checked={() => guides.get()}
        onChange={(event: EventPayload) => guides.set(Boolean(event.value))}
      />
      <Box style={{ grow: 1 }} />
    </HeadlessFloatingPanel>
  );
});
