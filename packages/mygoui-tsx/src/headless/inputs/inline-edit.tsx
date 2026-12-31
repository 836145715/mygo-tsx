import { ButtonBase, Input, Row, Show, Text, effect, createRef, signal } from "@mygo-tsx/core";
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
  blurAction?: "commit" | "cancel";
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  onEditingChange?: (editing: boolean) => void;
}

/**
 * Click-to-edit text field with explicit Save/Cancel actions. Enter submits
 * through the native TextInput, Escape reverts, blur commits or cancels per
 * `blurAction`, and the trigger is labelled by `editLabel` or the field
 * `label` (mygoui v0.6.0 headless.InlineEdit uses the field label).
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
  const inputRef = createRef();
  const displayRef = createRef();
  const pendingFocus = signal<"" | "input" | "trigger">("");
  const focusLater = (node: any) => {
    if (!node) return;
    const run = () => {
      try {
        node.focus();
      } catch (_) {
        // Node may have unmounted or lack a native handle in host tests.
      }
    };
    if (typeof queueMicrotask === "function") queueMicrotask(run);
    else run();
  };
  const label = () => strOf(props.label);
  const editLabel = () => strOf(props.editLabel) || label() || "Edit text";
  const saveLabel = () => strOf(props.saveLabel || "Save");
  const cancelLabel = () => strOf(props.cancelLabel || "Cancel");
  const placeholder = () => strOf(props.placeholder) || "Click to edit";
  const begin = () => {
    if (editing()) return;
    draft.set(ctrl.read());
    pendingFocus.set("input");
    editingCtrl.sync(true);
  };
  const commit = () => {
    if (!editing()) return;
    const next = draft.get();
    ctrl.sync(next);
    pendingFocus.set("trigger");
    editingCtrl.sync(false);
    if (props.onSubmit) props.onSubmit(next);
  };
  const cancel = () => {
    if (!editing()) return;
    draft.set(ctrl.read());
    pendingFocus.set("trigger");
    editingCtrl.sync(false);
  };
  effect(() => {
    pendingFocus.get();
    editing();
  });
  return (
    <Row
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={editing}>
        <Input
          ref={(node: any) => {
            inputRef.current = node;
            if (node && pendingFocus.peek() === "input") {
              pendingFocus.set("");
              focusLater(node);
            }
          }}
          label={label()}
          placeholder={placeholder()}
          value={() => draft.get()}
          style={props.inputStyle}
          onChange={(e: EventPayload) => draft.set(e.value === undefined ? "" : String(e.value))}
          onSubmit={() => commit()}
          onKeyDown={(e: EventPayload): boolean | void => {
            const mods = (e as any).mods;
            if (Array.isArray(mods) && mods.length > 0) return false;
            if (String((e as any).key || "").toLowerCase() === "escape") {
              cancel();
              return true;
            }
            return false;
          }}
          onFocusChange={(e: EventPayload) => {
            if (e.value === false && editing()) {
              if (props.blurAction === "cancel") cancel();
              else commit();
            }
          }}
        />
        <ButtonBase label={saveLabel} keepFocus={true} style={props.actionStyle} onClick={commit}>
          <Text style={{ noWrap: true }}>{saveLabel}</Text>
        </ButtonBase>
        <ButtonBase label={cancelLabel} keepFocus={true} style={props.actionStyle} onClick={cancel}>
          <Text style={{ noWrap: true }}>{cancelLabel}</Text>
        </ButtonBase>
      </Show>
      <Show when={() => !editing()}>
        <ButtonBase
          ref={(node: any) => {
            displayRef.current = node;
            if (node && pendingFocus.peek() === "trigger") {
              pendingFocus.set("");
              focusLater(node);
            }
          }}
          label={editLabel}
          valueText={() => ctrl.read()}
          style={props.displayButtonStyle}
          onClick={begin}
          onKeyDown={(e: EventPayload): boolean | void => {
            const mods = (e as any).mods;
            if (Array.isArray(mods) && mods.length > 0) return false;
            const key = String((e as any).key || "").toLowerCase();
            if (key === "f2") {
              begin();
              return true;
            }
            return false;
          }}
        >
          <Text style={props.displayStyle}>{() => ctrl.read() || placeholder()}</Text>
        </ButtonBase>
      </Show>
    </Row>
  );
}
