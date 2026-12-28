import { Box, Column, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessSwitch, type HeadlessControlState } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const switchMeta: ControlMeta = {
    summary: "Turn a setting on or off with a custom track and thumb.",
    code: [
      '<HeadlessSwitch checked={on} label="Auto-save drafts">',
      "  {(state) => (",
      "    <Row style={() => ({",
      "      w: 38, h: 22, p: 3, radius: 11,",
      "      justify: state.checked() ? 'end' : 'start',",
      "      bg: state.checked() ? accent : textMuted,",
      "    })}>",
      "      <Box style={() => ({ w: 16, h: 16, radius: 8,",
      "        bg: state.checked() ? accentText : background })} />",
      "    </Row>",
      "    <Text>Auto-save drafts</Text>",
      "  )}",
      "</HeadlessSwitch>",
    ].join("\n"),
    api: [
      { name: "checked", type: "Reactive<boolean>", defaultValue: "uncontrolled", description: "Drives the switch state." },
      { name: "defaultChecked", type: "boolean", defaultValue: "false", description: "Initial value for uncontrolled usage." },
      { name: "onChange", type: "(checked: boolean) => void", defaultValue: "—", description: "Receives the new on/off value." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the accessible name." },
    ],
    keyboard: [{ keys: "Space / Enter", description: "Change the setting." }],
    accessibility: "Keep the name stable as the value changes; role=switch reports on/off.",
    related: ["Checkbox", "Toggle"],
};

export function SwitchPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { t, reduce, bodyStyle, stateStyle, rowWrap } = previewContext(app);

      const rootStyle = (): StyleSpec => ({
        direction: "horizontal" as const,
        align: "center" as const,
        gap: 9,
        p: 7,
        px: 9,
        radius: 8,
        w: "fit" as const,
        alignSelf: "start" as const,
        hover: { bg: t().surfaceHover },
        animate: { colors: true, pose: true },
      });
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessSwitch
            label="Auto-save drafts"
            checked={signals.switchOn}
            style={rootStyle}
            children={(state: HeadlessControlState) => (
              <>
                <Row
                  label="switch-track"
                  style={() => ({
                    direction: "horizontal",
                    align: "center",
                    justify: state.checked() ? "end" : "start",
                    w: 38,
                    h: 22,
                    p: 3,
                    radius: 11,
                    shrink: 0,
                    bg: state.checked() ? t().accent : t().textMuted,
                    animate: { spring: "snappy", colors: true, pose: true, position: true },
                  })}
                >
                  <Box
                    style={() => ({
                      w: 16,
                      h: 16,
                      radius: 8,
                      bg: state.checked() ? t().accentForeground : t().background,
                      animate: {
                        duration: reduce() ? 0 : 160,
                        easing: "easeOut",
                        oklab: true,
                        colors: true,
                        pose: true,
                      },
                    })}
                  />
                </Row>
                <Text style={{ noWrap: true }}>Auto-save drafts</Text>
              </>
            )}
          />
          <Text style={stateStyle}>
            {() => "switch: " + (signals.switchOn.get() ? "on" : "off")}
          </Text>
        </Column>
      );
}
