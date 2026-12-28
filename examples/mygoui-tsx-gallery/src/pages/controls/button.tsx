import { Column, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessButton } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const buttonMeta: ControlMeta = {
    summary: "Style a single action and respond to activation with OnClick.",
    code: [
      'import { HeadlessButton, Palette } from "mygoui-tsx";',
      "",
      "const saved = signal(false);",
      "",
      "<HeadlessButton",
      '  label={() => (saved.get() ? "Saved" : "Save draft")}',
      "  disabled={() => saved.get()}",
      "  onClick={() => saved.set(true)}",
      "  style={() => ({",
      "    h: 40, px: 18, gap: 8, radius: 20, fontWeight: 600,",
      "    bg: Palette(false, 'Violet').accent, fg: '#ffffff',",
      "    hover: { bg: Palette(false, 'Violet').accentStrong },",
      "    pressed: { scale: 0.97 }, disabled: { opacity: 0.45 },",
      "  })}",
      ">",
      '  <Icon svg={saved.get() ? CHECK : SAVE} />',
      "  <Text>{() => (saved.get() ? 'Saved' : 'Save draft')}</Text>",
      "</HeadlessButton>",
    ].join("\n"),
    api: [
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the button and follows reactive text." },
      { name: "disabled", type: "Reactive<boolean>", defaultValue: "false", description: "Prevents activation and removes the target from focus." },
      { name: "onClick", type: "(event) => void", defaultValue: "—", description: "Runs on click, Enter or Space." },
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "fit content", description: "Native semantic style props and declarative states." },
    ],
    keyboard: [{ keys: "Enter / Space", description: "Run the action." }],
    accessibility: "Give icon-only buttons an action name.",
    related: ["Button (UIArc)", "Toolbar", "Toggle"],
};

export function ButtonPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { t, reduce, bodyStyle, stateStyle, rowWrap } = previewContext(app);

      const face = (): StyleSpec => ({
        h: 40,
        px: 18,
        py: 0,
        gap: 8,
        radius: 20,
        minW: 130,
        justify: "center",
        fontWeight: 600,
        borderWidth: 0,
        bg: t().accent,
        fg: t().accentForeground,
        hover: { bg: t().accentStrong },
        pressed: { scale: reduce() ? 1 : 0.97 },
        disabled: { opacity: 0.45, bg: t().surfaceMuted, fg: t().textMuted },
        animate: { spring: "snappy", colors: true, pose: true, opacity: true },
      });
      const undo = (): StyleSpec => ({
        h: 40,
        px: 18,
        py: 0,
        gap: 8,
        radius: 9,
        borderWidth: 0,
        fontWeight: 600,
        bg: t().surfaceHover,
        fg: t().foreground,
        hover: { bg: t().surfacePressed },
        pressed: { scale: reduce() ? 1 : 0.97 },
        animate: { spring: "snappy", colors: true, pose: true },
      });
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <Row style={rowWrap}>
            <HeadlessButton
              label={() => (signals.buttonSaved.get() ? "Saved" : "Save draft")}
              disabled={() => signals.buttonSaved.get()}
              style={face}
              onClick={() => signals.buttonSaved.set(true)}
            >
              <Text
                style={() => ({ fg: t().accentForeground, fontSize: 16, noWrap: true })}
                accessHidden
              >
                {() => (signals.buttonSaved.get() ? "✓" : "↓")}
              </Text>
              <Text
                style={() => ({ fg: t().accentForeground, noWrap: true })}
              >
                {() => (signals.buttonSaved.get() ? "Saved" : "Save draft")}
              </Text>
            </HeadlessButton>
            <HeadlessButton
              label="Undo"
              style={undo}
              onClick={() => signals.buttonSaved.set(false)}
            >
              <Text style={{ fg: t().foreground, fontSize: 15, noWrap: true }} accessHidden>
                ↺
              </Text>
              <Text style={{ fg: t().foreground, noWrap: true }}>Undo</Text>
            </HeadlessButton>
          </Row>
          <Text style={stateStyle}>
            {() => "saved: " + (signals.buttonSaved.get() ? "yes" : "no")}
          </Text>
        </Column>
      );
}
