import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcActionButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Run an action with a button that includes a leading icon.",
  code: [
    'import { UIArcActionButton } from "mygoui-tsx";',
    "",
    '<UIArcActionButton icon="RotateCcw" label="Refresh" text="Refresh" variant="secondary" />',
    '<UIArcActionButton icon="Save" label="Save" text="Save" variant="primary" />',
  ].join("\n"),
  api: [
    { name: "icon", type: "UIArcIconName", defaultValue: "—", description: "Inline SVG icon rendered before the label." },
    { name: "iconOnly", type: "boolean", defaultValue: "false", description: "Hide the text and keep label for accessibility." },
    { name: "variant / size", type: "ButtonVariant / LooseSize", defaultValue: "primary / medium", description: "Shared UIArcButton styling options." },
    { name: "loading", type: "Reactive<boolean>", defaultValue: "false", description: "Disables activation and shows the spinner." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Activate the focused action." },
  ],
  accessibility: "The label names the action; icons are decorative and hidden from assistive technology.",
  related: ["Button", "Button group", "Copy button"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const refreshes = signal(0);
  const saved = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcActionButton
          icon="RotateCcw"
          label="Refresh"
          text="Refresh"
          variant="secondary"
          onClick={() => refreshes.set(refreshes.get() + 1)}
        />
        <UIArcActionButton
          icon="Save"
          label="Save"
          text="Save"
          variant="primary"
          onClick={() => saved.set(true)}
        />
      </Row>
      <Text style={stateStyle}>
        {() => "refreshes: " + refreshes.get() + " / saved: " + (saved.get() ? "yes" : "no")}
      </Text>
    </Column>
  );
});
