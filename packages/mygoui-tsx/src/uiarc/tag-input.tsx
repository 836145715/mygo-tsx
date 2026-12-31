import { ButtonBase, Column, For, Input, Overlay, RichText, Row, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl, useValueControl } from "../headless/hooks";
import type { HeadlessTagInputProps } from "../headless/inputs/index";
import { consumeKey } from "../headless/commands/keyboard";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { matchHighlightRuns } from "./match-highlight";
import { arcOptionFace, arcPickerPanelFace, arcShellFace, arcShellIconFace } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcTagInputProps extends HeadlessTagInputProps {}

function asTags(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((t) => String(t)).filter((t) => t !== "") : [];
}

/** UIArc tag input: reference wrapping shell with 28px pill chips and an optional suggestion popup. */
export function UIArcTagInput(props: UIArcTagInputProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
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
  const activeIndex = signal(-1);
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
  const allSuggestions = (): string[] => {
    const raw = readReactive<string[]>(props.suggestions, []);
    return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
  };
  const filteredFor = (rawQuery: string): string[] => {
    const q = rawQuery.trim().toLowerCase();
    const selected = readTags();
    return allSuggestions().filter(
      (opt) => !selected.includes(opt) && (q === "" || opt.toLowerCase().includes(q))
    );
  };
  const commitValue = (raw: string) => {
    addMany([raw]);
    textCtrl.sync("");
    if (props.query === undefined && queryCtrl.read() !== "") {
      // Keep any internal query mirror in sync with the visible draft.
      queryCtrl.sync("");
    }
    const remaining = filteredFor("");
    activeIndex.set(remaining.length > 0 ? 0 : -1);
  };
  const draft = (): string => (props.query !== undefined ? queryCtrl.read() : textCtrl.read());
  const onTextChange = (raw: string) => {
    let nextDraft = raw;
    if (raw.includes(",")) {
      const parts = raw.split(",");
      const tail = parts.pop() || "";
      addMany(parts);
      textCtrl.sync(tail);
      nextDraft = tail;
      if (props.onQueryChange) props.onQueryChange(tail);
    } else {
      textCtrl.sync(raw);
      if (props.query === undefined) queryCtrl.sync(raw);
    }
    const matches = filteredFor(nextDraft);
    activeIndex.set(matches.length > 0 ? 0 : -1);
    if (allSuggestions().length > 0 && !boolOf(props.disabled)) openCtrl.sync(true);
  };
  const removeAt = (index: number) => {
    const next = readTags().slice();
    next.splice(index, 1);
    tagCtrl.sync(next);
  };
  const placeholder = () => strOf(props.placeholder || "Add a tag");
  const filtered = (): string[] => filteredFor(draft());
  const popupOpen = (): boolean => openCtrl.read() && filtered().length > 0 && !boolOf(props.disabled);
  const focusOption = (index: number) => {
    const count = filtered().length;
    if (count === 0) {
      activeIndex.set(-1);
      return;
    }
    activeIndex.set(((index % count) + count) % count);
  };
  const chooseSuggestion = (opt: string) => {
    commitValue(opt);
    inputRef.current?.focus({ preventScroll: true });
  };

  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 360, gap: 0, align: "start" }),
    props.style
  );
  const fieldStyle = mergeStyle(
    (): StyleSpec =>
      arcShellFace(t(), false, {
        direction: "horizontal",
        wrap: true,
        align: "center",
        alignContent: "center",
        p: 7,
        gap: 6,
        minH: 44,
        minW: 80,
        w: "fill",
      }),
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
        fg: t().textSecondary,
        hover: { bg: t().surface, fg: t().foreground },
        pressed: { scale: reduce() ? 1 : 0.92 },
      }),
    props.removeStyle
  );
  const panelStyle = mergeStyle((): StyleSpec => arcPickerPanelFace(t()), props.panelStyle);
  const optionStyleFor = (index: number) =>
    mergeStyle(
      (): StyleSpec =>
        arcOptionFace(t(), {
          bg: activeIndex.get() === index && popupOpen() ? t().surfaceMuted : "#00000000",
        }),
      props.optionStyle
    );
  return (
    <Column
      role="group"
      label={props.label}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row
        ref={(handle: NodeHandle | null) => {
          shellRef.current = handle;
        }}
        style={fieldStyle}
        onClick={() => {
          if (!boolOf(props.disabled)) inputRef.current?.focus({ preventScroll: true });
        }}
      >
        <For each={() => readTags()} key={(tag: string, index: number) => tag + ":" + index}>
          {(tag: string, index: number) => {
            const remove = () => removeAt(index);
            if (props.renderTag) return props.renderTag(tag, remove);
            return (
              <Row style={tagStyle}>
                <Text style={tagTextStyle}>{tag}</Text>
                <ButtonBase
                  label={"Remove " + tag}
                  disabled={props.disabled}
                  style={removeStyle}
                  onClick={remove}
                >
                  <UIArcIcon name="X" size={12} tone="muted" accessHidden />
                </ButtonBase>
              </Row>
            );
          }}
        </For>
        <Input
          ref={(handle: NodeHandle | null) => {
            inputRef.current = handle;
          }}
          label={props.label || "Tags"}
          placeholder={placeholder}
          value={textCtrl.read}
          disabled={props.disabled}
          style={inputStyle}
          onFocusChange={(e: EventPayload) => {
            if (e.value && allSuggestions().length > 0 && !boolOf(props.disabled)) {
              const matches = filteredFor(draft());
              if (matches.length > 0) activeIndex.set(0);
              openCtrl.sync(true);
            }
          }}
          onChange={(e: EventPayload) => onTextChange(e.value === undefined ? "" : String(e.value))}
          onSubmit={(e: EventPayload) => {
            const list = filtered();
            const active = activeIndex.get();
            if (popupOpen() && active >= 0 && active < list.length) chooseSuggestion(list[active]);
            else if (popupOpen() && list.length > 0 && draft() !== "") chooseSuggestion(list[0]);
            else commitValue(String(e.value === undefined ? textCtrl.read() : e.value));
          }}
          onKeyDown={(e: EventPayload) => {
            const key = String(e.key || "").toLowerCase();
            if (key === "backspace" && textCtrl.read() === "" && readTags().length > 0) {
              removeAt(readTags().length - 1);
              return false;
            }
            if (!popupOpen()) return false;
            if (key === "down") {
              consumeKey(e);
              focusOption(activeIndex.get() < 0 ? 0 : activeIndex.get() + 1);
              return true;
            }
            if (key === "up") {
              consumeKey(e);
              const count = filtered().length;
              focusOption(activeIndex.get() < 0 ? count - 1 : activeIndex.get() - 1);
              return true;
            }
            if (key === "escape") {
              consumeKey(e);
              openCtrl.sync(false);
              activeIndex.set(-1);
              return true;
            }
            return false;
          }}
        />
      </Row>
      <Overlay
        open={popupOpen}
        onChange={(e: EventPayload) => {
          if (!Boolean(e.value)) activeIndex.set(-1);
          openCtrl.sync(Boolean(e.value));
        }}
        triggerMode="manual"
        anchor={shellRef}
        placement="bottom"
        align="start"
        offset={6}
        matchWidth
        label={() => (props.label !== undefined ? strOf(props.label) + " suggestions" : "Tag suggestions")}
        role="listbox"
        disabled={props.disabled}
        motion={reduce() ? undefined : { spring: { ...MotionTokens.spring.snappy }, scale: 0.97, y: -6, opacity: 0, exitDuration: 120, exitScale: 0.98, exitY: -3, exitOpacity: 0 }}
        style={panelStyle}
      >
        <For each={filtered} key={(opt: string) => opt}>
          {(opt: string, index: number) => (
            <ButtonBase
              label={opt}
              role="option"
              accessSelected={() => activeIndex.get() === index}
              style={optionStyleFor(index)}
              onFocusChange={(e: EventPayload) => {
                if (e.value) activeIndex.set(index);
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
            </ButtonBase>
          )}
        </For>
      </Overlay>
    </Column>
  );
}
