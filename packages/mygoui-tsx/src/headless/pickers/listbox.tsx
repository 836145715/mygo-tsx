import { ButtonBase, Column, For, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../hooks";
import { readReactive } from "../../shared/reactive";

export interface HeadlessListboxProps {
  options: Reactive<string[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  selected?: Reactive<string[]>;
  defaultSelected?: string[];
  multiple?: boolean;
  label?: Reactive<string>;
  orientation?: "vertical" | "horizontal";
  style?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onSelectionChange?: (values: string[]) => void;
}

function asList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

/**
 * Persistent list of selectable options. The container is a named listbox;
 * its option buttons share a vertical/horizontal roving FocusGroup (arrows
 * move focus, Enter/Space activates), and selected state is exposed through
 * aria-selected.
 */
export function HeadlessListbox(props: HeadlessListboxProps): unknown {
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
  const selectedValues = (): string[] =>
    multiple() ? asList(multi.read()) : single.read() === "" ? [] : [single.read()];
  const isSelected = (opt: string) => selectedValues().includes(opt);
  const choose = (opt: string) => {
    if (props.disabled !== undefined && Boolean(readReactive(props.disabled))) return;
    if (!multiple()) {
      single.sync(opt);
      return;
    }
    const cur = asList(multi.read());
    const next = cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt];
    multi.sync(next);
  };
  const orientation = props.orientation === "horizontal" ? "horizontal" : "vertical";
  return (
    <Column
      role="listbox"
      label={props.label}
      orientation={orientation}
      focusGroup={orientation}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={() => options()} key={(opt) => opt}>
        {(opt: string) => (
          <ButtonBase
            label={opt}
            role="option"
            checked={() => isSelected(opt)}
            accessSelected={() => isSelected(opt)}
            disabled={props.disabled}
            style={props.optionStyle}
            onClick={() => choose(opt)}
          >
            <Text style={{ noWrap: true }}>{opt}</Text>
          </ButtonBase>
        )}
      </For>
    </Column>
  );
}
