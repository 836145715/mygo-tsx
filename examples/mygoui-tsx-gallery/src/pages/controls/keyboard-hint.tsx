import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessKeyboardHint } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const HINTS = [
  { id: "palette", keys: "Ctrl K", label: "Command palette", description: "Run any workspace action" },
  { id: "save", keys: "Ctrl S", label: "Save file" },
  { id: "search", keys: ["Ctrl", "Shift", "F"], label: "Search in files" },
];

export default defineControlPage({
  summary: "Display shortcut hints as scannable keycaps paired with actions.",
  code: [
    'import { HeadlessKeyboardHint } from "mygoui-tsx";',
    "",
    '<HeadlessKeyboardHint hints={[{ keys: "Ctrl K", label: "Command palette" }]}',
    '  onHintClick={(hint) => run(hint)} />',
  ].join("\n"),
  api: [
    { name: "hints", type: "Reactive<KeyboardHintItem[]>", defaultValue: "—", description: "Shortcut hints with keys (string or array), label and optional description." },
    { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Lay hints in a wrapping row or a vertical list." },
    { name: "onHintClick", type: "(hint, index) => void", defaultValue: "—", description: "Turns hints into focusable buttons that emit clicks." },
    { name: "label", type: "Reactive<string>", defaultValue: '"Keyboard shortcuts"', description: "Accessible list name." },
  ],
  keyboard: [
    { keys: "Tab", description: "Focus clickable hints when onHintClick is supplied." },
    { keys: "Enter / Space", description: "Activate the focused hint." },
  ],
  accessibility: "Hints form a named list; read-only hints are list items labelled by action and clickable hints become buttons with the same labels, while keycaps are hinted as monospace text.",
  related: ["Kbd", "Find Bar", "Shortcut Recorder"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const last = signal("none");
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 10, align: "start" }}>
      <HeadlessKeyboardHint
        label="Editor shortcuts"
        hints={HINTS}
        orientation="vertical"
        onHintClick={(hint) => last.set(hint.label)}
        style={() => ({
          w: "fill",
          minW: 0,
          p: 10,
          gap: 8,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        itemStyle={() => ({
          direction: "horizontal",
          align: "center",
          gap: 8,
          w: "fill",
          minW: 0,
          px: 6,
          py: 4,
          radius: 8,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        keyStyle={() => ({
          px: 6,
          py: 2,
          radius: 5,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          fg: t().foreground,
          fontFamily: "monospace",
          fontSize: 11,
          noWrap: true,
        })}
        labelStyle={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}
        descriptionStyle={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}
      />
      <Text style={stateStyle}>{() => "hint: " + last.get()}</Text>
    </Column>
  );
});
