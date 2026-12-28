import { Column, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcButton, UIArcToggle, UIArcToolbar, alpha } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const toolbarMeta: ControlMeta = {
  summary: "Group actions and toggles into a keyboard-navigable row.",
  code: [
    '<UIArcToolbar label="Text formatting">',
    '  <UIArcToggle checked={bold} label="Bold" />',
    '  <UIArcToggle checked={italic} label="Italic" />',
    '  <UIArcButton label="Clear" onClick={clear} />',
    "</UIArcToolbar>",
  ].join("\n"),
  api: [
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the role=toolbar container." },
    { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Arrow-key navigation axis and layout direction." },
    { name: "disabled", type: "Reactive<boolean>", defaultValue: "false", description: "Disables every control inside the toolbar." },
    { name: "noLoop", type: "boolean", defaultValue: "false", description: "Accepted for parity; MyGo FocusGroup currently wraps." },
  ],
  keyboard: [{ keys: "Arrow keys · Home / End", description: "Move between tools; Tab enters and leaves once." }],
  accessibility: "Name individual tools by the action they perform; role=toolbar exposes a single Tab stop.",
  related: ["Button", "Toggle", "Toggle Group"],
};

export function ToolbarPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { t, reduce, stateStyle } = previewContext(app);

  const itemStyle = (): StyleSpec => ({
    px: 12,
    py: 7,
    h: 34,
    minH: 34,
    radius: 8,
    w: "fit" as const,
    shrink: 0,
    borderWidth: 0,
    borderColor: "#00000000",
    bg: "#00000000",
    fg: t().foreground,
    fontSize: 14,
    fontWeight: 500,
    hover: { bg: t().surfacePressed },
    pressed: { bg: t().surfacePressed, scale: reduce() ? 1 : 0.98 },
    checked: { bg: alpha(t().accent, 0.22) },
    disabled: { opacity: 0.45 },
    animate: { spring: "snappy", colors: true, pose: true },
  });

  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcToolbar label="Text formatting">
        <UIArcToggle
          label="Bold"
          checked={signals.toolbarBold}
          style={itemStyle}
        />
        <UIArcToggle
          label="Italic"
          checked={signals.toolbarItalic}
          style={itemStyle}
        />
        <UIArcButton
          label="Clear"
          text="Clear"
          variant="ghost"
          size="small"
          style={itemStyle}
          onClick={() => {
            signals.toolbarBold.set(false);
            signals.toolbarItalic.set(false);
          }}
        />
      </UIArcToolbar>
      <Text
        style={() => ({
          px: 8,
          fontSize: 18,
          lineHeight: 1.45,
          noWrap: false,
          fg: t().foreground,
          fontWeight: signals.toolbarBold.get() ? 700 : 400,
          italic: signals.toolbarItalic.get(),
          animate: { colors: true, pose: true },
        })}
      >
        Field notes
      </Text>
      <Text style={stateStyle}>
        {() =>
          "format: bold, " +
          (signals.toolbarBold.get() ? "on" : "off") +
          " / italic, " +
          (signals.toolbarItalic.get() ? "on" : "off")
        }
      </Text>
    </Column>
  );
}
