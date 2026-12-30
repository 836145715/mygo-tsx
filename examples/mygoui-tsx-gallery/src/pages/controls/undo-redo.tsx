import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessUndoRedo, UIArcButton, UIArcInput } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Track edits in an undo/redo history stack with branching and change notifications.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessUndoRedo } from "mygoui-tsx";',
    "",
    'const text = signal("First draft");',
    "",
    '<HeadlessUndoRedo value={text} limit={20}',
    '  onChange={(value) => text.set(value)} />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: "''", description: "Controlled or uncontrolled current value; external edits join the history." },
    { name: "onChange", type: "(value: string) => void", defaultValue: "��", description: "Reports values restored by Undo/Redo or recorded through push." },
    { name: "limit", type: "number", defaultValue: "50", description: "Maximum retained history entries; older entries are dropped." },
    { name: "render", type: "(state) => unknown", defaultValue: "toolbar", description: "Exposes value, canUndo, canRedo, undo, redo, push and reset for custom UI." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus between the Undo and Redo buttons." },
    { keys: "Enter / Space", description: "Activate the focused history action." },
  ],
  accessibility: "The default toolbar is labelled History with Undo and Redo buttons that expose disabled state when no entry is available; custom renderers receive the same controller.",
  related: ["Command Scope", "Shortcut Recorder", "Context Actions"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const text = signal("First draft");
  const applied = signal(0);
  const drafts = ["First draft", "Revised draft", "Final draft"];
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 10, align: "start" }}>
      <UIArcInput
        label="Document text"
        placeholder="Type to edit history"
        value={text}
      />
      <HeadlessUndoRedo
        value={text}
        limit={20}
        onChange={(value) => text.set(value)}
        render={(state) => (
          <Column style={{ w: "fill", gap: 8, align: "start" }}>
            <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
              <UIArcButton
                label="Undo"
                text="Undo"
                variant="secondary"
                size="small"
                disabled={() => !state.canUndo()}
                onClick={state.undo}
              />
              <UIArcButton
                label="Redo"
                text="Redo"
                variant="secondary"
                size="small"
                disabled={() => !state.canRedo()}
                onClick={state.redo}
              />
              <UIArcButton
                label="Apply edit"
                text="Apply edit"
                variant="ghost"
                size="small"
                onClick={() => {
                  const next = drafts[(applied.get() + 1) % drafts.length];
                  applied.set(applied.get() + 1);
                  state.push(next === state.value() ? next + " " : next);
                }}
              />
            </Row>
            <Text style={stateStyle}>
              {() =>
                "undo-redo: " +
                state.value() +
                " / undo: " +
                (state.canUndo() ? "yes" : "no") +
                " / redo: " +
                (state.canRedo() ? "yes" : "no") +
                " / history: " +
                state.length()
              }
            </Text>
          </Column>
        )}
      />
    </Column>
  );
});
