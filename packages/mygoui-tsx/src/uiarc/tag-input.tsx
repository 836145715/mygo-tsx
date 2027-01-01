import { Box, Column, For, Input, Overlay, RichText, Row, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, RefObject, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl, useValueControl } from "../headless/hooks";
import type { HeadlessTagInputProps } from "../headless/inputs/index";
import { consumeKey } from "../headless/commands/keyboard";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { useFieldContext } from "../shared/field-context";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { matchHighlightRuns, matchSuggestions } from "./match-highlight";
import { arcOptionFace, arcPickerPanelFace, arcShellFace, arcShellIconFace } from "./overlay-styles";
import { arcSuggestionMotion } from "./suggestion-motion";
import { uiarcTheme } from "./styles";

export interface UIArcTagInputProps extends HeadlessTagInputProps {}

function asTags(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((t) => String(t)).filter((t) => t !== "") : [];
}

/** UIArc tag input: reference wrapping shell with 28px pill chips and an optional suggestion popup. */
export function UIArcTagInput(props: UIArcTagInputProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const field = useFieldContext();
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
  const queryCtrl = useStringControl({
    value: props.query,
    defaultValue: props.defaultQuery ?? "",
    onChange: props.onQueryChange,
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
  const optionRefsVersion = signal(0);
  const optionRefFor = (opt: string): ((handle: NodeHandle | null) => void) => {
    let cb = optionRefCallbacks.get(opt);
    if (!cb) {
      const obj = createRef<NodeHandle>();
      optionRefs.set(opt, obj);
      cb = (handle: NodeHandle | null) => {
        if (obj.current !== handle) {
          obj.current = handle;
          optionRefsVersion.set(optionRefsVersion.get() + 1);
        }
      };
      optionRefCallbacks.set(opt, cb);
    }
    return cb;
  };
  const filtering = signal(false);
  const activeValue = signal<string | null>(null);
  const readTags = () => tagCtrl.read();
  const disabled = () => boolOf(props.disabled);
  const invalid = () => field.invalid();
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
  const allSuggestions = (): string[] => {
    const raw = readReactive<string[]>(props.suggestions, []);
    return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
  };
  const filteredFor = (rawQuery: string): string[] => {
    const all = allSuggestions();
    const matched = filtering.get() ? matchSuggestions(all, rawQuery, false) : all;
    const selected = readTags();
    return matched.filter((opt) => !selected.includes(opt));
  };
  const draft = (): string => (props.query !== undefined ? queryCtrl.read() : textCtrl.read());
  const filtered = (): string[] => filteredFor(draft());
  const isOpen = () => openCtrl.read();
  const popupOpen = (): boolean => isOpen() && !disabled() && filtered().length > 0;
  const closePopup = () => {
    filtering.set(false);
    activeValue.set(null);
    openCtrl.sync(false);
  };
  const commitValue = (raw: string) => {
    const value = raw.trim();
    if (value === "") return;
    addMany([raw]);
    textCtrl.sync("");
    queryCtrl.sync("");
    closePopup();
  };
  const chooseSuggestion = (opt: string) => {
    inputRef.current?.focus({ preventScroll: true });
    commitValue(opt);
  };
  const applyDraft = (rawDraft: string) => {
    filtering.set(true);
    const list = filteredFor(rawDraft);
    const current = activeValue.get();
    if (current !== null && list.includes(current)) {
      activeValue.set(current);
    } else {
      activeValue.set(list.length > 0 ? list[0] : null);
    }
  };
  const openSuggestions = () => {
    if (allSuggestions().length > 0 && !disabled()) openCtrl.sync(true);
  };
  const onTextChange = (raw: string) => {
    let nextDraft = raw;
    if (raw.includes(",")) {
      const parts = raw.split(",");
      const tail = parts.pop() || "";
      addMany(parts);
      textCtrl.sync(tail);
      queryCtrl.sync(tail);
      nextDraft = tail;
      if (tail.trim() === "") {
        closePopup();
        return;
      }
    } else {
      textCtrl.sync(raw);
      queryCtrl.sync(raw);
    }
    applyDraft(nextDraft);
    openSuggestions();
  };
  const removeAt = (index: number) => {
    const next = readTags().slice();
    next.splice(index, 1);
    tagCtrl.sync(next);
    if (isOpen()) {
      const list = filtered();
      const current = activeValue.get();
      if (current === null || !list.includes(current)) {
        activeValue.set(list.length > 0 ? list[0] : null);
      }
    }
  };
  const placeholder = () => strOf(props.placeholder || "Add a tag");
  const hasSuggestions =
    props.suggestions !== undefined &&
    !(Array.isArray(props.suggestions) && props.suggestions.length === 0);

  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 360, gap: 0, align: "start" }),
    props.style
  );
  const fieldStyle = mergeStyle(
    (): StyleSpec => {
      const inv = invalid();
      const base = arcShellFace(t(), false, {
        direction: "horizontal",
        wrap: true,
        align: "center",
        alignContent: "center",
        p: 7,
        gap: 6,
        minH: 44,
        minW: 80,
        w: "fill",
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
    props.fieldStyle
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => ({
      grow: 1,
      basis: 172,
      minW: 0,
      shrink: 1,
      minH: 28,
      h: 28,
      px: 4,
      py: 0,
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
  const tagStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      shrink: 0,
      h: 28,
      minH: 28,
      pt: 0,
      pb: 0,
      pl: 10,
      pr: 6,
      gap: 4,
      radius: 9999,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surfaceMuted,
      fg: t().foreground,
      enter: { opacity: 0, scale: 0.88 },
      exit: { opacity: 0, scale: 0.88 },
      animate: reduce()
        ? { duration: -1, colors: true, pose: true, opacity: true }
        : {
            spring: { ...MotionTokens.spring.snappy },
            pose: true,
            opacity: true,
            position: true,
            colors: true,
            exitDuration: MotionTokens.duration.instant,
          },
    }),
    props.tagStyle
  );
  const tagTextStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.bodyWeight,
      noWrap: true,
    }),
    props.tagTextStyle
  );
  const removeStyle = mergeStyle(
    () =>
      arcShellIconFace(t(), reduce(), 18, {
        hitSlop: 3,
        fg: t().textSecondary,
        hover: { bg: t().surface, fg: t().foreground },
        pressed: { scale: reduce() ? 1 : 0.92 },
      }),
    props.removeStyle
  );
  const panelStyle = mergeStyle((): StyleSpec => arcPickerPanelFace(t()), props.panelStyle);
  const optionStyle = mergeStyle(
    (): StyleSpec => arcOptionFace(t(), { checked: { bg: t().surfaceMuted } }),
    props.optionStyle
  );
  return (
    <Column style={style} hidden={props.hidden} key={props.key}>
      <Row
        ref={(handle: NodeHandle | null) => {
          shellRef.current = handle;
        }}
        role="none"
        disabled={props.disabled}
        style={fieldStyle}
        onClick={() => {
          if (!disabled()) inputRef.current?.focus({ preventScroll: true });
        }}
      >
        <For each={() => readTags()} key={(tag: string) => tag}>
          {(tag: string) => {
            const remove = () => {
              const idx = readTags().indexOf(tag);
              if (idx >= 0) removeAt(idx);
            };
            if (props.renderTag) return props.renderTag(tag, remove);
            return (
              <Row style={tagStyle}>
                <Text style={tagTextStyle}>{tag}</Text>
                <Box
                  role="button"
                  label={"Remove " + tag}
                  keepFocus={true}
                  style={removeStyle}
                  onClick={remove}
                >
                  <UIArcIcon name="X" size={12} tone="muted" accessHidden />
                </Box>
              </Row>
            );
          }}
        </For>
        <Input
          ref={(handle: NodeHandle | null) => {
            inputRef.current = handle;
          }}
          label={() => strOf(props.label) || field.label()}
          role={hasSuggestions ? "combobox" : "textbox"}
          accessExpanded={popupOpen}
          activeDescendant={() => {
            optionRefsVersion.get();
            const active = activeValue.get();
            return active === null ? null : optionRefs.get(active)?.current ?? null;
          }}
          description={() => field.description()}
          error={() => field.error()}
          invalid={invalid}
          placeholder={placeholder}
          value={textCtrl.read}
          style={inputStyle}
          onFocusChange={(e: EventPayload) => {
            if (!e.value) {
              closePopup();
              field.touch();
            }
          }}
          onChange={(e: EventPayload) => onTextChange(e.value === undefined ? "" : String(e.value))}
          onSubmit={(e: EventPayload) => {
            const list = filtered();
            const active = activeValue.get();
            if (popupOpen() && active !== null && list.includes(active)) {
              chooseSuggestion(active);
              return;
            }
            const raw = String(e.value === undefined ? textCtrl.read() : e.value);
            if (raw.trim() === "") return;
            commitValue(raw);
          }}
          onKeyDown={(e: EventPayload) => {
            const key = String(e.key || "").toLowerCase();
            if (key === "enter") {
              const list = filtered();
              const active = activeValue.get();
              if (popupOpen() && active !== null && list.includes(active)) {
                consumeKey(e);
                chooseSuggestion(active);
                return true;
              }
              const raw = textCtrl.read();
              if (raw.trim() !== "") {
                consumeKey(e);
                commitValue(raw);
                return true;
              }
              return false;
            }
            if (key === "backspace" && textCtrl.read() === "" && readTags().length > 0) {
              consumeKey(e);
              removeAt(readTags().length - 1);
              return true;
            }
            if (key === "escape") {
              if (!isOpen()) return false;
              consumeKey(e);
              closePopup();
              return true;
            }
            if (key === "tab") {
              if (isOpen()) closePopup();
              return false;
            }
            if (key === "down" || key === "up") {
              if (!isOpen()) return false;
              consumeKey(e);
              const list = filtered();
              if (list.length === 0) return true;
              const current = activeValue.get();
              const idx = current === null ? -1 : list.indexOf(current);
              if (idx < 0) {
                activeValue.set(key === "down" ? list[0] : list[list.length - 1]);
              } else {
                const next = Math.min(list.length - 1, Math.max(0, idx + (key === "down" ? 1 : -1)));
                activeValue.set(list[next]);
              }
              return true;
            }
            return false;
          }}
        />
      </Row>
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
        <For each={() => filtered()} key={(opt: string) => opt}>
          {(opt: string) => (
            <Row
              ref={optionRefFor(opt)}
              role="option"
              label={opt}
              keepFocus={true}
              checked={() => activeValue.get() === opt}
              accessSelected={() => readTags().includes(opt)}
              style={optionStyle}
              onPointerEnter={() => {
                if (!disabled() && popupOpen()) activeValue.set(opt);
              }}
              onClick={() => chooseSuggestion(opt)}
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
            </Row>
          )}
        </For>
      </Overlay>
    </Column>
  );
}
