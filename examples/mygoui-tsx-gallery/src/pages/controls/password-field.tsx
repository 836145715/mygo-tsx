import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcPasswordField } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Masked credential field with integrated inline visibility toggle inside a single flex shell.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcPasswordField } from "mygoui-tsx";',
    "",
    'const secret = signal("mygoui-secret-2026");',
    "const revealed = signal(false);",
    "",
    '<UIArcPasswordField label="Password" placeholder="Enter password" value={secret} revealed={revealed} />',
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Stores the password text." },
    { name: "revealed", type: "Reactive<boolean>", defaultValue: "false", description: "Controls whether bullets or plain text show." },
    { name: "toggleLabel", type: "Reactive<string>", defaultValue: '"Show password"', description: "Names the reveal toggle button." },
    { name: "toggle", type: "(revealed) => unknown", defaultValue: "text button", description: "Replace the toggle content (UIArc uses an eye icon)." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus between the text input and reveal toggle." },
  ],
  accessibility: "The native password flag hides bullets from copy/cut and assistive technology until revealed; the reveal toggle is a pressed toggle button (checked while revealed) that keeps focus in place.",
  related: ["Text input", "Field", "OTP input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const secret = signal("mygoui-secret-2026");
    const revealed = signal(false);
    return (
      <Column style={{ w: "fill", gap: 10, align: "start" }}>
        <UIArcPasswordField
          label="Password"
          placeholder="Enter password"
          value={secret}
          revealed={revealed}
        />
      </Column>
    );
  }

  const secret = signal("hunter2");
  const revealed = signal(false);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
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
});
