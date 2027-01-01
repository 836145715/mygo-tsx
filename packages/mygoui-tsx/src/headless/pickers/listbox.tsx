import { Column, For, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useListboxModel } from "./listbox-model";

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

/**
 * Persistent list of selectable options matching reference headless.Listbox:
 * the named container is the single focusable listbox (arrows/Home/End/
 * PageUp/PageDown move the active option, Enter/Space confirms it and letters
 * or digits run a typeahead), while option rows are non-tab-stop clickable
 * rows exposing aria-selected. Typeahead focus follows the active option.
 */
export function HeadlessListbox(props: HeadlessListboxProps): unknown {
  const model = useListboxModel(props);
  const orientation = model.orientation();
  return (
    <Column
      role="listbox"
      label={props.label}
      orientation={orientation}
      focusable={true}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
      onFocusChange={(e: EventPayload) => model.setListFocused(Boolean(e.value))}
      onKeyDown={model.onKeyDown}
    >
      <For each={() => model.options()} key={(opt) => opt}>
        {(opt: string) => (
          <Row
            role="option"
            label={opt}
            accessSelected={() => model.isSelected(opt)}
            disabled={props.disabled}
            style={props.optionStyle}
            onClick={() => model.choose(opt)}
          >
            <Text style={{ noWrap: true }}>{opt}</Text>
          </Row>
        )}
      </For>
    </Column>
  );
}
