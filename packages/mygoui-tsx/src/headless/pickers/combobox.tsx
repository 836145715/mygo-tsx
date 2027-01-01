import { Column, For, Input, Row, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, RefObject, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../hooks";
import { consumeKey } from "../commands/keyboard";
import { readReactive } from "../../shared/reactive";
import { matchSuggestionOptions } from "./suggest-match";

export interface HeadlessComboboxProps {
  options: Reactive<string[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  query?: Reactive<string>;
  defaultQuery?: string;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onQueryChange?: (query: string) => void;
  onOpenChange?: (open: boolean) => void;
}

function asList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

/**
 * Filtering combobox: an editable TextInput query (role=combobox) over a
 * listbox panel matching reference headless.StringCombobox. Focus alone stays
 * closed; clicking or typing opens it. Toggle-style open shows the full list
 * with the committed value highlighted (preferred), while active typing
 * filters by prefix-first match. Enter commits the highlighted option and
 * Escape/blur restore the committed value into the draft.
 */
export function HeadlessCombobox(props: HeadlessComboboxProps): unknown {
  const selectedCtrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const queryCtrl = useStringControl({
    value: props.query,
    defaultValue: props.defaultQuery ?? "",
    onChange: props.onQueryChange,
  });
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const filtering = signal(false);
  const activeIndex = signal(-1);
  const optionRefs = new Map<string, RefObject<NodeHandle>>();
  const optionRefsVersion = signal(0);
  const optionRefFor = (opt: string): RefObject<NodeHandle> => {
    let ref = optionRefs.get(opt);
    if (!ref) {
      ref = createRef<NodeHandle>();
      optionRefs.set(opt, ref);
    }
    return ref;
  };
  const disabled = () => props.disabled !== undefined && Boolean(readReactive(props.disabled));
  const all = (): string[] => asList(readReactive<string[]>(props.options, []));
  const visible = (): string[] => (filtering.get() ? matchSuggestionOptions(all(), queryCtrl.read()) : all());
  const activeDescendant = (): NodeHandle | null => {
    optionRefsVersion.get();
    const list = visible();
    const idx = activeIndex.get();
    if (idx < 0 || idx >= list.length) return null;
    return optionRefs.get(list[idx])?.current ?? null;
  };
  const preferredIndex = (): number => {
    const list = all();
    if (list.length === 0) return -1;
    const idx = list.indexOf(selectedCtrl.read());
    return idx >= 0 ? idx : 0;
  };
  const openOptions = () => {
    if (disabled()) return;
    filtering.set(false);
    activeIndex.set(preferredIndex());
    openCtrl.sync(true);
  };
  const closeOptions = () => {
    filtering.set(false);
    activeIndex.set(-1);
    queryCtrl.sync(selectedCtrl.read());
    openCtrl.sync(false);
  };
  const commit = (opt: string) => {
    selectedCtrl.sync(opt);
    queryCtrl.sync(opt);
    filtering.set(false);
    activeIndex.set(-1);
    openCtrl.sync(false);
  };
  const moveActive = (delta: number): boolean => {
    const list = visible();
    if (list.length === 0) return false;
    const cur = activeIndex.get();
    const next = cur < 0 ? (delta > 0 ? 0 : list.length - 1) : cur + delta;
    if (next < 0 || next >= list.length) return false;
    activeIndex.set(next);
    return true;
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String((event as { key?: unknown }).key || "").toLowerCase();
    const mods = Array.isArray((event as { mods?: unknown }).mods)
      ? ((event as { mods?: unknown[] }).mods || []).map((m) => String(m).toLowerCase())
      : [];
    if (key === "escape") {
      if (!openCtrl.read()) return false;
      closeOptions();
      return consumeKey(event);
    }
    if (key === "down" || key === "up") {
      if (mods.length !== 0) return false;
      if (!openCtrl.read()) openOptions();
      else moveActive(key === "down" ? 1 : -1);
      return consumeKey(event);
    }
    if ((key === "home" || key === "end") && openCtrl.read()) {
      if (mods.length !== 0) return false;
      const list = visible();
      if (list.length > 0) activeIndex.set(key === "home" ? 0 : list.length - 1);
      return consumeKey(event);
    }
    if (key === "enter" && openCtrl.read()) {
      if (mods.length !== 0) return false;
      const list = visible();
      const idx = activeIndex.get();
      if (idx >= 0 && idx < list.length) {
        commit(list[idx]);
        return consumeKey(event);
      }
      return false;
    }
    return false;
  };
  return (
    <Column style={props.style} hidden={props.hidden} key={props.key}>
      <Input
        label={props.label}
        role="combobox"
        accessExpanded={() => openCtrl.read()}
        activeDescendant={activeDescendant}
        placeholder={props.placeholder}
        value={queryCtrl.read}
        disabled={props.disabled}
        style={props.inputStyle}
        onChange={(e: EventPayload) => {
          if (disabled()) return;
          queryCtrl.sync(e.value === undefined ? "" : String(e.value));
          filtering.set(true);
          activeIndex.set(0);
          openCtrl.sync(true);
        }}
        onClick={() => openOptions()}
        onFocusChange={(e: EventPayload) => {
          if (e.value === false && openCtrl.read()) closeOptions();
        }}
        onKeyDown={onKeyDown}
        onSubmit={() => {
          const list = visible();
          if (!openCtrl.read() || list.length === 0) return;
          const idx = activeIndex.get();
          commit(list[idx >= 0 && idx < list.length ? idx : 0]);
        }}
      />
      <Show when={() => openCtrl.read() && visible().length > 0}>
        <Column role="listbox" style={props.listStyle}>
          <For each={() => visible()} key={(opt) => opt}>
            {(opt: string, index: number) => (
              <Row
                ref={(handle: NodeHandle | null) => {
                  const ref = optionRefFor(opt);
                  if (ref.current !== handle) {
                    ref.current = handle;
                    optionRefsVersion.set(optionRefsVersion.get() + 1);
                  }
                }}
                role="option"
                label={opt}
                keepFocus={true}
                checked={() => openCtrl.read() && activeIndex.get() === index}
                accessSelected={() => selectedCtrl.read() === opt}
                style={props.optionStyle}
                onClick={() => commit(opt)}
              >
                <Text style={{ noWrap: true }}>{opt}</Text>
              </Row>
            )}
          </For>
        </Column>
      </Show>
      <Show when={() => openCtrl.read() && visible().length === 0}>
        <Text style={props.emptyStyle}>No options</Text>
      </Show>
    </Column>
  );
}
