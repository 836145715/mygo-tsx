import { ButtonBase, Column, For, Input, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../hooks";
import { readReactive } from "../../shared/reactive";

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
 * listbox panel. Typing filters options and opens the panel; Enter (native
 * onSubmit) accepts the first match; clicking an option commits it and
 * mirrors its label into the query. Escape is not consumable yet (G25).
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
  const filtered = (): string[] => {
    const all = asList(readReactive<string[]>(props.options, []));
    const q = queryCtrl.read().trim().toLowerCase();
    if (!q) return all;
    return all.filter((opt) => opt.toLowerCase().includes(q));
  };
  const commit = (opt: string) => {
    selectedCtrl.sync(opt);
    queryCtrl.sync(opt);
    openCtrl.sync(false);
  };
  return (
    <Column
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <Input
        label={props.label}
        role="combobox"
        placeholder={props.placeholder}
        value={queryCtrl.read}
        disabled={props.disabled}
        style={props.inputStyle}
        onChange={(e: EventPayload) => {
          queryCtrl.sync(e.value === undefined ? "" : String(e.value));
          openCtrl.sync(true);
        }}
        onFocusChange={(e: EventPayload) => {
          if (e.value) openCtrl.sync(true);
        }}
        onSubmit={() => {
          const list = filtered();
          if (list.length > 0) commit(list[0]);
        }}
      />
      <Show when={() => openCtrl.read() && filtered().length > 0}>
        <Column role="listbox" label={props.label} style={props.listStyle}>
          <For each={filtered} key={(opt) => opt}>
            {(opt: string) => (
              <ButtonBase
                label={opt}
                role="option"
                checked={() => selectedCtrl.read() === opt}
                accessSelected={() => selectedCtrl.read() === opt}
                style={props.optionStyle}
                onClick={() => commit(opt)}
              >
                <Text style={{ noWrap: true }}>{opt}</Text>
              </ButtonBase>
            )}
          </For>
        </Column>
      </Show>
      <Show when={() => openCtrl.read() && filtered().length === 0}>
        <Text style={props.emptyStyle}>No options</Text>
      </Show>
    </Column>
  );
}
