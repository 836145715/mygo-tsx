import { Column, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessButton, HeadlessToggle, HeadlessToolbar, alpha } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const toolbarMeta: ControlMeta = {
    summary: "Group actions and toggles into a keyboard-navigable row.",
    code: [
      '<HeadlessToolbar label="Text formatting"',
      "  style={{ gap: 4, p: 4, radius: 12, bg: surfaceHover }}>",
      '  <HeadlessToggle checked={bold} label="Bold">',
      "    <Text>Bold</Text>",
      "  </HeadlessToggle>",
      '  <HeadlessToggle checked={italic} label="Italic">',
      "    <Text>Italic</Text>",
      "  </HeadlessToggle>",
      '  <HeadlessButton label="Clear" onClick={clear}>',
      "    <Text>Clear</Text>",
      "  </HeadlessButton>",
      "</HeadlessToolbar>",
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
  const { t, reduce, bodyStyle, stateStyle, rowWrap } = previewContext(app);

      const barStyle = (): StyleSpec => ({
        direction: "horizontal" as const,
        align: "center" as const,
        alignSelf: "start" as const,
        gap: 4,
        p: 4,
        radius: 12,
        w: "fit" as const,
        bg: t().surfaceHover,
        animate: { colors: true },
      });
      const itemStyle = (): StyleSpec => ({
        px: 12,
        py: 7,
        radius: 8,
        w: "fit" as const,
        borderWidth: 0,
        bg: "#00000000",
        fg: t().foreground,
        hover: { bg: t().surfacePressed },
        checked: { bg: alpha(t().accent, 0.22) },
        animate: { spring: "snappy", colors: true, pose: true },
      });
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessToolbar label="Text formatting" style={barStyle}>
            <HeadlessToggle
              label="Bold"
              checked={signals.toolbarBold}
              style={itemStyle}
            >
              <Text style={{ noWrap: true }}>Bold</Text>
            </HeadlessToggle>
            <HeadlessToggle
              label="Italic"
              checked={signals.toolbarItalic}
              style={itemStyle}
            >
              <Text style={{ noWrap: true }}>Italic</Text>
            </HeadlessToggle>
            <HeadlessButton
              label="Clear"
              style={itemStyle}
              onClick={() => {
                signals.toolbarBold.set(false);
                signals.toolbarItalic.set(false);
              }}
            >
              <Text style={{ noWrap: true }}>Clear</Text>
            </HeadlessButton>
          </HeadlessToolbar>
          <Text style={() =>
              ({
                px: 8,
                fontSize: 18,
                noWrap: false,
                fontWeight: signals.toolbarBold.get() ? 700 : 400,
                italic: signals.toolbarItalic.get(),
                animate: { colors: true },
              } as any)
            }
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

