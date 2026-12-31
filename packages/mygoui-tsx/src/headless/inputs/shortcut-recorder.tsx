import { Box, ButtonBase, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useStringControl, useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { resolveStyleSpec } from "../../shared/style";

export interface HeadlessShortcutRecorderProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  placeholderStyle?: StyleSpec | (() => StyleSpec);
  promptStyle?: StyleSpec | (() => StyleSpec);
  /** Style merged into the prompt while a validator refuses the chord. */
  promptRefusedStyle?: StyleSpec | (() => StyleSpec);
  dotStyle?: StyleSpec | (() => StyleSpec);
  /** Style merged into the recording dot while a validator refuses the chord. */
  dotRefusedStyle?: StyleSpec | (() => StyleSpec);
  /** Optional custom renderer for the stored shortcut (receives a reactive reader). */
  renderValue?: (read: () => string) => unknown;
  /** Optional clear/cancel button content. */
  clearContent?: unknown;
  /** Lay the trigger over the visible field as an invisible keyboard/focus layer. */
  overlayTrigger?: boolean;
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
  /** Optional validator returning an error message to refuse a shortcut. */
  validate?: (shortcut: string) => void | string;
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
  const refused = signal("");
  const recording = () => Boolean(recCtrl.read());
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const start = () => {
    if (disabled() || recording()) return;
    refused.set("");
    recCtrl.sync(true);
  };
  const onKeyDown = (e: EventPayload) => {
    if (disabled()) return;
    if (!recording()) {
      const key = String(e.key || "").toLowerCase();
      if (key === "enter" || key === "space") {
        start();
        if (e.preventDefault) e.preventDefault();
        return;
      }
      if ((key === "backspace" || key === "delete") && strOf(props.clearLabel || "Clear shortcut") !== "") {
        if (Boolean(readReactive(props.clearable, true)) && valueCtrl.read() !== "") {
          valueCtrl.sync("");
          if (e.preventDefault) e.preventDefault();
        }
      }
      return;
    }
    if (String(e.key || "").toLowerCase() === "escape") {
      refused.set("");
      recCtrl.sync(false);
      if (e.preventDefault) e.preventDefault();
      return;
    }
    const shortcut = formatShortcutEvent(e);
    if (!shortcut) return;
    if (props.validate) {
      const problem = props.validate(shortcut);
      if (problem !== undefined && problem !== null && String(problem) !== "") {
        refused.set(String(problem));
        if (e.preventDefault) e.preventDefault();
        return;
      }
    }
    refused.set("");
    valueCtrl.sync(shortcut);
    recCtrl.sync(false);
  };
  const stopRecording = () => {
    refused.set("");
    recCtrl.sync(false);
  };
  const clear = () => {
    if (disabled()) return;
    if (recording()) {
      stopRecording();
      return;
    }
    valueCtrl.sync("");
  };
  const recordingLabel = () => strOf(props.recordingLabel || "Press shortcut...");
  const placeholder = () => strOf(props.placeholder || props.recordLabel || "Record shortcut");
  const clearLabel = () => strOf(props.clearLabel || "Clear shortcut");
  const showClear = () =>
    Boolean(props.clearable) && !disabled() && (recording() || valueCtrl.read() !== "");
  const actionLabel = () => (recording() ? "Cancel recording" : clearLabel());
  const triggerLabel = () => strOf(props.label || "Shortcut");

  const dotStyle = () => {
    const base = resolveStyleSpec(props.dotStyle);
    if (refused.get() === "") return base;
    return { ...base, ...resolveStyleSpec(props.dotRefusedStyle) };
  };
  const promptStyle = () => {
    const base = resolveStyleSpec(props.promptStyle);
    if (refused.get() === "") return base;
    return { ...base, ...resolveStyleSpec(props.promptRefusedStyle) };
  };
  const visualContent = () => (
    <>
      <Show when={recording}>
        <Box style={dotStyle} accessHidden />
        <Text style={promptStyle}>{() => refused.get() || recordingLabel()}</Text>
      </Show>
      <Show when={() => !recording() && valueCtrl.read() !== ""}>
        {props.renderValue ? (
          props.renderValue(valueCtrl.read)
        ) : (
          <Text style={props.valueStyle}>{() => valueCtrl.read()}</Text>
        )}
      </Show>
      <Show when={() => !recording() && valueCtrl.read() === ""}>
        <Text style={props.placeholderStyle}>{() => placeholder()}</Text>
      </Show>
    </>
  );

  if (props.overlayTrigger) {
    const fieldLayer: StyleSpec = {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      w: "fill",
      h: "fill",
      direction: "horizontal",
      align: "center",
      zIndex: 1,
    };
    const nativeClearWrap: StyleSpec = {
      position: "absolute",
      top: 0,
      right: 6,
      w: 16,
      h: "fill",
      align: "center",
      justify: "center",
      zIndex: 0,
    };
    const nativeClear: StyleSpec = {
      w: 16,
      h: 16,
      minW: 16,
      minH: 16,
      radius: 8,
      bg: "#00000000",
    };
    const visualRow: StyleSpec = {
      direction: "horizontal",
      align: "center",
      grow: 1,
      minW: 0,
      gap: 6,
    };
    const clearWrap: StyleSpec = {
      position: "absolute",
      top: 0,
      right: 6,
      w: 24,
      h: "fill",
      align: "center",
      justify: "center",
      zIndex: 2,
    };
    return (
      <Row
        {...ariaProps(props as Record<string, unknown>)}
        disabled={props.disabled}
        style={props.style}
        hidden={props.hidden}
      >
        <Box style={fieldLayer}>
          <Box
            role="button"
            label={triggerLabel}
            valueText={() => (recording() ? "Press Shortcut" : valueCtrl.read())}
            focusable
            style={props.triggerStyle}
            onClick={start}
            onKeyDown={onKeyDown}
          >
            <Text style={{ noWrap: true }}>
              {() => (recording() ? "Press Shortcut" : valueCtrl.read() || "Record Shortcut")}
            </Text>
          </Box>
        </Box>
        <Box
          hidden={() => !(recording() || valueCtrl.read() !== "")}
          style={nativeClearWrap}
        >
          <Box
            role="button"
            label={() => (recording() ? "Cancel" : "Clear")}
            style={nativeClear}
          />
        </Box>
        <Row passThrough style={visualRow}>
          {visualContent()}
        </Row>
        {props.clearable ? (
          <Box hidden={() => !showClear()} style={clearWrap}>
            <ButtonBase
              label={actionLabel}
              disabled={props.disabled}
              style={props.actionStyle}
              onClick={clear}
            >
              {props.clearContent !== undefined ? (
                props.clearContent
              ) : (
                <Text style={{ noWrap: true }}>×</Text>
              )}
            </ButtonBase>
          </Box>
        ) : null}
      </Row>
    );
  }

  return (
    <Row
      {...ariaProps(props as Record<string, unknown>)}
      disabled={props.disabled}
      style={props.style}
      hidden={props.hidden}
    >
      <Box
        role="button"
        label={triggerLabel}
        focusable
        accessExpanded={recording}
        disabled={props.disabled}
        style={props.triggerStyle}
        onClick={start}
        onKeyDown={onKeyDown}
      >
        <Show when={recording}>
          <Box style={dotStyle} accessHidden />
          <Text style={promptStyle}>{() => refused.get() || recordingLabel()}</Text>
        </Show>
        <Show when={() => !recording() && valueCtrl.read() !== ""}>
          {props.renderValue ? (
            props.renderValue(valueCtrl.read)
          ) : (
            <Text style={props.valueStyle}>{() => valueCtrl.read()}</Text>
          )}
        </Show>
        <Show when={() => !recording() && valueCtrl.read() === ""}>
          <Text style={props.placeholderStyle}>{() => placeholder()}</Text>
        </Show>
      </Box>
      {props.clearable ? (
        <ButtonBase
          label={actionLabel}
          disabled={props.disabled}
          hidden={() => !showClear()}
          style={props.actionStyle}
          onClick={clear}
        >
          {props.clearContent !== undefined ? (
            props.clearContent
          ) : (
            <Text style={{ noWrap: true }}>×</Text>
          )}
        </ButtonBase>
      ) : null}
    </Row>
  );
}
