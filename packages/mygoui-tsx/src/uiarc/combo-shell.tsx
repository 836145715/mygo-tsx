// Shared combo shell for UIArc Combobox / Autocomplete: reference bordered
// shell (search icon, frameless editor, clear, rotating chevron) with a
// measured Overlay suggestion panel.

import { ButtonBase, Column, For, Input, Overlay, RichText, Row, Show, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, RefObject, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../headless/hooks";
import { consumeKey } from "../headless/commands/keyboard";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { useFieldContext } from "../shared/field-context";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { ArcCheckGlyph, ArcChevron } from "./overlay-parts";
import {
  arcOptionFace,
  arcPickerPanelFace,
  arcShellFace,
  arcShellIconFace,
} from "./overlay-styles";
import { arcSuggestionMotion } from "./suggestion-motion";
import { matchHighlightRuns, matchSuggestions } from "./match-highlight";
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
  const field = useFieldContext();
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
  const optionRefs = new Map<string, RefObject<NodeHandle>>();
  const optionRefCallbacks = new Map<string, (handle: NodeHandle | null) => void>();
  const optionRefFor = (opt: string): ((handle: NodeHandle | null) => void) => {
    let cb = optionRefCallbacks.get(opt);
    if (!cb) {
      const obj = createRef<NodeHandle>();
      optionRefs.set(opt, obj);
      cb = (handle: NodeHandle | null) => {
        obj.current = handle;
      };
      optionRefCallbacks.set(opt, cb);
    }
    return cb;
  };
  const filtering = signal(false);
  const activeValue = signal<string | null>(null);

  const all = (): string[] => asList(readReactive<string[]>(props.items, []));
  const draft = () => (props.freeText ? valueCtrl.read() : queryCtrl.read());
  const isOpen = () => openCtrl.read();
  const disabled = () => boolOf(props.disabled);
  const invalid = () => field.invalid();
  const label = () => strOf(props.label);
  const placeholder = () => strOf(props.placeholder || (props.freeText ? "Type to search" : "Search"));
  const visibleList = (): string[] => {
    const list = all();
    if (!filtering.get()) return list;
    return matchSuggestions(list, draft(), props.freeText);
  };
  const popupOpen = (): boolean => isOpen() && !disabled() && visibleList().length > 0;
  const preferredIndex = (list: string[]): number => {
    if (filtering.get()) return -1;
    const preferred = props.freeText ? draft() : valueCtrl.read();
    if (preferred === "") return -1;
    return list.indexOf(preferred);
  };
  const openIdle = (preferPreferred: boolean) => {
    filtering.set(false);
    const list = visibleList();
    const preferred = preferPreferred ? preferredIndex(list) : -1;
    activeValue.set(list.length === 0 ? null : list[preferred >= 0 ? preferred : 0]);
    openCtrl.sync(true);
  };
  const closePopup = () => {
    filtering.set(false);
    activeValue.set(null);
    openCtrl.sync(false);
  };
  const commit = (opt: string) => {
    valueCtrl.sync(opt);
    if (!props.freeText) queryCtrl.sync(opt);
    filtering.set(false);
    activeValue.set(null);
    openCtrl.sync(false);
  };
  const setDraft = (text: string) => {
    if (props.freeText) valueCtrl.sync(text);
    else queryCtrl.sync(text);
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "").toLowerCase();
    if (key === "enter") {
      const list = visibleList();
      const active = activeValue.get();
      if (popupOpen() && active !== null && list.indexOf(active) >= 0) {
        consumeKey(event);
        commit(active);
        return true;
      }
      return false;
    }
    if (key === "escape") {
      if (!isOpen()) return false;
      consumeKey(event);
      closePopup();
      if (!props.freeText) queryCtrl.sync(valueCtrl.read());
      return true;
    }
    if (key === "down" || key === "up") {
      consumeKey(event);
      if (disabled()) return true;
      if (!isOpen()) {
        filtering.set(false);
        const list = visibleList();
        if (list.length > 0) {
          const preferred = key === "down" ? preferredIndex(list) : -1;
          activeValue.set(list[preferred >= 0 ? preferred : key === "down" ? 0 : list.length - 1]);
        } else {
          activeValue.set(null);
        }
        openCtrl.sync(true);
      } else {
        const list = visibleList();
        if (list.length > 0) {
          const current = activeValue.get();
          const idx = current === null ? -1 : list.indexOf(current);
          if (idx < 0) activeValue.set(key === "down" ? list[0] : list[list.length - 1]);
          else {
            const next = Math.min(list.length - 1, Math.max(0, idx + (key === "down" ? 1 : -1)));
            activeValue.set(list[next]);
          }
        }
      }
      return true;
    }
    if (isOpen() && (key === "home" || key === "end")) {
      consumeKey(event);
      const list = visibleList();
      if (list.length > 0) activeValue.set(key === "home" ? list[0] : list[list.length - 1]);
      return true;
    }
    if (key === "tab") {
      if (isOpen()) closePopup();
      return false;
    }
    return false;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 300, gap: 0, align: "start" }),
    props.style
  );
  const shellStyle = mergeStyle(
    (): StyleSpec => {
      const inv = invalid();
      const base = arcShellFace(t(), isOpen() && !inv, {
        w: "fill",
        pl: 12,
        pr: 10,
        py: 0,
        gap: 8,
      });
      if (!inv) return base;
      return {
        ...base,
        bg: t().surface,
        borderColor: t().danger,
        hover: { borderColor: t().danger },
        focused: { borderColor: t().danger },
        focusWithin: { borderColor: t().danger },
      };
    },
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
  const optionStyle = mergeStyle(
    (): StyleSpec => arcOptionFace(t(), { checked: { bg: t().surfaceMuted } }),
    props.optionStyle
  );
  const clearStyle = mergeStyle(() => arcShellIconFace(t(), reduce(), 22), undefined);
  const toggleStyle = mergeStyle(() => arcShellIconFace(t(), reduce(), 24), undefined);

  const editor = (
    <Input
      ref={(handle: NodeHandle | null) => {
        inputRef.current = handle;
      }}
      label={() => label() || field.label()}
      role="combobox"
      accessExpanded={popupOpen}
      activeDescendant={() => {
        const active = activeValue.get();
        return active === null ? null : optionRefs.get(active)?.current ?? null;
      }}
      description={() => field.description()}
      error={() => field.error()}
      invalid={invalid}
      placeholder={placeholder}
      value={draft}
      disabled={props.disabled}
      style={editorStyle}
      onClick={() => {
        if (disabled()) return;
        openIdle(true);
      }}
      onChange={(e: EventPayload) => {
        const text = e.value === undefined ? "" : String(e.value);
        setDraft(text);
        filtering.set(true);
        const list = visibleList();
        activeValue.set(list.length > 0 ? list[0] : null);
        if (!disabled()) openCtrl.sync(true);
      }}
      onFocusChange={(e: EventPayload) => {
        if (!e.value) {
          closePopup();
          if (!props.freeText) queryCtrl.sync(valueCtrl.read());
          field.touch();
        }
      }}
      onSubmit={() => {
        const list = visibleList();
        const active = activeValue.get();
        if (popupOpen() && active !== null && list.indexOf(active) >= 0) {
          commit(active);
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
      role="group"
      accessExpanded={popupOpen}
      style={shellStyle}
      onClick={() => {
        if (!disabled()) inputRef.current?.focus({ preventScroll: true });
      }}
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
          keepFocus={true}
          style={clearStyle}
          onClick={() => {
            if (disabled()) return;
            inputRef.current?.focus({ preventScroll: true });
            valueCtrl.sync("");
            if (!props.freeText) queryCtrl.sync("");
            filtering.set(false);
            const list = all();
            activeValue.set(list.length > 0 ? list[0] : null);
            openCtrl.sync(list.length > 0);
          }}
        >
          <UIArcIcon name="X" size={13} tone="muted" accessHidden />
        </ButtonBase>
      </Show>
      <ButtonBase
        label="Toggle options"
        keepFocus={true}
        accessExpanded={popupOpen}
        style={toggleStyle}
        onClick={() => {
          if (disabled()) return;
          inputRef.current?.focus({ preventScroll: true });
          if (isOpen()) closePopup();
          else openIdle(true);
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
        open={popupOpen}
        onChange={(e: EventPayload) => {
          const next = Boolean(e.value);
          if (!next) {
            filtering.set(false);
            activeValue.set(null);
          }
          openCtrl.sync(next);
        }}
        triggerMode="manual"
        anchor={shellRef}
        placement="bottom"
        align="start"
        offset={6}
        matchWidth
        keepFocus={true}
        role="listbox"
        disabled={props.disabled}
        motion={arcSuggestionMotion(reduce())}
        style={panelStyle}
      >
        <For each={() => visibleList()} key={(opt: string) => opt}>
          {(opt: string) => (
            <Row
              ref={optionRefFor(opt)}
              role="option"
              label={opt}
              keepFocus={true}
              checked={() => activeValue.get() === opt}
              accessSelected={() => (props.freeText ? activeValue.get() === opt : valueCtrl.read() === opt)}
              style={optionStyle}
              onPointerEnter={() => {
                if (!disabled() && popupOpen()) activeValue.set(opt);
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
            </Row>
          )}
        </For>
      </Overlay>
    </Column>
  );
}
