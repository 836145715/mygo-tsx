import { ButtonBase, Column, For, Input, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessTagInputProps {
  style?: StyleSpec | (() => StyleSpec);
  fieldStyle?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  tagsStyle?: StyleSpec | (() => StyleSpec);
  tagStyle?: StyleSpec | (() => StyleSpec);
  tagTextStyle?: StyleSpec | (() => StyleSpec);
  removeStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  value?: Reactive<string[]>;
  defaultValue?: string[];
  inputValue?: Reactive<string>;
  defaultInputValue?: string;
  /** Optional suggestion list shown in the picker popup and match-highlighted. */
  suggestions?: Reactive<string[]>;
  /** Optional controlled search query (defaults to the current draft). */
  query?: Reactive<string>;
  defaultQuery?: string;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onQueryChange?: (query: string) => void;
  maxTags?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (tags: string[]) => void;
  onInputChange?: (text: string) => void;
  renderTag?: (tag: string, remove: () => void) => unknown;
}

function asTags(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((t) => String(t)).filter((t) => t !== "") : [];
}

/**
 * Editable tag list: type a label and press Enter (or comma) to commit it as a
 * tag; each tag exposes a remove action. Duplicate tags are ignored and
 * `maxTags` bounds the list. The draft text stays controlled/uncontrolled via
 * `inputValue` or `defaultInputValue`.
 */
export function HeadlessTagInput(props: HeadlessTagInputProps = {}): unknown {
  const tagCtrl = useValueControl<string[]>({
    value: props.value,
    defaultValue: props.defaultValue ? props.defaultValue.slice() : [],
    onChange: props.onChange,
    normalize: asTags,
  });
  const textCtrl = useStringControl({
    value: props.inputValue,
    defaultValue: props.defaultInputValue ?? "",
    onChange: props.onInputChange,
  });
  const readTags = () => tagCtrl.read();
  const maxTags = () => {
    const n = Number(readReactive(props.maxTags, 0));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };
  const addMany = (rawParts: string[]) => {
    let next = readTags().slice();
    const limit = maxTags();
    for (const raw of rawParts) {
      const value = raw.trim();
      if (value === "") continue;
      if (next.includes(value)) continue;
      if (limit > 0 && next.length >= limit) break;
      next = next.concat([value]);
    }
    if (next.length !== readTags().length) tagCtrl.sync(next);
  };
  const commitText = (raw: string) => {
    addMany([raw]);
    textCtrl.sync("");
  };
  const onTextChange = (raw: string) => {
    if (raw.includes(",")) {
      const parts = raw.split(",");
      const tail = parts.pop() || "";
      addMany(parts);
      textCtrl.sync(tail);
    } else {
      textCtrl.sync(raw);
    }
  };
  const removeAt = (index: number) => {
    const next = readTags().slice();
    next.splice(index, 1);
    tagCtrl.sync(next);
  };
  const placeholder = () => strOf(props.placeholder || "Add a tag");
  return (
    <Column
      role="group"
      label={props.label}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={props.tagsStyle}>
        <For each={() => readTags()} key={(tag, index) => tag + ":" + index}>
          {(tag: string, index: number) => {
            const remove = () => removeAt(index);
            if (props.renderTag) return props.renderTag(tag, remove);
            return (
              <Row style={props.tagStyle}>
                <Text style={props.tagTextStyle}>{tag}</Text>
                <ButtonBase
                  label={"Remove " + tag}
                  disabled={props.disabled}
                  style={props.removeStyle}
                  onClick={remove}
                >
                  <Text style={{ noWrap: true }}>×</Text>
                </ButtonBase>
              </Row>
            );
          }}
        </For>
      </Row>
      <Row style={props.fieldStyle}>
        <Input
          label={props.label || "Tags"}
          placeholder={placeholder}
          value={textCtrl.read}
          disabled={props.disabled}
          style={props.inputStyle}
          onChange={(e: EventPayload) => onTextChange(e.value === undefined ? "" : String(e.value))}
          onSubmit={(e: EventPayload) => commitText(String(e.value === undefined ? textCtrl.read() : e.value))}
          onKeyDown={(e: EventPayload) => {
            if (
              String(e.key || "").toLowerCase() === "backspace" &&
              textCtrl.read() === "" &&
              readTags().length > 0
            ) {
              removeAt(readTags().length - 1);
            }
          }}
        />
      </Row>
    </Column>
  );
}
