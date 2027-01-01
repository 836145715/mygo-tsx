import { signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../hooks";
import { readReactive } from "../../shared/reactive";
import { consumeKey } from "../commands/keyboard";

const TYPEAHEAD_TIMEOUT_MS = 500;
const PAGE_SIZE = 10;

export interface ListboxModelProps {
  options: Reactive<string[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  selected?: Reactive<string[]>;
  defaultSelected?: string[];
  multiple?: boolean;
  orientation?: "vertical" | "horizontal";
  disabled?: Reactive<boolean>;
  onChange?: (value: string) => void;
  onSelectionChange?: (values: string[]) => void;
}

function asList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

function modsOf(event: EventPayload): string[] {
  const raw = (event as { mods?: unknown }).mods;
  return Array.isArray(raw) ? raw.map((x) => String(x).toLowerCase()) : [];
}

/**
 * Shared listbox selection + active-item model matching reference
 * headless.Listbox: the listbox container owns focus and keyboard input,
 * options are clickable rows without their own tab stop, arrows move the
 * active option (confirmed by Enter/Space) and printable keys run a 500ms
 * typeahead over option labels.
 */
export function useListboxModel(props: ListboxModelProps) {
  const single = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const multi = useValueControl<string[]>({
    value: props.selected,
    defaultValue: props.defaultSelected ?? [],
    onChange: props.onSelectionChange,
  });
  const multiple = () => Boolean(props.multiple);
  const options = () => asList(readReactive<string[]>(props.options, []));
  const orientation = () => (props.orientation === "horizontal" ? "horizontal" : "vertical");
  const disabled = () => props.disabled !== undefined && Boolean(readReactive(props.disabled));
  const selectedValues = (): string[] =>
    multiple() ? asList(multi.read()) : single.read() === "" ? [] : [single.read()];
  const isSelected = (opt: string) => selectedValues().includes(opt);

  const initialOptions = options();
  const initialSelected = selectedValues();
  const initialIndex = (() => {
    if (initialOptions.length === 0) return -1;
    const idx = initialOptions.findIndex((opt) => initialSelected.includes(opt));
    return idx >= 0 ? idx : -1;
  })();
  const activeIndex = signal(initialIndex);
  const listFocused = signal(false);

  let typed = "";
  let typedAt = 0;

  const preferredIndex = (): number => {
    const opts = options();
    if (opts.length === 0) return -1;
    const sel = selectedValues();
    const idx = opts.findIndex((opt) => sel.includes(opt));
    return idx >= 0 ? idx : 0;
  };

  const chooseAt = (index: number) => {
    if (disabled()) return;
    const opts = options();
    if (index < 0 || index >= opts.length) return;
    const opt = opts[index];
    activeIndex.set(index);
    if (!multiple()) {
      single.sync(opt);
      return;
    }
    const cur = asList(multi.read());
    const next = cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt];
    multi.sync(next);
  };

  const choose = (opt: string) => {
    const index = options().findIndex((x) => x === opt);
    if (index >= 0) chooseAt(index);
  };

  const setListFocused = (on: boolean) => {
    listFocused.set(on);
    if (on) {
      const opts = options();
      const idx = activeIndex.get();
      if (idx < 0 || idx >= opts.length) activeIndex.set(preferredIndex());
    }
  };

  const moveFocus = (delta: number): boolean => {
    const opts = options();
    if (opts.length === 0) return false;
    const cur = activeIndex.get();
    const next = cur < 0 ? (delta > 0 ? 0 : opts.length - 1) : cur + delta;
    if (next < 0 || next >= opts.length || next === cur) return false;
    activeIndex.set(next);
    return true;
  };

  const jumpEdge = (first: boolean): boolean => {
    const opts = options();
    if (opts.length === 0) return false;
    activeIndex.set(first ? 0 : opts.length - 1);
    return true;
  };

  const typeaheadActive = () => typed !== "" && Date.now() - typedAt <= TYPEAHEAD_TIMEOUT_MS;

  const runTypeahead = (ch: string): boolean => {
    const opts = options();
    if (opts.length === 0) return false;
    const now = Date.now();
    if (now - typedAt > TYPEAHEAD_TIMEOUT_MS) typed = "";
    typedAt = now;
    const cur = activeIndex.get();
    let from = cur >= 0 && cur < opts.length ? cur : 0;
    let prefix: string;
    const repeatOnly = (typed + ch).split("").every((c) => c === ch);
    if (repeatOnly) {
      typed += ch;
      prefix = ch;
      if (cur >= 0 && cur < opts.length) from++;
    } else {
      typed += ch;
      prefix = typed;
    }
    const n = opts.length;
    for (let offset = 0; offset < n; offset++) {
      const idx = (from + offset) % n;
      if (opts[idx].toLowerCase().startsWith(prefix)) {
        activeIndex.set(idx);
        return true;
      }
    }
    return false;
  };

  const onKeyDown = (event: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String((event as { key?: unknown }).key || "").toLowerCase();
    if (key === "escape") return false;
    const mods = modsOf(event);
    if (key === "space" && mods.length === 0 && typeaheadActive()) {
      if (runTypeahead(" ")) return consumeKey(event);
    }
    if ((key === "enter" || key === "space") && mods.length === 0) {
      const idx = activeIndex.get();
      if (idx < 0) return false;
      chooseAt(idx);
      return consumeKey(event);
    }
    if (key === "home" || key === "end") {
      if (mods.length !== 0) return false;
      if (jumpEdge(key === "home")) return consumeKey(event);
      return false;
    }
    const horizontal = orientation() === "horizontal";
    const axisNext = horizontal ? "right" : "down";
    const axisPrev = horizontal ? "left" : "up";
    if ((key === axisNext || key === axisPrev) && mods.length === 0) {
      if (moveFocus(key === axisNext ? 1 : -1)) return consumeKey(event);
      return false;
    }
    if ((key === "pagedown" || key === "pageup") && mods.length === 0) {
      if (moveFocus(key === "pagedown" ? PAGE_SIZE : -PAGE_SIZE)) return consumeKey(event);
      return false;
    }
    if (mods.every((m) => m === "shift") && key.length === 1 && /^[a-z0-9]$/.test(key)) {
      if (runTypeahead(key)) return consumeKey(event);
    }
    return false;
  };

  return {
    options,
    orientation,
    selectedValues,
    isSelected,
    activeIndex,
    listFocused,
    setListFocused,
    choose,
    chooseAt,
    onKeyDown,
    preferredIndex,
  };
}
