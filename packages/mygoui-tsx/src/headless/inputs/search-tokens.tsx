import { ButtonBase, Column, For, Input, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessSearchTokensProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  tokensStyle?: StyleSpec | (() => StyleSpec);
  tokenStyle?: StyleSpec | (() => StyleSpec);
  tokenTextStyle?: StyleSpec | (() => StyleSpec);
  removeStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  query?: Reactive<string>;
  defaultQuery?: string;
  tokens?: Reactive<string[]>;
  defaultTokens?: string[];
  allowDuplicates?: boolean;
  maxTokens?: number;
  clearLabel?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (tokens: string[]) => void;
  onQueryChange?: (query: string) => void;
  onSubmit?: (token: string) => void;
}

function asTokens(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((t) => String(t)).filter((t) => t !== "") : [];
}

/**
 * Search field with committed filter tokens. Enter (or the submit action)
 * commits the trimmed query as a token; Backspace on an empty query removes
 * the last token; each token has its own remove action; Clear resets both.
 */
export function HeadlessSearchTokens(props: HeadlessSearchTokensProps = {}): unknown {
  const queryCtrl = useStringControl({
    value: props.query,
    defaultValue: props.defaultQuery ?? "",
    onChange: props.onQueryChange,
  });
  const tokenCtrl = useValueControl<string[]>({
    value: props.tokens,
    defaultValue: props.defaultTokens ? props.defaultTokens.slice() : [],
    onChange: props.onChange,
    normalize: asTokens,
  });
  const readTokens = () => tokenCtrl.read();
  const maxTokens = () => {
    const n = Number(readReactive(props.maxTokens, 0));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };
  const remove = (index: number) => {
    const next = readTokens().slice();
    next.splice(index, 1);
    tokenCtrl.sync(next);
  };
  const commit = (raw: string) => {
    const token = raw.trim();
    const cur = readTokens();
    const limit = maxTokens();
    const duplicate = !props.allowDuplicates && cur.includes(token);
    if (token === "" || duplicate || (limit > 0 && cur.length >= limit)) {
      queryCtrl.sync("");
      return;
    }
    tokenCtrl.sync(cur.concat([token]));
    queryCtrl.sync("");
    if (props.onSubmit) props.onSubmit(token);
  };
  const clear = () => {
    tokenCtrl.sync([]);
    queryCtrl.sync("");
  };
  const clearLabel = () => strOf(props.clearLabel || "Clear search");
  const showClear = () => readTokens().length > 0 || queryCtrl.read() !== "";
  return (
    <Column
      role="group"
      label={props.label}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={props.tokensStyle}>
        <For each={() => readTokens()} key={(token, index) => token + ":" + index}>
          {(token: string, index: number) => (
            <Row style={props.tokenStyle}>
              <Text style={props.tokenTextStyle}>{token}</Text>
              <ButtonBase
                label={"Remove " + token}
                disabled={props.disabled}
                style={props.removeStyle}
                onClick={() => remove(index)}
              >
                <Text style={{ noWrap: true }}>×</Text>
              </ButtonBase>
            </Row>
          )}
        </For>
      </Row>
      <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill" }}>
        <Input
          label={props.label}
          search
          placeholder={props.placeholder}
          value={queryCtrl.read}
          disabled={props.disabled}
          style={props.inputStyle}
          onChange={(e: EventPayload) => queryCtrl.sync(e.value === undefined ? "" : String(e.value))}
          onSubmit={(e: EventPayload) =>
            commit(String(e.value === undefined ? queryCtrl.read() : e.value))
          }
          onKeyDown={(e: EventPayload) => {
            if (
              String(e.key || "").toLowerCase() === "backspace" &&
              queryCtrl.read() === "" &&
              readTokens().length > 0
            ) {
              remove(readTokens().length - 1);
            }
          }}
        />
        <ButtonBase
          label={clearLabel}
          disabled={props.disabled}
          accessHidden={() => !showClear()}
          style={props.actionStyle}
          onClick={clear}
        >
          <Text style={{ noWrap: true }}>Clear</Text>
        </ButtonBase>
      </Row>
    </Column>
  );
}
