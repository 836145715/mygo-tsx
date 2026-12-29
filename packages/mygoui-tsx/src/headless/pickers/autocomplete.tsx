import { ButtonBase, Column, For, Input, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../hooks";
import { readReactive } from "../../shared/reactive";

export interface HeadlessAutocompleteProps {
  suggestions: Reactive<string[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
}

function asList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

/**
 * Free-text editor with filtered suggestion completion. The value accepts
 * any text; suggestions open while typing or on focus and Enter completes
 * with the first match, while clicking an option fills the editor. Native
 * Escape cannot be consumed from JS (G25).
 */
export function HeadlessAutocomplete(props: HeadlessAutocompleteProps): unknown {
  const valueCtrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const filtered = (): string[] => {
    const all = asList(readReactive<string[]>(props.suggestions, []));
    const q = valueCtrl.read().trim().toLowerCase();
    if (!q) return all;
    return all.filter((opt) => opt.toLowerCase().includes(q));
  };
  const complete = (opt: string) => {
    valueCtrl.sync(opt);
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
        value={valueCtrl.read}
        disabled={props.disabled}
        style={props.inputStyle}
        onChange={(e: EventPayload) => {
          valueCtrl.sync(e.value === undefined ? "" : String(e.value));
          openCtrl.sync(true);
        }}
        onFocusChange={(e: EventPayload) => {
          if (e.value) openCtrl.sync(true);
        }}
        onSubmit={() => {
          const list = filtered();
          if (list.length > 0) complete(list[0]);
        }}
      />
      <Show when={() => openCtrl.read() && filtered().length > 0}>
        <Column role="listbox" label={props.label} style={props.listStyle}>
          <For each={filtered} key={(opt) => opt}>
            {(opt: string) => (
              <ButtonBase
                label={opt}
                role="option"
                checked={() => valueCtrl.read() === opt}
                accessSelected={() => valueCtrl.read() === opt}
                style={props.optionStyle}
                onClick={() => complete(opt)}
              >
                <Text style={{ noWrap: true }}>{opt}</Text>
              </ButtonBase>
            )}
          </For>
        </Column>
      </Show>
    </Column>
  );
}
