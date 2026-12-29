import { signal } from "@mygo-tsx/core";
import type { Reactive } from "@mygo-tsx/core";
import { boolOf, isSignalLike, readReactive } from "../shared/reactive";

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

/** Shared controlled/uncontrolled boolean model for headless checkbox/switch/toggle. */
export function useBoolControl(options: BoolControlOptions): BoolControlModel {
  const internal = signal(Boolean(options.defaultChecked));
  const controlled = options.checked !== undefined || options.value !== undefined;
  const source = options.checked !== undefined ? options.checked : options.value;
  const tick = signal(0);
  const read = (): boolean => {
    tick.get();
    return controlled ? boolOf(source) : internal.get();
  };
  const write = (next: boolean): void => {
    if (options.onChange) {
      options.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<boolean>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const sync = (next: boolean): void => {
    write(next);
    tick.update((n) => n + 1);
  };
  return { read, write, sync };
}

export interface ValueControlModel<T> {
  read: () => T;
  write: (next: T) => void;
  sync: (next: T) => void;
}

export interface ValueControlOptions<T> {
  value?: Reactive<T>;
  defaultValue?: T;
  onChange?: (next: T) => void;
}

/**
 * Shared controlled/uncontrolled value model for inputs, pickers and
 * disclosure/overlay open state. Uncontrolled usage always updates its local
 * state; controlled usage with a Signal writes back when no onChange handler
 * takes ownership of the update.
 */
export function useValueControl<T>(options: ValueControlOptions<T>): ValueControlModel<T> {
  const internal = signal<T>(options.defaultValue as T);
  const controlled = options.value !== undefined;
  const tick = signal(0);
  const read = (): T => {
    tick.get();
    return controlled
      ? (readReactive<T>(options.value as Reactive<T>) as T)
      : internal.get();
  };
  const write = (next: T): void => {
    if (!controlled) internal.set(next);
    if (options.onChange) {
      options.onChange(next);
      return;
    }
    if (controlled && isSignalLike<T>(options.value)) {
      options.value.set(next);
    }
  };
  const sync = (next: T): void => {
    write(next);
    tick.update((n) => n + 1);
  };
  return { read, write, sync };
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
