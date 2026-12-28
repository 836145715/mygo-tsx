import { signal } from "@mygo-tsx/core";
import type { Reactive } from "@mygo-tsx/core";
import { boolOf, isSignalLike } from "./utils";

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
