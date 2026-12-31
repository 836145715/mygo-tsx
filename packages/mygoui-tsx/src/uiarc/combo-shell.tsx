// Shared combo shell for UIArc Combobox / Autocomplete: reference bordered
// shell (search icon, frameless editor, clear, rotating chevron) with a
// measured Overlay suggestion panel.

import { ButtonBase, Column, For, Input, Overlay, RichText, Row, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../headless/hooks";
import { consumeKey } from "../headless/commands/keyboard";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { ArcCheckGlyph, ArcChevron } from "./overlay-parts";
import {
  arcOptionFace,
  arcPickerMotion,
  arcPickerPanelFace,
  arcShellFace,
  arcShellIconFace,
} from "./overlay-styles";
import { matchHighlightRuns } from "./match-highlight";
import { uiarcTheme } from "./styles";

export interface ArcComboProps {
  freeText: boolean;
  items: Reactive<string[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  query?: Reactive<string>;
  defaultQuery?: string;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onQueryChange?: (query: string) => void;
  onOpenChange?: (open: boolean) => void;
}

function asList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}



export function ArcCombo(props: ArcComboProps): unknown {
  const { t, reduce } = uiarcTheme();
  const valueCtrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const queryCtrl = useStringControl({
    value: props.freeText ? undefined : props.query,
    defaultValue: props.freeText ? "" : props.defaultQuery ?? "",
    onChange: props.freeText ? undefined : props.onQueryChange,
  });
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const inputRef = createRef<NodeHandle>();
  const shellRef = createRef<NodeHandle>();
  const optionRefs = new Map<number, NodeHandle>();
  const activeIndex = signal(-1);
  let ignoreFocusOpen = false;

  const all = (): string[] => asList(readReactive<string[]>(props.items, []));
  const draft = () => (props.freeText ? valueCtrl.read() : queryCtrl.read());
  const isOpen = () => openCtrl.read();
  const label = () => strOf(props.label);
  const placeholder = () => strOf(props.placeholder || (props.freeText ? "Type to search" : "Search"));
  const filtered = (): string[] => {
    const list = all();
    const q = draft().trim().toLowerCase();
    if (!q) return list;
    return list.filter((opt) => opt.toLowerCase().includes(q));
  };
  const commit = (opt: string) => {
    valueCtrl.sync(opt);
    if (!props.freeText) queryCtrl.sync(opt);
    ignoreFocusOpen = true;
    openCtrl.sync(false);
  };
  const setDraft = (text: string) => {
    if (props.freeText) valueCtrl.sync(text);
    else queryCtrl.sync(text);
  };
  const focusOption = (index: number) => {
    const list = filtered();
    if (list.length === 0) return;
    const idx = ((index % list.length) + list.length) % list.length;
    activeIndex.set(idx);
    Promise.resolve().then(() => optionRefs.get(idx)?.focus({ preventScroll: true, focusVisible: true }));
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "").toLowerCase();
    if (key === "escape") {
      consumeKey(event);
      if (isOpen()) {
        ignoreFocusOpen = true;
        openCtrl.sync(false);
      }
      return true;
    }
    if (key === "down" || key === "up") {
      consumeKey(event);
      if (!isOpen()) openCtrl.sync(true);
      const list = filtered();
      if (list.length > 0) {
        const base = activeIndex.get() < 0 ? (key === "down" ? 0 : list.length - 1) : key === "down" ? activeIndex.get() + 1 : activeIndex.get() - 1;
        focusOption(base);
      }
      return true;
    }
    if (isOpen() && (key === "home" || key === "end")) {
      consumeKey(event);
      focusOption(key === "home" ? 0 : filtered().length - 1);
      return true;
    }
    return false;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 300, gap: 0, align: "start" }),
    props.style
  );
  const shellStyle = mergeStyle(
    (): StyleSpec =>
      arcShellFace(t(), isOpen(), {
        w: "fill",
        pl: 12,
        pr: 10,
        py: 0,
        gap: 8,
      }),
    undefined
  );
  const editorStyle = mergeStyle(
    (): StyleSpec => ({
      grow: 1,
      basis: 0,
      minW: 0,
      h: "fill",
      minH: 28,
      p: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      placeholderColor: t().textMuted,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.bodyWeight,
      cursor: "text",
      overflow: "clip",
    }),
    props.inputStyle
  );
  const panelStyle = mergeStyle((): StyleSpec => arcPickerPanelFace(t()), props.listStyle);
  const optionStyleFor = (index: number) =>
    mergeStyle(
      (): StyleSpec =>
        arcOptionFace(t(), {
          checked: { bg: t().surfaceMuted },
          bg: activeIndex.get() === index && isOpen() ? t().surfaceMuted : "#00000000",
        }),
      props.optionStyle
    );
  const emptyStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      px: 10,
      py: 8,
      noWrap: true,
    }),
    props.emptyStyle
  );
  const clearStyle = mergeStyle(() => arcShellIconFace(t(), reduce(), 22), undefined);
  const toggleStyle = mergeStyle(() => arcShellIconFace(t(), reduce(), 24), undefined);

  const editor = (
    <Input
      ref={(handle: NodeHandle | null) => {
        inputRef.current = handle;
      }}
      label={label}
      role="combobox"
      accessExpanded={isOpen}
      placeholder={placeholder}
      value={draft}
      disabled={props.disabled}
      style={editorStyle}
      onChange={(e: EventPayload) => {
        setDraft(e.value === undefined ? "" : String(e.value));
        activeIndex.set(0);
        if (!boolOf(props.disabled)) openCtrl.sync(true);
      }}
      onFocusChange={(e: EventPayload) => {
        if (e.value) {
          if (ignoreFocusOpen) {
            ignoreFocusOpen = false;
            return;
          }
          if (!boolOf(props.disabled)) openCtrl.sync(true);
        }
      }}
      onSubmit={() => {
        const list = filtered();
        if (list.length > 0) {
          const idx = activeIndex.get();
          commit(list[idx >= 0 && idx < list.length ? idx : 0]);
        }
      }}
      onKeyDown={onKeyDown}
    />
  );

  const shell = (
    <Row
      ref={(handle: NodeHandle | null) => {
        shellRef.current = handle;
      }}
      group
      style={shellStyle}
    >
      <UIArcIcon
        name="Search"
        size={15}
        tone="muted"
        accessHidden
        style={() => ({
          fg: draft() !== "" ? t().foreground : t().textMuted,
          groupFocusWithin: { fg: t().foreground },
        })}
      />
      {editor}
      <Show when={() => draft() !== ""}>
        <ButtonBase
          label="Clear"
          style={clearStyle}
          onClick={() => {
            setDraft("");
            activeIndex.set(0);
            ignoreFocusOpen = false;
            inputRef.current?.focus({ preventScroll: true });
          }}
        >
          <UIArcIcon name="X" size={13} tone="muted" accessHidden />
        </ButtonBase>
      </Show>
      <ButtonBase
        label="Toggle options"
        style={toggleStyle}
        onClick={() => {
          if (boolOf(props.disabled)) return;
          openCtrl.sync(!isOpen());
        }}
      >
        <ArcChevron open={isOpen} reduce={reduce()} />
      </ButtonBase>
    </Row>
  );

  return (
    <Column style={rootStyle} hidden={props.hidden} key={props.key}>
      {shell}
      <Overlay
        open={isOpen}
        onChange={(e: EventPayload) => {
          const next = Boolean(e.value);
          if (!next) ignoreFocusOpen = true;
          openCtrl.sync(next);
        }}
        triggerMode="manual"
        anchor={shellRef}
        placement="bottom"
        align="start"
        offset={6}
        matchWidth
        label={label}
        role="listbox"
        disabled={props.disabled}
        motion={arcPickerMotion(reduce())}
        style={panelStyle}
      >
        <Show when={() => filtered().length > 0}>
          <For each={filtered} key={(opt: string) => opt}>
            {(opt: string, index: number) => (
              <ButtonBase
                ref={(handle: NodeHandle | null) => {
                  if (handle) optionRefs.set(index, handle);
                  else optionRefs.delete(index);
                }}
                label={opt}
                role="option"
                checked={() => valueCtrl.read() === opt}
                accessSelected={() => valueCtrl.read() === opt}
                style={optionStyleFor(index)}
                onFocusChange={(e: EventPayload) => {
                  if (e.value) activeIndex.set(index);
                }}
                onKeyDown={(e: EventPayload) => {
                  const key = String(e.key || "").toLowerCase();
                  if (key === "escape") {
                    consumeKey(e);
                    ignoreFocusOpen = true;
                    openCtrl.sync(false);
                    inputRef.current?.focus({ preventScroll: true });
                    return true;
                  }
                  if (key === "down" || key === "up" || key === "home" || key === "end") {
                    consumeKey(e);
                    const list = filtered();
                    if (list.length === 0) return true;
                    let next = activeIndex.get();
                    if (key === "home") next = 0;
                    else if (key === "end") next = list.length - 1;
                    else if (key === "down") next = activeIndex.get() < 0 ? 0 : activeIndex.get() + 1;
                    else next = activeIndex.get() < 0 ? list.length - 1 : activeIndex.get() - 1;
                    focusOption(next);
                    return true;
                  }
                  return false;
                }}
                onClick={() => commit(opt)}
              >
                <RichText
                  runs={() => matchHighlightRuns(opt, draft(), t())}
                  style={(): StyleSpec => ({
                    grow: 1,
                    minW: 0,
                    fg: t().foreground,
                    fontSize: TypeScale.sm,
                    noWrap: true,
                    singleLine: true,
                  })}
                />
                <Show when={() => !props.freeText && valueCtrl.read() === opt}>
                  <ArcCheckGlyph reduce={reduce()} />
                </Show>
              </ButtonBase>
            )}
          </For>
        </Show>
        <Show when={() => filtered().length === 0}>
          <Text style={emptyStyle}>No matches</Text>
        </Show>
      </Overlay>
    </Column>
  );
}

