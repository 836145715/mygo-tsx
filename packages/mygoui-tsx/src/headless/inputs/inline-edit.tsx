import { ButtonBase, Input, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../hooks";
import { strOf } from "../../shared/reactive";

export interface HeadlessInlineEditProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  displayStyle?: StyleSpec | (() => StyleSpec);
  displayButtonStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  value?: Reactive<string>;
  defaultValue?: string;
  editing?: Reactive<boolean>;
  defaultEditing?: boolean;
  editLabel?: Reactive<string>;
  saveLabel?: Reactive<string>;
  cancelLabel?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  onEditingChange?: (editing: boolean) => void;
}

/**
 * Click-to-edit text field with explicit Save/Cancel actions. Enter submits
 * through the native TextInput; Cancel restores the committed value without
 * notifying onChange. Editing is controlled via `editing` or uncontrolled with
 * `defaultEditing`.
 */
export function HeadlessInlineEdit(props: HeadlessInlineEditProps = {}): unknown {
  const ctrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const editingCtrl = useValueControl<boolean>({
    value: props.editing,
    defaultValue: Boolean(props.defaultEditing),
    onChange: props.onEditingChange,
  });
  const draft = signal(ctrl.read());
  const editing = () => editingCtrl.read();
  const begin = () => {
    draft.set(ctrl.read());
    editingCtrl.sync(true);
  };
  const commit = () => {
    const next = draft.get();
    ctrl.sync(next);
    editingCtrl.sync(false);
    if (props.onSubmit) props.onSubmit(next);
  };
  const cancel = () => {
    draft.set(ctrl.read());
    editingCtrl.sync(false);
  };
  const editLabel = () => strOf(props.editLabel || "Edit");
  const saveLabel = () => strOf(props.saveLabel || "Save");
  const cancelLabel = () => strOf(props.cancelLabel || "Cancel");
  const placeholder = () => strOf(props.placeholder);
  return (
    <Row
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={editing}>
        <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill" }}>
          <Input
            label={props.label}
            placeholder={props.placeholder}
            value={() => draft.get()}
            disabled={props.disabled}
            style={props.inputStyle}
            onChange={(e: EventPayload) => draft.set(e.value === undefined ? "" : String(e.value))}
            onSubmit={() => commit()}
          />
          <ButtonBase label={saveLabel} disabled={props.disabled} style={props.actionStyle} onClick={commit}>
            <Text style={{ noWrap: true }}>{saveLabel}</Text>
          </ButtonBase>
          <ButtonBase label={cancelLabel} disabled={props.disabled} style={props.actionStyle} onClick={cancel}>
            <Text style={{ noWrap: true }}>{cancelLabel}</Text>
          </ButtonBase>
        </Row>
      </Show>
      <Show when={() => !editing()}>
        <ButtonBase
          label={editLabel}
          disabled={props.disabled}
          style={props.displayButtonStyle}
          onClick={begin}
        >
          <Text style={props.displayStyle}>{() => ctrl.read() || placeholder()}</Text>
        </ButtonBase>
      </Show>
    </Row>
  );
}
