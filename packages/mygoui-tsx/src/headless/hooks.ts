import { signal } from "@mygo-tsx/core";
import type { Reactive } from "@mygo-tsx/core";
import { isSignalLike, readReactive } from "../shared/reactive";

export interface BoolControlModel {
  read: () => boolean;
  write: (next: boolean) => void;
  sync: (next: boolean) => void;
}

export interface BoolControlOptions {
  checked?: Reactive<boolean>;
  value?: Reactive<boolean>;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
}

interface ControlledValueOptions<T> {
  controlled: boolean;
  source?: Reactive<T>;
  defaultValue: T;
  normalize: (raw: unknown) => T;
  onChange?: (next: T) => void;
  /**
   * Uncontrolled write behavior when `onChange` is provided:
   * - "local": update local state and notify `onChange` (services/pickers).
   * - "delegate": notify `onChange` only; the handler owns state
   *   (boolean controls, checkbox/radio/toggle groups, slider, tri-state).
   */
  onChangePolicy: "local" | "delegate";
}

function createValueControl<T>(opts: ControlledValueOptions<T>): ValueControlModel<T> {
  const internal = signal<T>(opts.defaultValue);
  const tick = signal(0);
  const read = (): T => {
    tick.get();
    const raw = opts.controlled
      ? readReactive<T>(opts.source as Reactive<T>)
      : internal.get();
    return opts.normalize(raw);
  };
  const refresh = (): void => {
    tick.update((n) => n + 1);
  };
  const write = (next: T): void => {
    if (!opts.controlled && (opts.onChangePolicy === "local" || !opts.onChange)) {
      internal.set(next);
    }
    if (opts.onChange) {
      opts.onChange(next);
      return;
    }
    const source = opts.source;
    if (opts.controlled && isSignalLike<T>(source)) source.set(next);
  };
  const sync = (next: T): void => {
    write(next);
    refresh();
  };
  return { read, write, sync, refresh };
}

/** Shared controlled/uncontrolled boolean model for headless checkbox/switch/toggle. */
export function useBoolControl(options: BoolControlOptions): BoolControlModel {
  const source = options.checked !== undefined ? options.checked : options.value;
  return createValueControl<boolean>({
    controlled: options.checked !== undefined || options.value !== undefined,
    source,
    defaultValue: Boolean(options.defaultChecked),
    normalize: (raw) => Boolean(raw),
    onChange: options.onChange,
    onChangePolicy: "delegate",
  });
}

export interface ValueControlModel<T> {
  read: () => T;
  write: (next: T) => void;
  sync: (next: T) => void;
  /** Bump the reactive tick without writing a value. */
  refresh: () => void;
}

export interface ValueControlOptions<T> {
  value?: Reactive<T>;
  defaultValue?: T;
  onChange?: (next: T) => void;
  /** Normalize raw read values into the control's canonical domain. */
  normalize?: (raw: unknown) => T;
  /**
   * Uncontrolled write behavior when `onChange` is provided.
   * Defaults to "local"; controls whose handler owns state pass "delegate".
   */
  onChangePolicy?: "local" | "delegate";
}

/**
 * Shared controlled/uncontrolled value model for inputs, pickers and
 * disclosure/overlay open state. Uncontrolled usage updates its local state
 * before notifying `onChange` unless the caller chooses "delegate"; controlled
 * usage with a Signal writes back when no onChange handler takes ownership of
 * the update.
 */
export function useValueControl<T>(options: ValueControlOptions<T>): ValueControlModel<T> {
  return createValueControl<T>({
    controlled: options.value !== undefined,
    source: options.value,
    defaultValue: options.defaultValue as T,
    normalize: options.normalize ?? ((raw) => raw as T),
    onChange: options.onChange,
    onChangePolicy: options.onChangePolicy ?? "local",
  });
}

export interface OpenControlModel extends ValueControlModel<boolean> {
  toggle: () => void;
  open: () => boolean;
  close: () => void;
}

export interface OpenControlOptions {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onChange?: (open: boolean) => void;
}

/** Controlled/uncontrolled open state for dialogs, popovers, drawers, menus. */
export function useOpenControl(options: OpenControlOptions): OpenControlModel {
  const base = useValueControl<boolean>({
    value: options.open,
    defaultValue: Boolean(options.defaultOpen),
    onChange: options.onChange,
  });
  const toggle = () => base.sync(!base.read());
  return {
    ...base,
    toggle,
    open: base.read,
    close: () => base.sync(false),
  };
}

export interface StringControlOptions {
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
}

export function useStringControl(options: StringControlOptions): ValueControlModel<string> {
  return useValueControl<string>({
    value: options.value,
    defaultValue: options.defaultValue ?? "",
    onChange: options.onChange,
  });
}

export interface NumberControlOptions {
  value?: Reactive<number>;
  defaultValue?: number;
  onChange?: (value: number) => void;
}

export function useNumberControl(options: NumberControlOptions): ValueControlModel<number> {
  return useValueControl<number>({
    value: options.value,
    defaultValue: options.defaultValue ?? 0,
    onChange: options.onChange,
  });
}
