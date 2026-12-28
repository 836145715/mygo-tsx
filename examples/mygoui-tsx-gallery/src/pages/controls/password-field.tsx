import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcPasswordField } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const passwordFieldMeta: ControlMeta = {
  summary: "Reveal or mask a password with a linked toggle.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcPasswordField } from "mygoui-tsx";',
    "",
    'const secret = signal("hunter2");',
    "const revealed = signal(false);",
    "",
    '<UIArcPasswordField label="Password" value={secret} revealed={revealed} />',
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Stores the password text." },
    { name: "revealed", type: "Reactive<boolean>", defaultValue: "false", description: "Controls whether bullets or plain text show." },
    { name: "toggleLabel", type: "Reactive<string>", defaultValue: "Show/Hide password", description: "Names the reveal toggle." },
    { name: "toggle", type: "(revealed) => unknown", defaultValue: "text button", description: "Replace the toggle content (UIArc uses an eye icon)." },
  ],
  keyboard: [
    { keys: "Space / Enter", description: "Activate the focused reveal toggle." },
  ],
  accessibility: "The native password flag hides bullets from copy/cut and assistive technology until revealed; the toggle announces aria-expanded.",
  related: ["Input", "Field", "Password input (UIArc)"],
};

export function PasswordFieldPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const secret = signal("hunter2");
  const revealed = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 320, gap: 10, align: "start" }}>
      <UIArcPasswordField
        label="Password"
        placeholder="Enter password"
        value={secret}
        revealed={revealed}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Clear password"
          text="Clear password"
          variant="ghost"
          size="small"
          onClick={() => secret.set("")}
        />
        <Text style={stateStyle}>
          {() =>
            "password: " + (secret.get() || "(empty)") + " / " + (revealed.get() ? "shown" : "hidden")
          }
        </Text>
      </Row>
    </Column>
  );
}
