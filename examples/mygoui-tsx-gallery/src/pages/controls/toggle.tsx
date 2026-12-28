import { Column, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessToggle, alpha } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const toggleMeta: ControlMeta = {
    summary: "Keep a button pressed until the next activation.",
    code: [
      '<HeadlessToggle checked={pinned} label="Pin note"',
      "  style={() => ({",
      "    bg: surfaceHover, px: 12, py: 7, radius: 8,",
      "    hover: { bg: surfacePressed },",
      "    checked: { bg: alpha(accent, 0.22) },",
      "  })}>",
      "  <Text>Pin note</Text>",
      "</HeadlessToggle>",
    ].join("\n"),
    api: [
      { name: "checked", type: "Reactive<boolean>", defaultValue: "uncontrolled", description: "Tracks whether the button is pressed." },
      { name: "onChange", type: "(checked: boolean) => void", defaultValue: "—", description: "Receives the new pressed state." },
      { name: "label", type: "Reactive<string>", defaultValue: "text", description: "Provides the accessible name." },
    ],
    keyboard: [{ keys: "Space / Enter", description: "Change the pressed state." }],
    accessibility: "Use a stable label so the pressed state (role=togglebutton) carries the change.",
    related: ["Toggle Group", "Button", "Toolbar"],
};

export function TogglePreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { t, reduce, bodyStyle, stateStyle, rowWrap } = previewContext(app);

      const toggleStyle = (): StyleSpec => ({
        px: 12,
        py: 7,
        radius: 8,
        w: "fit" as const,
        alignSelf: "start" as const,
        borderWidth: 0,
        bg: t().surfaceHover,
        fg: t().foreground,
        hover: { bg: t().surfacePressed },
        pressed: { scale: reduce() ? 1 : 0.98 },
        checked: { bg: alpha(t().accent, 0.22) },
        animate: { spring: "snappy", colors: true, pose: true },
      });
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessToggle
            label="Pin note"
            checked={signals.togglePinned}
            style={toggleStyle}
          >
            <Text style={{ noWrap: true }}>Pin note</Text>
          </HeadlessToggle>
          <Text style={stateStyle}>
            {() => "toggle: " + (signals.togglePinned.get() ? "on" : "off")}
          </Text>
        </Column>
      );
}

