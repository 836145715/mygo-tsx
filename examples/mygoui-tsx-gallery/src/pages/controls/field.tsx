import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcField } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const fieldMeta: ControlMeta = {
  summary: "Connect a label, editor and validation feedback.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcField } from "mygoui-tsx";',
    "",
    'const username = signal("river");',
    "",
    "<UIArcField",
    '  label="Username"',
    '  description="Pick a public handle"',
    '  placeholder="riverstone"',
    "  value={username}",
    '  validate={(v) => v.length < 4 ? "Use at least 4 characters." : ""}',
    "/>",
  ].join("\n"),
  api: [
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Visible field label and editor name." },
    { name: "description", type: "Reactive<string>", defaultValue: "—", description: "Optional helper line under the label." },
    { name: "error / validate", type: "Reactive<string> / fn", defaultValue: "—", description: "Explicit error or synchronous validator message." },
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: "uncontrolled", description: "Controlled or uncontrolled editor value." },
    { name: "control", type: "(model) => unknown", defaultValue: "native input", description: "Replace the default editor with a custom control." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move between the editor and surrounding controls." },
    { keys: "Enter", description: "Submit an enclosing form when wired." },
  ],
  accessibility: "The field group is named by its label and errors use role=alert; MyGo has no LabelledBy yet (G15), so association is name-based.",
  related: ["Fieldset", "Form", "Input"],
};

export function FieldPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const username = signal("ri");
  return (
    <Column style={{ w: "fill", maxW: 320, gap: 10, align: "start" }}>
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
}
