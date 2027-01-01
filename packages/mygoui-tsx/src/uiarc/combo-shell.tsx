// Shared combo shell for UIArc Combobox / Autocomplete: reference bordered
// shell (search icon, frameless editor, clear, rotating chevron) with a
// measured Overlay suggestion panel.

import { ButtonBase, Column, For, Input, Overlay, RichText, Row, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, OverlayMotionSpec, Reactive, RefObject, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../headless/hooks";
import { consumeKey } from "../headless/commands/keyboard";
import { matchSuggestionOptions } from "../headless/pickers/suggest-match";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { useFieldContext } from "../shared/field-context";
import { MotionTokens, TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { ArcCheckGlyph, ArcChevron } from "./overlay-parts";
import {
  arcOptionFace,
  arcPickerPanelFace,
  arcShellFace,
  arcShellIconFace,
} from "./overlay-styles";
import { matchHighlightRuns } from "./match-highlight";
import { uiarcTheme } from "./styles";

function comboMotion(reduce: boolean): OverlayMotionSpec {
  if (reduce) {
    return {
      duration: 1,
      scale: 1,
      y: 0,
      x: 0,
      opacity: 0,
      exitDuration: 1,
      exitScale: 1,
      exitY: 0,
      exitX: 0,
      exitOpacity: 0,
    };
  }
  // Reference headless.PopupMotion: 160ms EaseOut enter, 110ms EaseIn exit.
  return {
    duration: 160,
    easing: "easeOut",
    exitDuration: MotionTokens.duration.instant,
    exitEasing: MotionTokens.ease.standard,
    scale: 0.98,
    y: -5,
    opacity: 0,
    exitScale: 0.99,
    exitY: -3,
    exitOpacity: 0,
  };
}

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
  const optionRefsVersion = signal(0);
  const activeIndex = signal(-1);
  const filtering = signal(false);
  let ignoreFocusOpen = false;
  const optionRefFor = (opt: string): RefObject<NodeHandle> => {
    let ref = optionRefs.get(opt);
    if (!ref) {
      ref = createRef<NodeHandle>();
      optionRefs.set(opt, ref);
    }
    return ref;
  };

  const all = (): string[] => asList(readReactive<string[]>(props.items, []));
  const draft = () => (props.freeText ? valueCtrl.read() : queryCtrl.read());
  const isOpen = () => openCtrl.read();
  const label = () => strOf(props.label) || field.label();
  const placeholder = () => strOf(props.placeholder || (props.freeText ? "Type to search" : "Search"));
  const invalid = () => field.invalid();
  const fieldError = () => field.error();
  const visibleOptions = (): string[] => {
    const list = all();
    if (props.freeText) {
      const q = draft().trim().toLowerCase();
      if (!q) return list;
      return list.filter((opt) => opt.toLowerCase().includes(q));
    }
    if (!filtering.get()) return list;
    return matchSuggestionOptions(list, draft());
  };
  const preferredIndex = (): number => {
    const list = all();
    if (list.length === 0) return -1;
    const idx = list.indexOf(valueCtrl.read());
    return idx >= 0 ? idx : 0;
  };
  const setOpenState = (next: boolean, restore = true) => {
    if (next) {
      if (boolOf(props.disabled)) return;
      if (!props.freeText) {
        filtering.set(false);
        activeIndex.set(preferredIndex());
      }
      openCtrl.sync(true);
      return;
    }
    if (!props.freeText) {
      filtering.set(false);
      activeIndex.set(-1);
      if (restore) queryCtrl.sync(valueCtrl.read());
    }
    openCtrl.sync(false);
  };
  const commit = (opt: string) => {
    valueCtrl.sync(opt);
    if (!props.freeText) {
      queryCtrl.sync(opt);
      filtering.set(false);
      activeIndex.set(-1);
    }
    ignoreFocusOpen = true;
    openCtrl.sync(false);
  };
  const setDraft = (text: string) => {
    if (props.freeText) valueCtrl.sync(text);
    else queryCtrl.sync(text);
  };
  const setActiveIndex = (index: number) => {
    const list = visibleOptions();
    if (list.length === 0) return;
    const idx = Math.max(0, Math.min(list.length - 1, index));
    activeIndex.set(idx);
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    const key = String((event as { key?: unknown }).key || "").toLowerCase();
    if (key === "escape") {
      consumeKey(event);
      if (isOpen()) {
        ignoreFocusOpen = true;
        setOpenState(false, true);
      }
      return true;
    }
    if (key === "down" || key === "up") {
      consumeKey(event);
      const wasOpen = isOpen();
      if (!wasOpen) {
        setOpenState(true);
        return true;
      }
      const cur = activeIndex.get();
      setActiveIndex(cur < 0 ? (key === "down" ? 0 : visibleOptions().length - 1) : cur + (key === "down" ? 1 : -1));
      return true;
    }
    if (isOpen() && (key === "home" || key === "end")) {
      consumeKey(event);
      setActiveIndex(key === "home" ? 0 : visibleOptions().length - 1);
      return true;
    }
    return false;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 300, gap: 0, align: "start" }),
    props.style
  );
  const shellStyle = mergeStyle(
    (): StyleSpec => {
      const base = arcShellFace(t(), isOpen(), {
        w: "fill",
        pl: 12,
        pr: 10,
        py: 0,
        gap: 8,
      });
      if (!invalid()) return base;
      const hoverBase = (base.hover || {}) as Record<string, unknown>;
      const focusedBase = (base.focused || {}) as Record<string, unknown>;
      const focusWithinBase = (base.focusWithin || {}) as Record<string, unknown>;
      return {
        ...base,
        bg: t().surface,
        borderColor: t().danger,
        hover: { ...hoverBase, borderColor: t().danger } as StyleSpec["hover"],
        focused: { ...focusedBase, borderColor: t().danger } as StyleSpec["focused"],
        focusWithin: { ...focusWithinBase, borderColor: t().danger } as StyleSpec["focusWithin"],
        invalid: { borderColor: t().danger },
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
  const optionStyle = mergeStyle((): StyleSpec => arcOptionFace(t()), props.optionStyle);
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
  const highlightQuery = () =>
    props.freeText ? draft() : filtering.get() ? draft() : "";
  const activeDescendant = (): NodeHandle | null => {
    optionRefsVersion.get();
    const list = visibleOptions();
    const idx = activeIndex.get();
    if (idx < 0 || idx >= list.length) return null;
    return optionRefs.get(list[idx])?.current ?? null;
  };

  const editor = (
    <Input
      ref={(handle: NodeHandle | null) => {
        inputRef.current = handle;
      }}
      label={label}
      role="combobox"
      accessExpanded={isOpen}
      activeDescendant={activeDescendant}
      placeholder={placeholder}
      value={draft}
      disabled={props.disabled}
      invalid={invalid}
      error={fieldError}
      description={field.description}
      style={editorStyle}
      onClick={() => {
        if (boolOf(props.disabled)) return;
        if (props.freeText) return;
        filtering.set(false);
        activeIndex.set(preferredIndex());
        openCtrl.sync(true);
        inputRef.current?.selectAll?.();
      }}
      onChange={(e: EventPayload) => {
        if (boolOf(props.disabled)) return;
        setDraft(e.value === undefined ? "" : String(e.value));
        if (!props.freeText) filtering.set(true);
        activeIndex.set(0);
        openCtrl.sync(true);
      }}
      onFocusChange={(e: EventPayload) => {
        if (e.value) {
          if (ignoreFocusOpen) {
            ignoreFocusOpen = false;
            return;
          }
          if (props.freeText && !boolOf(props.disabled)) openCtrl.sync(true);
          return;
        }
        if (!props.freeText && isOpen()) setOpenState(false, true);
      }}
      onSubmit={() => {
        const list = visibleOptions();
        if (list.length === 0) return;
        if (props.freeText) {
          const idx = activeIndex.get();
          commit(list[idx >= 0 && idx < list.length ? idx : 0]);
          return;
        }
        if (!isOpen()) return;
        const idx = activeIndex.get();
        commit(list[idx >= 0 && idx < list.length ? idx : 0]);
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
      accessExpanded={isOpen}
      style={shellStyle}
      onClick={() => {
        inputRef.current?.focus({ preventScroll: true });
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
            inputRef.current?.focus({ preventScroll: true });
            if (props.freeText) {
              setDraft("");
              activeIndex.set(0);
              ignoreFocusOpen = false;
              return;
            }
            valueCtrl.sync("");
            queryCtrl.sync("");
            filtering.set(false);
            activeIndex.set(preferredIndex());
            openCtrl.sync(true);
          }}
        >
          <UIArcIcon name="X" size={13} tone="muted" accessHidden />
        </ButtonBase>
      </Show>
      <ButtonBase
        label="Toggle options"
        keepFocus={true}
        accessExpanded={isOpen}
        style={toggleStyle}
        onClick={() => {
          if (boolOf(props.disabled)) return;
          inputRef.current?.focus({ preventScroll: true });
          setOpenState(!isOpen(), true);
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
          if (!next) {
            if (!props.freeText) {
              setOpenState(false, true);
            } else {
              ignoreFocusOpen = true;
              openCtrl.sync(false);
            }
            return;
          }
          openCtrl.sync(true);
        }}
        triggerMode="manual"
        anchor={shellRef}
        placement="bottom"
        align="start"
        offset={6}
        matchWidth
        role="listbox"
        disabled={props.disabled}
        motion={comboMotion(reduce())}
        style={panelStyle}
      >
        <Show when={() => visibleOptions().length > 0}>
          <For each={() => visibleOptions()} key={(opt: string) => opt}>
            {(opt: string, index: number) => (
              <Row
                ref={(handle: NodeHandle | null) => {
                  const ref = optionRefFor(opt);
                  if (ref.current !== handle) {
                    ref.current = handle;
                    optionRefsVersion.set(optionRefsVersion.get() + 1);
                  }
                }}
                label={opt}
                role="option"
                keepFocus={true}
                checked={() => isOpen() && activeIndex.get() === index}
                accessSelected={() => valueCtrl.read() === opt}
                style={optionStyle}
                onClick={() => {
                  inputRef.current?.focus({ preventScroll: true });
                  commit(opt);
                }}
              >
                <RichText
                  runs={() => matchHighlightRuns(opt, highlightQuery(), t())}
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
        </Show>
        <Show when={() => visibleOptions().length === 0}>
          <Text style={emptyStyle}>No matches</Text>
        </Show>
      </Overlay>
    </Column>
  );
}
