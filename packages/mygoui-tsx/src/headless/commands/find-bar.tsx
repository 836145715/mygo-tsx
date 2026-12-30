import { ButtonBase, Input, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

export interface HeadlessFindBarProps {
  label?: Reactive<string>;
  query?: Reactive<string>;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  /** Source text used to count matches when `matchCount` is not supplied. */
  text?: Reactive<string>;
  /** Explicit total match count (takes precedence over `text`). */
  matchCount?: Reactive<number>;
  placeholder?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onNext?: (query: string, active: number, total: number) => void;
  onPrevious?: (query: string, active: number, total: number) => void;
  onClose?: () => void;
  previousLabel?: Reactive<string>;
  nextLabel?: Reactive<string>;
  closeLabel?: Reactive<string>;
  showClose?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  counterStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function countOccurrences(text: string, query: string): number {
  if (!query) return 0;
  const haystack = text.toLowerCase();
  const needle = query.toLowerCase();
  let count = 0;
  let from = 0;
  while (from <= haystack.length - needle.length) {
    const at = haystack.indexOf(needle, from);
    if (at < 0) break;
    count++;
    from = at + needle.length;
  }
  return count;
}

/**
 * Find bar: search input, live match counter, previous/next match cycling
 * and an optional close action. Match counts can be supplied explicitly via
 * `matchCount` or derived by case-insensitive search over `text`.
 */
export function HeadlessFindBar(props: HeadlessFindBarProps = {}): unknown {
  const queryCtrl = useStringControl({
    value: props.query,
    defaultValue: props.defaultQuery ?? "",
    onChange: props.onQueryChange,
  });
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen === undefined ? true : props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const active = signal(1);

  const query = (): string => queryCtrl.read();
  const total = (): number => {
    if (props.matchCount !== undefined) {
      const raw = Number(readReactive(props.matchCount, 0));
      return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    }
    if (props.text !== undefined) return countOccurrences(strOf(props.text), query());
    return 0;
  };
  const activeIndex = (): number => {
    const count = total();
    if (count <= 0) return 0;
    const cur = active.get();
    return Math.max(1, Math.min(count, cur));
  };
  const setQuery = (next: string) => {
    active.set(1);
    queryCtrl.sync(next);
  };
  const goNext = () => {
    const count = total();
    if (count <= 0 || Boolean(readReactive(props.disabled, false))) return;
    const next = activeIndex() >= count ? 1 : activeIndex() + 1;
    active.set(next);
    if (props.onNext) props.onNext(query(), next, count);
  };
  const goPrevious = () => {
    const count = total();
    if (count <= 0 || Boolean(readReactive(props.disabled, false))) return;
    const prev = activeIndex() <= 1 ? count : activeIndex() - 1;
    active.set(prev);
    if (props.onPrevious) props.onPrevious(query(), prev, count);
  };
  const close = () => {
    if (Boolean(readReactive(props.disabled, false))) return;
    openCtrl.sync(false);
    if (props.onClose) props.onClose();
  };

  const label = () => (props.label !== undefined ? strOf(props.label) : "Find");
  const placeholder = () =>
    props.placeholder !== undefined ? strOf(props.placeholder) : "Find in page...";
  const previousLabel = () =>
    props.previousLabel !== undefined ? strOf(props.previousLabel) : "Previous match";
  const nextLabel = () =>
    props.nextLabel !== undefined ? strOf(props.nextLabel) : "Next match";
  const closeLabel = () =>
    props.closeLabel !== undefined ? strOf(props.closeLabel) : "Close find";
  const counterText = (): string => {
    const count = total();
    if (!query()) return "0 matches";
    if (count <= 0) return "No matches";
    return activeIndex() + " of " + count;
  };
  const canStep = (): boolean => total() > 0 && !Boolean(readReactive(props.disabled, false));

  const inputStyle = mergeStyle(
    (): StyleSpec => ({ w: 180, minW: 100, h: 30, minH: 30 }),
    props.inputStyle
  );
  const buttonStyle = mergeStyle(
    (): StyleSpec => ({
      w: 26,
      minW: 26,
      h: 26,
      minH: 26,
      px: 0,
      py: 0,
      radius: 6,
      align: "center",
      justify: "center",
      cursor: "pointer",
    }),
    props.buttonStyle
  );
  const closeStyle = mergeStyle(
    (): StyleSpec => ({
      w: 26,
      minW: 26,
      h: 26,
      minH: 26,
      px: 0,
      py: 0,
      radius: 6,
      align: "center",
      justify: "center",
      cursor: "pointer",
    }),
    props.closeStyle
  );

  return (
    <Show when={openCtrl.read}>
      <Row
        role="search"
        label={label}
        style={mergeStyle(
          (): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            gap: 4,
            w: "fill",
            minW: 0,
            px: 6,
            py: 4,
            radius: 8,
          }),
          props.style
        )}
        hidden={props.hidden}
        key={props.key}
      >
        <Input
          label={label}
          placeholder={placeholder}
          value={() => queryCtrl.read()}
          disabled={props.disabled}
          style={inputStyle}
          onChange={(event: EventPayload) =>
            setQuery(event.value === undefined ? "" : String(event.value))
          }
        />
        <Text role="status" label="Match count" style={props.counterStyle}>
          {counterText}
        </Text>
        <ButtonBase
          label={previousLabel}
          role="button"
          disabled={() => !canStep()}
          style={buttonStyle}
          onClick={goPrevious}
        >
          <Text style={{ noWrap: true }}>↑</Text>
        </ButtonBase>
        <ButtonBase
          label={nextLabel}
          role="button"
          disabled={() => !canStep()}
          style={buttonStyle}
          onClick={goNext}
        >
          <Text style={{ noWrap: true }}>↓</Text>
        </ButtonBase>
        <Show when={() => props.showClose !== false}>
          <ButtonBase
            label={closeLabel}
            role="button"
            disabled={props.disabled}
            style={closeStyle}
            onClick={close}
          >
            <Text style={{ noWrap: true }}>×</Text>
          </ButtonBase>
        </Show>
      </Row>
    </Show>
  );
}
