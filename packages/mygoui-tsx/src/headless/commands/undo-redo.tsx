import { ButtonBase, Row, Text, effect, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessUndoRedoState {
  value: () => string;
  canUndo: () => boolean;
  canRedo: () => boolean;
  /** Total entries currently retained in the history stack. */
  length: () => number;
  /** Current position in the history stack (0-based). */
  index: () => number;
  undo: () => void;
  redo: () => void;
  /** Record a new value as a history entry (and apply it). */
  push: (value: string) => void;
  /** Clear history and start again from `value` (or the current value). */
  reset: (value?: string) => void;
}

export interface HeadlessUndoRedoProps {
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Maximum number of retained history entries (default 50, minimum 1). */
  limit?: number;
  label?: Reactive<string>;
  undoLabel?: Reactive<string>;
  redoLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  render?: (state: HeadlessUndoRedoState) => unknown;
}

function normalizeLimit(limit: number | undefined): number {
  if (limit === undefined) return 50;
  const value = Number(limit);
  if (!Number.isFinite(value)) return 50;
  return Math.max(1, Math.floor(value));
}

/**
 * Undo/redo history controller over a string value. Edits via `push` or
 * external controlled `value` changes append to the history stack (truncating
 * the redo branch and capping at `limit`); `undo`/`redo` restore entries and
 * report the change through `onChange`. Default rendering is a labelled
 * toolbar with Undo and Redo buttons; `render` exposes the full controller.
 */
export function HeadlessUndoRedo(props: HeadlessUndoRedoProps = {}): unknown {
  const ctrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const entries = signal<string[]>([ctrl.read()]);
  const cursor = signal(0);
  const limit = normalizeLimit(props.limit);

  const list = (): string[] => entries.get();
  const position = (): number => cursor.get();
  const value = (): string => ctrl.read();
  const canUndo = (): boolean => position() > 0;
  const canRedo = (): boolean => position() < list().length - 1;
  const disabled = (): boolean => Boolean(readReactive(props.disabled, false));

  const pushEntry = (next: string): void => {
    const currentEntries = entries.get();
    const currentCursor = cursor.get();
    if (currentEntries[currentCursor] === next) return;
    let merged = currentEntries.slice(0, currentCursor + 1);
    merged.push(next);
    if (merged.length > limit) merged = merged.slice(merged.length - limit);
    entries.set(merged);
    cursor.set(merged.length - 1);
  };

  // Controlled values changed from outside (e.g. a text input bound to the
  // same signal) become history entries without re-emitting onChange.
  effect(() => {
    pushEntry(ctrl.read());
  });

  const push = (next: string): void => {
    if (disabled()) return;
    const text = next === undefined || next === null ? "" : String(next);
    const before = value();
    pushEntry(text);
    if (before !== text) ctrl.sync(text);
  };
  const undo = (): void => {
    if (disabled() || !canUndo()) return;
    const nextIndex = cursor.get() - 1;
    const next = entries.get()[nextIndex];
    cursor.set(nextIndex);
    ctrl.sync(next);
  };
  const redo = (): void => {
    if (disabled() || !canRedo()) return;
    const nextIndex = cursor.get() + 1;
    const next = entries.get()[nextIndex];
    cursor.set(nextIndex);
    ctrl.sync(next);
  };
  const reset = (next?: string): void => {
    const target = next === undefined ? value() : String(next);
    entries.set([target]);
    cursor.set(0);
    if (value() !== target) ctrl.sync(target);
  };

  const state: HeadlessUndoRedoState = {
    value,
    canUndo,
    canRedo,
    length: () => list().length,
    index: position,
    undo,
    redo,
    push,
    reset,
  };
  if (props.render) return props.render(state);

  const undoLabel = () => (props.undoLabel !== undefined ? strOf(props.undoLabel) : "Undo");
  const redoLabel = () => (props.redoLabel !== undefined ? strOf(props.redoLabel) : "Redo");
  const label = () => (props.label !== undefined ? strOf(props.label) : "History");
  const rootStyle = (): StyleSpec => {
    const raw = typeof props.style === "function" ? props.style() : props.style || {};
    return { direction: "horizontal", gap: 6, align: "center", ...(raw as Record<string, unknown>) };
  };
  return (
    <Row
      label={label}
      role="toolbar"
      style={rootStyle}
      hidden={props.hidden}
      disabled={props.disabled}
      key={props.key}
    >
      <ButtonBase
        label={undoLabel}
        disabled={() => disabled() || !canUndo()}
        style={props.buttonStyle}
        onClick={undo}
      >
        <Text style={{ noWrap: true }}>{undoLabel}</Text>
      </ButtonBase>
      <ButtonBase
        label={redoLabel}
        disabled={() => disabled() || !canRedo()}
        style={props.buttonStyle}
        onClick={redo}
      >
        <Text style={{ noWrap: true }}>{redoLabel}</Text>
      </ButtonBase>
    </Row>
  );
}
