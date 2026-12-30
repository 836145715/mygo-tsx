import { Box, ButtonBase, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessShortcutRecorderProps {
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  value?: Reactive<string>;
  defaultValue?: string;
  placeholder?: Reactive<string>;
  recordLabel?: Reactive<string>;
  recordingLabel?: Reactive<string>;
  clearable?: boolean;
  clearLabel?: Reactive<string>;
  recording?: Reactive<boolean>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (shortcut: string) => void;
  onRecordingChange?: (recording: boolean) => void;
}

interface KeyPayload {
  key?: unknown;
  mods?: unknown;
  repeat?: unknown;
}

const MODIFIER_KEYS = new Set(["shift", "ctrl", "control", "alt", "super", "meta"]);

function formatKeyLabel(key: string): string {
  if (key.length === 1) return key.toUpperCase();
  switch (key) {
    case "space":
      return "Space";
    case "escape":
      return "Escape";
    case "enter":
      return "Enter";
    case "tab":
      return "Tab";
    case "backspace":
      return "Backspace";
    case "delete":
      return "Delete";
    case "pageup":
      return "PageUp";
    case "pagedown":
      return "PageDown";
    default:
      return key.charAt(0).toUpperCase() + key.slice(1);
  }
}

/** Convert a focused keydown payload into a canonical shortcut label. */
export function formatShortcutEvent(e: EventPayload): string {
  const payload = e as EventPayload & KeyPayload;
  const key = String(payload.key || "").toLowerCase();
  if (!key || key === "unknown" || MODIFIER_KEYS.has(key)) return "";
  const modsRaw = payload.mods;
  const mods = Array.isArray(modsRaw) ? modsRaw.map((m) => String(m).toLowerCase()) : [];
  const parts: string[] = [];
  const order: Array<[string, string]> = [
    ["ctrl", "Ctrl"],
    ["alt", "Alt"],
    ["shift", "Shift"],
    ["super", "Super"],
  ];
  for (const [token, label] of order) {
    if (mods.includes(token) || (token === "ctrl" && mods.includes("control"))) parts.push(label);
  }
  parts.push(formatKeyLabel(key));
  return parts.join("+");
}

/**
 * Records a keyboard shortcut while active. Click or activate the recorder to
 * start listening; the next non-modifier keypress is formatted with modifiers
 * ("Ctrl+Shift+P"), committed to the value model and ends recording. Escape
 * cancels recording without changing the value.
 */
export function HeadlessShortcutRecorder(props: HeadlessShortcutRecorderProps = {}): unknown {
  const valueCtrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const recCtrl = useValueControl<boolean>({
    value: props.recording,
    defaultValue: false,
    onChange: props.onRecordingChange,
  });
  const recording = () => Boolean(recCtrl.read());
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const toggle = () => {
    if (disabled()) return;
    recCtrl.sync(!recording());
  };
  const onKeyDown = (e: EventPayload) => {
    if (!recording()) {
      const key = String(e.key || "").toLowerCase();
      if (key === "enter" || key === "space") {
        toggle();
      }
      return;
    }
    if (String(e.key || "").toLowerCase() === "escape") {
      recCtrl.sync(false);
      return;
    }
    const shortcut = formatShortcutEvent(e);
    if (!shortcut) return;
    valueCtrl.sync(shortcut);
    recCtrl.sync(false);
  };
  const clear = () => {
    if (disabled()) return;
    valueCtrl.sync("");
  };
  const recordLabel = () => strOf(props.recordLabel || "Record shortcut");
  const recordingLabel = () => strOf(props.recordingLabel || "Press keys");
  const placeholder = () => strOf(props.placeholder || "Not set");
  const clearLabel = () => strOf(props.clearLabel || "Clear shortcut");
  const showClear = () => Boolean(props.clearable) && valueCtrl.read() !== "";
  return (
    <Row
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <Box
        role="button"
        label={() => (recording() ? recordingLabel() : recordLabel())}
        focusable
        accessExpanded={recording}
        disabled={props.disabled}
        style={props.triggerStyle}
        onClick={toggle}
        onKeyDown={onKeyDown}
      >
        <Text style={{ noWrap: true }}>{() => (recording() ? recordingLabel() : recordLabel())}</Text>
      </Box>
      <Text style={props.valueStyle}>
        {() => valueCtrl.read() || placeholder()}
      </Text>
      {props.clearable ? (
        <ButtonBase
          label={clearLabel}
          accessHidden={() => !showClear()}
          disabled={props.disabled}
          style={props.actionStyle}
          onClick={clear}
        >
          <Text style={{ noWrap: true }}>×</Text>
        </ButtonBase>
      ) : null}
    </Row>
  );
}
