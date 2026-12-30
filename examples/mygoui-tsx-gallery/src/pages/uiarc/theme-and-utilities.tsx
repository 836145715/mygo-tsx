import { Column, Text } from "@mygo-tsx/core";
import { UIArcThemeUtilities } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Switch light/dark appearance, cycle accent palettes and toggle reduced motion with token-driven utilities.",
  code: [
    'import { UIArcThemeUtilities } from "mygoui-tsx";',
    "",
    '<UIArcThemeUtilities label="Theme utilities" />',
  ].join("\n"),
  api: [
    { name: "appearance", type: "Appearance", defaultValue: "current appearance", description: "Appearance whose dark/accent/reduceMotion signals are toggled." },
    { name: "showTheme / showAccent / showMotion", type: "boolean", defaultValue: "true", description: "Choose which utility controls are visible." },
    { name: "label", type: "Reactive<string>", defaultValue: '"Theme utilities"', description: "Accessible group name." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across theme, accent and motion buttons." },
    { keys: "Enter / Space", description: "Toggle the focused appearance option." },
  ],
  accessibility: "Utilities form a named group of secondary buttons with descriptive labels (Toggle theme, Next accent, Toggle motion) plus a live summary of the active appearance.",
  related: ["ThemeProvider", "Foundations", "Toolbar & Status bar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 560, gap: 10, align: "start" }}>
      <UIArcThemeUtilities label="Appearance utilities" appearance={app} />
      <Text style={stateStyle}>theme-and-utilities: token-driven appearance controls</Text>
    </Column>
  );
});
