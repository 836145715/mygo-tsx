import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessFloatingPanel } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Drag or nudge a floating panel inside a bounded workspace.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessFloatingPanel } from "mygoui-tsx";',
    "",
    "const x = signal(40);",
    "const y = signal(48);",
    "",
    '<HeadlessFloatingPanel title="Notes" x={x} y={y} defaultX={40} defaultY={48}>',
    "  <Text>Drag the header or use arrow keys.</Text>",
    "</HeadlessFloatingPanel>",
  ].join("\n"),
  api: [
    { name: "x / y", type: "Reactive<number>", defaultValue: "0", description: "Controlled panel position (left/top offsets)." },
    { name: "defaultX / defaultY", type: "number", defaultValue: "0", description: "Initial and Home-reset position." },
    { name: "draggable", type: "boolean", defaultValue: "true", description: "Enable pointer drag on the header handle." },
    { name: "keyboardStep", type: "number", defaultValue: "12", description: "DIPs moved per Arrow key." },
    { name: "onPositionChange", type: "(x, y) => void", defaultValue: "—", description: "Reports drag and keyboard position changes." },
    { name: "open / triggerLabel / showClose", type: "Reactive<boolean> / string / boolean", defaultValue: "true / — / false", description: "Panel visibility and optional trigger/close controls." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move the focused header handle by keyboardStep (consumed via G25)." },
    { keys: "Home", description: "Reset the panel to defaultX/defaultY." },
    { keys: "Enter / Space", description: "Toggle the optional trigger." },
  ],
  accessibility: "The panel uses role=dialog named by its title and a focusable header handle named Move <title>; pointer deltas use window coordinates from G25 pointer payloads and keyboard arrows are consumed so the page never scrolls while nudging.",
  related: ["Quick Preview", "Task Center", "Floating panel"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, bodyStyle, stateStyle } = previewContext(app);
  const x = signal(40);
  const y = signal(48);
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 10, align: "start" }}>
      <HeadlessFloatingPanel
        title="Notes"
        triggerLabel="Open panel"
        x={x}
        y={y}
        defaultX={40}
        defaultY={48}
        showClose
        closeLabel="Close panel"
        triggerStyle={() => ({
          w: "fit",
          h: 34,
          minH: 34,
          px: 12,
          radius: 9,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          fontSize: 13,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        style={() => ({
          position: "relative",
          w: "fill",
          minH: 300,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          overflow: "clip",
        })}
        panelStyle={() => ({
          position: "absolute",
          left: x.get(),
          top: y.get(),
          w: 260,
          p: 12,
          gap: 8,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          shadow: t().shadows.raised,
        })}
        handleStyle={() => ({
          direction: "horizontal",
          align: "center",
          gap: 8,
          w: "fill",
          minW: 0,
          cursor: "grab",
        })}
        titleStyle={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}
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
        <Text style={bodyStyle}>Drag the header or focus it and use arrow keys.</Text>
        <Text style={stateStyle}>{() => "position: " + Math.round(x.get()) + "," + Math.round(y.get())}</Text>
      </HeadlessFloatingPanel>
    </Column>
  );
});
