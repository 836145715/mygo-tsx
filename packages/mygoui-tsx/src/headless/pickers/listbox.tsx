import { Column, For, Row, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, RefObject, StyleSpec } from "@mygo-tsx/core";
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
  const activeDescendant = (): NodeHandle | null => {
    optionRefsVersion.get();
    const opts = model.options();
    const idx = model.activeIndex.get();
    if (idx < 0 || idx >= opts.length) return null;
    return optionRefs.get(opts[idx])?.current ?? null;
  };
  return (
    <Column
      role="listbox"
      label={props.label}
      orientation={orientation}
      focusable={true}
      activeDescendant={activeDescendant}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
      onFocusChange={(e: EventPayload) => model.setListFocused(Boolean(e.value))}
      onKeyDown={model.onKeyDown}
    >
      <For each={() => model.options()} key={(opt) => opt}>
        {(opt: string) => (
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
