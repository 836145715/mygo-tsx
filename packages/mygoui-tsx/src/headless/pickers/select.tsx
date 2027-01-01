import { ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface SelectTriggerState {
  value: () => string;
  open: () => boolean;
  placeholder: () => string;
}

export interface HeadlessSelectProps {
  options: Reactive<string[]>;
  value?: Reactive<string>;
  defaultValue?: string;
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
  onChange?: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
  renderTrigger?: (state: SelectTriggerState) => unknown;
}

function asOptions(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

/**
 * Button-triggered single-select list. The trigger is a popup button whose
 * accessible value shows the chosen option (or placeholder), with
 * aria-expanded, the panel is a listbox and each option reports selected.
 * Enter/Space on the trigger or an option, and click, all work; Escape cannot
 * be consumed from JS (G25) so an explicit selection or trigger click closes.
 */
export function HeadlessSelect(props: HeadlessSelectProps): unknown {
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
  const options = (): string[] => asOptions(readReactive<string[]>(props.options, []));
  const current = () => valueCtrl.read();
  const label = () => strOf(props.label);
  const placeholder = () => strOf(props.placeholder || "Select an option");
  const choose = (opt: string) => {
    valueCtrl.sync(opt);
    openCtrl.sync(false);
  };
  const state: SelectTriggerState = {
    value: current,
    open: () => openCtrl.read(),
    placeholder,
  };
  const summary = () => current() || placeholder();
  return (
    <Column
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <ButtonBase
        label={() => label() || summary()}
        valueText={summary}
        role="popupbutton"
        accessExpanded={openCtrl.read}
        disabled={props.disabled}
        style={props.triggerStyle}
        onClick={() => openCtrl.sync(!openCtrl.read())}
      >
        {props.renderTrigger ? (
          props.renderTrigger(state)
        ) : (
          <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill" }}>
            <Text style={{ noWrap: true, grow: 1 }}>{() => current() || placeholder()}</Text>
            <Text style={{ noWrap: true }}>{() => (openCtrl.read() ? "▲" : "▼")}</Text>
          </Row>
        )}
      </ButtonBase>
      <Show when={() => openCtrl.read() && options().length > 0}>
        <Column role="listbox" style={props.listStyle}>
          <For each={() => options()} key={(opt) => opt}>
            {(opt: string) => (
              <ButtonBase
                label={opt}
                role="option"
                checked={() => current() === opt}
                accessSelected={() => current() === opt}
                style={props.optionStyle}
                onClick={() => choose(opt)}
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
