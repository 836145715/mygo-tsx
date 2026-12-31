import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcField, UIArcForm } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Validate a group of fields and handle submission.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcField, UIArcForm } from "mygoui-tsx";',
    "",
    'const email = signal("");',
    "",
    '<UIArcForm label="Email check" submitLabel="Check email" onSubmit={check}>',
    '  <UIArcField label="Email" value={email} />',
    "</UIArcForm>",
  ].join("\n"),
  api: [
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Accessible name of the form region." },
    { name: "submitLabel", type: "Reactive<string>", defaultValue: '"Submit"', description: "Caption of the primary submit button." },
    { name: "onSubmit", type: "() => void", defaultValue: "—", description: "Runs when the submit action activates." },
    { name: "status", type: "Reactive<string>", defaultValue: "—", description: "Readable outcome shown with status/alert role." },
    { name: "submit", type: "(fire, label) => unknown", defaultValue: "UIArcButton", description: "Replace the submit control." },
  ],
  keyboard: [
    { keys: "Enter", description: "Submit from the example editor." },
  ],
  accessibility: "The form is a named form region; errors use role=alert and the outcome uses live status semantics.",
  related: ["Field", "Fieldset", "Bound form"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const email = signal("");
    const validate = (v: string) => {
      if (v.trim() === "") return "Enter an email address.";
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim())) return "Enter a valid email address.";
      return "";
    };
    return (
      <Column style={{ w: "fill", gap: 10, align: "start" }}>
        <UIArcForm label="Email check" submitLabel="Check email" onSubmit={() => {}}>
          <UIArcField
            label="Email"
            placeholder="alex@example.com"
            value={email}
            validate={validate}
          />
        </UIArcForm>
      </Column>
    );
  }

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
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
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
});
