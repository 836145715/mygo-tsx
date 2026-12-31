import { Column, Row, Text, signal } from "@mygo-tsx/core";
import {
  NewField,
  NewForm,
  UIArcButton,
  UIArcField,
  UIArcFieldset,
  UIArcForm,
} from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Vertical top-label Field, Fieldset grouping, sync/async validation, and form submission lifecycle.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcField, UIArcFieldset, UIArcForm, NewField, NewForm } from "mygoui-tsx";',
    "",
    'const slug = signal("");',
    "const field = NewField(slug, validate);",
    "const form = NewForm(field);",
    "",
    '<UIArcForm label="Workspace identity">',
    '  <UIArcFieldset legend="Workspace identity">',
    '    <UIArcField label="Slug" description="Try typing “demo” to trigger availability validation." value={slug} state={field} />',
    "  </UIArcFieldset>",
    "</UIArcForm>",
  ].join("\n"),
  api: [
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Visible field label and editor name." },
    { name: "description", type: "Reactive<string>", defaultValue: "—", description: "Optional helper line under the label." },
    { name: "state", type: "UIArcFieldState", defaultValue: "—", description: "Touched/blur-gated validation state." },
    { name: "error / validate", type: "Reactive<string> / fn", defaultValue: "—", description: "Explicit error or synchronous validator message." },
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: "uncontrolled", description: "Controlled or uncontrolled editor value." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move between fields and form actions." },
    { keys: "Enter", description: "Submit an enclosing form when wired." },
  ],
  accessibility: "The field group is named by its label and errors use role=alert; fieldset wraps related controls with a Medium legend.",
  related: ["Fieldset", "Form", "Text input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const slug = signal("");
    const status = signal("");
    const validate = (v: string) => {
      const t = v.trim();
      if (t === "") return "";
      if (t.length < 3) return "Enter at least 3 characters";
      if (t === "demo") return "“demo” is already taken";
      return "";
    };
    const field = NewField(slug, validate);
    const form = NewForm(field);
    const check = () => {
      if (!form.validate()) {
        status.set("");
        return;
      }
      status.set("Saved");
    };
    const reset = () => {
      form.reset();
      status.set("");
    };
    return (
      <Column style={{ w: "fill", gap: 12, align: "start" }}>
        <UIArcForm label="Workspace identity">
          <UIArcFieldset legend="Workspace identity" style={{ w: "fill" }}>
            <UIArcField
              label="Slug"
              placeholder="acme-studio"
              description="Try typing “demo” to trigger availability validation."
              value={slug}
              state={field}
            />
          </UIArcFieldset>
          <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
            <UIArcButton
              label="Create workspace"
              text="Create workspace"
              variant="primary"
              onClick={check}
            />
            <UIArcButton
              label="Reset"
              text="Reset"
              variant="ghost"
              onClick={reset}
            />
          </Row>
        </UIArcForm>
        <Text style={stateStyle}>{() => status.get()}</Text>
      </Column>
    );
  }

  const username = signal("ri");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcField
        label="Username"
        description="Pick a public handle"
        placeholder="riverstone"
        value={username}
        validate={(v: string) =>
          v === "" ? "Enter a username." : v.length < 4 ? "Use at least 4 characters." : ""
        }
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Clear username"
          text="Clear username"
          variant="ghost"
          size="small"
          onClick={() => username.set("")}
        />
        <Text style={stateStyle}>{() => "field: " + username.get()}</Text>
      </Row>
    </Column>
  );
});
