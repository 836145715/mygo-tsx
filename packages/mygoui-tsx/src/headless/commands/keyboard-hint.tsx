import { ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

export interface KeyboardHintItem {
  id?: string;
  keys: string | string[];
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface HeadlessKeyboardHintProps {
  hints: Reactive<KeyboardHintItem[]>;
  label?: Reactive<string>;
  orientation?: "horizontal" | "vertical";
  onHintClick?: (hint: KeyboardHintItem, index: number) => void;
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  keysStyle?: StyleSpec | (() => StyleSpec);
  keyStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asHints(raw: unknown): KeyboardHintItem[] {
  return Array.isArray(raw) ? (raw as KeyboardHintItem[]) : [];
}

function keyList(raw: string | string[]): string[] {
  if (Array.isArray(raw)) return raw.map((part) => String(part));
  return String(raw || "")
    .split(/\s*\+\s*|\s+/)
    .filter((part) => part.length > 0);
}

/**
 * Keyboard shortcut hints: a list/grid of shortcut keys paired with an action
 * description. Read-only hints use list items; passing `onHintClick` turns
 * each hint into a focusable button (for hint palettes or help overlays).
 */
export function HeadlessKeyboardHint(props: HeadlessKeyboardHintProps = { hints: [] }): unknown {
  const hints = (): KeyboardHintItem[] => asHints(readReactive(props.hints, []));
  const orientation = props.orientation || "horizontal";
  const label = () => (props.label !== undefined ? strOf(props.label) : "Keyboard shortcuts");
  const clickable = () => typeof props.onHintClick === "function";
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: orientation === "vertical" ? "vertical" : "horizontal",
      align: orientation === "vertical" ? "start" : "center",
      gap: 8,
      w: "fill",
      minW: 0,
      wrap: orientation === "horizontal",
    }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      w: "fit",
      minW: 0,
      cursor: clickable() ? "pointer" : "default",
    }),
    props.itemStyle
  );
  const keyStyle = mergeStyle(
    (): StyleSpec => ({
      px: 6,
      py: 2,
      radius: 4,
      borderWidth: 1,
      fontFamily: "monospace",
      fontSize: 11,
      noWrap: true,
    }),
    props.keyStyle
  );

  const renderHintInner = (hint: KeyboardHintItem) => (
    <Row style={{ direction: "horizontal", align: "center", gap: 6, minW: 0 }}>
      <Row style={mergeStyle((): StyleSpec => ({ direction: "horizontal", align: "center", gap: 3, shrink: 0 }), props.keysStyle)}>
        <For each={() => keyList(hint.keys)} key={(token: string, index: number) => token + ":" + index}>
          {(token: string) => (
            <Text style={keyStyle}>
              {token.length === 1 ? token.toUpperCase() : token.charAt(0).toUpperCase() + token.slice(1)}
            </Text>
          )}
        </For>
      </Row>
      <Text style={props.labelStyle}>{hint.label}</Text>
      <Show when={() => !!hint.description}>
        <Text style={props.descriptionStyle}>{hint.description || ""}</Text>
      </Show>
    </Row>
  );

  return (
    <Column
      role="list"
      label={label}
      style={rootStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={() => hints()} key={(hint: KeyboardHintItem, index: number) => hint.id ?? hint.label + ":" + index}>
        {(hint: KeyboardHintItem, index: number) =>
          clickable() ? (
            <ButtonBase
              label={hint.label}
              role="button"
              disabled={() => Boolean(hint.disabled) || disabled()}
              style={itemStyle}
              onClick={() => {
                if (Boolean(hint.disabled) || disabled()) return;
                if (props.onHintClick) props.onHintClick(hint, index);
              }}
            >
              {renderHintInner(hint)}
            </ButtonBase>
          ) : (
            <Row role="listitem" label={hint.label} style={itemStyle}>
              {renderHintInner(hint)}
            </Row>
          )
        }
      </For>
      <Show when={() => hints().length === 0}>
        <Text style={props.emptyStyle}>No keyboard hints</Text>
      </Show>
    </Column>
  );
}
