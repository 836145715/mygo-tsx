import { Column, Input, Row, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessOTPFieldProps {
  style?: StyleSpec | (() => StyleSpec);
  slotStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  length?: Reactive<number>;
  value?: Reactive<string>;
  defaultValue?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  /** Restrict accepted characters; default accepts alphanumerics. */
  filter?: (char: string) => boolean;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
}

function defaultFilter(ch: string): boolean {
  return /^[0-9a-zA-Z]$/.test(ch);
}

const SLOT_INDICES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

/**
 * One-time-code editor made of linked single-character native inputs. Each
 * slot edits its own character and reports the combined code; multi-character
 * input fills following slots. MyGo has no imperative focus (G25), so typing
 * does not move focus automatically — use Tab or click the next slot.
 */
export function HeadlessOTPField(props: HeadlessOTPFieldProps = {}): unknown {
  const ctrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue,
    onChange: props.onChange,
  });
  const length = (): number => {
    const n = Math.floor(Number(readReactive(props.length, 6)));
    return n > 0 && n <= 12 ? n : 6;
  };
  const filter = props.filter || defaultFilter;
  const chars = (): string[] => {
    const code = ctrl.read() || "";
    const out: string[] = [];
    const n = length();
    for (let i = 0; i < n; i++) out.push(code[i] || "");
    return out;
  };
  const updateAt = (index: number, raw: string) => {
    const n = length();
    const next: string[] = [];
    const cur = chars();
    for (let i = 0; i < n; i++) next.push(cur[i] || "");
    const cleaned = Array.from(raw).filter((ch) => filter(ch));
    if (cleaned.length === 0) {
      next[index] = "";
    } else if (cleaned.length === 1) {
      next[index] = cleaned[0];
    } else {
      for (let k = 0; k < cleaned.length && index + k < n; k++) {
        next[index + k] = cleaned[k];
      }
    }
    let last = n - 1;
    while (last >= 0 && next[last] === "") last--;
    const code = next.slice(0, last + 1).join("");
    ctrl.sync(code);
    if (props.onComplete && code.length >= n) props.onComplete(code);
  };
  return (
    <Column
      role="group"
      label={props.label}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <Text style={props.labelStyle}>{() => strOf(props.label)}</Text>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        {SLOT_INDICES.map((i) => (
          <Show when={() => i < length()}>
            <Input
              label={"Digit " + (i + 1)}
              maxLength={1}
              value={() => (i < length() ? chars()[i] || "" : "")}
              disabled={props.disabled}
              style={props.slotStyle}
              onChange={(e: EventPayload) => updateAt(i, e.value === undefined ? "" : String(e.value))}
            />
          </Show>
        ))}
      </Row>
    </Column>
  );
}
