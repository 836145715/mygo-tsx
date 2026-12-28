import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcOTPField } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const otpFieldMeta: ControlMeta = {
  summary: "Enter or paste a code into a row of linked inputs.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcOTPField } from "mygoui-tsx";',
    "",
    'const code = signal("");',
    "",
    '<UIArcOTPField label="Verification code" length={6} value={code} />',
  ].join("\n"),
  api: [
    { name: "length", type: "Reactive<number>", defaultValue: "6", description: "Number of input slots (1..12)." },
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Combined characters across slots." },
    { name: "filter", type: "(char: string) => boolean", defaultValue: "alphanumeric", description: "Accepts or rejects characters." },
    { name: "onComplete", type: "(code: string) => void", defaultValue: "—", description: "Runs once all slots are filled." },
  ],
  keyboard: [
    { keys: "Backspace", description: "Delete a digit in the focused slot." },
    { keys: "Tab / Shift+Tab", description: "Move between slots." },
  ],
  accessibility: "Each slot is a textbox named Digit N; the group is named by the label.",
  related: ["Input", "Password Field", "OTP input (UIArc)"],
};

export function OTPFieldPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const code = signal("");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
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
}
