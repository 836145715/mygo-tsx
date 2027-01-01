import { ButtonBase, Column, For, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface MultiSelectTriggerState {
  values: () => string[];
  summary: () => string;
  open: () => boolean;
  placeholder: () => string;
}

export interface MultiSelectOptionRenderState {
  selected: () => boolean;
}

export interface HeadlessMultiSelectProps {
  options: Reactive<string[]>;
  value?: Reactive<string[]>;
  defaultValue?: string[];
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  invalid?: Reactive<boolean>;
  error?: Reactive<string>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (values: string[]) => void;
  onOpenChange?: (open: boolean) => void;
  renderTrigger?: (state: MultiSelectTriggerState) => unknown;
  renderOption?: (option: string, state: MultiSelectOptionRenderState) => unknown;
}

function asOptions(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

function asValues(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

/**
 * Button-triggered multi-select listbox. Opening shows every option with its
 * selected state; clicking an option toggles it without closing the panel so
 * several values can be chosen in one pass. The trigger reports expanded state
 * and a joined summary of the current values.
 */
export function HeadlessMultiSelect(props: HeadlessMultiSelectProps): unknown {
  const valueCtrl = useValueControl<string[]>({
    value: props.value,
    defaultValue: props.defaultValue ? props.defaultValue.slice() : [],
    onChange: props.onChange,
    normalize: asValues,
  });
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const options = (): string[] => asOptions(readReactive<string[]>(props.options, []));
  const values = () => valueCtrl.read();
  const placeholder = () => strOf(props.placeholder || "Select options");
  const summary = () => (values().length > 0 ? values().join(", ") : "");
  // Reference SelectBaseMultiple.toggle keeps values in option order, with
  // any chosen value not among options after them.
  const toggle = (opt: string) => {
    const cur = values();
    const on = !cur.includes(opt);
    const inSet = new Set(cur);
    if (on) inSet.add(opt);
    else inSet.delete(opt);
    const next: string[] = [];
    for (const item of options()) {
      if (inSet.has(item)) {
        next.push(item);
        inSet.delete(item);
      }
    }
    for (const item of cur) {
      if (inSet.has(item)) {
        next.push(item);
        inSet.delete(item);
      }
    }
    valueCtrl.sync(next);
  };
  const state: MultiSelectTriggerState = {
    values,
    summary,
    open: () => openCtrl.read(),
    placeholder,
  };
  const valueText = () => summary() || placeholder();
  return (
    <Column
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <ButtonBase
        label={() => strOf(props.label) || summary() || placeholder()}
        valueText={valueText}
        role="popupbutton"
        accessExpanded={openCtrl.read}
        disabled={props.disabled}
        style={props.triggerStyle}
        onClick={() => openCtrl.sync(!openCtrl.read())}
      >
        {props.renderTrigger ? (
          props.renderTrigger(state)
        ) : (
          <Text style={{ noWrap: true }}>
            {() => summary() || placeholder()}
          </Text>
        )}
      </ButtonBase>
      <Show when={() => openCtrl.read() && options().length > 0}>
        <Column role="listbox" style={props.listStyle}>
          <For each={() => options()} key={(opt) => opt}>
            {(opt: string) => {
              const selected = () => values().includes(opt);
              return (
                <ButtonBase
                  label={opt}
                  role="option"
                  checked={selected}
                  accessSelected={selected}
                  style={props.optionStyle}
                  onClick={() => toggle(opt)}
                >
                  {props.renderOption ? (
                    props.renderOption(opt, { selected })
                  ) : (
                    <Text style={{ noWrap: true }}>{opt}</Text>
                  )}
                </ButtonBase>
              );
            }}
          </For>
        </Column>
      </Show>
    </Column>
  );
}
