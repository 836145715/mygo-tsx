import { Box, Column, Show, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessCheckbox,
  HeadlessTriStateCheckbox,
  type HeadlessControlState,
  type HeadlessTriStateControlState,
} from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const checkboxMeta: ControlMeta = {
    summary: "Bind a custom check mark to a boolean signal.",
    code: [
      '<HeadlessCheckbox checked={checked} label="Include attachments">',
      "  {(state) => (",
      "    <Box style={() => ({",
      "      w: 18, h: 18, radius: 5, borderWidth: 1,",
      "      borderColor: state.checked() ? accent : textMuted,",
      "      bg: state.checked() ? accent : 'transparent',",
      "    })}>",
      "      <Show when={state.checked}><Text>✓</Text></Show>",
      "    </Box>",
      "    <Text>Include attachments</Text>",
      "  )}",
      "</HeadlessCheckbox>",
    ].join("\n"),
    api: [
      { name: "checked", type: "Reactive<boolean>", defaultValue: "uncontrolled", description: "Tracks the checked state (controlled, signal or uncontrolled)." },
      { name: "defaultChecked", type: "boolean", defaultValue: "false", description: "Initial value for uncontrolled usage." },
      { name: "mixed", type: "Reactive<boolean>", defaultValue: "false", description: "Exposes aria-checked=mixed; pair with HeadlessTriStateCheckbox." },
      { name: "onChange", type: "(checked: boolean) => void", defaultValue: "—", description: "Receives user edits; omitted signals update the passed Signal." },
      { name: "label", type: "Reactive<string>", defaultValue: "text", description: "Provides the accessible name." },
    ],
    keyboard: [{ keys: "Space / Enter", description: "Toggle the check mark." }],
    accessibility: "Use HeadlessTriStateCheckbox to announce a mixed selection.",
    related: ["Checkbox Group", "Switch", "Toggle"],
};

export function CheckboxPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { t, reduce, bodyStyle, stateStyle, rowWrap } = previewContext(app);

      const rowStyle = (): StyleSpec => ({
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
          <HeadlessCheckbox
            label="Include attachments"
            checked={signals.checkbox}
            style={rowStyle}
            children={(state: HeadlessControlState) => (
              <>
                <Box
                  label="checkbox-box"
                  style={() => ({
                    w: 18,
                    h: 18,
                    radius: 5,
                    align: "center",
                    justify: "center",
                    shrink: 0,
                    borderWidth: 1,
                    borderColor: state.checked() ? t().accent : t().textMuted,
                    bg: state.checked() ? t().accent : "#00000000",
                    animate: { spring: "snappy", colors: true, pose: true },
                  })}
                >
                  <Show when={() => state.checked()}>
                    <Text
                      style={() => ({
                        fg: t().accentForeground,
                        fontSize: 12,
                        fontWeight: 700,
                        noWrap: true,
                        enter: { scale: 0.6, opacity: 0 },
                        animate: {
                          duration: reduce() ? 0 : 160,
                          easing: "easeOut",
                          opacity: true,
                          pose: true,
                        },
                      })}
                      accessHidden
                    >
                      ✓
                    </Text>
                  </Show>
                </Box>
                <Text style={{ noWrap: true }}>Include attachments</Text>
              </>
            )}
          />
          <Text style={stateStyle}>
            {() => "checkbox: " + (signals.checkbox.get() ? "on" : "off")}
          </Text>
          <HeadlessTriStateCheckbox
            label="Partial selection"
            state={signals.checkboxTri}
            style={rowStyle}
            children={(state: HeadlessTriStateControlState) => (
              <>
                <Box
                  label="tristate-box"
                  style={() => ({
                    w: 18,
                    h: 18,
                    radius: 5,
                    align: "center",
                    justify: "center",
                    shrink: 0,
                    borderWidth: 1,
                    borderColor: state.mixed() || state.checked() ? t().accent : t().textMuted,
                    bg: state.mixed() || state.checked() ? t().accent : "#00000000",
                    animate: { colors: true },
                  })}
                >
                  <Show when={() => state.checked() || state.mixed()}>
                    <Text
                      style={{ fg: t().accentForeground, fontSize: 12, fontWeight: 700, noWrap: true }}
                      accessHidden
                    >
                      {() => (state.mixed() ? "−" : "✓")}
                    </Text>
                  </Show>
                </Box>
                <Text style={{ noWrap: true }}>Partial selection</Text>
              </>
            )}
          />
          <Text style={stateStyle}>
            {() => "tri-state: " + signals.checkboxTri.get()}
          </Text>
        </Column>
      );
}
