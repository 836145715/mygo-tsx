import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessTitleBar, UIArcCheckbox } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Compose interactive controls inside a draggable window header. This embedded preview ignores host gestures.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessTitleBar, UIArcCheckbox } from "mygoui-tsx";',
    "",
    "const pinned = signal(false);",
    "",
    '<HeadlessTitleBar label="Document tools" showWindowControls={false}>',
    '  <HeadlessTitleBar leading={<Text style={{ fontWeight: 600 }}>Draft</Text>}',
    '    trailing={<UIArcCheckbox label="Pinned" checked={pinned} />} />',
    "</HeadlessTitleBar>",
  ].join("\n"),
  api: [
    { name: "options.Label", type: "string", defaultValue: "Title or Title bar", description: "Name the header for assistive technology." },
    { name: "options.Span", type: "TitleBarSpan", defaultValue: "SpanWindow", description: "Reserve native controls on both edges, the start or the end." },
    { name: "options.MinHeight", type: "float32", defaultValue: "52", description: "Set the minimum height before zoom and system insets." },
    { name: "options.LeadingInset", type: "func() float32", defaultValue: "nil", description: "Account for an adjacent sidebar." },
    { name: "options.Embedded", type: "bool", defaultValue: "false", description: "Ignore window controls, dragging and double-click gestures." },
    { name: "options.OnDoubleClick", type: "func()", defaultValue: "nil", description: "Override the native double-click action." },
  ],
  keyboard: [
    { keys: "Tab", description: "Focus the next interactive child." },
    { keys: "Space", description: "Toggle the pinned state." },
  ],
  accessibility: "The header defaults to a banner. Give each child control an accessible name.",
  related: ["Title bar & Window (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const pinned = signal(false);
  return (
    <Column style={{ w: "fill", gap: 0, align: "stretch" }}>
      <HeadlessTitleBar
        label="Document tools"
        showWindowControls={false}
        style={() => ({
          w: "fill",
          h: 52,
          minH: 52,
          px: 16,
          radius: 12,
          gap: 10,
          bg: t().surface,
        })}
        leading={
          <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}>
            Draft
          </Text>
        }
        trailing={<UIArcCheckbox label="Pinned" checked={pinned} />}
      />
    </Column>
  );
});
