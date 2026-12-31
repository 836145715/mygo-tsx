import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcOTPField } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Segmented verification code input backed by native OTP slots with tabular numerals and neutral focus.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcOTPField } from "mygoui-tsx";',
    "",
    'const code = signal("482");',
    "",
    '<UIArcOTPField label="Two-factor code" length={6} value={code} />',
  ].join("\n"),
  api: [
    { name: "length", type: "Reactive<number>", defaultValue: "6", description: "Number of input slots (1..12)." },
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Combined characters across slots." },
    { name: "filter", type: "(char: string) => boolean", defaultValue: "alphanumeric", description: "Accepts or rejects characters." },
    { name: "error", type: "Reactive<string>", defaultValue: "—", description: "Validation error message below the field." },
    { name: "onComplete", type: "(code: string) => void", defaultValue: "—", description: "Runs once all slots are filled." },
  ],
  keyboard: [
    { keys: "0-9 / Paste", description: "Fill slots left-to-right and distribute pasted codes." },
    { keys: "Backspace", description: "Step back and clear the previous slot." },
    { keys: "Left / Right", description: "Move between code slots." },
  ],
  accessibility: "Each slot is a textbox named Digit N; the group is named by the label.",
  related: ["Input", "Password input", "Shortcut recorder"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const code = signal("482");
    const doneMsg = signal("Enter 6 digits or paste a code (e.g. 482910)");
    return (
      <Column style={{ w: "fill", gap: 10, align: "start" }}>
        <UIArcOTPField
          label="Two-factor code"
          length={6}
          value={code}
          onComplete={(val: string) => doneMsg.set("Completed code: " + val)}
        />
        <Text style={stateStyle}>{() => doneMsg.get()}</Text>
      </Column>
    );
  }

  const code = signal("");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcOTPField label="Verification code" length={6} value={code} />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Clear code"
          text="Clear code"
          variant="ghost"
          size="small"
          onClick={() => code.set("")}
        />
        <Text style={stateStyle}>{() => "code: " + (code.get() || "(empty)")}</Text>
      </Row>
    </Column>
  );
});
