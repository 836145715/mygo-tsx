import { Column, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcButton, UIArcIcon, UIARC_ICONS } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Style a single action and respond to activation with OnClick.",
  code: [
    'import { UIArcButton, UIArcIcon, UIARC_ICONS, Palette, signal } from "mygoui-tsx";',
    "",
    "const saved = signal(false);",
    "",
    "<UIArcButton",
    '  label={() => (saved.get() ? "Saved" : "Save draft")}',
    "  text={() => (saved.get() ? 'Saved' : 'Save draft')}",
    "  disabled={() => saved.get()}",
    "  variant=\"primary\"",
    "  leading={<UIArcIcon svg={() => saved.get() ? UIARC_ICONS.Check : UIARC_ICONS.Save} size={16} />}",
    "  onClick={() => saved.set(true)}",
    "  style={() => ({",
    "    h: 40, px: 18, radius: 20, fontWeight: 600,",
    "    bg: Palette(false, 'Violet').accent, fg: '#ffffff',",
    "    hover: { bg: Palette(false, 'Violet').accentStrong },",
    "    pressed: { scale: 0.97 }, disabled: { opacity: 0.45 },",
    "  })}",
    "/>",
  ].join("\n"),
  api: [
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the button and follows reactive text." },
    { name: "text / leading / trailing", type: "Reactive<string> / slots", defaultValue: "—", description: "Button caption and inline icon slots." },
    { name: "variant / size", type: "ButtonVariant / LooseSize", defaultValue: "primary / medium", description: "UIArc face variant and height/padding scale." },
    { name: "disabled", type: "Reactive<boolean>", defaultValue: "false", description: "Prevents activation and removes the target from focus." },
    { name: "onClick", type: "(event) => void", defaultValue: "—", description: "Runs on click, Enter or Space." },
  ],
  keyboard: [{ keys: "Enter / Space", description: "Run the action." }],
  accessibility: "Give icon-only buttons an action name.",
  related: ["Button (UIArc)", "Toolbar", "Toggle"],
}, (props: ControlPreviewProps): unknown => {
  const { signals, app } = props;
  const { t, reduce, stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    return (
      <Column style={{ w: "fill", gap: 12, align: "center" }}>
        <Row
          style={{
            direction: "horizontal",
            align: "center",
            justify: "center",
            gap: 12,
            w: "fill",
            wrap: true,
          }}
        >
          <UIArcButton
            label="Publish"
            text="Publish"
            variant="primary"
            leading={<UIArcIcon name="Send" size={15} accessHidden />}
          />
          <UIArcButton label="Save draft" text="Save draft" variant="secondary" />
          <UIArcButton label="Cancel" text="Cancel" variant="ghost" />
          <UIArcButton label="Delete" text="Delete" variant="danger" />
        </Row>
      </Column>
    );
  }

  const face = (): StyleSpec => ({
    h: 40,
    minH: 40,
    px: 18,
    py: 0,
    gap: 8,
    radius: 20,
    minW: 130,
    justify: "center",
    fontSize: 15,
    fontWeight: 600,
    borderWidth: 1,
    borderColor: t().accent,
    bg: t().accent,
    fg: t().accentForeground,
    hover: { bg: t().accentStrong, borderColor: t().accentStrong },
    pressed: { scale: reduce() ? 1 : 0.97 },
    disabled: {
      opacity: 0.45,
      bg: t().accent,
      fg: t().accentForeground,
      borderColor: t().accent,
    },
    animate: { spring: "snappy", colors: true, pose: true, opacity: true },
  });

  const undo = (): StyleSpec => ({
    h: 40,
    minH: 40,
    px: 18,
    py: 0,
    gap: 8,
    radius: 9,
    fontSize: 15,
    fontWeight: 600,
    borderWidth: 0,
    borderColor: "#00000000",
    bg: t().surfaceHover,
    fg: t().foreground,
    hover: { bg: t().surfacePressed },
    pressed: { scale: reduce() ? 1 : 0.97 },
    animate: { spring: "snappy", colors: true, pose: true },
  });

  return (
    <Column style={{ w: "fill", gap: 12, align: "center" }}>
      <Row
        style={() => ({
          direction: "horizontal",
          align: "center",
          justify: "center",
          gap: 12,
          w: "fill",
          wrap: true,
        })}
      >
        <UIArcButton
          label={() => (signals.buttonSaved.get() ? "Saved" : "Save draft")}
          text={() => (signals.buttonSaved.get() ? "Saved" : "Save draft")}
          disabled={() => signals.buttonSaved.get()}
          variant="primary"
          leading={
            <UIArcIcon
              svg={() =>
                signals.buttonSaved.get() ? UIARC_ICONS.Check : UIARC_ICONS.Save
              }
              size={16}
              tone="accentForeground"
            />
          }
          style={face}
          onClick={() => signals.buttonSaved.set(true)}
        />
        <UIArcButton
          label="Undo"
          text="Undo"
          variant="ghost"
          leading={<UIArcIcon name="RotateCcw" size={16} tone="foreground" />}
          style={undo}
          onClick={() => signals.buttonSaved.set(false)}
        />
      </Row>
      <Text style={stateStyle}>
        {() => "saved: " + (signals.buttonSaved.get() ? "yes" : "no")}
      </Text>
    </Column>
  );
});
