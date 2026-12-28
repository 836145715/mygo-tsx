import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcField, UIArcForm } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const formMeta: ControlMeta = {
  summary: "Validate a group of fields and handle submission.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcField, UIArcForm } from "mygoui-tsx";',
    "",
    'const email = signal("");',
    'const status = signal("");',
    "",
    "<UIArcForm label=\"Email check\" submitLabel=\"Check email\" onSubmit={check} status={status}>",
    '  <UIArcField label="Contact email" value={email} />',
    "</UIArcForm>",
  ].join("\n"),
  api: [
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Accessible name of the form region." },
    { name: "submitLabel", type: "Reactive<string>", defaultValue: '"Submit"', description: "Caption of the primary submit button." },
    { name: "onSubmit", type: "() => void", defaultValue: "—", description: "Runs when the submit action activates." },
    { name: "status", type: "Reactive<string>", defaultValue: "—", description: "Readable outcome shown with status/alert role." },
    { name: "statusRole", type: '"status" | "alert"', defaultValue: "status", description: "Announcement semantics for the status line." },
    { name: "submit", type: "(fire, label) => unknown", defaultValue: "UIArcButton", description: "Replace the submit control." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Activate the focused submit button." },
    { keys: "Tab", description: "Move between fields and the submit action." },
  ],
  accessibility: "The form is a named form region; errors use role=alert and the outcome uses live status semantics.",
  related: ["Field", "Fieldset", "Bound form (UIArc)"],
};

export function FormPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const email = signal("");
  const status = signal("");
  const validate = (v: string) => {
    if (v.trim() === "") return "Enter an email address.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim())) return "Enter a valid email address.";
    return "";
  };
  const check = () => {
    const problem = validate(email.get());
    status.set(problem === "" ? "valid email format" : "enter a valid email address");
  };
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcForm
        label="Email check"
        submitLabel="Check email"
        status={status}
        onSubmit={check}
      >
        <UIArcField
          label="Contact email"
          placeholder="alex@example.com"
          value={email}
          validate={validate}
        />
      </UIArcForm>
      <Text style={stateStyle}>
        {() => "form: " + email.get() + " / " + (status.get() || "idle")}
      </Text>
    </Column>
  );
}
